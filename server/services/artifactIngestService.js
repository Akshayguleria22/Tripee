const axios = require('axios');
const Artifact = require('../models/Artifact');
const { getCache, setCache } = require('./cacheService');

const MET_SEARCH_URL = 'https://collectionapi.metmuseum.org/public/collection/v1/search';
const MET_OBJECT_URL = 'https://collectionapi.metmuseum.org/public/collection/v1/objects';
const MET_HEADERS = {
	'User-Agent': 'Tripee/1.0 (educational travel app; contact: support@local)',
	Accept: 'application/json',
};

const classifyMetCategory = (classification = '', objectName = '') => {
	const value = `${classification} ${objectName}`.toLowerCase();
	if (/sculpture|statue|statuette|carving/.test(value)) return 'sculpture';
	if (/painting|drawing|print|watercolor/.test(value)) return 'painting';
	if (/manuscript|book|codex/.test(value)) return 'manuscript';
	if (/textile|fabric|garment|costume/.test(value)) return 'textile';
	if (/ceramic|pottery|porcelain|earthenware/.test(value)) return 'ceramic';
	if (/jewelry|jewellery|ring|necklace|brooch|ornament/.test(value)) return 'jewelry';
	if (/sword|dagger|weapon|armor|armour|shield/.test(value)) return 'weapon';
	if (/tool|instrument|implement/.test(value)) return 'tool';
	if (/architecture|building|temple|palace/.test(value)) return 'architecture';
	return 'artifact';
};

const normalizeMetObject = (obj, searchTerm = '') => {
	const imageUrl = obj.primaryImageSmall || obj.primaryImage || '';
	const title = obj.title || obj.objectName || 'Untitled Artifact';
	const description = obj.creditLine || obj.medium || obj.objectDate || `Artifact from ${obj.repository || 'Met Museum'}`;
	const category = classifyMetCategory(obj.classification, obj.objectName);
	const tags = [obj.objectName, obj.classification, obj.culture, obj.period, searchTerm]
		.filter(Boolean)
		.map((item) => String(item).trim().toLowerCase())
		.filter((item, index, arr) => item && arr.indexOf(item) === index)
		.slice(0, 12);

	return {
		title,
		description,
		originCountry: obj.country || obj.culture || '',
		era: obj.period || '',
		yearCreated: obj.objectDate || '',
		artist: obj.artistDisplayName || '',
		medium: obj.medium || '',
		dimensions: { unit: 'cm' },
		sourceUrl: obj.objectURL || '',
		category,
		tags,
		imageUrl,
		source: 'met',
		metObjectId: obj.objectID,
		culture: obj.culture || '',
		status: 'published',
		viewCount: 0,
		averageRating: 0,
		reviewCount: 0,
	};
};

const enrichFromMetForSearch = async (searchTerm, desiredResults = 20) => {
	if (!searchTerm || String(searchTerm).trim().length < 2) return 0;

	const term = String(searchTerm).trim();
	const cacheKey = `met:search:${term.toLowerCase()}`;
	const cacheHit = await getCache(cacheKey);
	if (cacheHit) return cacheHit.fetched || 0;

	try {
		const searchRes = await axios.get(MET_SEARCH_URL, {
			params: { q: term, hasImages: true },
			headers: MET_HEADERS,
			timeout: 15000,
		});

		const ids = (searchRes.data?.objectIDs || []).slice(0, Math.min(35, desiredResults * 2));
		if (!ids.length) {
			await setCache(cacheKey, { fetched: 0 }, 21600);
			return 0;
		}

		const details = [];
		const BATCH_SIZE = 8;
		for (let i = 0; i < ids.length; i += BATCH_SIZE) {
			const batchIds = ids.slice(i, i + BATCH_SIZE);
			const batchDetails = await Promise.allSettled(
				batchIds.map((id) => axios.get(`${MET_OBJECT_URL}/${id}`, {
					headers: MET_HEADERS,
					timeout: 15000,
				}))
			);
			details.push(...batchDetails);
			await new Promise((resolve) => setTimeout(resolve, 180));
		}

		let processed = 0;
		for (const item of details) {
			if (item.status !== 'fulfilled') continue;
			const obj = item.value?.data;
			if (!obj?.objectID) continue;
			if (!obj.primaryImageSmall && !obj.primaryImage) continue;

			const normalized = normalizeMetObject(obj, term);
			const updateDoc = {
				$set: normalized,
				$unset: {
					'place.location': 1,
				},
			};
			await Artifact.findOneAndUpdate(
				{ metObjectId: obj.objectID },
				updateDoc,
				{ upsert: true, new: true, setDefaultsOnInsert: true }
			);
			processed += 1;
			if (processed >= desiredResults) break;
		}

		await setCache(cacheKey, { fetched: processed }, 21600);
		return processed;
	} catch (error) {
		console.warn('[Artifacts] Met enrichment failed:', error.message);
		return 0;
	}
};

module.exports = {
	enrichFromMetForSearch,
};
