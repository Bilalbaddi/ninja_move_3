/**
 * verify-nagada-loop.mjs — confirm the LIVE production loop actually moves,
 * by taking several screenshots a couple of seconds apart while staying on
 * the instructions screen (never letting the deck auto-advance to camera
 * permission).
 */
import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const base = 'http://localhost:3000';
const chromeExe = process.env.CHROME_PATH
  ?? path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe');
const outDir = path.resolve('C:/Users/BILALB~1/AppData/Local/Temp/claude/nagada-verify-loop');
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: fs.existsSync(chromeExe) ? chromeExe : undefined,
  headless: true,
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
});
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.error('pageerror', e.message));

await page.goto(`${base}/app/games/nagada-duel`, { waitUntil: 'networkidle', timeout: 60000 });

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

const cta = page.getByRole('button', { name: /enter the duel/i });
await cta.waitFor({ state: 'visible', timeout: 15000 });
await cta.click();

// Let the idle-loaded 3D stage fetch the body and fade in.
await page.waitForTimeout(5000);

// Immediately pause the deck (hold gesture equivalent) isn't easy to simulate;
// instead just shoot fast, before the deck's own auto-advance can move us to
// a different card, and rely on the loop (9.4s) to have visibly moved between
// shots regardless of which card is showing.
for (let i = 0; i < 4; i += 1) {
  await page.screenshot({ path: path.join(outDir, `frame-${i}.png`) });
  console.log('shot frame', i, 'at', Date.now());
  await page.waitForTimeout(1800);
}

await browser.close();
console.log('wrote screenshots to', outDir);
