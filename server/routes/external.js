/**
 * External data routes — weather (OpenWeather) + nearby attractions (OpenTripMap)
 * + Wikipedia summaries + Google Maps direction links
 */
const express = require('express');
const axios = require('axios');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { optionalAuth } = require('../middleware/auth');

const router = express.Router();

const OWM_KEY = process.env.OPENWEATHER_API_KEY;
const OTM_KEY = process.env.OPENTRIPMAP_API_KEY || ''; // free tier: 'guest' works for limited requests

/* ─── Weather ─────────────────────────────────────────── */

/**
 * @route   GET /api/v1/external/weather
 * @desc    Current weather + 5-day forecast for a city or coords
 * @query   ?city=Paris  OR  ?lat=48.86&lon=2.34
 */
router.get(
	'/weather',
	optionalAuth,
	asyncHandler(async (req, res) => {
		if (!OWM_KEY) throw new AppError('Weather service not configured', 503);

		const { city, lat, lon } = req.query;
		if (!city && (!lat || !lon)) {
			throw new AppError('Provide city or lat+lon', 400);
		}

		const locParam = city
			? `q=${encodeURIComponent(city)}`
			: `lat=${lat}&lon=${lon}`;

		// Current weather
		const currentUrl = `https://api.openweathermap.org/data/2.5/weather?${locParam}&appid=${OWM_KEY}&units=metric`;
		const forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?${locParam}&appid=${OWM_KEY}&units=metric&cnt=40`;

		const [currentRes, forecastRes] = await Promise.all([
			axios.get(currentUrl),
			axios.get(forecastUrl),
		]);

		const current = currentRes.data;
		const forecast = forecastRes.data;

		// Simplify forecast to daily
		const dailyMap = {};
		for (const item of forecast.list) {
			const date = item.dt_txt.split(' ')[0];
			if (!dailyMap[date]) {
				dailyMap[date] = {
					date,
					temp_min: item.main.temp_min,
					temp_max: item.main.temp_max,
					weather: item.weather[0],
					humidity: item.main.humidity,
					wind: item.wind.speed,
				};
			} else {
				dailyMap[date].temp_min = Math.min(dailyMap[date].temp_min, item.main.temp_min);
				dailyMap[date].temp_max = Math.max(dailyMap[date].temp_max, item.main.temp_max);
			}
		}

		res.json({
			success: true,
			data: {
				current: {
					temp: current.main.temp,
					feels_like: current.main.feels_like,
					humidity: current.main.humidity,
					weather: current.weather[0],
					wind: current.wind,
					city: current.name,
					country: current.sys.country,
					icon: `https://openweathermap.org/img/wn/${current.weather[0].icon}@2x.png`,
				},
				forecast: Object.values(dailyMap).slice(0, 5),
			},
		});
	}),
);

/* ─── Nearby attractions (OpenTripMap) ────────────────── */

/**
 * @route   GET /api/v1/external/nearby-attractions
 * @desc    Real tourist attractions near given coordinates
 * @query   ?lat=48.86&lon=2.34&radius=5000&limit=20
 */
router.get(
	'/nearby-attractions',
	optionalAuth,
	asyncHandler(async (req, res) => {
		const { lat, lon, radius = 5000, limit = 20 } = req.query;
		if (!lat || !lon) throw new AppError('lat and lon are required', 400);

		const apiKey = OTM_KEY || '5ae2e3f221c38a28845f05b6aedbb9e1e8bba4c5e5d1740a164fc148';
		const url = `https://api.opentripmap.com/0.1/en/places/radius?radius=${radius}&lon=${lon}&lat=${lat}&kinds=cultural,historic,architecture,museums&format=json&limit=${limit}&apikey=${apiKey}`;

		const response = await axios.get(url);
		const places = response.data || [];

		// Fetch details for top places (with names)
		const named = places.filter(p => p.name && p.name.trim());
		const detailed = await Promise.all(
			named.slice(0, Math.min(named.length, parseInt(limit))).map(async (p) => {
				try {
					const detailUrl = `https://api.opentripmap.com/0.1/en/places/xid/${p.xid}?apikey=${apiKey}`;
					const d = await axios.get(detailUrl);
					return {
						id: p.xid,
						name: d.data.name || p.name,
						description: d.data.wikipedia_extracts?.text?.substring(0, 300) || '',
						kinds: d.data.kinds,
						coordinates: { lat: p.point.lat, lon: p.point.lon },
						image: d.data.preview?.source || d.data.image || null,
						wikipedia: d.data.wikipedia || null,
						url: d.data.url || null,
						rating: d.data.rate || 0,
						address: d.data.address || {},
						directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${p.point.lat},${p.point.lon}`,
					};
				} catch {
					return {
						id: p.xid,
						name: p.name,
						description: '',
						kinds: p.kinds,
						coordinates: { lat: p.point.lat, lon: p.point.lon },
						image: null,
						wikipedia: null,
						directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${p.point.lat},${p.point.lon}`,
					};
				}
			}),
		);

		res.json({ success: true, data: { attractions: detailed, total: detailed.length } });
	}),
);

/* ─── Wikipedia summary ───────────────────────────────── */

/**
 * @route   GET /api/v1/external/wiki-summary
 * @desc    Wikipedia summary for a given topic
 * @query   ?q=Mona+Lisa
 */
router.get(
	'/wiki-summary',
	optionalAuth,
	asyncHandler(async (req, res) => {
		const { q } = req.query;
		if (!q) throw new AppError('Query (q) is required', 400);

		const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(q.replace(/ /g, '_'))}`;
		const response = await axios.get(url, { headers: { 'User-Agent': 'Tripee/1.0' } });
		const d = response.data;

		res.json({
			success: true,
			data: {
				title: d.title,
				extract: d.extract,
				description: d.description,
				thumbnail: d.thumbnail?.source || null,
				image: d.originalimage?.source || null,
				url: d.content_urls?.desktop?.page || null,
				coordinates: d.coordinates || null,
			},
		});
	}),
);

/* ─── Google Maps directions link generator ───────────── */

/**
 * @route   GET /api/v1/external/directions
 * @desc    Generate a Google Maps directions URL
 * @query   ?from_lat=28.6&from_lon=77.2&to_lat=27.17&to_lon=78.04&mode=driving
 */
router.get(
	'/directions',
	optionalAuth,
	asyncHandler(async (req, res) => {
		const { from_lat, from_lon, to_lat, to_lon, to_name, mode = 'driving' } = req.query;
		if (!to_lat || !to_lon) throw new AppError('Destination coordinates required', 400);

		const origin = from_lat && from_lon ? `&origin=${from_lat},${from_lon}` : '';
		const dest = to_name
			? `&destination=${encodeURIComponent(to_name)}`
			: `&destination=${to_lat},${to_lon}`;

		const url = `https://www.google.com/maps/dir/?api=1${origin}${dest}&travelmode=${mode}`;

		res.json({ success: true, data: { url, mode } });
	}),
);

module.exports = router;
