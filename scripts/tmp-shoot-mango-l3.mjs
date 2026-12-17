// tmp-shoot-mango-l3.mjs — screenshot the Mango Season Level 3 "How it
// Works" scene in the real card flow, card by card, deck paused, the scene
// frozen at exact clip times through the dev-only `window.__instructionSceneT`
// hook; then the dev harness route for the same clip.
//   node scripts/tmp-shoot-mango-l3.mjs [outDir] [width] [height] [only=card1,harness]
import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const base = 'http://localhost:3111';
const width = Number(process.argv[3] ?? 390);
const height = Number(process.argv[4] ?? 844);
const outDir = path.resolve(process.argv[2] ?? `Claude outputs/mango-l3-how-it-works-check/${width}x${height}`);
const only = (process.argv[5] ?? '').split(',').filter(Boolean);
const chromeExe = process.env.CHROME_PATH
  ?? path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe');
fs.mkdirSync(outDir, { recursive: true });

// Clip times, from clips/mango-season-l3.ts's MANGO_L3_REPS (glow 5800 + i * 11703); the ending from 96524.
const G = [5800, 17503, 29206, 40909, 52612, 64315, 76018, 87721];
const END = 96524;
const at = (i, d) => G[i] + d;
const FRAMES = {
  1: [['a-glow', at(0, 200)], ['b-dip', at(0, 1450)], ['c-takeoff', at(0, 1680)], ['d-apex', at(0, 1850)], ['e-touch', at(0, 2013)], ['f-absorb', at(0, 2300)]],
  2: [['a-land', at(0, 2150)], ['b-hold', at(0, 3100)], ['c-golden', at(0, 4250)], ['d-golden-raise', at(0, 4650)]],
  3: [['a-cue', at(0, 5100)], ['b-down', at(0, 5900)], ['c-bottom', at(0, 6600)], ['d-flight', at(0, 6900)], ['e-basket', at(0, 7250)], ['f-rise', at(0, 7700)], ['g-stood', at(0, 8600)]],
  4: [['a-start', 200], ['b-arms-up', 1500], ['c-down', 2500]],
  5: [['a-breath', at(4, -1700)], ['b-glow5', at(4, 300)], ['c-apex5', at(4, 1860)], ['d-golden5-part', at(4, 4400)], ['e-bottom5', at(4, 6600)], ['f-stood5', at(4, 8600)]],
  6: [['a-hold8', at(7, 3000)], ['b-golden8', at(7, 4400)], ['c-bottom8', at(7, 6600)], ['d-ending', END + 1200], ['e-ending2', END + 2600], ['f-ending3', END + 4500]],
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
ctx.on('response', (r) => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });

const setT = async (ms) => {
  await page.evaluate((t) => { window.__instructionSceneT = t; }, ms);
  await page.waitForTimeout(500);
};

if (!only.length || only.some((o) => o.startsWith('card'))) {
  await page.goto(`${base}/app/games/mango-season-l3`, { waitUntil: 'networkidle', timeout: 240000 });
  await page.evaluate(() => {
    localStorage.setItem('kriya-demographics', JSON.stringify({
      state: { demographics: { age: 30, gender: 'female', capturedAt: new Date().toISOString(), claimed: false } }, version: 1,
    }));
    // Level 3 opens after a clean Level 2 (mango-lock.ts); Level 2 after a clean Level 1.
    localStorage.setItem('kriya.cleanRun.v1.mango-season-l1', '1');
    localStorage.setItem('kriya.cleanRun.v1.mango-season-l2', '1');
    localStorage.setItem('isotropy-pain-gate-v2', JSON.stringify({ regions: [], severity: 'none', at: new Date().toISOString() }));
  });
  await page.reload({ waitUntil: 'networkidle' });
  const pauseBtn = page.getByRole('button', { name: 'Pause the cards' });
  for (let i = 0; i < 8 && !(await pauseBtn.count()); i += 1) {
    const cta = page.locator('button').filter({ hasText: /clear the tree|climb|gather|first lesson|start|begin|continue|next|join|ready|got it/i }).first();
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

if (!only.length || only.some((o) => o.startsWith('harness'))) {
  for (const [label, ms] of [['intro', 4200], ['glow1', at(0, 300)], ['glow3', at(2, 300)], ['glow5', at(4, 300)], ['glow7', at(6, 300)], ['basket8', at(7, 7600)], ['end-umbrella', END + 1500], ['end-rain', END + 3500]]) {
    await page.goto(`${base}/dev/instruction-scene?clip=mango-season-l3&t=${ms}`, { waitUntil: 'networkidle', timeout: 240000 });
    await page.waitForTimeout(3000);
    await page.screenshot({ path: path.join(outDir, `harness-${label}.png`) });
    console.log('captured harness', label, ms);
  }
}
console.log('errors:', JSON.stringify(errors.slice(0, 12)));
await browser.close();
