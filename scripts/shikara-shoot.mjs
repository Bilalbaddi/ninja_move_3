// shikara-shoot.mjs — screenshot the Shikara on Dal Lake dev preview (/dev/shikara)
// at named moments of the scripted demo, by watching the layer's data attributes.
//   node scripts/shikara-shoot.mjs [outDir] [width] [height] [extraQuery]
//   SHIKARA_LEVEL=2 for the Open Lake (add &demoFoot=4 to see a foot put down on stroke 4).
// (dev server on SHIKARA_BASE, default http://localhost:3111)
import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const SHOTS = [
  { name: '01-calibrating', phase: 'calib', delay: 1500 },
  { name: '02-countdown', phase: 'countdown', delay: 1400 },
  { name: '03-intro-caption', beat: 'lake', delay: 2600 },
  { name: '04-ready-chest', stage: 'ready', delay: 1300 },
  { name: '05-cue1-called', cue: 1, delay: 380 },
  { name: '06-cue1-stroke-down', cue: 1, delay: 1050 },
  { name: '07-cue1-made', cue: 1, delay: 1900 },
  { name: '08-cue2-right', cue: 2, delay: 1000 },
  { name: '09-cue5-boat', cue: 5, delay: 1100 },
  { name: '10-rest-kingfisher', stage: 'rest', delay: 3200 },
  { name: '11-stretch2', cue: 8, delay: 900 },
  { name: '12-stretch3-baskets', cue: 16, delay: 1500 },
  { name: '13-ending', beat: 'ending', delay: 3200 },
];
// Level 2 with &demoFoot=4: the moment a foot goes down, and the gauge after it.
if ((process.env.SHIKARA_LEVEL ?? '1') === '2') {
  SHOTS.splice(8, 0, { name: '09b-foot-down', cue: 4, delay: 820 }, { name: '09c-foot-back-up', cue: 4, delay: 2300 });
}
// Level 3 with &demoStand=4&demoThighs=9: the player standing up mid-stretch, and the hands resting on the thighs.
if ((process.env.SHIKARA_LEVEL ?? '1') === '3') {
  SHOTS.splice(8, 0, { name: '09b-stood-up', cue: 4, delay: 1100 }, { name: '09c-sunk-again', cue: 4, delay: 2900 });
  SHOTS.splice(SHOTS.findIndex(s => s.name === '11-stretch2') + 1, 0, { name: '11b-hands-on-thighs', cue: 9, delay: 1150 });
}
// SHIKARA_BURST=1: a burst through one stroke (the second call), to see the blade in the water.
if (process.env.SHIKARA_BURST === '1') {
  SHOTS.length = 0;
  for (const d of [300, 450, 600, 750, 900, 1100]) SHOTS.push({ name: `b${d}`, cue: 2, delay: d, burst: true });
}

const WAIT_LIMIT_MS = 400000;
const outDir = path.resolve(process.argv[2] ?? 'shikara-shots');
const W = Number(process.argv[3] ?? '390');
const H = Number(process.argv[4] ?? '844');
const extra = process.argv[5] ?? '';
const base = process.env.SHIKARA_BASE ?? 'http://localhost:3111';
const level = process.env.SHIKARA_LEVEL ?? '1';
const only = process.env.SHIKARA_ONLY ? new Set(process.env.SHIKARA_ONLY.split(',')) : null;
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

await page.goto(`${base}/dev/shikara?level=${level}${extra}`, { waitUntil: 'domcontentloaded', timeout: 300000 });
await page.waitForSelector('[data-shikara-demo]', { timeout: 300000 });
// Count stage changes in the page itself, so none is missed while a shot waits.
await page.evaluate(() => {
  const w = window;
  w.__skCounts = {};
  let last = '';
  const tick = () => {
    const el = document.querySelector('[data-shikara-demo]');
    const st = el ? `${el.getAttribute('data-shikara-stage')}:${el.getAttribute('data-shikara-stretch')}` : null;
    if (st && st !== last) {
      last = st;
      const stage = st.split(':')[0];
      w.__skCounts[stage] = (w.__skCounts[stage] ?? 0) + 1;
    }
    requestAnimationFrame(tick);
  };
  tick();
});

const counts = {};
const t0 = Date.now();
for (const shot of SHOTS) {
  if (only && !shot.burst && !only.has(shot.name.slice(0, 2))) continue;
  let ok = false;
  while (Date.now() - t0 < WAIT_LIMIT_MS) {
    const st = await page.evaluate(() => {
      const el = document.querySelector('[data-shikara-demo]');
      return el ? {
        stage: el.getAttribute('data-shikara-stage'), beat: el.getAttribute('data-shikara-beat'), phase: el.getAttribute('data-shikara-phase'),
        cue: Number(el.getAttribute('data-shikara-cue')), counts: window.__skCounts,
      } : null;
    });
    if (!st) break;
    Object.assign(counts, st.counts);
    if ((shot.phase && st.phase === shot.phase)
      || (shot.beat && st.beat === shot.beat)
      || (shot.cue && st.stage === 'stretch' && st.cue === shot.cue)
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
  if (shot.burst) {
    globalThis.__burstAt ??= Date.now();
    const wait = globalThis.__burstAt + shot.delay - Date.now();
    if (wait > 0) await page.waitForTimeout(wait);
  } else await page.waitForTimeout(shot.delay);
  await page.screenshot({ path: path.join(outDir, `${shot.name}.png`) });
  console.log(`shot ${shot.name}`);
}
const done = await page.waitForSelector('[data-shikara-result]', { timeout: 120000 }).then(() => true).catch(() => false);
if (done) {
  const json = await page.textContent('[data-shikara-result]');
  fs.writeFileSync(path.join(outDir, 'raw.json'), json ?? '');
  console.log('round complete');
} else {
  console.log('round did not complete in time');
}
console.log(errors.length ? `errors:\n${errors.join('\n')}` : 'no page errors');
await browser.close();
