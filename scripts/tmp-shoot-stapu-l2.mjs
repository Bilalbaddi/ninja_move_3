// tmp-shoot-stapu-l2.mjs — screenshot the Stapu Champion Level 2 "How it
// Works" scene in the real card flow, card by card, deck paused, the scene
// frozen at exact clip times through the dev-only `window.__instructionSceneT`
// hook; then the dev harness route for the same clip.
//   node scripts/tmp-shoot-stapu-l2.mjs [outDir] [width] [height] [only=card1,harness]
import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const base = process.env.BASE ?? 'http://localhost:3111';
const width = Number(process.argv[3] ?? 390);
const height = Number(process.argv[4] ?? 844);
const outDir = path.resolve(process.argv[2] ?? `Claude outputs/stapu-l2-how-it-works-check/${width}x${height}`);
const only = (process.argv[5] ?? '').split(',').filter(Boolean);
const chromeExe = process.env.CHROME_PATH
  ?? path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe');
fs.mkdirSync(outDir, { recursive: true });

// Clip times, from clips/stapu-champion-l2.ts's STAPU_L2_ATTEMPTS: reach R,
// touch T (or her limit on a miss), home H, filed H + 150.
const att = (n, leg, box, what, R, T, H) => {
  const tag = `${String(n).padStart(2, '0')}-${leg}-${box}-${what}`;
  return [[`b-reach-mid-${tag}`, Math.round((R + T) / 2)], [`c-${what === 'miss' ? 'limit' : 'touch'}-${tag}`, what === 'miss' ? T : T + 75], [`d-home-${tag}`, H + 100]];
};
const further = (n, leg, box, H) => [[`e-further-out-${String(n).padStart(2, '0')}-${leg}-${box}`, H + 150 + 300]];
const FRAMES = {
  1: [['a-stance-R', 1450], ...att(1, 'R', 'side', '0.5', 2100, 2660, 3370), ...further(1, 'R', 'side', 3370),
    ...att(2, 'R', 'cross', '0.5', 4370, 4930, 5640), ['e-further-out-02-R-cross', 6085]],
  2: [['a-foot-down', 6400], ['b-both-feet', 8200], ['c-back-on-R', 10300], ['d-stance-held-R', 11450]],
  3: [['a-stance-R', 11600], ...att(3, 'R', 'side', '0.6', 12190, 12830, 13620), ...further(3, 'R', 'side', 13620)],
  4: [...att(4, 'R', 'cross', '0.6', 14620, 15420, 16370), ...further(4, 'R', 'cross', 16370),
    ...att(5, 'R', 'side', '0.7', 17370, 18090, 18960), ...further(5, 'R', 'side', 18960)],
  5: [...att(6, 'R', 'cross', 'miss', 19960, 20760, 21560), ...att(7, 'R', 'side', '0.8', 22560, 23360, 24310), ...further(7, 'R', 'side', 24310),
    ...att(8, 'R', 'cross', 'miss', 25310, 26110, 26910), ['f-cross-closes', 27500],
    ...att(9, 'R', 'side', 'miss', 27910, 28710, 29510), ...att(10, 'R', 'side', 'miss', 30510, 31310, 32110), ['f-side-closes', 32700]],
  6: [['a-feet-down', 33600], ['b-both-feet-pause', 34600], ['c-stance-L', 36050], ...att(1, 'L', 'side', '0.5', 36810, 37370, 38080), ...further(1, 'L', 'side', 38080),
    ...att(2, 'L', 'cross', '0.5', 39080, 39640, 40350), ['g-start', 42300]],
};

const browser = await chromium.launch({
  executablePath: fs.existsSync(chromeExe) ? chromeExe : undefined,
  headless: true,
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
});
const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });

const setT = async (ms) => {
  await page.evaluate((t) => { window.__instructionSceneT = t; }, ms);
  await page.waitForTimeout(500);
};

if (!only.length || only.some((o) => o.startsWith('card'))) {
  await page.goto(`${base}/app/games/stapu-champion-l2`, { waitUntil: 'networkidle', timeout: 240000 });
  await page.evaluate(() => {
    localStorage.setItem('kriya-demographics', JSON.stringify({
      state: { demographics: { age: 30, gender: 'female', capturedAt: new Date().toISOString(), claimed: false } }, version: 1,
    }));
    localStorage.setItem('isotropy-pain-gate-v2', JSON.stringify({ regions: [], severity: 'none', at: new Date().toISOString() }));
  });
  await page.reload({ waitUntil: 'networkidle' });
  const pauseBtn = page.getByRole('button', { name: 'Pause the cards' });
  for (let i = 0; i < 8 && !(await pauseBtn.count()); i += 1) {
    const cta = page.locator('button').filter({ hasText: /big court|start|begin|continue|next|join|ready|got it/i }).first();
    if (await cta.count()) { await cta.click().catch(() => {}); }
    await page.waitForTimeout(2500);
  }
  await setT(40);
  await page.waitForTimeout(8000);
  await pauseBtn.click();
  for (let i = 0; i < 8; i += 1) await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(600);
  for (let c = 1; c <= 6; c += 1) {
    for (const [label, ms] of FRAMES[c]) {
      const name = `card${c}-${label}`;
      if (only.length && !only.some((o) => name.startsWith(o))) continue;
      await setT(ms);
      await page.screenshot({ path: path.join(outDir, `${name}.png`) });
      console.log('captured', name, Math.round(ms));
    }
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(700);
  }
  const text = await page.evaluate(() => document.body.innerText.slice(0, 400));
  console.log('text:', JSON.stringify(text));
}

// The dev harness route, frozen at a few instants across the clip.
if (!only.length || only.some((o) => o.startsWith('harness'))) {
  const H = [['a-stance-R', 1450], ['b-touch-01-R-side-0.5', 2735], ['c-touch-04-R-cross-0.6', 15495], ['d-touch-07-R-side-0.8', 23435], ['e-limit-06-R-cross-miss', 20760], ['f-limit-09-R-side-miss', 28710], ['g-closed', 32700]];
  for (const [label, ms] of H) {
    await page.goto(`${base}/dev/instruction-scene?clip=stapu-champion-l2&t=${ms}`, { waitUntil: 'networkidle', timeout: 240000 });
    await page.waitForTimeout(3000);
    await page.screenshot({ path: path.join(outDir, `harness-${label}.png`) });
    console.log('captured harness', label, ms);
  }
}
console.log('errors:', JSON.stringify(errors.slice(0, 12)));
await browser.close();
