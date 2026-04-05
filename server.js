require('dotenv').config();
const express = require('express');
const fs = require('fs');
const path = require('path');
const cron = require('node-cron');
const { scrapeCalls } = require('./scraper');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const CALLS_PATH = path.join(DATA_DIR, 'calls.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

// API: get current calls
app.get('/api/calls', (req, res) => {
  try {
    if (fs.existsSync(CALLS_PATH)) {
      const data = JSON.parse(fs.readFileSync(CALLS_PATH, 'utf-8'));
      res.json(data);
    } else {
      res.json({ lastUpdated: null, calls: [] });
    }
  } catch {
    res.json({ lastUpdated: null, calls: [] });
  }
});

// API: get config (maps API key)
app.get('/api/config', (req, res) => {
  res.json({ apiKey: process.env.GOOGLE_MAPS_API_KEY });
});

// Scrape pipeline (no geocoding — that happens client-side now)
async function refreshCalls() {
  console.log(`[${new Date().toISOString()}] Refreshing calls...`);
  try {
    const calls = await scrapeCalls();
    const output = {
      lastUpdated: new Date().toISOString(),
      calls,
    };
    fs.writeFileSync(CALLS_PATH, JSON.stringify(output, null, 2));
    console.log(`Saved ${calls.length} calls to data/calls.json`);
  } catch (err) {
    console.error('Refresh pipeline error:', err.message);
  }
}

// Schedule: every 30 minutes
cron.schedule('*/30 * * * *', refreshCalls);

// Run immediately on startup
refreshCalls();

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
