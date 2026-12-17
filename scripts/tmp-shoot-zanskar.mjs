// tmp-shoot-zanskar.mjs — screenshot the Zanskar Ice Crossing "How it Works"
// scene in the real card flow, card by card, deck paused, scene frozen at
// exact clip times through the dev-only `window.__instructionSceneT` hook;
// then the dev harness route for the same clip.
//   node scripts/tmp-shoot-zanskar.mjs [outDir] [width] [height] [only=card1,card3]
import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const base = 'http://localhost:3111';
const outDir = path.resolve(process.argv[2] ?? 'Claude outputs/zanskar-how-it-works-check');
const width = Number(process.argv[3] ?? 390);
const height = Number(process.argv[4] ?? 844);
const only = (process.argv[5] ?? '').split(',').filter(Boolean);
const chromeExe = process.env.CHROME_PATH
  ?? path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe');
fs.mkdirSync(outDir, { recursive: true });

// Clip times, from clips/zanskar-ice-crossing.ts's ZANSKAR_MARCHES (a march at
// the 2.0 s pace starting at S: top S+600, hold to S+900, down S+1700).
// Top = mid-hold; mid-lowering = halfway down.
const M = (S) => ({ top: S + 750, lower: S + 1300 });
const FRAMES = {
  1: [['a-flat', 200], ['b-mid-lift', 1000], ['c-bridge-hold', 1800], ['d-top-L', M(2000).top], ['e-mid-lowering-L', M(2000).lower],
    ['f-top-R', M(4000).top], ['g-mid-lowering-R', M(4000).lower]],
  2: [['a-flat', 7500], ['b-mid-lift', 8300], ['c-bridge-hold', 9400], ['d-bridge-hold-late', 10250]],
  3: [['a-bridge-hold', 10400], ['b-top-L', M(10500).top], ['c-mid-lowering-L', M(10500).lower]],
  // Card 4's right march: hold 800, lower 1300.
  4: [['a-bridge-hold', 12800], ['b-top-R', 13900], ['c-mid-lowering-R', 14950]],
  5: [['a-bridge-hold', 16200], ['b-top-L', M(16300).top], ['c-mid-lowering-L', M(16300).lower], ['c2-plus-one-march', 18150], ['d-top-R', M(18300).top],
    ['e-mid-lowering-R', M(18300).lower]],
  6: [['a-bridge-hold', 20600], ['b-top-L', M(20700).top], ['c-mid-lowering-L', M(20700).lower], ['d-top-R', M(22700).top],
    ['e-ice-crystal-1', 30300], ['f-top-fastest-R', 35575], ['g-ice-crystal-2', 36300]],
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
  await page.waitForTimeout(450);
};

if (!only.length || only.some((o) => o.startsWith('card'))) {
  await page.goto(`${base}/app/games/zanskar-ice-crossing`, { waitUntil: 'networkidle', timeout: 240000 });
  await page.evaluate(() => {
    localStorage.setItem('kriya-demographics', JSON.stringify({
      state: { demographics: { age: 30, gender: 'female', capturedAt: new Date().toISOString(), claimed: false } }, version: 1,
    }));
    localStorage.setItem('isotropy-pain-gate-v2', JSON.stringify({ regions: [], severity: 'none', at: new Date().toISOString() }));
  });
  await page.reload({ waitUntil: 'networkidle' });
  await page.screenshot({ path: path.join(outDir, `_intro.png`) });
  const cta = page.locator('button').filter({ hasText: /start|begin|continue|ice|ready|go/i }).first();
  await cta.waitFor({ state: 'visible', timeout: 30000 }).catch(() => {});
  if (await cta.count()) { console.log('cta:', await cta.innerText()); await cta.click(); }
  await setT(40);
  await page.waitForTimeout(7000);
  await page.getByRole('button', { name: 'Pause the cards' }).click(); // pause the deck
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
  const text = await page.evaluate(() => document.body.innerText.slice(0, 300));
  console.log('text:', JSON.stringify(text));
}

// The dev harness route, frozen at the same instants of card 1.
if (!only.length || only.some((o) => o.startsWith('harness'))) {
  for (const [label, ms] of FRAMES[1]) {
    await page.goto(`${base}/dev/instruction-scene?clip=zanskar-ice-crossing&t=${ms}`, { waitUntil: 'networkidle', timeout: 180000 });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: path.join(outDir, `harness-${label}.png`) });
    console.log('captured harness', label, ms);
  }
}
console.log('errors:', JSON.stringify(errors.slice(0, 10)));
await browser.close();
