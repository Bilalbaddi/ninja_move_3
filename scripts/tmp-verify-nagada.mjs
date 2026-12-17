/**
 * verify-nagada.mjs — drive the real product flow to Nagada Duel's
 * "How it Works" screen and screenshot the live 3D scene.
 *
 *   node verify-nagada.mjs [--base http://localhost:3111]
 */
import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const args = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const base = flag('--base', 'http://localhost:3111');

const chromeExe = process.env.CHROME_PATH
  ?? path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe');
const outDir = path.resolve('C:/Users/BILALB~1/AppData/Local/Temp/claude/nagada-verify');
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: fs.existsSync(chromeExe) ? chromeExe : undefined,
  headless: true,
  args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'],
});
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
const consoleErrors = [];
page.on('console', (msg) => { if (msg.type() === 'error') consoleErrors.push(msg.text()); });
page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + e.message));

await page.goto(`${base}/app/games/nagada-duel`, { waitUntil: 'networkidle', timeout: 60000 });

// Seed demographics + pain-gate so the flow skips straight past intake.
await page.evaluate(() => {
  localStorage.setItem('kriya-demographics', JSON.stringify({
    state: { demographics: { age: 30, gender: 'female', capturedAt: new Date().toISOString(), claimed: false } },
    version: 1,
  }));
  localStorage.setItem('isotropy-pain-gate-v2', JSON.stringify({
    regions: [], severity: 'none', at: new Date().toISOString(),
  }));
});
await page.reload({ waitUntil: 'networkidle' });

await page.screenshot({ path: path.join(outDir, '00-poster.png') });

// The poster screen's CTA advances to instructions (demographics/pain known).
const cta = page.getByRole('button', { name: /enter the duel/i });
await cta.waitFor({ state: 'visible', timeout: 15000 });
await cta.click();

// Give the idle-loaded 3D stage time to fetch the body and fade in.
await page.waitForTimeout(6000);
await page.screenshot({ path: path.join(outDir, '01-instructions-t0.png') });

const hasCanvas = await page.evaluate(() => !!document.querySelector('canvas'));
console.log('canvas present:', hasCanvas);
console.log('console errors:', JSON.stringify(consoleErrors, null, 2));

// A few more frames at different points in the loop, to see both plank states
// and the flourish.
for (const [label, ms] of [['02-forearms', 2200], ['03-hands', 3600], ['04-decoy', 4500], ['05-flourish', 6700]]) {
  await page.waitForTimeout(ms - (label === '02-forearms' ? 0 : 0));
}
await page.waitForTimeout(3000);
await page.screenshot({ path: path.join(outDir, '06-later.png') });

await browser.close();
console.log('wrote screenshots to', outDir);
