// tmp-shoot-bihu.mjs — screenshot the Bihu Boat Race "How it Works" scene in
// the real card flow, card by card, deck paused, scene frozen at exact clip
// times through the dev-only `window.__instructionSceneT` hook.
//   node scripts/tmp-shoot-bihu.mjs [outDir] [width] [height] [only=card1,card3]
import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const base = 'http://localhost:3111';
const outDir = path.resolve(process.argv[2] ?? 'Claude outputs/bihu-how-it-works-check');
const width = Number(process.argv[3] ?? 390);
const height = Number(process.argv[4] ?? 844);
const only = (process.argv[5] ?? '').split(',').filter(Boolean);
const chromeExe = process.env.CHROME_PATH
  ?? path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe');
fs.mkdirSync(outDir, { recursive: true });

// Clip times, from clips/bihu-boat-race.ts's BIHU_STROKES (first stroke of each card).
const P = (start, pace) => {
  const k = pace / 2600;
  return { reach: start + 40, mid: start + 500 * k, end: start + 1000 * k + 120 };
};
const FRAMES = {
  1: [['a-full-reach', P(0, 2600).reach], ['b-mid-pull', P(0, 2600).mid], ['c-end-of-pull', P(0, 2600).end]],
  2: [['a-full-reach', 6500], ['b-held', 7600], ['c-held-late', 8900]],
  3: [['a-full-reach', P(10000, 2600).reach], ['b-mid-pull', P(10000, 2600).mid], ['c-end-of-pull', P(10000, 2600).end]],
  4: [['a-full-reach', P(13000, 2600).reach], ['b-mid-pull', P(13000, 2600).mid], ['c-end-of-pull', P(13000, 2600).end], ['d-mid-return', 15400]],
  5: [['a-full-reach', P(17000, 2600).reach], ['b-mid-pull', P(17000, 2600).mid], ['c-end-of-pull', P(17000, 2600).end]],
  6: [['a-full-reach', P(20000, 2600).reach], ['b-mid-pull', P(20000, 2600).mid], ['c-end-of-pull', P(20000, 2600).end],
    ['d-fifth-stroke-reed', 28500 + 1000 * (1700 / 2600) + 250]],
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

const setT = async (ms) => {
  await page.evaluate((t) => { window.__instructionSceneT = t; }, ms);
  await page.waitForTimeout(450);
};

await page.goto(`${base}/app/games/bihu-boat-race`, { waitUntil: 'networkidle', timeout: 180000 });
await page.evaluate(() => {
  localStorage.setItem('kriya-demographics', JSON.stringify({
    state: { demographics: { age: 30, gender: 'female', capturedAt: new Date().toISOString(), claimed: false } }, version: 1,
  }));
  localStorage.setItem('isotropy-pain-gate-v2', JSON.stringify({ regions: [], severity: 'none', at: new Date().toISOString() }));
});
await page.reload({ waitUntil: 'networkidle' });
const cta = page.locator('button').filter({ hasText: /seat|race|start|begin|enter|row/i }).first();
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
console.log('errors:', JSON.stringify(errors.slice(0, 10)));
await browser.close();
