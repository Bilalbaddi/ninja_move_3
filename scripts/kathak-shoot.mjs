// kathak-shoot.mjs — screenshot the Kathak dev preview (/dev/kathak) at named
// moments of the scripted demo, by watching the layer's data attributes.
//   node scripts/kathak-shoot.mjs <level>        (dev server on port 3111)
// Shots land in "Claude outputs/kathak-check/level-<n>/". Levels 2 and 3 add
// their own list to SHOTS; Level 3 also shoots its route (locked, then ?unlock=1).
import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

/**
 * Each shot waits for a stage (its nth entry, counted from the start) or a
 * story beat, then waits `delay` ms and takes the picture.
 */
const SHOTS = {
  1: [
    { name: '01-calibrating', stage: 'calibrating', nth: 1, delay: 2000 },
    { name: '02-intro-lesson-begins', stage: 'intro', nth: 1, delay: 1000 },
    { name: '03-first-turning', stage: 'turning', nth: 1, delay: 2000 },
    { name: '04-first-hold-ring', stage: 'hold', nth: 1, delay: 1500 },
    { name: '05-first-lamp-beat', beat: 'first-stillness', delay: 1000 },
    { name: '06-first-return', stage: 'return', nth: 1, delay: 3000 },
    { name: '07-first-rest', stage: 'rest', nth: 1, delay: 2000 },
    { name: '08-turn4-hold-jangle', stage: 'hold', nth: 4, delay: 2000 },
  ],
  2: [
    { name: '01-calibrating', stage: 'calibrating', nth: 1, delay: 2000 },
    { name: '02-intro-bells-on', stage: 'intro', nth: 1, delay: 1000 },
    // The performer starts 1.5 s after "go", so its back is to the camera 5.5 s into the stage.
    { name: '03-first-turning-back', stage: 'turning', nth: 1, delay: 5500 },
    { name: '04-first-hold-ring', stage: 'hold', nth: 1, delay: 1500 },
    { name: '05-first-rest', stage: 'rest', nth: 1, delay: 300 },
    { name: '06-turn4-hold-jangle', stage: 'hold', nth: 4, delay: 2000 },
  ],
  3: [
    { name: '01-calibrating', stage: 'calibrating', nth: 1, delay: 2000 },
    { name: '02-intro-curtain-up', stage: 'intro', nth: 1, delay: 1000 },
    { name: '03-from-the-wings', beat: 'from-the-wings', delay: 1000 },
    { name: '04-first-turning', stage: 'turning', nth: 1, delay: 4000 },
    // The turning point: the ring of light and the trail turning from gold to rose.
    { name: '05-first-change', stage: 'change', nth: 1, delay: 500 },
    { name: '06-first-hold-ring', stage: 'hold', nth: 1, delay: 1500 },
    { name: '07-first-rest', stage: 'rest', nth: 1, delay: 300 },
  ],
};

/** Pages of the real route to shoot after the demo, each in a fresh browser context (no clean-run record). */
const ROUTES = {
  3: [
    { name: '08-route-locked', path: '/app/games/kathak-chakkar-l3', delay: 6000 },
    { name: '09-route-unlock-poster', path: '/app/games/kathak-chakkar-l3?unlock=1', delay: 6000 },
  ],
};

const WAIT_LIMIT_MS = 120000;
const level = Number(process.argv[2] ?? '1');
const shots = SHOTS[level];
if (!shots) {
  console.error(`No shot list for level ${level}`);
  process.exit(1);
}
const base = process.env.KATHAK_BASE ?? 'http://localhost:3111';
const outDir = path.resolve(`Claude outputs/kathak-check/level-${level}`);
const chromeExe = process.env.CHROME_PATH
  ?? path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe');
if (!fs.existsSync(chromeExe)) {
  console.error(`No browser at ${chromeExe}; set CHROME_PATH. Skipping.`);
  process.exit(2);
}
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath: chromeExe, headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

await page.goto(`${base}/dev/kathak?level=${level}`, { waitUntil: 'domcontentloaded', timeout: 240000 });
// The first compile can take a while.
await page.waitForSelector('[data-kathak-demo="running"]', { timeout: 240000 });

const entries = {};
const beatsSeen = new Set();
let lastStage = '';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function poll() {
  const a = await page.evaluate(() => {
    const el = document.querySelector('[data-kathak-demo]');
    return el ? { stage: el.getAttribute('data-kathak-stage') ?? '', beat: el.getAttribute('data-kathak-beat') ?? '' } : null;
  }).catch(() => null);
  if (!a) return;
  if (a.stage !== lastStage) {
    lastStage = a.stage;
    entries[a.stage] = (entries[a.stage] ?? 0) + 1;
  }
  if (a.beat) beatsSeen.add(a.beat);
}

const taken = [];
for (const shot of shots) {
  const start = Date.now();
  let met = false;
  while (Date.now() - start < WAIT_LIMIT_MS) {
    await poll();
    met = shot.beat ? beatsSeen.has(shot.beat) : (entries[shot.stage] ?? 0) >= shot.nth;
    if (met) break;
    await sleep(100);
  }
  if (!met) {
    console.log(`skipped ${shot.name} (timed out)`);
    continue;
  }
  const until = Date.now() + shot.delay;
  while (Date.now() < until) {
    await poll();
    await sleep(100);
  }
  const file = path.join(outDir, `${shot.name}.png`);
  await page.screenshot({ path: file });
  taken.push(file);
  console.log(`shot ${shot.name}`);
}

for (const r of ROUTES[level] ?? []) {
  const rctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 });
  const rpage = await rctx.newPage();
  rpage.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  await rpage.goto(`${base}${r.path}`, { waitUntil: 'domcontentloaded', timeout: 240000 });
  await sleep(r.delay);
  const file = path.join(outDir, `${r.name}.png`);
  await rpage.screenshot({ path: file });
  const locked = await rpage.$('[data-testid="kathak-lock"]');
  console.log(`shot ${r.name} (${locked ? 'lock screen' : 'no lock screen'})`);
  taken.push(file);
  await rctx.close();
}

await browser.close();
if (errors.length) console.log('page errors:\n' + errors.slice(0, 10).join('\n'));
console.log(`${taken.length} of ${shots.length + (ROUTES[level]?.length ?? 0)} shots in ${outDir}`);
