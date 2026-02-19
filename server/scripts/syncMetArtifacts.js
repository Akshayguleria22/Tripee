/**
 * syncMetArtifacts.js — Fetch real artifact data from The Metropolitan Museum of Art
 *
 * The Met Open Access API:
 *   https://collectionapi.metmuseum.org/public/collection/v1/
 *
 * Usage:
 *   node scripts/syncMetArtifacts.js                     # default queries
 *   node scripts/syncMetArtifacts.js --query "india"      # custom query
 *   node scripts/syncMetArtifacts.js --limit 50           # max artifacts per query
 *
 * This script:
 *   1. Searches the Met API for objects matching various cultural queries
 *   2. Fetches full details for each object
 *   3. Filters to items with images
 *   4. Transforms into our Artifact schema
 *   5. Upserts into MongoDB (by metObjectId to avoid duplicates)
 *   6. Optionally generates embeddings via the ML service
 */

require('dotenv').config();
const mongoose = require('mongoose');
const axios = require('axios');
const Artifact = require('../models/Artifact');
const ArtifactEmbedding = require('../models/ArtifactEmbedding');

const MET_BASE = 'https://collectionapi.metmuseum.org/public/collection/v1';

const DEFAULT_QUERIES = [
	'india temple',
	'egypt ancient',
	'greek sculpture',
	'japanese art',
	'islamic art',
	'chinese painting',
	'roman artifact',
	'medieval armor',
	'renaissance painting',
	'african mask',
	'persian rug',
	'byzantine mosaic',
	'mayan artifact',
	'ottoman tile',
	'tibetan bronze',
	'anglo-saxon treasure',
];

/* ── Met Department IDs ──
 *  1=American Decorative Arts, 3=Ancient Near East, 6=Asian Art,
 *  10=Egyptian Art, 11=European Paintings, 13=Greek & Roman,
 *  14=Islamic Art, 17=Medieval Art, 21=Modern Art
 */
const DEPARTMENT_MAP = {
	1: 'American Decorative Arts',
	3: 'Ancient Near East',
	6: 'Asian Art',
	10: 'Egyptian Art',
	11: 'European Paintings',
	13: 'Greek & Roman Art',
	14: 'Islamic Art',
	17: 'Medieval Art',
	21: 'Modern Art',
};

/* ── CLI args ── */
const args = process.argv.slice(2);
const customQuery = args.includes('--query') ? args[args.indexOf('--query') + 1] : null;
const departmentArg = args.includes('--department') ? args[args.indexOf('--department') + 1] : null;
const maxPerQuery = args.includes('--limit') ? parseInt(args[args.indexOf('--limit') + 1]) : 20;
const withEmbeddings = args.includes('--embeddings');

const queries = customQuery ? [customQuery] : DEFAULT_QUERIES;

/* ── Category mapping ── */
const classifyCategory = (classification, objectName, medium) => {
	const combined = `${classification} ${objectName} ${medium}`.toLowerCase();
	if (combined.includes('painting') || combined.includes('canvas') || combined.includes('fresco')) return 'painting';
	if (combined.includes('sculpture') || combined.includes('statue') || combined.includes('bust')) return 'sculpture';
	if (combined.includes('ceramic') || combined.includes('pottery') || combined.includes('porcelain')) return 'ceramic';
	if (combined.includes('textile') || combined.includes('fabric') || combined.includes('weaving')) return 'textile';
	if (combined.includes('jewelry') || combined.includes('ring') || combined.includes('necklace')) return 'jewelry';
	if (combined.includes('manuscript') || combined.includes('book') || combined.includes('scroll')) return 'manuscript';
	if (combined.includes('weapon') || combined.includes('sword') || combined.includes('dagger') || combined.includes('armor')) return 'weapon';
	if (combined.includes('tool') || combined.includes('instrument')) return 'tool';
	if (combined.includes('architecture') || combined.includes('building') || combined.includes('temple')) return 'architecture';
	return 'artifact';
};

/* ── Build tags from Met data ── */
const buildTags = (obj) => {
	const tags = new Set();
	if (obj.culture) tags.add(obj.culture.toLowerCase());
	if (obj.period) tags.add(obj.period.toLowerCase());
	if (obj.classification) tags.add(obj.classification.toLowerCase());
	if (obj.department) tags.add(obj.department.toLowerCase());
	if (obj.objectName) tags.add(obj.objectName.toLowerCase());
	if (obj.dynasty) tags.add(obj.dynasty.toLowerCase());
	if (obj.country) tags.add(obj.country.toLowerCase());
	// add region
	if (obj.region) tags.add(obj.region.toLowerCase());
	// clean empty
	tags.delete('');
	tags.delete(undefined);
	return [...tags].slice(0, 10);
};

/* ── Transform Met object → Artifact schema ── */
const transformToArtifact = (obj) => ({
	title: obj.title || 'Untitled',
	description: buildDescription(obj),
	originCountry: obj.country || obj.culture || '',
	era: obj.period || '',
	yearCreated: obj.objectDate || '',
	artist: obj.artistDisplayName || '',
	medium: obj.medium || '',
	dimensions: parseDimensions(obj.dimensions),
	sourceUrl: obj.objectURL || '',
	externalIds: {
		museumId: String(obj.objectID),
	},
	tags: buildTags(obj),
	category: classifyCategory(obj.classification || '', obj.objectName || '', obj.medium || ''),
	imageUrl: obj.primaryImage || obj.primaryImageSmall || '',
	source: 'met',
	metObjectId: obj.objectID,
	culture: obj.culture || '',
	status: 'published',
});

const buildDescription = (obj) => {
	const parts = [];
	if (obj.objectName) parts.push(obj.objectName);
	if (obj.culture && obj.period) parts.push(`from the ${obj.culture} culture, ${obj.period}`);
	else if (obj.culture) parts.push(`from the ${obj.culture} culture`);
	else if (obj.period) parts.push(obj.period);
	if (obj.objectDate) parts.push(`dated ${obj.objectDate}`);
	if (obj.medium) parts.push(`Medium: ${obj.medium}`);
	if (obj.creditLine) parts.push(`Credit: ${obj.creditLine}`);
	if (obj.dimensions) parts.push(`Dimensions: ${obj.dimensions}`);
	return parts.join('. ') || 'No description available.';
};

const parseDimensions = (dimStr) => {
	if (!dimStr) return {};
	const match = dimStr.match(/([\d.]+)\s*[x×]\s*([\d.]+)/i);
	if (!match) return {};
	return {
		height: parseFloat(match[1]),
		width: parseFloat(match[2]),
		unit: 'cm',
	};
};

/* ── Fetch with retry ── */
const fetchWithRetry = async (url, retries = 3) => {
	for (let i = 0; i < retries; i++) {
		try {
			const res = await axios.get(url, { timeout: 15000 });
			return res.data;
		} catch (err) {
			if (i === retries - 1) throw err;
			await new Promise(r => setTimeout(r, 1000 * (i + 1)));
		}
	}
};

/* ── Generate embedding via ML service ── */
const generateEmbedding = async (artifact) => {
	if (!withEmbeddings || !artifact.imageUrl) return;

	try {
		const FormData = require('form-data');
		const imgRes = await axios.get(artifact.imageUrl, {
			responseType: 'arraybuffer',
			timeout: 15000,
		});

		const formData = new FormData();
		formData.append('file', Buffer.from(imgRes.data), {
			filename: 'artifact.jpg',
			contentType: 'image/jpeg',
		});

		const mlUrl = (process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000').replace('://localhost', '://127.0.0.1');
		const embRes = await axios.post(`${mlUrl}/embed`, formData, {
			headers: formData.getHeaders(),
			timeout: 30000,
		});

		const { vector, confidence } = embRes.data;

		// Save embedding
		await ArtifactEmbedding.findOneAndUpdate(
			{ artifact: artifact._id },
			{
				artifact: artifact._id,
				vector,
				confidence,
				modelVersion: 'clip-vit-l-14',
				dimensions: vector.length,
			},
			{ upsert: true, new: true },
		);

		// Also store inline for fast cosine search
		artifact.embedding = vector;
		await artifact.save();

		return true;
	} catch (err) {
		console.warn(`  ⚠️  Embedding failed for "${artifact.title}": ${err.message}`);
		return false;
	}
};

/* ── Main sync ── */
const syncMetArtifacts = async () => {
	console.log('🏛️  Met Museum Artifact Sync');
	console.log(`   Queries: ${queries.join(', ')}`);
	console.log(`   Department: ${departmentArg ? DEPARTMENT_MAP[departmentArg] || departmentArg : 'none'}`);
	console.log(`   Max per query: ${maxPerQuery}`);
	console.log(`   Embeddings: ${withEmbeddings ? 'YES' : 'NO'}\n`);

	await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/tripee');
	console.log('✅ MongoDB connected\n');

	let totalInserted = 0;
	let totalUpdated = 0;
	let totalSkipped = 0;
	let totalEmbeddings = 0;

	/* ── Department-based sync ── */
	if (departmentArg) {
		console.log(`🏛️  Fetching department ${departmentArg} (${DEPARTMENT_MAP[departmentArg] || 'unknown'})...`);
		try {
			const deptData = await fetchWithRetry(
				`${MET_BASE}/objects?departmentIds=${departmentArg}`,
			);
			const objectIDs = (deptData?.objectIDs || []).slice(0, maxPerQuery);
			console.log(`   Found ${deptData?.total || 0} results, processing ${objectIDs.length}`);

			for (const id of objectIDs) {
				try {
					const obj = await fetchWithRetry(`${MET_BASE}/objects/${id}`);
					if (!obj.primaryImage && !obj.primaryImageSmall) { totalSkipped++; continue; }
					const artifactData = transformToArtifact(obj);
					const existing = await Artifact.findOne({ metObjectId: id });
					let artifact;
					if (existing) {
						Object.assign(existing, artifactData);
						if (existing.place?.location && (!Array.isArray(existing.place.location.coordinates) || existing.place.location.coordinates.length !== 2)) {
							existing.place.location = undefined;
						}
						artifact = await existing.save();
						totalUpdated++;
					}
					else { artifact = await Artifact.create(artifactData); totalInserted++; }
					if (withEmbeddings) { const ok = await generateEmbedding(artifact); if (ok) totalEmbeddings++; }
					await new Promise(r => setTimeout(r, 200));
				} catch (err) { console.warn(`   ⚠️  Failed object ${id}: ${err.message}`); totalSkipped++; }
			}
		} catch (err) {
			console.error(`   ❌ Department fetch failed: ${err.message}`);
		}
	}

	/* ── Search-term-based sync ── */
	for (const query of queries) {
		console.log(`🔍 Searching Met API: "${query}"`);
		try {
			const searchData = await fetchWithRetry(
				`${MET_BASE}/search?q=${encodeURIComponent(query)}&hasImages=true`,
			);

			const objectIDs = (searchData?.objectIDs || []).slice(0, maxPerQuery);
			console.log(`   Found ${searchData?.total || 0} results, processing ${objectIDs.length}`);

			for (const id of objectIDs) {
				try {
					const obj = await fetchWithRetry(`${MET_BASE}/objects/${id}`);

					// Skip items without primary image
					if (!obj.primaryImage && !obj.primaryImageSmall) {
						totalSkipped++;
						continue;
					}

					const artifactData = transformToArtifact(obj);

					// Upsert by metObjectId
					const existing = await Artifact.findOne({ metObjectId: id });
					let artifact;

					if (existing) {
						Object.assign(existing, artifactData);
						if (existing.place?.location && (!Array.isArray(existing.place.location.coordinates) || existing.place.location.coordinates.length !== 2)) {
							existing.place.location = undefined;
						}
						artifact = await existing.save();
						totalUpdated++;
					} else {
						artifact = await Artifact.create(artifactData);
						totalInserted++;
					}

					// Generate embedding
					if (withEmbeddings) {
						const ok = await generateEmbedding(artifact);
						if (ok) totalEmbeddings++;
					}

					// Small delay to be respectful to Met API
					await new Promise(r => setTimeout(r, 200));
				} catch (err) {
					console.warn(`   ⚠️  Failed object ${id}: ${err.message}`);
					totalSkipped++;
				}
			}

			// Rate limit between queries
			await new Promise(r => setTimeout(r, 1000));
		} catch (err) {
			console.error(`   ❌ Search failed for "${query}": ${err.message}`);
		}
	}

	console.log('\n✅ Sync complete!');
	console.log('📊 Summary:');
	console.log(`   Inserted: ${totalInserted}`);
	console.log(`   Updated:  ${totalUpdated}`);
	console.log(`   Skipped:  ${totalSkipped}`);
	if (withEmbeddings) console.log(`   Embeddings: ${totalEmbeddings}`);
	console.log(`   Total artifacts in DB: ${await Artifact.countDocuments()}`);

	await mongoose.connection.close();
	process.exit(0);
};

syncMetArtifacts().catch(err => {
	console.error('❌ Sync error:', err);
	process.exit(1);
});
