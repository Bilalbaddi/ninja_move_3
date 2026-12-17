// monsoon-shoot.mjs — screenshot the Monsoon Lane dev preview (/dev/monsoon) at
// named moments of the scripted demo, by watching the layer's data attributes.
//   node scripts/monsoon-shoot.mjs [outDir] [width] [height] [extraQuery]   (MONSOON_LEVEL=1 the First Showers march, 2 the Flooded Lane march, 3 the High Tide march with its waves)
// (dev server on MONSOON_BASE, default http://localhost:3111)
import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const LEVEL = process.env.MONSOON_LEVEL ?? '1';

/* Level 3 (High Tide): the march on the spot, with a knee held up for each of four waves (`wave` waits for the n-th scooter). */
const TIDE_SHOTS = [
  { name: '01-calibrating', phase: 'calib', delay: 1500 },
  { name: '02-countdown', phase: 'countdown', delay: 900 },
  { name: '03-intro-lane', beat: 'lane', delay: 1500 },
  { name: '04-ready', stage: 'ready', nth: 1, delay: 300 },
  { name: '05-water-rising', stage: 'march', nth: 1, delay: 350 },
  { name: '06-first-steps', stage: 'march', nth: 1, delay: 2300 },
  { name: '07-wave-1-lift-cue', wave: 1, delay: 300 },
  { name: '08-wave-1-holding', wave: 1, delay: 2300 },
  { name: '09-wave-1-ring-full', wave: 1, delay: 3900 },
  { name: '10-wave-1-passed', wave: 1, delay: 4600 },
  { name: '11-wave-2-right-knee', wave: 2, delay: 2600 },
  { name: '12-stretch-8-lamps', stage: 'march', nth: 8, delay: 1500 },
  { name: '13-ending-family', beat: 'ending', delay: 2600 },
];

/* Levels 1 and 2 (First Showers, Flooded Lane): the march on the spot; `march` counts once per ten-second stretch. */
const MARCH_SHOTS = [
  { name: '01-calibrating', phase: 'calib', delay: 1500 },
  { name: '02-countdown', phase: 'countdown', delay: 900 },
  { name: '03-intro-lane', beat: 'lane', delay: 1500 },
  { name: '04-ready', stage: 'ready', nth: 1, delay: 300 },
  { name: '05-water-rising', stage: 'march', nth: 1, delay: 350 },
  { name: '06-first-steps', stage: 'march', nth: 1, delay: 2300 },
  { name: '07-knee-up-a', stage: 'march', nth: 1, delay: 3020 },
  { name: '08-knee-up-b', stage: 'march', nth: 1, delay: 3330 },
  { name: '09-stretch-4', stage: 'march', nth: 4, delay: 1500 },
  { name: '10-stretch-8-lamps', stage: 'march', nth: 8, delay: 1500 },
  { name: '11-ending-family', beat: 'ending', delay: 2600 },
];

const SHOTS = LEVEL === '3' ? TIDE_SHOTS : MARCH_SHOTS;

const WAIT_LIMIT_MS = 400000;
const outDir = path.resolve(process.argv[2] ?? 'monsoon-shots');
const W = Number(process.argv[3] ?? '390');
const H = Number(process.argv[4] ?? '844');
const extra = process.argv[5] ?? '';
const base = process.env.MONSOON_BASE ?? 'http://localhost:3111';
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

await page.goto(`${base}/dev/monsoon?level=${LEVEL}${extra}`, { waitUntil: 'domcontentloaded', timeout: 300000 });
await page.waitForSelector('[data-monsoon-demo]', { timeout: 300000 });
// Count stage changes in the page itself, so none is missed while a shot waits.
await page.evaluate(() => {
  const w = window;
  w.__mlCounts = {};
  let last = '';
  const tick = () => {
    const el = document.querySelector('[data-monsoon-demo]');
    const st = el ? `${el.getAttribute('data-monsoon-stage')}:${el.getAttribute('data-monsoon-crossing')}` : null;
    if (st && st !== last) {
      last = st;
      const stage = st.split(':')[0];
      w.__mlCounts[stage] = (w.__mlCounts[stage] ?? 0) + 1;
    }
    requestAnimationFrame(tick);
  };
  tick();
});

const counts = {};
const t0 = Date.now();
for (const shot of SHOTS) {
  let ok = false;
  while (Date.now() - t0 < WAIT_LIMIT_MS) {
    const st = await page.evaluate(() => {
      const el = document.querySelector('[data-monsoon-demo]');
      return el ? { stage: el.getAttribute('data-monsoon-stage'), beat: el.getAttribute('data-monsoon-beat'), phase: el.getAttribute('data-monsoon-phase'), wave: Number(el.getAttribute('data-monsoon-wave') ?? '0'), counts: window.__mlCounts } : null;
    });
    if (!st) break;
    Object.assign(counts, st.counts);
    if ((shot.phase && st.phase === shot.phase)
      || (shot.beat && st.beat === shot.beat)
      || (shot.wave && st.wave >= shot.wave)
      || (shot.stage && st.stage === shot.stage && (counts[shot.stage] ?? 0) >= (shot.nth ?? 1))) {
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
  await page.screenshot({ path: path.join(outDir, `${shot.name}.png`) });
  console.log(`shot ${shot.name}`);
}
const done = await page.waitForSelector('[data-monsoon-result]', { timeout: 120000 }).then(() => true).catch(() => false);
if (done) {
  const json = await page.textContent('[data-monsoon-result]');
  fs.writeFileSync(path.join(outDir, 'raw.json'), json ?? '');
  console.log('round complete');
} else {
  console.log('round did not complete in time');
}
console.log(errors.length ? `errors:\n${errors.join('\n')}` : 'no page errors');
await browser.close();
