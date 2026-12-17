// ghat-shoot-height.mjs — screenshot the in-game height card of /dev/ghats (`?askHeight=1`).
//   node scripts/ghat-shoot-height.mjs <out.png> [width] [height]
import { chromium } from 'playwright-core';
import * as path from 'node:path';
import * as os from 'node:os';
const out = process.argv[2] ?? 'height.png';
const W = Number(process.argv[3] ?? '1440');
const H = Number(process.argv[4] ?? '810');
const exe = process.env.CHROME_PATH ?? path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe');
const browser = await chromium.launch({ executablePath: exe, headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 })).newPage();
await page.goto(`${process.env.GHAT_BASE ?? 'http://localhost:3111'}/dev/ghats?askHeight=1`, { waitUntil: 'domcontentloaded', timeout: 300000 });
await page.waitForSelector('#ghat-height-title', { timeout: 300000 });
await page.waitForTimeout(1200);
await page.screenshot({ path: out });
await page.getByRole('button', { name: 'That is my height' }).click();
await page.waitForSelector('[data-ghat-phase="calib"]', { timeout: 60000 });
await page.waitForTimeout(1600);
await page.screenshot({ path: out.replace(/\.png$/, '-after.png') });
console.log('ok');
await browser.close();
