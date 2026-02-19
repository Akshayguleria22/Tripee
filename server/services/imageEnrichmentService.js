/**
 * Image Enrichment Service
 *
 * Multi-source image resolution with priority waterfall:
 *   1. Existing imageUrl / Met primaryImage on the document
 *   2. Wikidata → Wikimedia Commons image (via wdt:P18)
 *   3. Wikipedia REST API — free title/search based page image
 *   4. Unsplash search (needs UNSPLASH_ACCESS_KEY env var)
 *   5. No image (returns null so frontend shows its own placeholder)
 *
 * Used by list and detail endpoints to provide real images.
 */

const axios = require('axios');
const { getCache, setCache } = require('./cacheService');

const WIKIDATA_SPARQL = 'https://query.wikidata.org/sparql';
const UNSPLASH_API = 'https://api.unsplash.com/search/photos';
const WIKIPEDIA_API = 'https://en.wikipedia.org/api/rest_v1';

async function isValidImageUrl(url) {
	if (!url || typeof url !== 'string' || !/^https?:\/\//i.test(url)) return false;

	const cacheKey = `img:valid:${encodeURIComponent(url).slice(0, 200)}`;
	const cached = await getCache(cacheKey);
	if (typeof cached === 'boolean') return cached;

	try {
		const response = await axios.get(url, {
			headers: {
				Range: 'bytes=0-1024',
				'User-Agent': 'Tripee/1.0 (travel app)',
			},
			responseType: 'arraybuffer',
			timeout: 7000,
			validateStatus: (s) => s >= 200 && s < 400,
			maxContentLength: 1024 * 1024,
		});

		const contentType = String(response.headers?.['content-type'] || '').toLowerCase();
		const ok = contentType.startsWith('image/');
		await setCache(cacheKey, ok, ok ? 86400 * 7 : 3600);
		return ok;
	} catch {
		await setCache(cacheKey, false, 3600);
		return false;
	}
}

// We no longer use static fallback URLs — the frontend renders its own
// gradient placeholder when imageUrl is falsy.
const FALLBACK_PLACE = null;
const FALLBACK_ARTIFACT = null;

/* ── Wikidata image lookup ── */

async function getWikidataImage(wikidataId) {
	if (!wikidataId) return null;

	const cacheKey = `img:wikidata:${wikidataId}`;
	const cached = await getCache(cacheKey);
	if (cached) return cached;

	const sparql = `SELECT ?image WHERE { wd:${wikidataId} wdt:P18 ?image . } LIMIT 1`;

	try {
		const res = await axios.get(WIKIDATA_SPARQL, {
			params: { query: sparql, format: 'json' },
			headers: { 'User-Agent': 'Tripee/1.0 (travel app)' },
			timeout: 8000,
		});

		const imageUrl = res.data?.results?.bindings?.[0]?.image?.value;
		if (!imageUrl) return null;

		const filename = decodeURIComponent(imageUrl.split('/').pop() || '');
		const specialFilePathUrl = filename
			? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(filename)}?width=900`
			: null;

		const candidates = [specialFilePathUrl, imageUrl].filter(Boolean);
		for (const candidate of candidates) {
			const valid = await isValidImageUrl(candidate);
			if (valid) {
				await setCache(cacheKey, candidate, 86400 * 7);
				return candidate;
			}
		}

		return null;
	} catch (err) {
		console.warn('[ImageEnrich] Wikidata lookup failed:', err.message);
		return null;
	}
}

/* ── Wikipedia REST API image lookup (FREE, no key needed) ── */

/**
 * Search Wikipedia for a page matching `query` and return its lead image.
 * Uses the REST v1 summary endpoint which returns originalimage.source.
 *
 * @param {string} query
 * @returns {Promise<string|null>}
 */
async function getWikipediaImage(query) {
	if (!query || query.length < 2) return null;

	const cacheKey = `img:wiki:${query.toLowerCase().replace(/\s+/g, '_').slice(0, 80)}`;
	const cached = await getCache(cacheKey);
	if (cached) return cached;

	try {
		// First try exact title match
		const title = encodeURIComponent(query.trim().replace(/\s+/g, '_'));
		const res = await axios.get(`${WIKIPEDIA_API}/page/summary/${title}`, {
			headers: { 'User-Agent': 'Tripee/1.0 (travel app)' },
			timeout: 6000,
			validateStatus: (s) => s < 500,
		});

		let imgUrl = res.data?.originalimage?.source || res.data?.thumbnail?.source;

		// If no direct match, try search
		if (!imgUrl && res.status === 404) {
			const searchRes = await axios.get('https://en.wikipedia.org/w/api.php', {
				params: {
					action: 'query',
					list: 'search',
					srsearch: query,
					srlimit: 1,
					format: 'json',
					origin: '*',
				},
				headers: { 'User-Agent': 'Tripee/1.0 (travel app)' },
				timeout: 6000,
			});

			const firstTitle = searchRes.data?.query?.search?.[0]?.title;
			if (firstTitle) {
				const summaryRes = await axios.get(
					`${WIKIPEDIA_API}/page/summary/${encodeURIComponent(firstTitle.replace(/\s+/g, '_'))}`,
					{
						headers: { 'User-Agent': 'Tripee/1.0 (travel app)' },
						timeout: 6000,
						validateStatus: (s) => s < 500,
					},
				);
				imgUrl = summaryRes.data?.originalimage?.source || summaryRes.data?.thumbnail?.source;
			}
		}

		if (imgUrl) {
			await setCache(cacheKey, imgUrl, 86400 * 7);
			return imgUrl;
		}

		return null;
	} catch (err) {
		console.warn('[ImageEnrich] Wikipedia image lookup failed:', err.message);
		return null;
	}
}

/* ── Wikimedia Commons search image lookup ── */

async function getWikimediaSearchImage(query) {
	if (!query || query.length < 2) return null;

	const cacheKey = `img:commons:${query.toLowerCase().replace(/\s+/g, '_').slice(0, 80)}`;
	const cached = await getCache(cacheKey);
	if (cached) return cached;

	try {
		const res = await axios.get('https://commons.wikimedia.org/w/api.php', {
			params: {
				action: 'query',
				generator: 'search',
				gsrsearch: query,
				gsrnamespace: 6,
				gsrlimit: 1,
				prop: 'imageinfo',
				iiprop: 'url',
				iiurlwidth: 900,
				format: 'json',
				origin: '*',
			},
			headers: { 'User-Agent': 'Tripee/1.0 (travel app)' },
			timeout: 7000,
		});

		const pages = res.data?.query?.pages || {};
		const firstPage = Object.values(pages)[0];
		const candidate = firstPage?.imageinfo?.[0]?.thumburl || firstPage?.imageinfo?.[0]?.url || null;
		if (!candidate) return null;

		const valid = await isValidImageUrl(candidate);
		if (!valid) return null;

		await setCache(cacheKey, candidate, 86400 * 7);
		return candidate;
	} catch (err) {
		console.warn('[ImageEnrich] Wikimedia search failed:', err.message);
		return null;
	}
}

/* ── Unsplash search ── */

async function searchUnsplash(query) {
	const accessKey = process.env.UNSPLASH_ACCESS_KEY;
	if (!accessKey || !query) return null;

	const cacheKey = `img:unsplash:${query.toLowerCase().replace(/\s+/g, '_')}`;
	const cached = await getCache(cacheKey);
	if (cached) return cached;

	try {
		const res = await axios.get(UNSPLASH_API, {
			params: { query, per_page: 1, orientation: 'landscape' },
			headers: { Authorization: `Client-ID ${accessKey}` },
			timeout: 8000,
		});

		const photo = res.data?.results?.[0];
		if (!photo) return null;

		const result = {
			url: photo.urls?.regular || photo.urls?.small || '',
			thumbUrl: photo.urls?.small || photo.urls?.thumb || '',
			attribution: `Photo by ${photo.user?.name || 'Unknown'} on Unsplash`,
			unsplashLink: photo.links?.html || '',
		};

		await setCache(cacheKey, result, 86400 * 3);
		return result;
	} catch (err) {
		console.warn('[ImageEnrich] Unsplash search failed:', err.message);
		return null;
	}
}

/* ── Main enrichment function ── */

/**
 * Resolve the best available image for an entity.
 * Tries: existing URL → Wikidata → Wikipedia → Unsplash → null.
 */
async function resolveImage(entity = {}) {
	const { name, imageUrl, wikidataId, type = 'place', searchHint } = entity;

	// 1. Existing image URL (museum / admin / S3 / Met primaryImage)
	if (imageUrl && imageUrl.startsWith('http')) {
		const validOriginal = await isValidImageUrl(imageUrl);
		if (validOriginal) {
			return { url: imageUrl, source: 'original' };
		}
	}

	// 2. Wikidata / Wikimedia Commons
	const wdImage = await getWikidataImage(wikidataId);
	if (wdImage) {
		const validWikidata = await isValidImageUrl(wdImage);
		if (validWikidata) {
			return { url: wdImage, source: 'wikidata' };
		}
	}

	// 3. Wikipedia REST API (free, no key needed!)
	const wikiQuery = searchHint || name || '';
	if (wikiQuery.length >= 3) {
		const wikiImage = await getWikipediaImage(wikiQuery);
		if (wikiImage) {
			const validWikipedia = await isValidImageUrl(wikiImage);
			if (validWikipedia) {
				return { url: wikiImage, source: 'wikipedia' };
			}
		}

		const commonsImage = await getWikimediaSearchImage(wikiQuery);
		if (commonsImage) {
			return { url: commonsImage, source: 'wikimedia-commons' };
		}
	}

	// 4. Unsplash (needs API key)
	const unsplashQuery = searchHint || name || '';
	if (unsplashQuery.length >= 3) {
		const unsplash = await searchUnsplash(unsplashQuery);
		if (unsplash?.url) {
			const validUnsplash = await isValidImageUrl(unsplash.url);
			if (validUnsplash) {
				return {
					url: unsplash.url,
					thumbUrl: unsplash.thumbUrl,
					source: 'unsplash',
					attribution: unsplash.attribution,
					unsplashLink: unsplash.unsplashLink,
				};
			}
		}
	}

	// 5. No image available — return null so frontend shows own placeholder
	return { url: null, source: 'none' };
}

/**
 * Enrich an array of place/artifact documents with images in parallel.
 * Mutates the `imageUrl` field on each document and adds `_imageSource`.
 * Concurrency limited to 6 to avoid hammering Wikipedia.
 *
 * If `persistToDb` is true and the document is a Mongoose doc, the enriched
 * imageUrl is saved back to MongoDB so subsequent requests are instant.
 */
async function enrichImages(docs, type = 'place', { persistToDb = true } = {}) {
	if (!docs || docs.length === 0) return docs;

	const CONCURRENCY = 6;
	const queue = [...docs];

	const processOne = async (doc) => {
		// Already has a real image
		if (doc.imageUrl && doc.imageUrl.startsWith('http')) {
			doc._imageSource = 'original';
			return;
		}

		try {
			const result = await resolveImage({
				name: doc.name || doc.title,
				imageUrl: doc.imageUrl,
				wikidataId: doc.wikidataId || doc.externalIds?.wikidataId,
				type,
				searchHint: doc.city
					? `${doc.name || doc.title} ${doc.city}`
					: doc.originCountry
						? `${doc.name || doc.title} ${doc.originCountry}`
						: undefined,
			});

			if (result.url) {
				doc.imageUrl = result.url;

				// Persist to DB so next request is instant (fire-and-forget)
				if (persistToDb && doc._id && typeof doc.constructor?.updateOne === 'function') {
					doc.constructor.updateOne(
						{ _id: doc._id },
						{ $set: { imageUrl: result.url } },
					).catch(() => {}); // silent
				}
			}
			doc._imageSource = result.source;
			if (result.attribution) doc._imageAttribution = result.attribution;
		} catch {
			doc._imageSource = 'none';
		}
	};

	// Process in batches of CONCURRENCY
	for (let i = 0; i < queue.length; i += CONCURRENCY) {
		const batch = queue.slice(i, i + CONCURRENCY);
		await Promise.allSettled(batch.map(processOne));
	}

	return docs;
}

module.exports = {
	resolveImage,
	enrichImages,
	getWikidataImage,
	getWikipediaImage,
	searchUnsplash,
	isValidImageUrl,
	getWikimediaSearchImage,
	FALLBACK_PLACE,
	FALLBACK_ARTIFACT,
};
