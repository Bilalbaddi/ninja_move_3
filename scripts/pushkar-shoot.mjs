// pushkar-shoot.mjs — screenshot /dev/pushkar at named moments of the scripted demo.
//   node scripts/pushkar-shoot.mjs <outDir> [width] [height] [extraQuery]
// PK_BASE (default http://localhost:3000) points at a running `next dev`.
import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const SHOTS = [
  { name: '01-calib', phase: 'calib', delay: 500 },
  { name: '02-intro', stage: 'intro', delay: 900 },
  { name: '03-intro-late', stage: 'intro', delay: 3200 },
  { name: '04-show-1', stage: 'show', stance: 'sideBySide', delay: 1200 },
  { name: '05-set-1', stage: 'set', stance: 'sideBySide', delay: 700 },
  { name: '06-hold-1', stage: 'hold', stance: 'sideBySide', beat: '4', delay: 150 },
  { name: '07-held-1', stage: 'held', stance: 'sideBySide', delay: 900 },
  { name: '08-show-2', stage: 'show', stance: 'halfForward', delay: 1500 },
  { name: '09-hold-2', stage: 'hold', stance: 'halfForward', beat: '7', delay: 150 },
  { name: '10-held-2', stage: 'held', stance: 'halfForward', delay: 700 },
  { name: '11-ending', stage: 'ending', delay: 1600 },
  { name: '12-ending-late', stage: 'ending', delay: 4200 },
  { name: '13-broke', stage: 'broke', delay: 1200 },
];

// Level 2 (extraQuery "&level=2"): the four stances, the crowd, the low rope and the garland.
const SHOTS_L2 = [
  { name: '01-calib', phase: 'calib', delay: 500 },
  { name: '02-intro', stage: 'intro', delay: 1200 },
  { name: '04-show-1', stage: 'show', stance: 'sideBySide', delay: 1200 },
  { name: '06-hold-1', stage: 'hold', stance: 'sideBySide', beat: '5', delay: 150 },
  { name: '07-held-1', stage: 'held', stance: 'sideBySide', delay: 1000 },
  { name: '09-hold-2', stage: 'hold', stance: 'halfForward', beat: '6', delay: 150 },
  { name: '10-show-3', stage: 'show', stance: 'heelToToe', delay: 1300 },
  { name: '11-set-3', stage: 'set', stance: 'heelToToe', delay: 500 },
  { name: '12-hold-3', stage: 'hold', stance: 'heelToToe', beat: '6', delay: 150 },
  { name: '13-show-4', stage: 'show', stance: 'oneLeg', delay: 1300 },
  { name: '14-hold-4', stage: 'hold', stance: 'oneLeg', beat: '5', delay: 150 },
  { name: '15-held-4', stage: 'held', stance: 'oneLeg', delay: 1100 },
  { name: '16-ending', stage: 'ending', delay: 1700 },
  { name: '17-ending-late', stage: 'ending', delay: 4400 },
  { name: '18-broke', stage: 'broke', delay: 1200 },
];

// Level 3 (extraQuery "&level=3"): the night show, two feet, thirty beats, lanterns and fireworks.
// With "&demoUncross=0:9000" the first hold breaks: 13-broke, 14-show-retry.
const SHOTS_L3 = [
  { name: '01-calib', phase: 'calib', delay: 500 },
  { name: '02-intro', stage: 'intro', delay: 1400 },
  { name: '03-show-L', stage: 'show', turn: '0', delay: 1300 },
  { name: '04-set-L', stage: 'set', turn: '0', delay: 250 },
  { name: '05-set-L-crossed', stage: 'set', turn: '0', delay: 500 },
  { name: '06-hold-L', stage: 'hold', turn: '0', beat: '12', delay: 150 },
  { name: '07-hold-L-late', stage: 'hold', turn: '0', beat: '27', delay: 150 },
  { name: '08-held-L', stage: 'held', turn: '0', delay: 1600 },
  { name: '09-show-R', stage: 'show', turn: '1', delay: 1300 },
  { name: '10-hold-R', stage: 'hold', turn: '1', beat: '6', delay: 150 },
  { name: '11-ending', stage: 'ending', delay: 2300 },
  { name: '12-ending-late', stage: 'ending', delay: 5200 },
  { name: '13-broke', stage: 'broke', delay: 1200 },
  { name: '14-show-retry', stage: 'show', turn: '2', delay: 1300 },
];

const outDir = path.resolve(process.argv[2] ?? 'pushkar-shots');
const W = Number(process.argv[3] ?? '390');
const H = Number(process.argv[4] ?? '844');
const extra = process.argv[5] ?? '';
const base = process.env.PK_BASE ?? 'http://localhost:3000';
const chromeExe = process.env.CHROME_PATH ?? path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe');
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath: chromeExe, headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: Number(process.env.PK_DPR ?? 2) });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', e => errors.push('pageerror: ' + e.message));
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });

await page.goto(`${base}/dev/pushkar?x=1${extra}`, { waitUntil: 'domcontentloaded', timeout: 300000 });
await page.waitForSelector('[data-pk-demo]', { timeout: 300000 });
const t0 = Date.now();
// PK_ONLY=13-broke,11-ending takes just those shots, in that order.
const only = (process.env.PK_ONLY ?? '').split(',').filter(Boolean);
const LIST = extra.includes('level=3') ? SHOTS_L3 : extra.includes('level=2') ? SHOTS_L2 : SHOTS;
const plan = only.length ? only.map(n => LIST.find(s => s.name === n)).filter(Boolean) : LIST;
for (const shot of plan) {
  let ok = false;
  const deadline = Date.now() + (only.length ? 120000 : extra.includes('level=3') ? 70000 : 25000);
  while (Date.now() < deadline) {
    const st = await page.evaluate(() => {
      const el = document.querySelector('[data-pk-demo]');
      return el ? { phase: el.getAttribute('data-pk-phase'), stage: el.getAttribute('data-pk-stage'), stance: el.getAttribute('data-pk-stance'), beat: el.getAttribute('data-pk-beat'), turn: el.getAttribute('data-pk-turn') } : null;
    });
    if (!st) break;
    const match = (shot.phase === undefined || st.phase === shot.phase)
      && (shot.stage === undefined || (st.phase === 'playing' && st.stage === shot.stage))
      && (shot.stance === undefined || st.stance === shot.stance)
      && (shot.beat === undefined || st.beat === shot.beat)
      && (shot.turn === undefined || st.turn === shot.turn);
    if (match) { ok = true; break; }
    await page.waitForTimeout(25);
  }
  if (!ok) { console.log(`missed ${shot.name}`); continue; }
  await page.waitForTimeout(shot.delay);
  await page.screenshot({ path: path.join(outDir, `${shot.name}.png`) });
  console.log(`shot ${shot.name} at ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
try {
  await page.waitForSelector('[data-pk-result]', { timeout: 60000 });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(outDir, '99-report.png'), fullPage: true });
  console.log('shot 99-report');
} catch { console.log('missed 99-report'); }
console.log('errors:', JSON.stringify(errors.slice(0, 30), null, 1));
await browser.close();
