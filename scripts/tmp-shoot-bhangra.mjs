// tmp-shoot-bhangra.mjs — screenshot the Bhangra Kickback "How it Works" scene
// in the real card flow, card by card, deck paused, scene frozen at exact clip
// times through the dev-only `window.__instructionSceneT` hook; then the dev
// harness route for the same clip.
//   node scripts/tmp-shoot-bhangra.mjs [outDir] [width] [height] [only=card1,card3]
import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const base = 'http://localhost:3111';
const outDir = path.resolve(process.argv[2] ?? 'Claude outputs/bhangra-how-it-works-check');
const width = Number(process.argv[3] ?? 390);
const height = Number(process.argv[4] ?? 844);
const only = (process.argv[5] ?? '').split(',').filter(Boolean);
const chromeExe = process.env.CHROME_PATH
  ?? path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe');
fs.mkdirSync(outDir, { recursive: true });

// Clip times, from clips/bhangra-kickback.ts's BHANGRA_KICKS (a kick at the
// 2.4 s pace starting at S: bent S+500, top S+900, hold to S+1150, lowered
// S+1700). Start = just before the weight shifts; mid-lower = halfway down.
const K = (S) => ({ start: S - 100, bend: S + 500, top: S + 1025, lower: S + 1425 });
const FRAMES = {
  1: [['a-start', K(400).start], ['b-bend-end-R', K(400).bend], ['c-top-R', K(400).top], ['d-mid-lowering-R', K(400).lower],
    ['e-top-L', K(2800).top]],
  2: [['a-start', 6500], ['b-held', 7600], ['c-held-late', 8900]],
  3: [['a-start', K(10300).start], ['b-bend-end-R', K(10300).bend], ['c-top-R', K(10300).top], ['d-mid-lowering-R', K(10300).lower]],
  // Card 4's left kick: hold 900, lower 1000, set 550.
  4: [['a-start', 14200], ['b-bend-end-L', 14800], ['c-top-L', 15650], ['d-mid-lowering-L', 16600]],
  5: [['a-start', K(19300).start], ['b-bend-end-R', K(19300).bend], ['c-top-R', K(19300).top], ['d-mid-lowering-R', K(19300).lower]],
  6: [['a-start', K(23300).start], ['b-bend-end-R', K(23300).bend], ['c-top-R', K(23300).top], ['d-mid-lowering-R', K(23300).lower],
    ['e-dhol-beat-1', 29717], ['f-top-fastest-R', 32826], ['g-dhol-beat-2', 35304]],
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
  await page.goto(`${base}/app/games/bhangra-kickback`, { waitUntil: 'networkidle', timeout: 180000 });
  await page.evaluate(() => {
    localStorage.setItem('kriya-demographics', JSON.stringify({
      state: { demographics: { age: 30, gender: 'female', capturedAt: new Date().toISOString(), claimed: false } }, version: 1,
    }));
    localStorage.setItem('isotropy-pain-gate-v2', JSON.stringify({ regions: [], severity: 'none', at: new Date().toISOString() }));
  });
  await page.reload({ waitUntil: 'networkidle' });
  const cta = page.locator('button').filter({ hasText: /join the circle|start|begin|continue/i }).first();
  await cta.waitFor({ state: 'visible', timeout: 30000 }).catch(() => {});
  if (await cta.count()) await cta.click();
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
    await page.goto(`${base}/dev/instruction-scene?clip=bhangra-kickback&t=${ms}`, { waitUntil: 'networkidle', timeout: 180000 });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: path.join(outDir, `harness-${label}.png`) });
    console.log('captured harness', label, ms);
  }
}
console.log('errors:', JSON.stringify(errors.slice(0, 10)));
await browser.close();
