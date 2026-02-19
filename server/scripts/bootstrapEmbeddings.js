/**
 * bootstrapEmbeddings.js — Generate embeddings for all artifacts with imageUrl
 *
 * Usage:
 *   node scripts/bootstrapEmbeddings.js              # process all
 *   node scripts/bootstrapEmbeddings.js --limit 50   # process max 50
 *   node scripts/bootstrapEmbeddings.js --force       # re-generate even if exists
 *
 * Requires the ML service to be running on ML_SERVICE_URL.
 */

require('dotenv').config();
const mongoose = require('mongoose');
const axios = require('axios');
const FormData = require('form-data');
const Artifact = require('../models/Artifact');
const ArtifactEmbedding = require('../models/ArtifactEmbedding');

const args = process.argv.slice(2);
const maxItems = args.includes('--limit') ? parseInt(args[args.indexOf('--limit') + 1]) : 0;
const force = args.includes('--force');

const ML_URL = (process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000').replace('://localhost', '://127.0.0.1');

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const bootstrap = async () => {
	console.log('🧠 Embedding Bootstrap');
	console.log(`   ML Service: ${ML_URL}`);
	console.log(`   Force re-generate: ${force}\n`);

	await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/tripee');
	console.log('✅ MongoDB connected');

	// Check ML service health
	try {
		const health = await axios.get(`${ML_URL}/health`, { timeout: 5000 });
		console.log(`✅ ML service: ${health.data.status}\n`);
	} catch {
		console.error('❌ ML service unreachable at', ML_URL);
		process.exit(1);
	}

	// Find artifacts that need embeddings
	const query = { imageUrl: { $exists: true, $ne: '' } };
	if (!force) {
		query.$or = [
			{ embedding: { $exists: false } },
			{ embedding: { $size: 0 } },
			{ embedding: null },
		];
	}

	let artifacts = await Artifact.find(query).lean();
	if (maxItems > 0) artifacts = artifacts.slice(0, maxItems);

	console.log(`📦 Processing ${artifacts.length} artifacts...\n`);

	let success = 0;
	let failed = 0;

	for (let i = 0; i < artifacts.length; i++) {
		const a = artifacts[i];
		try {
			process.stdout.write(`[${i + 1}/${artifacts.length}] ${a.title.substring(0, 50)}... `);

			// Download image
			const imgRes = await axios.get(a.imageUrl, {
				responseType: 'arraybuffer',
				timeout: 15000,
			});

			// Send to ML service
			const formData = new FormData();
			formData.append('file', Buffer.from(imgRes.data), {
				filename: 'artifact.jpg',
				contentType: 'image/jpeg',
			});

			const embRes = await axios.post(`${ML_URL}/embed`, formData, {
				headers: formData.getHeaders(),
				timeout: 30000,
			});

			const { vector, confidence } = embRes.data;

			// Save to ArtifactEmbedding collection
			await ArtifactEmbedding.findOneAndUpdate(
				{ artifact: a._id },
				{
					artifact: a._id,
					vector,
					confidence,
					modelVersion: 'clip-vit-l-14',
					dimensions: vector.length,
				},
				{ upsert: true, new: true },
			);

			// Also store inline on the artifact for fast cosine search
			await Artifact.findByIdAndUpdate(a._id, { embedding: vector });

			success++;
			console.log(`✅ (${vector.length}d, conf: ${confidence?.toFixed(2)})`);

			// Rate limit
			await sleep(300);
		} catch (err) {
			failed++;
			console.log(`❌ ${err.message}`);
		}
	}

	console.log('\n✅ Bootstrap complete!');
	console.log('📊 Summary:');
	console.log(`   Success: ${success}`);
	console.log(`   Failed:  ${failed}`);
	console.log(`   Total embeddings: ${await ArtifactEmbedding.countDocuments()}`);

	await mongoose.connection.close();
	process.exit(0);
};

bootstrap().catch(err => {
	console.error('❌ Bootstrap error:', err);
	process.exit(1);
});
