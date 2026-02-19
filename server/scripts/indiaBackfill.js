/**
 * India-focused backfill script
 *
 * 1. Fetches places for major Indian cities/tourist destinations via Overpass
 * 2. Fetches Indian art/cultural artifacts from Met Museum
 * 3. Re-enriches all existing records with broken/missing images
 *
 * Usage:  node scripts/indiaBackfill.js
 */

require('dotenv').config();
const mongoose = require('mongoose');
const Place = require('../models/Place');
const Artifact = require('../models/Artifact');
const { fetchAndPersistBySearchQuery } = require('../services/overpassService');
const { enrichFromMetForSearch } = require('../services/artifactIngestService');
const { enrichImages } = require('../services/imageEnrichmentService');

const MONGO_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/tripee';

/* ── Indian cities & tourist destinations ── */
const INDIA_PLACE_QUERIES = [
	// Major cities
	'New Delhi India',
	'Mumbai India',
	'Jaipur Rajasthan India',
	'Udaipur Rajasthan India',
	'Jodhpur Rajasthan India',
	'Agra Uttar Pradesh India',
	'Varanasi Uttar Pradesh India',
	'Kolkata India',
	'Chennai India',
	'Bengaluru India',
	'Hyderabad India',
	// Himachal Pradesh
	'Shimla Himachal Pradesh India',
	'Manali Himachal Pradesh India',
	'Dharamshala Himachal Pradesh India',
	'Kullu Himachal Pradesh India',
	// Kerala
	'Kochi Kerala India',
	'Munnar Kerala India',
	'Alleppey Kerala India',
	// Other major tourist spots
	'Goa India',
	'Rishikesh Uttarakhand India',
	'Mysore Karnataka India',
	'Hampi Karnataka India',
	'Amritsar Punjab India',
	'Darjeeling West Bengal India',
	'Leh Ladakh India',
	'Pushkar Rajasthan India',
	'Khajuraho Madhya Pradesh India',
	'Ajanta Caves Maharashtra India',
	'Ellora Caves Maharashtra India',
	'Pondicherry India',
	'Jaisalmer Rajasthan India',
	'Ranthambore Rajasthan India',
	'Ooty Tamil Nadu India',
	'Coorg Karnataka India',
];

/* ── Indian artifact search terms for Met Museum ── */
const INDIA_ARTIFACT_TERMS = [
	'Indian sculpture',
	'Indian painting',
	'Mughal art',
	'Rajasthani miniature painting',
	'Indian textile',
	'Indian bronze',
	'Hindu deity sculpture',
	'Buddhist art India',
	'Indian jewelry ancient',
	'Gandhara sculpture',
	'Chola bronze',
	'Mughal miniature',
	'Indian temple architecture',
	'Indian pottery ancient',
	'Sikh art',
	'Jain manuscript',
	'Indian ivory carving',
	'Indian metalwork',
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function backfillPlaces() {
	console.log('\n╔══════════════════════════════════════╗');
	console.log('║   INDIA PLACES BACKFILL              ║');
	console.log('╚══════════════════════════════════════╝\n');

	let totalInserted = 0;
	let totalUpdated = 0;
	let failures = 0;

	for (let i = 0; i < INDIA_PLACE_QUERIES.length; i++) {
		const query = INDIA_PLACE_QUERIES[i];
		console.log(`\n[${i + 1}/${INDIA_PLACE_QUERIES.length}] Fetching: ${query}`);
		try {
			const result = await fetchAndPersistBySearchQuery(query, 25000);
			const { inserted, updated } = result.stats || {};
			totalInserted += inserted || 0;
			totalUpdated += updated || 0;
			console.log(`  → inserted=${inserted || 0}, updated=${updated || 0}, total_places=${result.places?.length || 0}`);
		} catch (err) {
			failures++;
			console.error(`  ✗ FAILED: ${err.message}`);
		}
		// Respect Nominatim + Overpass rate limits
		await sleep(1500);
	}

	console.log(`\n── Places summary ──`);
	console.log(`  Inserted: ${totalInserted}`);
	console.log(`  Updated:  ${totalUpdated}`);
	console.log(`  Failures: ${failures}`);
	return { totalInserted, totalUpdated, failures };
}

async function backfillArtifacts() {
	console.log('\n╔══════════════════════════════════════╗');
	console.log('║   INDIA ARTIFACTS BACKFILL           ║');
	console.log('╚══════════════════════════════════════╝\n');

	let totalFetched = 0;
	let failures = 0;

	for (let i = 0; i < INDIA_ARTIFACT_TERMS.length; i++) {
		const term = INDIA_ARTIFACT_TERMS[i];
		console.log(`\n[${i + 1}/${INDIA_ARTIFACT_TERMS.length}] Fetching: ${term}`);
		try {
			const fetched = await enrichFromMetForSearch(term, 30);
			totalFetched += fetched;
			console.log(`  → fetched=${fetched}`);
		} catch (err) {
			failures++;
			console.error(`  ✗ FAILED: ${err.message}`);
		}
		// Met API rate limit – bigger delay between searches
		await sleep(2000);
	}

	console.log(`\n── Artifacts summary ──`);
	console.log(`  Fetched: ${totalFetched}`);
	console.log(`  Failures: ${failures}`);
	return { totalFetched, failures };
}

async function fixBrokenImages() {
	console.log('\n╔══════════════════════════════════════╗');
	console.log('║   FIX BROKEN / MISSING IMAGES        ║');
	console.log('╚══════════════════════════════════════╝\n');

	// 1. Places with missing imageUrl
	const placesNoImage = await Place.find({
		$or: [
			{ imageUrl: { $exists: false } },
			{ imageUrl: null },
			{ imageUrl: '' },
		],
		status: 'active',
	}).limit(300).lean();
	console.log(`Places missing imageUrl: ${placesNoImage.length}`);

	if (placesNoImage.length > 0) {
		// Process in batches of 20
		for (let i = 0; i < placesNoImage.length; i += 20) {
			const batch = placesNoImage.slice(i, i + 20);
			// Attach Mongoose model constructor for persistence
			batch.forEach((p) => { p.constructor = Place; });
			await enrichImages(batch, 'place', { persistToDb: true });

			const enriched = batch.filter((p) => p.imageUrl).length;
			console.log(`  Places batch ${Math.floor(i / 20) + 1}: enriched ${enriched}/${batch.length}`);

			// Persist resolved URLs explicitly
			for (const p of batch) {
				if (p.imageUrl && p._id) {
					await Place.updateOne({ _id: p._id }, { $set: { imageUrl: p.imageUrl } });
				}
			}
			await sleep(500);
		}
	}

	// 2. Artifacts with missing imageUrl
	const artifactsNoImage = await Artifact.find({
		$or: [
			{ imageUrl: { $exists: false } },
			{ imageUrl: null },
			{ imageUrl: '' },
		],
		status: 'published',
	}).limit(200).lean();
	console.log(`\nArtifacts missing imageUrl: ${artifactsNoImage.length}`);

	if (artifactsNoImage.length > 0) {
		for (let i = 0; i < artifactsNoImage.length; i += 20) {
			const batch = artifactsNoImage.slice(i, i + 20);
			batch.forEach((a) => { a.constructor = Artifact; });
			await enrichImages(batch, 'artifact', { persistToDb: true });

			const enriched = batch.filter((a) => a.imageUrl).length;
			console.log(`  Artifacts batch ${Math.floor(i / 20) + 1}: enriched ${enriched}/${batch.length}`);

			for (const a of batch) {
				if (a.imageUrl && a._id) {
					await Artifact.updateOne({ _id: a._id }, { $set: { imageUrl: a.imageUrl } });
				}
			}
			await sleep(500);
		}
	}

	// 3. Count final totals
	const placesTotal = await Place.countDocuments({ status: 'active' });
	const artifactsTotal = await Artifact.countDocuments({ status: 'published' });
	const placesWithImg = await Place.countDocuments({ status: 'active', imageUrl: { $exists: true, $ne: null, $ne: '' } });
	const artifactsWithImg = await Artifact.countDocuments({ status: 'published', imageUrl: { $exists: true, $ne: null, $ne: '' } });

	console.log(`\n── Image fix summary ──`);
	console.log(`  Places:    ${placesWithImg}/${placesTotal} have images`);
	console.log(`  Artifacts: ${artifactsWithImg}/${artifactsTotal} have images`);
}

async function main() {
	console.log('Connecting to MongoDB...');
	await mongoose.connect(MONGO_URI, { maxPoolSize: 10, serverSelectionTimeoutMS: 10000 });
	console.log('Connected ✅\n');

	const beforePlaces = await Place.countDocuments({ status: 'active' });
	const beforeArtifacts = await Artifact.countDocuments({ status: 'published' });
	console.log(`Before: places=${beforePlaces}, artifacts=${beforeArtifacts}`);

	// Phase 1: Places
	await backfillPlaces();

	// Phase 2: Artifacts
	await backfillArtifacts();

	// Phase 3: Fix images
	await fixBrokenImages();

	const afterPlaces = await Place.countDocuments({ status: 'active' });
	const afterArtifacts = await Artifact.countDocuments({ status: 'published' });
	console.log(`\n════════════════════════════════════════`);
	console.log(`  FINAL: places=${afterPlaces} (was ${beforePlaces}), artifacts=${afterArtifacts} (was ${beforeArtifacts})`);
	console.log(`════════════════════════════════════════\n`);

	await mongoose.disconnect();
	console.log('Done. Disconnected from MongoDB.');
	process.exit(0);
}

main().catch((err) => {
	console.error('Fatal error:', err);
	process.exit(1);
});
