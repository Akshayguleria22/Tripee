/**
 * External data routes — weather (OpenWeather) + nearby attractions (OpenTripMap)
 * + Wikipedia summaries + Google Maps direction links
 */
const express = require('express');
const axios = require('axios');
const { asyncHandler, AppError } = require('../middleware/errorHandler');
const { optionalAuth } = require('../middleware/auth');
const Place = require('../models/Place');
const { fetchAndPersistNearby, geocodeQuery } = require('../services/overpassService');
const { getCache, setCache } = require('../services/cacheService');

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

		const weatherCacheKey = city
			? `external:weather:city:${String(city).trim().toLowerCase()}`
			: `external:weather:coords:${Number(lat).toFixed(3)}:${Number(lon).toFixed(3)}`;
		const cachedWeather = await getCache(weatherCacheKey);
		if (cachedWeather) {
			return res.json({ success: true, data: cachedWeather, cached: true });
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

		const toNumber = (value, fallback = 0) => {
			const parsed = Number(value);
			return Number.isFinite(parsed) ? parsed : fallback;
		};

		// Simplify forecast to daily
		const dailyMap = {};
		for (const item of forecast.list) {
			const date = item.dt_txt.split(' ')[0];
			const weatherMeta = item.weather?.[0] || {};
			if (!dailyMap[date]) {
				dailyMap[date] = {
					date,
					temp_min: toNumber(item.main?.temp_min),
					temp_max: toNumber(item.main?.temp_max),
					tempMin: toNumber(item.main?.temp_min),
					tempMax: toNumber(item.main?.temp_max),
					weather: weatherMeta,
					description: weatherMeta.description || '',
					icon: weatherMeta.icon || '',
					iconUrl: weatherMeta.icon ? `https://openweathermap.org/img/wn/${weatherMeta.icon}@2x.png` : null,
					humidity: toNumber(item.main?.humidity),
					wind: toNumber(item.wind?.speed),
					windSpeed: toNumber(item.wind?.speed),
				};
			} else {
				dailyMap[date].temp_min = Math.min(dailyMap[date].temp_min, toNumber(item.main?.temp_min));
				dailyMap[date].temp_max = Math.max(dailyMap[date].temp_max, toNumber(item.main?.temp_max));
				dailyMap[date].tempMin = dailyMap[date].temp_min;
				dailyMap[date].tempMax = dailyMap[date].temp_max;
			}
		}

		const currentWeatherMeta = current.weather?.[0] || {};

		const weatherPayload = {
			current: {
				temp: toNumber(current.main?.temp),
				feels_like: toNumber(current.main?.feels_like),
				feelsLike: toNumber(current.main?.feels_like),
				humidity: toNumber(current.main?.humidity),
				weather: currentWeatherMeta,
				description: currentWeatherMeta.description || '',
				wind: current.wind,
				windSpeed: toNumber(current.wind?.speed),
				city: current.name,
				country: current.sys?.country,
				icon: currentWeatherMeta.icon || '',
				iconUrl: currentWeatherMeta.icon ? `https://openweathermap.org/img/wn/${currentWeatherMeta.icon}@2x.png` : null,
			},
			forecast: Object.values(dailyMap).slice(0, 5),
		};

		await setCache(weatherCacheKey, weatherPayload, 15 * 60);

		res.json({
			success: true,
			data: weatherPayload,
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

		const parsedLat = parseFloat(lat);
		const parsedLon = parseFloat(lon);
		const parsedRadius = parseInt(radius);
		const parsedLimit = parseInt(limit);
		const nearbyCacheKey = `external:nearby:${parsedLat.toFixed(3)}:${parsedLon.toFixed(3)}:${parsedRadius}:${parsedLimit}`;
		const cachedNearby = await getCache(nearbyCacheKey);
		if (cachedNearby) {
			return res.json({ success: true, data: cachedNearby, cached: true });
		}

		if (Number.isNaN(parsedLat) || Number.isNaN(parsedLon)) {
			throw new AppError('lat and lon must be valid numbers', 400);
		}

		const apiKey = OTM_KEY || '5ae2e3f221c38a28845f05b6aedbb9e1e8bba4c5e5d1740a164fc148';
		const url = `https://api.opentripmap.com/0.1/en/places/radius?radius=${parsedRadius}&lon=${parsedLon}&lat=${parsedLat}&kinds=cultural,historic,architecture,museums&format=json&limit=${parsedLimit}&apikey=${apiKey}`;

		try {
			const response = await axios.get(url);
			const places = response.data || [];

			// Fetch details for top places (with names)
			const named = places.filter(p => p.name && p.name.trim());
			const detailed = await Promise.all(
				named.slice(0, Math.min(named.length, parsedLimit)).map(async (p) => {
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
							rating: p.rate || 0,
							address: {
								city: d.data.address?.city || '',
								country: d.data.address?.country || '',
								road: d.data.address?.road || '',
							},
							directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${p.point.lat},${p.point.lon}`,
						};
					} catch (error) {
						return null;
					}
				}),
			);

			const cleaned = detailed.filter(Boolean);

			const payload = {
				attractions: cleaned,
				total: cleaned.length,
				source: 'opentripmap',
			};

			await setCache(nearbyCacheKey, payload, 30 * 60);

			return res.json({
				success: true,
				data: payload,
			});
		} catch (error) {
			console.warn('[external/nearby-attractions] OpenTripMap failed, using local fallback:', error.message);

			let fallbackPlaces = await Place.find({
				location: {
					$near: {
						$geometry: {
							type: 'Point',
							coordinates: [parsedLon, parsedLat],
						},
						$maxDistance: parsedRadius,
					},
				},
				status: 'active',
			})
				.limit(parsedLimit)
				.lean();

			if (fallbackPlaces.length < Math.min(5, parsedLimit)) {
				try {
					await fetchAndPersistNearby(parsedLat, parsedLon, parsedRadius);
					fallbackPlaces = await Place.find({
						location: {
							$near: {
								$geometry: {
									type: 'Point',
									coordinates: [parsedLon, parsedLat],
								},
								$maxDistance: parsedRadius,
							},
						},
						status: 'active',
					})
						.limit(parsedLimit)
						.lean();
				} catch (fallbackError) {
					console.warn('[external/nearby-attractions] Overpass fallback also failed:', fallbackError.message);
				}
			}

			const attractions = fallbackPlaces.map((p) => ({
				id: p._id,
				name: p.name,
				description: p.description || '',
				kinds: p.type || 'other',
				coordinates: {
					lat: p.location?.coordinates?.[1],
					lon: p.location?.coordinates?.[0],
				},
				image: p.imageUrl || p.images?.[0] || null,
				wikipedia: p.wikipediaUrl || null,
				rating: p.rating?.average || 0,
				address: {
					city: p.city,
					country: p.country,
					road: p.address,
				},
				directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${p.location?.coordinates?.[1]},${p.location?.coordinates?.[0]}`,
			}));

			const payload = {
				attractions,
				total: attractions.length,
				source: 'local_fallback',
			};

			await setCache(nearbyCacheKey, payload, 10 * 60);

			return res.json({
				success: true,
				data: payload,
			});
		}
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

		const wikiCacheKey = `external:wiki:${String(q).trim().toLowerCase()}`;
		const cachedWiki = await getCache(wikiCacheKey);
		if (cachedWiki) {
			return res.json({ success: true, data: cachedWiki, cached: true });
		}

		const candidateQueries = [
			String(q).trim(),
			String(q).replace(/\(.*?\)/g, '').replace(/\bReplica\b/gi, '').trim(),
		].filter(Boolean);

		const fetchSummary = async (title) => {
			const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`;
			const response = await axios.get(url, { headers: { 'User-Agent': 'Tripee/1.0' }, timeout: 12000 });
			return response.data;
		};

		let summary = null;
		for (const candidate of candidateQueries) {
			try {
				summary = await fetchSummary(candidate);
				if (summary?.extract || summary?.title) break;
			} catch {
				// try next candidate
			}
		}

		// Fallback to Wikipedia search API if direct summary lookup fails
		if (!summary) {
			try {
				const searchRes = await axios.get('https://en.wikipedia.org/w/api.php', {
					params: {
						action: 'query',
						list: 'search',
						srsearch: candidateQueries[0],
						srlimit: 1,
						format: 'json',
						origin: '*',
					},
					headers: { 'User-Agent': 'Tripee/1.0' },
					timeout: 12000,
				});

				const top = searchRes.data?.query?.search?.[0];
				if (top?.title) {
					summary = await fetchSummary(top.title);
				}
			} catch {
				// leave summary null
			}
		}

		if (!summary) {
			return res.json({ success: true, data: null });
		}

		const wikiPayload = {
			title: summary.title,
			extract: summary.extract,
			description: summary.description,
			thumbnail: summary.thumbnail?.source || null,
			image: summary.originalimage?.source || null,
			url: summary.content_urls?.desktop?.page || null,
			coordinates: summary.coordinates || null,
		};

		await setCache(wikiCacheKey, wikiPayload, 24 * 3600);

		res.json({
			success: true,
			data: wikiPayload,
		});
	}),
);

/* ─── Nearby Hotels & Restaurants (Overpass + AI fallback) ── */

/**
 * @route   GET /api/v1/external/nearby-services
 * @desc    Hotels and restaurants near coordinates (Overpass → AI fallback)
 * @query   ?lat=48.86&lon=2.34&radius=3000&destination=Paris
 */
router.get(
	'/nearby-services',
	optionalAuth,
	asyncHandler(async (req, res) => {
		const { lat, lon, radius = 3000, destination, allowAiFallback } = req.query;
		const useAiFallback = ['1', 'true', 'yes'].includes(String(allowAiFallback || '').toLowerCase());

		let parsedLat = Number(lat);
		let parsedLon = Number(lon);

		if ((!Number.isFinite(parsedLat) || !Number.isFinite(parsedLon)) && destination) {
			const geocode = await geocodeQuery(String(destination).trim());
			if (geocode) {
				parsedLat = Number(geocode.lat);
				parsedLon = Number(geocode.lon);
			}
		}

		if (!Number.isFinite(parsedLat) || !Number.isFinite(parsedLon)) {
			throw new AppError('Provide valid lat/lon or a geocodable destination', 400);
		}

		const parsedRadius = parseInt(radius);
		const { generateNearbyRecommendations } = require('../services/groqService');

		const cacheKey = `nearby:services:${parsedLat.toFixed(2)}:${parsedLon.toFixed(2)}:${parsedRadius}:${String(destination || '').toLowerCase()}`;
		const cached = await getCache(cacheKey);
		if (cached) return res.json({ success: true, data: cached });

		// Try Overpass for hotels & restaurants
		const overpassQuery = `
[out:json][timeout:15];
(
  node["tourism"="hotel"](around:${parsedRadius},${parsedLat},${parsedLon});
  node["tourism"="guest_house"](around:${parsedRadius},${parsedLat},${parsedLon});
  node["amenity"="restaurant"](around:${parsedRadius},${parsedLat},${parsedLon});
  node["amenity"="cafe"](around:${parsedRadius},${parsedLat},${parsedLon});
);
out 30;
`;

		let hotels = [];
		let restaurants = [];

		try {
			const overpassRes = await axios.post(
				'https://overpass-api.de/api/interpreter',
				`data=${encodeURIComponent(overpassQuery)}`,
				{ headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, timeout: 20000 },
			);

			const elements = overpassRes.data?.elements || [];

			for (const el of elements) {
				const tags = el.tags || {};
				if (!tags.name) continue;

				const item = {
					name: tags.name,
					description: tags.description || tags.cuisine || '',
					coordinates: { lat: el.lat, lon: el.lon },
					phone: tags.phone || tags['contact:phone'] || '',
					website: tags.website || tags['contact:website'] || '',
					rating: null,
					priceRange: tags.stars ? '$'.repeat(Math.min(parseInt(tags.stars), 4)) : '',
					source: 'osm',
					directionsUrl: `https://www.google.com/maps/dir/?api=1&destination=${el.lat},${el.lon}`,
				};

				if (tags.tourism === 'hotel' || tags.tourism === 'guest_house') {
					item.stars = parseInt(tags.stars) || null;
					item.tags = [tags.tourism, tags.internet_access, tags.parking].filter(Boolean);
					hotels.push(item);
				} else if (tags.amenity === 'restaurant' || tags.amenity === 'cafe') {
					item.cuisine = tags.cuisine || '';
					item.tags = [tags.amenity, tags.cuisine, tags.diet].filter(Boolean);
					restaurants.push(item);
				}
			}
		} catch (err) {
			console.warn('[external/nearby-services] Overpass failed:', err.message);
		}

		// Groq AI fallback (opt-in only) when Overpass returns few results
		if (useAiFallback && (hotels.length < 3 || restaurants.length < 3)) {
			try {
				const aiRecs = await generateNearbyRecommendations({
					destination: destination || `${parsedLat}, ${parsedLon}`,
					lat: parsedLat,
					lon: parsedLon,
					types: ['hotel', 'restaurant'],
				});

				if (hotels.length < 3 && aiRecs.hotels?.length) {
					const aiHotels = aiRecs.hotels.map((h) => ({ ...h, source: 'ai' }));
					hotels = [...hotels, ...aiHotels].slice(0, 8);
				}
				if (restaurants.length < 3 && aiRecs.restaurants?.length) {
					const aiRestaurants = aiRecs.restaurants.map((r) => ({ ...r, source: 'ai' }));
					restaurants = [...restaurants, ...aiRestaurants].slice(0, 8);
				}
			} catch (aiErr) {
				console.warn('[external/nearby-services] AI fallback failed:', aiErr.message);
			}
		}

		const result = { hotels, restaurants };
		await setCache(cacheKey, result, 7200); // 2 h

		res.json({ success: true, data: result });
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
