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
const limitKeyValueArg = args.find((arg) => arg.startsWith('--limit='));
const bareNumericArg = args.find((arg) => /^\d+$/.test(arg));
const maxItems = args.includes('--limit')
	? parseInt(args[args.indexOf('--limit') + 1], 10)
	: limitKeyValueArg
		? parseInt(limitKeyValueArg.split('=')[1], 10)
		: bareNumericArg
			? parseInt(bareNumericArg, 10)
			: 0;
const force = args.includes('--force');

const ML_URL = (process.env.ML_SERVICE_URL || 'https://USERNAME-tripee-ml.hf.space').replace(/\/+$/, '');
const REQUEST_DELAY_MS = Number(process.env.EMBEDDING_BOOTSTRAP_DELAY_MS || 1200);
const MAX_DOWNLOAD_RETRIES = Number(process.env.EMBEDDING_BOOTSTRAP_DOWNLOAD_RETRIES || 3);

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const IMAGE_HEADERS = {
	'User-Agent':
		'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
	Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
	'Accept-Language': 'en-US,en;q=0.9',
};

const describeAxiosError = (error, stage) => {
	if (!error?.response) return `${stage} failed: ${error.message}`;

	const status = error.response.status;
	const statusText = error.response.statusText || 'Unknown';
	const source = stage === 'download' ? 'Image source' : 'ML service';
	return `${source} returned ${status} ${statusText}`;
};

const getRetryDelayMs = (error, attempt) => {
	const retryAfterRaw = error?.response?.headers?.['retry-after'];
	const retryAfterSeconds = Number.parseInt(retryAfterRaw, 10);
	if (Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0) {
		return retryAfterSeconds * 1000;
	}

	return Math.min(12000, 1500 * Math.pow(2, attempt));
};

const downloadImageWithRetry = async (url) => {
	let lastError;

	for (let attempt = 0; attempt <= MAX_DOWNLOAD_RETRIES; attempt++) {
		try {
			return await axios.get(url, {
				responseType: 'arraybuffer',
				timeout: 15000,
				headers: IMAGE_HEADERS,
			});
		} catch (error) {
			lastError = error;
			if (error?.response?.status !== 429 || attempt === MAX_DOWNLOAD_RETRIES) {
				throw error;
			}

			const retryDelay = getRetryDelayMs(error, attempt);
			await sleep(retryDelay);
		}
	}

	throw lastError;
};

const ensureArtifactEmbeddingIndexes = async () => {
	const collection = ArtifactEmbedding.collection;
	const indexes = await collection.indexes();
	const artifactImageIndex = indexes.find((idx) => idx.name === 'artifactImage_1');

	if (artifactImageIndex?.unique && !artifactImageIndex?.sparse && !artifactImageIndex?.partialFilterExpression) {
		console.log('ℹ️  Updating ArtifactEmbedding index artifactImage_1 to sparse unique');
		await collection.dropIndex('artifactImage_1');
		await collection.createIndex({ artifactImage: 1 }, { unique: true, sparse: true, name: 'artifactImage_1' });
	}
};

const bootstrap = async () => {
	console.log('🧠 Embedding Bootstrap');
	console.log(`   ML Service: ${ML_URL}`);
	console.log(`   Force re-generate: ${force}\n`);
	console.log(`   Delay between artifacts: ${REQUEST_DELAY_MS}ms`);
	console.log(`   Download retries on 429: ${MAX_DOWNLOAD_RETRIES}\n`);

	await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/tripee');
	console.log('✅ MongoDB connected');
	await ensureArtifactEmbeddingIndexes();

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
		let currentStage = 'download';
		try {
			process.stdout.write(`[${i + 1}/${artifacts.length}] ${a.title.substring(0, 50)}... `);

			// Download image
			const imgRes = await downloadImageWithRetry(a.imageUrl);

			// Send to ML service
			const formData = new FormData();
			formData.append('file', Buffer.from(imgRes.data), {
				filename: 'artifact.jpg',
				contentType: 'image/jpeg',
			});

			currentStage = 'embed';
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
			await sleep(REQUEST_DELAY_MS);
		} catch (err) {
			failed++;
			if (err?.response?.status === 403) {
				console.log(`❌ ${describeAxiosError(err, currentStage)}. URL: ${a.imageUrl}`);
			} else {
				console.log(`❌ ${describeAxiosError(err, currentStage)}`);
			}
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
