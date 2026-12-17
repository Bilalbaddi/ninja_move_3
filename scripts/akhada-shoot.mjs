// akhada-shoot.mjs — screenshot /dev/akhada (Push-up Test) at named moments of the scripted demo.
//   node scripts/akhada-shoot.mjs <outDir> [width] [height] [extraQuery]
// AK_BASE (default http://localhost:3000) points at a running `next dev`.
// AK_ONLY=06-set-first,12-ending limits the shots.
import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const SHOTS = [
  { name: '01-calib', phase: 'calib', delay: 600 },
  { name: '02-intro', stage: 'intro', delay: 1600 },
  { name: '03-show', stage: 'show', delay: 2000 },
  { name: '04-ready', stage: 'ready', delay: 300 },
  { name: '05-count', stage: 'count', delay: 700 },
  { name: '06-set-first', stage: 'set', dands: '1', event: 'dand', delay: 120 },
  { name: '07-set-down', stage: 'set', dands: '2', delay: 1250 },
  { name: '08-set-five', stage: 'set', dands: '5', event: 'dand', delay: 200 },
  { name: '09-set-late', stage: 'set', dands: '6', delay: 1100 },
  { name: '10-rest', stage: 'set', rest: 'on', delay: 1600 },
  { name: '11-bas', stage: 'bas', delay: 700 },
  { name: '12-ending', stage: 'ending', delay: 1800 },
  { name: '13-report', result: true, delay: 1200 },
];

const outDir = path.resolve(process.argv[2] ?? 'akhada-shots');
const W = Number(process.argv[3] ?? '1280');
const H = Number(process.argv[4] ?? '720');
const extra = process.argv[5] ?? '';
const base = process.env.AK_BASE ?? 'http://localhost:3000';
const only = process.env.AK_ONLY ? process.env.AK_ONLY.split(',') : null;
const chromeExe = process.env.CHROME_PATH ?? path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe');
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath: chromeExe, headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: Number(process.env.AK_DPR ?? 1) });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(`${m.type()}: ${m.text()}`); });
page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });

await page.goto(`${base}/dev/akhada?x=1${extra}`, { waitUntil: 'domcontentloaded', timeout: 300000 });
await page.waitForSelector('[data-ak-demo]', { timeout: 300000 });

for (const s of SHOTS) {
  const sel = s.result
    ? '[data-ak-result]'
    : '[data-ak-demo]' + (s.phase ? `[data-ak-phase="${s.phase}"]` : '') + (s.stage ? `[data-ak-stage="${s.stage}"]` : '')
      + (s.dands ? `[data-ak-dands="${s.dands}"]` : '') + (s.event ? `[data-ak-event^="${s.event}:"]` : '') + (s.rest ? `[data-ak-rest="${s.rest}"]` : '');
  try {
    await page.waitForSelector(sel, { timeout: 120000 });
  } catch {
    console.log('missed', s.name, sel);
    continue;
  }
  await page.waitForTimeout(s.delay);
  if (only && !only.includes(s.name)) continue;
  await page.screenshot({ path: path.join(outDir, `${s.name}.png`), fullPage: !!s.result });
  console.log('shot', s.name);
}
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no errors');
await browser.close();
