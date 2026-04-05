const fs = require('fs');
const path = require('path');

const CACHE_PATH = path.join(__dirname, 'data', 'geocache.json');
let cache = {};

function loadCache() {
  try {
    if (fs.existsSync(CACHE_PATH)) {
      cache = JSON.parse(fs.readFileSync(CACHE_PATH, 'utf-8'));
    }
  } catch {
    cache = {};
  }
}

function saveCache() {
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2));
}

function cleanAddress(raw) {
  let addr = raw.trim();

  // Remove "BLOCK & " pattern
  addr = addr.replace(/\bBLOCK\s*&\s*/i, '');

  // Replace "/" with "&" for intersections
  addr = addr.replace(/\s*\/\s*/g, ' & ');

  // Remove "EXPY" suffix
  addr = addr.replace(/\bEXPY\b/gi, '').replace(/\s{2,}/g, ' ').trim();

  // Convert to title case
  addr = addr
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
    // Keep directional abbreviations uppercase
    .replace(/\b(Nw|Ne|Sw|Se|Sr|St|N|S|E|W)\b/g, (m) => m.toUpperCase());

  return `${addr}, Miami-Dade County, FL`;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function geocodeAddress(rawAddress, apiKey) {
  const cleaned = cleanAddress(rawAddress);

  if (cache[cleaned]) {
    return cache[cleaned];
  }

  const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(cleaned)}&key=${apiKey}`;

  try {
    const res = await fetch(url);
    const data = await res.json();

    if (data.results && data.results.length > 0) {
      const { lat, lng } = data.results[0].geometry.location;
      cache[cleaned] = { lat, lng };
      saveCache();
      return { lat, lng };
    }

    console.warn(`No geocode results for: ${cleaned}`);
    // Cache null so we don't retry
    cache[cleaned] = null;
    saveCache();
    return null;
  } catch (err) {
    console.error(`Geocoding error for "${cleaned}":`, err.message);
    return null;
  }
}

async function geocodeAll(calls, apiKey) {
  loadCache();
  const results = [];

  for (const call of calls) {
    const coords = await geocodeAddress(call.address, apiKey);
    if (coords) {
      results.push({ ...call, lat: coords.lat, lng: coords.lng });
    } else {
      results.push({ ...call, lat: null, lng: null });
    }
    // Rate limit: 200ms between uncached requests
    if (!cache[cleanAddress(call.address)]) {
      await sleep(200);
    }
  }

  return results;
}

// Allow running standalone for testing
if (require.main === module) {
  const testAddresses = [
    '400 BLOCK & S ROYAL POINCIANA BLVD',
    'SR 874 EXPY / SW 56TH ST',
    '9900 BLOCK & NW 49TH TER',
  ];
  console.log('Address cleaning test:');
  for (const addr of testAddresses) {
    console.log(`  ${addr} → ${cleanAddress(addr)}`);
  }
}

module.exports = { geocodeAll, cleanAddress, loadCache };
