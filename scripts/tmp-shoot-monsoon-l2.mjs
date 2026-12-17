// tmp-shoot-monsoon-l2.mjs — screenshot the Monsoon Lane Level 2 "How it
// Works" scene in the real card flow, card by card, deck paused, the scene
// frozen at exact clip times through the dev-only `window.__instructionSceneT`
// hook; then the dev harness route for the same clip.
//   node scripts/tmp-shoot-monsoon-l2.mjs [outDir] [width] [height] [only=card1,harness]
import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const base = 'http://localhost:3111';
const width = Number(process.argv[3] ?? 390);
const height = Number(process.argv[4] ?? 844);
const outDir = path.resolve(process.argv[2] ?? `Claude outputs/monsoon-l2-how-it-works-check/${width}x${height}`);
const only = (process.argv[5] ?? '').split(',').filter(Boolean);
const chromeExe = process.env.CHROME_PATH
  ?? path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe');
fs.mkdirSync(outDir, { recursive: true });

// Clip times, from clips/monsoon-lane-l2.ts's MONSOON_L2_CROSSINGS (go 7250, each crossing 8450 ms).
const FRAMES = {
  1: [['a-call', 6700], ['b-guide', 7100], ['c-shift', 7500], ['d-lift', 8000], ['e-high', 8300], ['f-over', 8550], ['g-far', 8800], ['h-down', 9200]],
  2: [['a-straddle', 9500], ['b-trail-up', 10000], ['c-trail-over', 10450], ['d-down', 10900]],
  3: [['a-ring', 11800], ['b-ring-full', 13200], ['c-dry', 13500], ['d-ready2', 14800], ['e-call2', 15600]],
  4: [['a-calib', 600], ['b-move', 4500], ['c-move-left', 5300], ['d-on-step', 5900]],
  5: [['a-call2', 15200], ['b-lift2', 16500], ['c-over2', 17000], ['d-trail2', 18900], ['e-hold2', 20500]],
  6: [['a-lift12', 101500], ['b-trail12', 103400], ['c-hold12', 105000], ['d-dry12', 106500], ['e-door', 108500], ['f-home', 112000]],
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
  await page.goto(`${base}/app/games/monsoon-lane-l2`, { waitUntil: 'networkidle', timeout: 240000 });
  await page.evaluate(() => {
    localStorage.setItem('kriya-demographics', JSON.stringify({
      state: { demographics: { age: 30, gender: 'female', capturedAt: new Date().toISOString(), claimed: false } }, version: 1,
    }));
    localStorage.setItem('kriya.cleanRun.v1.monsoon-lane-l1', '1');
    localStorage.setItem('isotropy-pain-gate-v2', JSON.stringify({ regions: [], severity: 'none', at: new Date().toISOString() }));
  });
  await page.reload({ waitUntil: 'networkidle' });
  const pauseBtn = page.getByRole('button', { name: 'Pause the cards' });
  for (let i = 0; i < 8 && !(await pauseBtn.count()); i += 1) {
    const cta = page.locator('button').filter({ hasText: /gather|first lesson|flood|start|begin|continue|next|join|ready|got it|walk|home|step/i }).first();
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
  for (const [label, ms] of [...FRAMES[1], ['intro', 3000]]) {
    await page.goto(`${base}/dev/instruction-scene?clip=monsoon-lane-l2&t=${ms}`, { waitUntil: 'networkidle', timeout: 240000 });
    await page.waitForTimeout(3000);
    await page.screenshot({ path: path.join(outDir, `harness-${label}.png`) });
    console.log('captured harness', label, ms);
  }
}
console.log('errors:', JSON.stringify(errors.slice(0, 12)));
await browser.close();
