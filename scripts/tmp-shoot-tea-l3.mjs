// tmp-shoot-tea-l3.mjs — screenshot the Tea Garden of Darjeeling Level 3 "How it
// Works" scene: the dev harness at exact clip times, and the real card flow.
//   node scripts/tmp-shoot-tea-l3.mjs [outDir] [width] [height] [mode=harness|cards] [times=a,b,c]
import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const base = 'http://localhost:3111';
const width = Number(process.argv[3] ?? 390);
const height = Number(process.argv[4] ?? 844);
const outDir = path.resolve(process.argv[2] ?? `Claude outputs/tea-l3-room-check/${width}x${height}`);
const mode = process.argv[5] ?? 'harness';
const times = (process.argv[6] ?? '1500,3200,6250,6750,7250,7600,8100,9400').split(',').map(Number);
const chromeExe = process.env.CHROME_PATH
  ?? path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe');
fs.mkdirSync(outDir, { recursive: true });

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

if (mode === 'harness') {
  for (const ms of times) {
    await page.goto(`${base}/dev/instruction-scene?clip=tea-garden-darjeeling-l3&t=${ms}`, { waitUntil: 'networkidle', timeout: 240000 });
    await page.waitForTimeout(2500);
    await page.locator('[data-testid="instruction-scene-box"]').screenshot({ path: path.join(outDir, `harness-${String(ms).padStart(6, '0')}.png`) });
    console.log('captured harness', ms);
  }
} else {
  await page.goto(`${base}/app/games/tea-garden-darjeeling-l3`, { waitUntil: 'networkidle', timeout: 240000 });
  await page.evaluate(() => {
    localStorage.setItem('kriya-demographics', JSON.stringify({
      state: { demographics: { age: 30, gender: 'female', capturedAt: new Date().toISOString(), claimed: false } }, version: 1,
    }));
    localStorage.setItem('kriya.cleanRun.v1.tea-garden-darjeeling-l1', '1');
    localStorage.setItem('kriya.cleanRun.v1.tea-garden-darjeeling-l2', '1');
    localStorage.setItem('isotropy-pain-gate-v2', JSON.stringify({ regions: [], severity: 'none', at: new Date().toISOString() }));
  });
  await page.reload({ waitUntil: 'networkidle' });
  const pauseBtn = page.getByRole('button', { name: 'Pause the cards' });
  for (let i = 0; i < 8 && !(await pauseBtn.count()); i += 1) {
    const cta = page.locator('button').filter({ hasText: /pluck|garden|slope|tea|gather|first lesson|start|begin|continue|next|join|ready|got it|walk|home|step|paddle/i }).first();
    if (await cta.count()) { await cta.click().catch(() => {}); }
    await page.waitForTimeout(2500);
  }
  await page.waitForTimeout(6000);
  await pauseBtn.click();
  for (let i = 0; i < 8; i += 1) await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(600);
  const setT = async (ms) => {
    await page.evaluate((t) => { window.__instructionSceneT = t; }, ms);
    await page.waitForTimeout(500);
  };
  // times is "card:ms" pairs in cards mode
  let card = 0;
  for (const spec of (process.argv[6] ?? '').split(',').filter(Boolean)) {
    const [c, ms] = spec.split(':').map(Number);
    while (card < c) { await page.keyboard.press('ArrowRight'); card += 1; await page.waitForTimeout(700); }
    await setT(ms);
    await page.screenshot({ path: path.join(outDir, `card${c + 1}-${String(ms).padStart(6, '0')}.png`) });
    console.log('captured card', c + 1, ms);
  }
}
console.log('errors:', JSON.stringify(errors.slice(0, 12)));
await browser.close();
