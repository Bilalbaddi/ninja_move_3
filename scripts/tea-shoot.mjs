// tea-shoot.mjs — screenshot the Tea Garden of Darjeeling dev preview (/dev/tea-garden)
// at named moments of the scripted demo, by watching the layer's data attributes.
//   node scripts/tea-shoot.mjs [outDir] [width] [height] [extraQuery]
//   e.g. "&demoSlip=3" to see a foot slide out on pluck 3, "&wide=1" for landscape.
// (dev server on TEA_BASE, default http://localhost:3111)
import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const SHOTS = [
  { name: '01-calibrating', phase: 'calib', delay: 1500 },
  { name: '02-countdown', phase: 'countdown', delay: 1400 },
  { name: '03-intro-caption', beat: 'garden', delay: 2600 },
  { name: '04-ready', stage: 'ready', n: 1, delay: 1500 },
  { name: '04b-lift', stage: 'lift', n: 1, delay: 700, minLevel: 2 },
  { name: '04c-lift-rising', stage: 'lift', n: 1, delay: 1500, minLevel: 2 },
  { name: '05-leaves-called', stage: 'reach', n: 1, delay: 600 },
  { name: '06-reaching', stage: 'reach', n: 1, delay: 3600 },
  { name: '07-turn-sprig-in-hand', stage: 'turn', n: 1, delay: 1200 },
  { name: '08-into-basket', stage: 'back', n: 1, delay: 300 },
  { name: '09-right-reaching', stage: 'reach', n: 2, delay: 3800 },
  { name: '10-pluck3', stage: 'reach', n: 3, delay: 3400 },
  { name: '10b-pluck3-turn', stage: 'turn', n: 3, delay: 900 },
  { name: '11-rest', stage: 'rest', delay: 2500 },
  { name: '12-pluck8', stage: 'reach', n: 8, delay: 3600 },
  { name: '13-ending', beat: 'ending', delay: 2400 },
  { name: '14-ending-late', beat: 'ending', delay: 3800 },
];

const WAIT_LIMIT_MS = 400000;
const outDir = path.resolve(process.argv[2] ?? 'tea-shots');
const W = Number(process.argv[3] ?? '390');
const H = Number(process.argv[4] ?? '844');
const extra = process.argv[5] ?? '';
const base = process.env.TEA_BASE ?? 'http://localhost:3111';
const only = process.env.TEA_ONLY ? new Set(process.env.TEA_ONLY.split(',')) : null;
const level = Number(process.env.TEA_LEVEL ?? '1');
const chromeExe = process.env.CHROME_PATH
  ?? path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe');
if (!fs.existsSync(chromeExe)) {
  console.error(`No browser at ${chromeExe}; set CHROME_PATH. Skipping.`);
  process.exit(2);
}
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath: chromeExe, headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
page.on('requestfailed', (r) => errors.push(`failed ${r.url()}`));

await page.goto(`${base}/dev/tea-garden?level=${level}&demoPace=${process.env.TEA_PACE ?? '3'}${extra}`, { waitUntil: 'domcontentloaded', timeout: 300000 });
await page.waitForSelector('[data-tea-demo]', { timeout: 300000 });

const t0 = Date.now();
for (const shot of SHOTS) {
  if (only && !only.has(shot.name.slice(0, 2))) continue;
  if (shot.minLevel && level < shot.minLevel) continue;
  let ok = false;
  while (Date.now() - t0 < WAIT_LIMIT_MS) {
    const st = await page.evaluate(() => {
      const el = document.querySelector('[data-tea-demo]');
      return el ? {
        stage: el.getAttribute('data-tea-stage'), beat: el.getAttribute('data-tea-beat'), phase: el.getAttribute('data-tea-phase'),
        n: Number(el.getAttribute('data-tea-n')),
      } : null;
    });
    if (!st) break;
    if ((shot.phase && st.phase === shot.phase)
      || (shot.beat && st.beat === shot.beat)
      || (shot.stage && st.stage === shot.stage && (shot.n === undefined || st.n === shot.n))) {
      ok = true;
      break;
    }
    await page.waitForTimeout(25);
  }
  if (!ok) {
    console.log(`missed ${shot.name}`);
    continue;
  }
  await page.waitForTimeout(shot.delay);
  const s0 = Date.now();
  await page.screenshot({ path: path.join(outDir, `${shot.name}.png`) });
  const after = await page.evaluate(() => {
    const el = document.querySelector('[data-tea-demo]');
    return el ? `${el.getAttribute('data-tea-stage')}:${el.getAttribute('data-tea-n')}` : 'gone';
  });
  console.log(`shot ${shot.name} (${Date.now() - s0} ms, now ${after})`);
}
const done = await page.waitForSelector('[data-tea-result]', { timeout: 120000 }).then(() => true).catch(() => false);
if (done) {
  const json = await page.textContent('[data-tea-result]');
  fs.writeFileSync(path.join(outDir, 'raw.json'), json ?? '');
  console.log('round complete');
} else {
  console.log('round did not complete in time');
}
console.log(errors.length ? `errors:\n${errors.join('\n')}` : 'no page errors');
await browser.close();
