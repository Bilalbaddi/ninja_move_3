// tmp-shoot-kabaddi.mjs — screenshot the Kabaddi Raiders' Reverse Crunch
// "How it Works" 3D scene at exact clip times via the dev scrub harness.
//
//   node scripts/tmp-shoot-kabaddi.mjs [--base http://localhost:3111]

import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const args = process.argv.slice(2);
const flag = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const base = flag('--base', 'http://localhost:3111');

const chromeExe = process.env.CHROME_PATH
  ?? path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe');
const outDir = path.resolve('Claude outputs/kabaddi-how-it-works-check');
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

// Frames to capture: [label, ms] — rest (start), a mid-rise frame, the top
// hold, and a mid-lowering frame, both reps' worth of coverage.
// Rise uses 'launch' easing (fastest at the start) and lower uses 'fall'
// (slowest at the start), so a true visual midpoint sits EARLIER in the rise
// window and LATER in the lower window than the raw time midpoint.
const FRAMES = [
  ['00-rest-t0', 0],
  ['01-rise-mid-t450', 450],
  ['02-top-hold-t1100', 1100],
  ['03-lowering-mid-t2000', 2000],
  ['04-rest-again-t2300', 2300],
  ['05-rep2-top-t3500', 3500],
];

for (const [label, ms] of FRAMES) {
  await page.goto(`${base}/dev/instruction-scene?clip=kabaddi-raiders-haryana&t=${ms}`, { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForTimeout(1500); // idle-loaded 3D stage: let the body/room fetch + first pose settle
  await page.screenshot({ path: path.join(outDir, `${label}.png`) });
  console.log('captured', label, 'at t=', ms);
}

const hasCanvas = await page.evaluate(() => !!document.querySelector('canvas'));
console.log('canvas present:', hasCanvas);
console.log('console errors:', JSON.stringify(consoleErrors, null, 2));

await browser.close();
console.log('wrote screenshots to', outDir);
