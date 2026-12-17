// akhada-shoot-bas.mjs — screenshot the end of a Push-up Test set in /dev/akhada (ready, a push-up, "Bas!", the ending).
//   node scripts/akhada-shoot-bas.mjs <outDir> [width] [height] [extraQuery]
// AK_BASE (default http://localhost:3000) points at a running `next dev`.
import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const outDir = path.resolve(process.argv[2] ?? 'akhada-bas');
const W = Number(process.argv[3] ?? '1280');
const H = Number(process.argv[4] ?? '720');
const extra = process.argv[5] ?? '';
const base = process.env.AK_BASE ?? 'http://localhost:3000';
const chromeExe = process.env.CHROME_PATH ?? path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe');
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath: chromeExe, headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
await page.goto(`${base}/dev/akhada?x=1${extra}`, { waitUntil: 'domcontentloaded', timeout: 300000 });
const SHOTS = [
  { name: 'a-calib', sel: '[data-ak-phase="calib"]', delay: 600 },
  { name: 'b-ready', sel: '[data-ak-stage="ready"]', delay: 300 },
  { name: 'c-dand', sel: '[data-ak-stage="set"][data-ak-event^="dand:"]', delay: 150 },
  { name: 'd-bas', sel: '[data-ak-stage="bas"]', delay: 500 },
  { name: 'e-ending', sel: '[data-ak-stage="ending"]', delay: 1600 },
];
for (const s of SHOTS) {
  try {
    await page.waitForSelector(s.sel, { timeout: 180000 });
  } catch {
    console.log('missed', s.name);
    continue;
  }
  await page.waitForTimeout(s.delay);
  await page.screenshot({ path: path.join(outDir, `${s.name}.png`) });
  console.log('shot', s.name);
}
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no errors');
await browser.close();
