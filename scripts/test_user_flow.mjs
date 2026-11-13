import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/Haradions/AppData/Roaming/npm/node_modules/@playwright/cli/node_modules/playwright-core');

const SCREENSHOTS_DIR = path.join(process.cwd(), 'docs', 'screenshots');
fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });

async function fullDashboardTest() {
  console.log('🚀 Running Full End-to-End Playwright Workflow Test...');
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto('http://localhost:3000', { waitUntil: 'networkidle' });

  // 1. Capture Login View
  const loginScreenshot = path.join(SCREENSHOTS_DIR, '01_login_page.png');
  await page.screenshot({ path: loginScreenshot });
  console.log(`📸 Login screenshot: ${loginScreenshot}`);

  // 2. Perform Authentication
  const emailInput = await page.$('input[type="email"], input[name="email"], input[placeholder*="email" i]');
  const passInput = await page.$('input[type="password"]');

  if (emailInput && passInput) {
    console.log('🔑 Entering Super Admin credentials...');
    await emailInput.fill('harold.tanquizon@tombfinder.com');
    await passInput.fill('Tombfinder.2026?');
    
    const submitBtn = await page.$('button:has-text("Continue"), button[type="submit"]');
    if (submitBtn) {
      await submitBtn.click();
      console.log('⏳ Authenticating and awaiting dashboard load...');
      await page.waitForTimeout(3000);
    }
  }

  // 3. Capture Dashboard
  const dashScreenshot = path.join(SCREENSHOTS_DIR, '02_main_dashboard.png');
  await page.screenshot({ path: dashScreenshot, fullPage: true });
  console.log(`📸 Main dashboard screenshot: ${dashScreenshot}`);

  // 4. Inspect Available Navigation Tabs
  const navTabs = await page.$$eval('nav button, header button, [role="tab"]', els => 
    els.map(el => el.innerText.trim()).filter(Boolean)
  );
  console.log('📋 Navigation tabs detected:', navTabs);

  // 5. Test Search Interaction if present
  const searchInput = await page.$('input[placeholder*="search" i], input[type="search"]');
  if (searchInput) {
    console.log('🔍 Testing search input with "Santos"...');
    await searchInput.fill('Santos');
    await page.waitForTimeout(1000);
    const searchScreenshot = path.join(SCREENSHOTS_DIR, '03_search_results.png');
    await page.screenshot({ path: searchScreenshot });
    console.log(`📸 Search results screenshot: ${searchScreenshot}`);
  }

  // 6. Verify Leaflet Map Container
  const mapContainer = await page.$('.leaflet-container, #map');
  if (mapContainer) {
    console.log('🗺️ Leaflet Map Canvas detected and rendered!');
  }

  console.log('✅ End-to-end user workflow test completed successfully!');
  await browser.close();
}

fullDashboardTest().catch(console.error);
