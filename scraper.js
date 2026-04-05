const puppeteer = require('puppeteer');

async function scrapeCalls() {
  const browser = await puppeteer.launch({ headless: 'new' });
  const page = await browser.newPage();

  await page.goto('https://www.miamidade.gov/firecalls/calls.html', {
    waitUntil: 'networkidle2',
    timeout: 30000,
  });

  // Wait for the jQuery transformation to render tables
  await page.waitForSelector('table', { timeout: 15000 });

  const calls = await page.evaluate(() => {
    const results = [];
    const tables = document.querySelectorAll('table');

    for (const table of tables) {
      const rows = table.querySelectorAll('tr');
      for (let i = 1; i < rows.length; i++) {
        const cells = rows[i].querySelectorAll('td');
        if (cells.length >= 5) {
          const rcvd = cells[0].textContent.trim();
          const fc = cells[1].textContent.trim();
          const incType = cells[2].textContent.trim();
          const address = cells[3].textContent.trim();
          const units = cells[4].textContent.trim();

          if (address && incType) {
            results.push({ rcvd, fc, incType, address, units });
          }
        }
      }
    }

    return results;
  });

  await browser.close();
  console.log(`Scraped ${calls.length} calls`);
  return calls;
}

// Allow running standalone for testing
if (require.main === module) {
  scrapeCalls()
    .then((calls) => console.log(JSON.stringify(calls, null, 2)))
    .catch((err) => console.error('Scraper error:', err));
}

module.exports = { scrapeCalls };
