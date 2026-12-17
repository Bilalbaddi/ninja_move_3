// chai-shoot.mjs — screenshot /dev/chai (Arm Curl) at named moments of the scripted demo.
//   node scripts/chai-shoot.mjs <outDir> [width] [height] [extraQuery]
// CH_BASE (default http://localhost:3000) points at a running `next dev`.
// CH_ONLY=05-pour,09-ending limits the shots.
import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const SHOTS = [
  { name: '01-calib', phase: 'calib', delay: 600 },
  { name: '02-intro', stage: 'intro', delay: 1400 },
  { name: '03-show', stage: 'show', delay: 1800 },
  { name: '04-ready', stage: 'ready', delay: 300 },
  { name: '05-count', stage: 'count', delay: 1100 },
  { name: '06-pour-early', stage: 'pour', sec: '28', delay: 500 },
  { name: '07-pour-top', stage: 'pour', event: 'pour', delay: 380 },
  { name: '08-pour-mid', stage: 'pour', sec: '16', delay: 200 },
  { name: '09-pour-late', stage: 'pour', sec: '4', delay: 100 },
  { name: '10-time', stage: 'time', delay: 600 },
  { name: '11-ending', stage: 'ending', delay: 1600 },
  { name: '12-ending-late', stage: 'ending', delay: 5200 },
  { name: '13-report', result: true, delay: 1200 },
];

const SHOTS_L2 = [
  { name: '01-calib', phase: 'calib', delay: 600 },
  { name: '02-intro', stage: 'intro', delay: 2600 },
  { name: '03-show', stage: 'show', delay: 1800 },
  { name: '04-ready', stage: 'ready', delay: 300 },
  { name: '06-pour-early', stage: 'pour', sec: '28', delay: 500 },
  { name: '07-pour-top', stage: 'pour', event: 'pour', delay: 380 },
  { name: '08-pour-mid', stage: 'pour', sec: '14', delay: 600 },
  { name: '10-time', stage: 'time', delay: 600 },
  { name: '11-switch', stage: 'switch', delay: 1500 },
  { name: '12-switch-late', stage: 'switch', delay: 4300 },
  { name: '13-arm2-count', stage: 'count', arm: '2', delay: 300 },
  { name: '14-arm2-pour', stage: 'pour', arm: '2', sec: '18', delay: 500 },
  { name: '15-arm2-top', stage: 'pour', arm: '2', event: 'pour', delay: 380 },
  { name: '16-ending', stage: 'ending', delay: 1600 },
  { name: '17-report', result: true, delay: 1200 },
];

const outDir = path.resolve(process.argv[2] ?? 'chai-shots');
const W = Number(process.argv[3] ?? '1280');
const H = Number(process.argv[4] ?? '720');
const extra = process.argv[5] ?? '';
const base = process.env.CH_BASE ?? 'http://localhost:3000';
const only = process.env.CH_ONLY ? process.env.CH_ONLY.split(',') : null;
const chromeExe = process.env.CHROME_PATH ?? path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe');
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath: chromeExe, headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: Number(process.env.CH_DPR ?? 1) });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(`${m.type()}: ${m.text()}`); });
page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });

await page.goto(`${base}/dev/chai?x=1${extra}`, { waitUntil: 'domcontentloaded', timeout: 300000 });
await page.waitForSelector('[data-ch-demo]', { timeout: 300000 });

const list = extra.includes('level=2') || extra.includes('level=3') ? SHOTS_L2 : SHOTS;
for (const s of list) {
  if (only && !only.includes(s.name)) {
    // Still wait for the moment, so later shots line up.
  }
  const sel = s.result
    ? '[data-ch-result]'
    : '[data-ch-demo]' + (s.phase ? `[data-ch-phase="${s.phase}"]` : '') + (s.stage ? `[data-ch-stage="${s.stage}"]` : '')
      + (s.arm ? `[data-ch-arm="${s.arm}"]` : '') + (s.sec ? `[data-ch-sec="${s.sec}"]` : '') + (s.event ? `[data-ch-event^="${s.event}:"]` : '');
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
