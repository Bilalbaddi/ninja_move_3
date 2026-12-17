// tmp-shoot-stapu-l3.mjs — screenshot the Stapu Champion Level 3 "How it
// Works" scene in the real card flow, card by card, deck paused, the scene
// frozen at exact clip times through the dev-only `window.__instructionSceneT`
// hook; then the dev harness route for the same clip.
//   node scripts/tmp-shoot-stapu-l3.mjs [outDir] [width] [height] [only=card1,harness]
import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const base = process.env.BASE ?? 'http://localhost:3111';
const width = Number(process.argv[3] ?? 390);
const height = Number(process.argv[4] ?? 844);
const outDir = path.resolve(process.argv[2] ?? `Claude outputs/stapu-l3-how-it-works-check/${width}x${height}`);
const only = (process.argv[5] ?? '').split(',').filter(Boolean);
const chromeExe = process.env.CHROME_PATH
  ?? path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe');
fs.mkdirSync(outDir, { recursive: true });

// Clip times, from clips/stapu-champion-l3.ts's STAPU_L3_ATTEMPTS:
// [gather, push (deepest gather), take-off, apex, touchdown, deepest landing, settled] per hop.
const FRAMES = {
  1: [['a-two-feet', 200], ['b-ready-R', 2400], ['c-gather-deepest', 3100], ['d-flight-apex', 3360], ['e-landing-deepest', 3660],
    ['f-mid-hold', 4550], ['g-apex-back', 6150], ['h-back-in-centre', 7300]],
  2: [['a-foot-down', 8300], ['b-both-feet', 10000], ['c-back-on-R', 12100], ['d-ready-held', 13500]],
  3: [['a-lit', 14100], ['b-gather-deepest', 14580], ['c-push-off', 14670], ['d-flight-apex', 14830], ['e-touchdown', 14960], ['f-landing-deepest', 15170]],
  4: [['a-mid-hold', 16300], ['b-apex-back', 17620], ['c-landing-deepest-back', 17920], ['d-back-in-centre', 18800]],
  5: [['a-ready', 19300], ['b-gather-deepest', 19760], ['c-flight-apex', 20020], ['d-landing-deepest', 20320], ['e-mid-hold', 21200], ['f-back-in-centre', 24000]],
  6: [['a-gather-deepest', 24940], ['b-flight-apex', 25190], ['c-landing-deepest', 25530], ['d-mid-hold', 26400], ['e-round-cheer', 29900],
    ['f-both-feet', 31300], ['g-ready-L', 33500], ['h-gather-L', 34420], ['i-apex-L', 34680], ['j-landing-deepest-L', 34980],
    ['k-mid-hold-L', 36000], ['l-back-in-centre-L', 38700], ['m-end', 40700]],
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
  await page.goto(`${base}/app/games/stapu-champion-l3`, { waitUntil: 'networkidle', timeout: 240000 });
  await page.evaluate(() => {
    localStorage.setItem('kriya-demographics', JSON.stringify({
      state: { demographics: { age: 30, gender: 'female', capturedAt: new Date().toISOString(), claimed: false } }, version: 1,
    }));
    localStorage.setItem('isotropy-pain-gate-v2', JSON.stringify({ regions: [], severity: 'none', at: new Date().toISOString() }));
    // Level 3 opens after a clean Level 2 on this device (`stapu-lock.ts`).
    localStorage.setItem('kriya.cleanRun.v1.stapu-champion-l2', '1');
  });
  await page.reload({ waitUntil: 'networkidle' });
  const pauseBtn = page.getByRole('button', { name: 'Pause the cards' });
  for (let i = 0; i < 8 && !(await pauseBtn.count()); i += 1) {
    const cta = page.locator('button').filter({ hasText: /final|start|begin|continue|next|join|ready|got it/i }).first();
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
  const H = [['a-ready-R', 2400], ['b-flight-apex', 3360], ['c-landing-deepest', 3660], ['d-mid-hold', 4550], ['e-apex-stand-box', 14830], ['f-mid-hold-L', 36000]];
  for (const [label, ms] of H) {
    await page.goto(`${base}/dev/instruction-scene?clip=stapu-champion-l3&t=${ms}`, { waitUntil: 'networkidle', timeout: 240000 });
    await page.waitForTimeout(3000);
    await page.screenshot({ path: path.join(outDir, `harness-${label}.png`) });
    console.log('captured harness', label, ms);
  }
}
console.log('errors:', JSON.stringify(errors.slice(0, 12)));
await browser.close();
