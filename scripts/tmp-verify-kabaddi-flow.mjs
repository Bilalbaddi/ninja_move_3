// tmp-verify-kabaddi-flow.mjs — drive the real product flow to the Kabaddi
// Raiders' "How it Works" screen and confirm the 3D scene (not the 2D
// fallback) renders there.
//
//   node scripts/tmp-verify-kabaddi-flow.mjs [--base http://localhost:3111]

import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const args = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const base = flag('--base', 'http://localhost:3111');

const chromeExe = process.env.CHROME_PATH
  ?? path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe');
const outDir = path.resolve('Claude outputs/kabaddi-how-it-works-check');
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: fs.existsSync(chromeExe) ? chromeExe : undefined,
  headless: true,
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
});
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const consoleErrors = [];
page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + e.message));

await page.goto(`${base}/app/games/kabaddi-raiders-haryana`, { waitUntil: 'networkidle', timeout: 60000 });

await page.evaluate(() => {
  localStorage.setItem('kriya-demographics', JSON.stringify({
    state: { demographics: { age: 30, gender: 'female', capturedAt: new Date().toISOString(), claimed: false } },
    version: 1,
  }));
  localStorage.setItem('isotropy-pain-gate-v2', JSON.stringify({
    regions: [], severity: 'none', at: new Date().toISOString(),
  }));
});
await page.reload({ waitUntil: 'networkidle' });
await page.screenshot({ path: path.join(outDir, 'flow-00-poster.png') });

const cta = page.locator('button').filter({ hasText: /raid|start|begin|enter/i }).first();
await cta.waitFor({ state: 'visible', timeout: 15000 }).catch(() => {});
if (await cta.count()) await cta.click();

await page.waitForTimeout(6000);
await page.screenshot({ path: path.join(outDir, 'flow-01-instructions.png') });

const hasCanvas = await page.evaluate(() => !!document.querySelector('canvas'));
const cardText = await page.evaluate(() => document.body.innerText.slice(0, 500));
console.log('canvas present on real instructions screen:', hasCanvas);
console.log('visible text sample:', JSON.stringify(cardText));
console.log('console errors:', JSON.stringify(consoleErrors, null, 2));

await browser.close();
console.log('wrote screenshots to', outDir);
