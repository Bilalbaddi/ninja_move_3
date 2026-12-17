// stapu-shoot.mjs — screenshot the Stapu dev preview (/dev/stapu) at times
// counted from the scripted demo's start, or any other path once.
//   node scripts/stapu-shoot.mjs <level|path> <outDir> <ms,ms,...> [width] [height] [base]
//   e.g. node scripts/stapu-shoot.mjs 3 "Claude outputs/stapu-check/level-3" 2000,6000 390 844
//        node scripts/stapu-shoot.mjs /app/games/stapu-champion-l3 "Claude outputs/stapu-check/level-3" 0
import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const target = process.argv[2] ?? '3';
const outDir = path.resolve(process.argv[3] ?? 'Claude outputs/stapu-check');
const times = (process.argv[4] ?? '2000').split(',').map(Number);
const width = Number(process.argv[5] ?? 390);
const height = Number(process.argv[6] ?? 844);
const base = process.argv[7] ?? 'http://localhost:3000';
const chromeExe = process.env.CHROME_PATH
  ?? path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe');
fs.mkdirSync(outDir, { recursive: true });

const isPath = target.startsWith('/');
const url = isPath ? `${base}${target}` : `${base}/dev/stapu?level=${target}`;
const tag = isPath ? target.replace(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '') : `level${target}`;
const orient = width > height ? 'landscape' : 'portrait';

const browser = await chromium.launch({
  executablePath: fs.existsSync(chromeExe) ? chromeExe : undefined,
  headless: true,
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
});
const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

await page.goto(url, { waitUntil: 'networkidle', timeout: 240000 });
// The preview's demo clock starts when its effect mounts; wait for the canvas.
await page.waitForSelector('canvas', { timeout: 60000 }).catch(() => {});
const t0 = Date.now();
for (const t of times) {
  const wait = t - (Date.now() - t0);
  if (wait > 0) await page.waitForTimeout(wait);
  const file = path.join(outDir, `${tag}-${orient}-${String(t).padStart(6, '0')}.png`);
  await page.screenshot({ path: file });
  console.log(file);
}
if (errors.length) console.log('errors:\n' + errors.join('\n'));
await browser.close();
