// hampi-shoot.mjs — screenshot the Boulders of Hampi dev preview (/dev/hampi)
// at named moments of the scripted demo, by watching the layer's data attributes.
//   node scripts/hampi-shoot.mjs [outDir] [width] [height] [extraQuery]
//   e.g. "&demoFootDown=3" to see a slide on crossing 3, "&wide=1" for landscape.
// (dev server on HAMPI_BASE, default http://localhost:3111; HAMPI_ONLY=05,07 to pick shots)
import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const SHOTS = [
  { name: '01-calibrating', phase: 'calib', delay: 1500 },
  { name: '02-countdown', phase: 'countdown', delay: 1400 },
  { name: '03-intro-caption', beat: 'river', delay: 2600 },
  { name: '04-place', stage: 'place', n: 1, delay: 900 },
  { name: '05-lit', stage: 'lit', n: 1, delay: 500 },
  { name: '06-stepping', stage: 'lit', n: 1, delay: 1900 },
  { name: '07-hold', stage: 'hold', n: 1, delay: 400 },
  { name: '08-gold', steady: '1', n: 1, delay: 500 },
  { name: '09-lit-2', stage: 'lit', n: 2, delay: 600 },
  { name: '10-hold-3', stage: 'hold', n: 3, delay: 900 },
  { name: '11-rest', stage: 'rest', delay: 2500 },
  { name: '12-hold-8', stage: 'hold', n: 8, delay: 1500 },
  { name: '13-ending', beat: 'ending', delay: 2200 },
  { name: '14-ending-late', beat: 'ending', delay: 4200 },
];

const WAIT_LIMIT_MS = 400000;
const outDir = path.resolve(process.argv[2] ?? 'hampi-shots');
const W = Number(process.argv[3] ?? '390');
const H = Number(process.argv[4] ?? '844');
const extra = process.argv[5] ?? '';
const base = process.env.HAMPI_BASE ?? 'http://localhost:3111';
const only = process.env.HAMPI_ONLY ? new Set(process.env.HAMPI_ONLY.split(',')) : null;
const level = Number(process.env.HAMPI_LEVEL ?? '1');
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
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()} ${m.location()?.url ?? ''}`); });
page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
page.on('requestfailed', (r) => errors.push(`failed ${r.url()}`));

await page.goto(`${base}/dev/hampi?level=${level}&demoPace=${process.env.HAMPI_PACE ?? '2'}${extra}`, { waitUntil: 'domcontentloaded', timeout: 300000 });
await page.waitForSelector('[data-hampi-demo]', { timeout: 300000 });

const t0 = Date.now();
for (const shot of SHOTS) {
  if (only && !only.has(shot.name.slice(0, 2))) continue;
  let ok = false;
  while (Date.now() - t0 < WAIT_LIMIT_MS) {
    const st = await page.evaluate(() => {
      const el = document.querySelector('[data-hampi-demo]');
      return el ? {
        stage: el.getAttribute('data-hampi-stage'), beat: el.getAttribute('data-hampi-beat'), phase: el.getAttribute('data-hampi-phase'),
        n: Number(el.getAttribute('data-hampi-n')), steady: el.getAttribute('data-hampi-steady'),
      } : null;
    });
    if (!st) break;
    if ((shot.phase && st.phase === shot.phase)
      || (shot.beat && st.beat === shot.beat)
      || (shot.steady && st.steady === shot.steady && (shot.n === undefined || st.n === shot.n))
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
    const el = document.querySelector('[data-hampi-demo]');
    return el ? `${el.getAttribute('data-hampi-stage')}:${el.getAttribute('data-hampi-n')}` : 'gone';
  });
  console.log(`shot ${shot.name} (${Date.now() - s0} ms, now ${after})`);
}
const done = await page.waitForSelector('[data-hampi-result]', { timeout: 180000 }).then(() => true).catch(() => false);
if (done) {
  const json = await page.textContent('[data-hampi-result]');
  fs.writeFileSync(path.join(outDir, 'raw.json'), json ?? '');
  console.log('round complete');
} else {
  console.log('round did not complete in time');
}
console.log(errors.length ? `errors:\n${errors.join('\n')}` : 'no page errors');
await browser.close();
