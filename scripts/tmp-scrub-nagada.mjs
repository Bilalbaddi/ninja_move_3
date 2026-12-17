import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const base = 'http://localhost:3111';
const chromeExe = process.env.CHROME_PATH
  ?? path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe');
const outDir = 'C:/Users/BILALB~1/AppData/Local/Temp/claude/nagada-verify';
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: fs.existsSync(chromeExe) ? chromeExe : undefined,
  headless: true,
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
});
const ctx = await browser.newContext({ viewport: { width: 390, height: 700 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.error('pageerror', e.message));

await page.goto(`${base}/dev/instruction-scene`, { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForTimeout(4500); // idle-load + body fetch

const slider = page.locator('input[type=range]');
await slider.waitFor({ state: 'visible', timeout: 15000 });

const times = process.argv.slice(2).length ? process.argv.slice(2).map(Number) : [0, 400, 1300, 2100, 3200, 6300, 6900];
for (const t of times) {
  await slider.evaluate((el, val) => {
    const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    nativeSetter.call(el, String(val));
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, t);
  await page.waitForTimeout(200);
  const box = page.locator('[data-testid="instruction-scene-box"]');
  await box.screenshot({ path: path.join(outDir, `scrub-${String(t).padStart(5, '0')}.png`) });
}

await browser.close();
console.log('wrote', times.length, 'scrub screenshots to', outDir);
