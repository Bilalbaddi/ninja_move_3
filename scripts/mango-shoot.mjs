// mango-shoot.mjs — screenshot the Mango Season dev preview (/dev/mango) at
// named moments of the scripted demo, by watching the layer's data attributes.
//   node scripts/mango-shoot.mjs [level] [width] [height] [wide]
// (dev server on MANGO_BASE, default http://localhost:3111)
// Shots land in "Claude outputs/mango-check/level-<n>-<w>x<h>/".
import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const SHOTS = [
  { name: '01-calibrating', phase: 'calib', delay: 1500 },
  { name: '02-countdown', phase: 'countdown', delay: 900 },
  { name: '03-intro-orchard', beat: 'orchard', delay: 1500 },
  { name: '04-pluck-glowing-mango', stage: 'pluck', nth: 1, delay: 500 },
  { name: '05-in-the-air', stage: 'air', nth: 1, delay: 60 },
  { name: '06-landing-hold-ring', stage: 'landing', nth: 1, delay: 1400 },
  { name: '07-golden', stage: 'landing', nth: 1, delay: 2900 },
  { name: '08-squat', stage: 'basket', nth: 1, delay: 1800 },
  { name: '09-breath', stage: 'breath', nth: 1, delay: 400 },
  // Level 2 and up: the troop has gathered and the creeper is close.
  { name: '09b-pluck-mango-4', stage: 'pluck', nth: 4, delay: 2600, minLevel: 2 },
  // Level 3: the storm is overhead by the seventh mango.
  { name: '09c-pluck-mango-7', stage: 'pluck', nth: 7, delay: 2600, minLevel: 3 },
  { name: '09d-squat-mango-8', stage: 'basket', nth: 8, delay: 1500, minLevel: 3 },
  { name: '10-ending', beat: 'ending', delay: 1800 },
  { name: '11-ending-rain', beat: 'ending', delay: 1600, minLevel: 3 },
];

const WAIT_LIMIT_MS = 150000;
const level = Number(process.argv[2] ?? '1');
const W = Number(process.argv[3] ?? '390');
const H = Number(process.argv[4] ?? '844');
const wide = process.argv[5] === 'wide';
const base = process.env.MANGO_BASE ?? 'http://localhost:3111';
const outDir = path.resolve(`Claude outputs/mango-check/level-${level}-${W}x${H}`);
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
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });

await page.goto(`${base}/dev/mango?level=${level}&debugPose=1${wide ? '&wide=1' : ''}`, { waitUntil: 'domcontentloaded', timeout: 240000 });
await page.waitForSelector('[data-mango-demo]', { timeout: 240000 });
// Count stage changes in the page itself, so none is missed while a shot waits.
await page.evaluate(() => {
  const w = window;
  w.__mangoCounts = {};
  let last = '';
  const tick = () => {
    const el = document.querySelector('[data-mango-demo]');
    const st = el ? el.getAttribute('data-mango-stage') : null;
    if (st && st !== last) {
      last = st;
      w.__mangoCounts[st] = (w.__mangoCounts[st] ?? 0) + 1;
    }
    requestAnimationFrame(tick);
  };
  tick();
});

const counts = {};
const t0 = Date.now();
for (const shot of SHOTS) {
  if (shot.minLevel && level < shot.minLevel) continue;
  let ok = false;
  while (Date.now() - t0 < WAIT_LIMIT_MS * 3) {
    const st = await page.evaluate(() => {
      const el = document.querySelector('[data-mango-demo]');
      return el ? { stage: el.getAttribute('data-mango-stage'), beat: el.getAttribute('data-mango-beat'), phase: el.getAttribute('data-mango-phase'), counts: window.__mangoCounts } : null;
    });
    if (!st) break;
    Object.assign(counts, st.counts);
    if ((shot.phase && st.phase === shot.phase)
      || (shot.beat && st.beat === shot.beat)
      || (shot.stage && st.stage === shot.stage && (counts[shot.stage] ?? 0) >= (shot.nth ?? 1))) {
      ok = true;
      break;
    }
    await page.waitForTimeout(30);
  }
  if (!ok) {
    console.log(`missed ${shot.name}`);
    continue;
  }
  await page.waitForTimeout(shot.delay);
  await page.screenshot({ path: path.join(outDir, `${shot.name}.png`) });
  console.log(`shot ${shot.name}`);
}
const done = await page.waitForSelector('[data-mango-result]', { timeout: 90000 }).then(() => true).catch(() => false);
if (done) {
  const json = await page.textContent('[data-mango-result]');
  fs.writeFileSync(path.join(outDir, 'raw.json'), json ?? '');
  console.log('round complete');
} else {
  console.log('round did not complete in time');
}
console.log(errors.length ? `errors:\n${errors.join('\n')}` : 'no page errors');
await browser.close();
