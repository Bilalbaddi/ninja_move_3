// ghat-shoot.mjs — screenshot /dev/ghats at named moments of the scripted demo.
//   node ghat-shoot.mjs <outDir> [width] [height] [extraQuery]
import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const SHOTS = [
  { name: '01-post1', phase: 'calib', station: '1', delay: 700 },
  { name: '02-posts-planted', posts: '2', delay: 900 },
  { name: '04-reveal', stage: 'toStart', delay: 500 },
  { name: '05-reveal-late', stage: 'toStart', delay: 2200 },
  { name: '06-ready', stage: 'ready', delay: 600 },
  { name: '07-countdown', stage: 'countdown', delay: 300 },
  { name: '08-walk-start', stage: 'walking', delay: 200 },
  { name: '09-lamp1', lamp1: '1', delay: 600 },
  { name: '10-lamp2', lamp2: '1', delay: 700 },
  { name: '11-ending', stage: 'ending', delay: 1600 },
  { name: '12-ending-late', stage: 'ending', delay: 5200 },
];

// Level 2: two walks, the second after the first is read (`walks`).
const SHOTS_L2 = [
  { name: '01-post1', phase: 'calib', station: '1', delay: 700 },
  { name: '03-post2', posts: '1', station: '2', delay: 2600 },
  { name: '04-reveal-story', stage: 'toStart', delay: 900 },
  { name: '05-reveal-late', stage: 'toStart', delay: 3400 },
  { name: '06-ready-taper', stage: 'ready', delay: 900 },
  { name: '07-countdown', stage: 'countdown', delay: 300 },
  { name: '08-walk1', stage: 'walking', delay: 700 },
  { name: '09-lamp1', lamp1: '1', delay: 250 },
  { name: '10-lamp2', lamp2: '1', delay: 500 },
  { name: '11-between', walks: '1', stage: 'toStart', delay: 1400 },
  { name: '12-walk2', walks: '1', stage: 'walking', delay: 1300 },
  { name: '13-ending', stage: 'ending', delay: 1600 },
  { name: '14-ending-late', stage: 'ending', delay: 5200 },
];

// Level 3: the everyday walk, then two fast walks (`walks` counts those read).
const SHOTS_L3 = [
  { name: '01-post1', phase: 'calib', station: '1', delay: 700 },
  { name: '03-post2', posts: '1', station: '2', delay: 2600 },
  { name: '04-reveal-story', stage: 'toStart', delay: 900 },
  { name: '05-reveal-late', stage: 'toStart', delay: 3400 },
  { name: '06-ready', stage: 'ready', delay: 900 },
  { name: '07-countdown', stage: 'countdown', delay: 300 },
  { name: '08-walk-usual', stage: 'walking', delay: 700 },
  { name: '09-lamp2-usual', lamp2: '1', delay: 500 },
  { name: '10-between', walks: '1', stage: 'toStart', delay: 1500 },
  { name: '11-fast-flash', walks: '1', stage: 'walking', delay: 120 },
  { name: '12-fast-wake', walks: '1', stage: 'walking', delay: 700 },
  { name: '13-fast-lamp2', walks: '1', lamp2: '1', delay: 250 },
  { name: '14-between2', walks: '2', stage: 'toStart', delay: 1500 },
  { name: '15-fast2', walks: '2', stage: 'walking', delay: 650 },
  { name: '16-ending', stage: 'ending', delay: 1600 },
  { name: '17-ending-late', stage: 'ending', delay: 5200 },
];

const outDir = path.resolve(process.argv[2] ?? 'ghat-shots');
const W = Number(process.argv[3] ?? '844');
const H = Number(process.argv[4] ?? '390');
const extra = process.argv[5] ?? '';
const base = process.env.GHAT_BASE ?? 'http://localhost:3111';
const chromeExe = process.env.CHROME_PATH ?? path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe');
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath: chromeExe, headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });

await page.goto(`${base}/dev/ghats?x=1${extra}`, { waitUntil: 'domcontentloaded', timeout: 300000 });
await page.waitForSelector('[data-ghat-demo]', { timeout: 300000 });
const t0 = Date.now();
for (const shot of (extra.includes('level=3') ? SHOTS_L3 : extra.includes('level=2') ? SHOTS_L2 : SHOTS)) {
  let ok = false;
  while (Date.now() - t0 < 300000) {
    const st = await page.evaluate(() => {
      const el = document.querySelector('[data-ghat-demo]');
      return el ? {
        phase: el.getAttribute('data-ghat-phase'), station: el.getAttribute('data-ghat-station'), stage: el.getAttribute('data-ghat-stage'),
        posts: el.getAttribute('data-ghat-posts'), lamp1: el.getAttribute('data-ghat-lamp1'), lamp2: el.getAttribute('data-ghat-lamp2'),
        walks: el.getAttribute('data-ghat-walks'),
      } : null;
    });
    if (!st) break;
    const match = (shot.phase === undefined || (st.phase === shot.phase))
      && (shot.station === undefined || st.station === shot.station)
      && (shot.posts === undefined || st.posts === shot.posts)
      && (shot.stage === undefined || (st.phase === 'playing' && st.stage === shot.stage))
      && (shot.lamp1 === undefined || st.lamp1 === shot.lamp1)
      && (shot.lamp2 === undefined || st.lamp2 === shot.lamp2)
      && (shot.walks === undefined || st.walks === shot.walks);
    if (match) { ok = true; break; }
    await page.waitForTimeout(25);
  }
  if (!ok) { console.log(`missed ${shot.name}`); continue; }
  await page.waitForTimeout(shot.delay);
  await page.screenshot({ path: path.join(outDir, `${shot.name}.png`) });
  console.log(`shot ${shot.name} at ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
try {
  await page.waitForSelector('[data-ghat-result]', { timeout: 60000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(outDir, '13-report.png'), fullPage: true });
  console.log('shot 13-report');
} catch { console.log('missed 13-report'); }
console.log('errors:', JSON.stringify(errors.slice(0, 30), null, 1));
await browser.close();
