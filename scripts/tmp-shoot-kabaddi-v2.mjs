// tmp-shoot-kabaddi-v2.mjs — screenshot the Kabaddi "How it Works" scene.
//   node scripts/tmp-shoot-kabaddi-v2.mjs harness <label>:<ms> ...
//   node scripts/tmp-shoot-kabaddi-v2.mjs flow
import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const [mode, ...rest] = process.argv.slice(2);
const base = 'http://localhost:3111';
const chromeExe = process.env.CHROME_PATH
  ?? path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe');
const outDir = path.resolve('Claude outputs/kabaddi-how-it-works-check-v2');
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: fs.existsSync(chromeExe) ? chromeExe : undefined,
  headless: true,
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
});
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

const setT = async (ms) => {
  await page.evaluate((t) => { window.__instructionSceneT = t; }, ms);
  await page.waitForTimeout(400);
};

if (mode === 'harness') {
  for (const spec of rest) {
    const [label, ms] = spec.split(':');
    await page.goto(`${base}/dev/instruction-scene?clip=kabaddi-raiders-haryana&t=${ms}`, { waitUntil: 'networkidle', timeout: 120000 });
    await page.waitForTimeout(3500);
    await page.locator('[data-testid="instruction-scene-box"]').screenshot({ path: path.join(outDir, `${label}.png`) });
    console.log('captured', label, ms);
  }
} else {
  // The real product flow, card by card, with the deck paused and the scene
  // frozen at exact clip times through the dev-only hook.
  await page.goto(`${base}/app/games/kabaddi-raiders-haryana`, { waitUntil: 'networkidle', timeout: 120000 });
  await page.evaluate(() => {
    localStorage.setItem('kriya-demographics', JSON.stringify({
      state: { demographics: { age: 30, gender: 'female', capturedAt: new Date().toISOString(), claimed: false } }, version: 1,
    }));
    localStorage.setItem('isotropy-pain-gate-v2', JSON.stringify({ regions: [], severity: 'none', at: new Date().toISOString() }));
  });
  await page.reload({ waitUntil: 'networkidle' });
  const cta = page.locator('button').filter({ hasText: /raid|start|begin|enter/i }).first();
  await cta.waitFor({ state: 'visible', timeout: 20000 }).catch(() => {});
  if (await cta.count()) await cta.click();
  await setT(1500);
  await page.waitForTimeout(6000);
  await page.keyboard.press('Space'); // pause the deck
  const frames = JSON.parse(rest[0]);
  const cards = await page.evaluate(() => document.querySelectorAll('[aria-hidden="true"] > div[style*="flex: 1"]').length);
  // Back to card 1.
  for (let i = 0; i < 8; i += 1) await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(500);
  for (let c = 1; c <= 6; c += 1) {
    const list = frames[String(c)] ?? frames.all;
    for (const [label, ms] of list) {
      await setT(ms);
      await page.screenshot({ path: path.join(outDir, `card${c}-${label}.png`) });
      console.log('captured card', c, label, ms);
    }
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(700);
  }
  const text = await page.evaluate(() => document.body.innerText.slice(0, 400));
  console.log('text:', JSON.stringify(text), 'segments', cards);
}
console.log('errors:', JSON.stringify(errors.slice(0, 10)));
await browser.close();
