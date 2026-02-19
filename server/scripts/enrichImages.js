/**
 * enrichImages.js - Enrich places with images from Wikipedia/Wikidata
 *
 * Fills in missing imageUrl for places by querying:
 * 1. Wikipedia REST API (page images by title)
 * 2. Wikidata API (if wikidataId exists, get image from P18 claim)
 *
 * Usage: node scripts/enrichImages.js [--dry-run] [--limit 100]
 */

require('dotenv').config();
const mongoose = require('mongoose');
const Place = require('../models/Place');

const DRY_RUN = process.argv.includes('--dry-run');
const LIMIT_FLAG = process.argv.indexOf('--limit');
const LIMIT = LIMIT_FLAG !== -1 ? parseInt(process.argv[LIMIT_FLAG + 1], 10) || 200 : 200;

const BATCH_SIZE = 10;
const DELAY_MS = 500; // rate-limit delay between batches

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Try to get a Wikipedia image URL for a place name.
 * Uses the Wikipedia REST API to find the page and its main image.
 */
async function getWikipediaImage(name, country) {
  const queries = [
    `${name} ${country || ''}`.trim(),
    name,
  ];

  for (const q of queries) {
    try {
      // Step 1: Search for the page
      const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&srlimit=1&format=json`;
      const searchRes = await fetch(searchUrl);
      const searchData = await searchRes.json();
      const page = searchData?.query?.search?.[0];
      if (!page) continue;

      // Step 2: Get page images
      const pageUrl = `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(page.title)}&prop=pageimages&pithumbsize=800&format=json`;
      const pageRes = await fetch(pageUrl);
      const pageData = await pageRes.json();
      const pages = pageData?.query?.pages || {};
      const firstPage = Object.values(pages)[0];

      if (firstPage?.thumbnail?.source) {
        return firstPage.thumbnail.source;
      }
    } catch (err) {
      // Skip this query variant
    }
  }

  return null;
}

/**
 * Try to get an image from Wikidata using the P18 (image) property.
 */
async function getWikidataImage(wikidataId) {
  if (!wikidataId) return null;

  try {
    const url = `https://www.wikidata.org/w/api.php?action=wbgetclaims&entity=${wikidataId}&property=P18&format=json`;
    const res = await fetch(url);
    const data = await res.json();

    const claims = data?.claims?.P18;
    if (!claims || claims.length === 0) return null;

    const filename = claims[0]?.mainsnak?.datavalue?.value;
    if (!filename) return null;

    // Convert filename to Wikimedia Commons URL
    const encodedName = encodeURIComponent(filename.replace(/ /g, '_'));
    // Use Special:FilePath for auto-redirect to the actual file
    return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodedName}?width=800`;
  } catch (err) {
    return null;
  }
}

/**
 * Try Unsplash source as a last-resort fallback using the place name
 */
function getUnsplashFallback(name, city) {
  const q = (city || name || 'travel landmark').replace(/\s+/g, ' ').trim();
  return `https://source.unsplash.com/800x600/?${encodeURIComponent(q + ' landmark')}`;
}

async function run() {
  console.log('🔗 Connecting to MongoDB...');
  await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/tripee');
  console.log('✅ Connected\n');

  // Find places without images
  const query = {
    $or: [
      { imageUrl: { $exists: false } },
      { imageUrl: null },
      { imageUrl: '' },
    ],
  };

  const totalMissing = await Place.countDocuments(query);
  const totalPlaces = await Place.countDocuments();
  console.log(`📊 ${totalMissing} / ${totalPlaces} places are missing images`);
  console.log(`🔍 Processing up to ${LIMIT} places${DRY_RUN ? ' (DRY RUN)' : ''}\n`);

  const places = await Place.find(query)
    .select('name city country wikidataId imageUrl images')
    .limit(LIMIT)
    .lean();

  let updated = 0;
  let failed = 0;
  let skipped = 0;

  for (let i = 0; i < places.length; i += BATCH_SIZE) {
    const batch = places.slice(i, i + BATCH_SIZE);

    const results = await Promise.allSettled(
      batch.map(async (place) => {
        let imageUrl = null;

        // Priority 1: Wikidata (if we have an ID)
        if (place.wikidataId) {
          imageUrl = await getWikidataImage(place.wikidataId);
          if (imageUrl) return { place, imageUrl, source: 'wikidata' };
        }

        // Priority 2: Wikipedia search
        imageUrl = await getWikipediaImage(place.name, place.country);
        if (imageUrl) return { place, imageUrl, source: 'wikipedia' };

        // Priority 3: Unsplash fallback
        imageUrl = getUnsplashFallback(place.name, place.city);
        return { place, imageUrl, source: 'unsplash-fallback' };
      })
    );

    for (const result of results) {
      if (result.status === 'rejected') {
        failed++;
        continue;
      }

      const { place, imageUrl, source } = result.value;

      if (!imageUrl) {
        failed++;
        continue;
      }

      const icon = source === 'wikidata' ? '🔵' : source === 'wikipedia' ? '📗' : '🖼️';
      console.log(`${icon} [${source}] ${place.name} (${place.city || place.country || '?'}) → ${imageUrl.substring(0, 80)}...`);

      if (!DRY_RUN) {
        try {
          await Place.updateOne(
            { _id: place._id },
            {
              $set: { imageUrl },
              $addToSet: { images: imageUrl },
            }
          );
          updated++;
        } catch (err) {
          console.error(`  ❌ Failed to update ${place.name}:`, err.message);
          failed++;
        }
      } else {
        updated++;
      }
    }

    // Rate limit
    if (i + BATCH_SIZE < places.length) {
      await sleep(DELAY_MS);
    }

    // Progress
    const progress = Math.min(i + BATCH_SIZE, places.length);
    console.log(`  📈 Progress: ${progress}/${places.length}\n`);
  }

  console.log('\n' + '='.repeat(50));
  console.log(`✅ Done!${DRY_RUN ? ' (DRY RUN — no changes saved)' : ''}`);
  console.log(`   Updated: ${updated}`);
  console.log(`   Failed:  ${failed}`);
  console.log(`   Skipped: ${skipped}`);
  console.log('='.repeat(50));

  await mongoose.disconnect();
  process.exit(0);
}

run().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
