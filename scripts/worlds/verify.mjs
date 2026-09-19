/**
 * verify.mjs — real-browser gates for a world.
 *
 *   node scripts/worlds/verify.mjs <slug> [--base http://localhost:3111] [--throttle 4]
 *
 *  1. pixel audit: with the atmosphere off, no element pixel lands in a HUD keep-out or the centre cue region
 *  2. flash rate: repScored every 500 ms + the finale; luminance reversals per second must be <= 3
 *  3. frame cost of the world layer, "before" (what the old fun layer drew) vs "after", CPU-throttled
 *     (desktop Chromium with --throttle x CPU slow-down is the stand-in for a mid-range Android; it is NOT a phone)
 * Writes docs/worlds/<slug>-verify.json and exits non-zero on a failed gate.
 */
import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const args = process.argv.slice(2);
const slug = args[0];
const flag = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const base = flag('--base', 'http://localhost:3111');
const throttle = Number(flag('--throttle', '4'));
const chromeExe = process.env.CHROME_PATH ?? path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe');

const browser = await chromium.launch({ executablePath: chromeExe, headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.goto(`${base}/dev/worlds?game=${slug}`, { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__world && window.__world.info().ready, null, { timeout: 60000 });

const out = { slug, when: new Date().toISOString() };
out.pixelAudit = await page.evaluate(() => window.__world.pixelAudit());
out.flash500 = await page.evaluate(() => window.__world.flashProbe(6000, 500));
out.flash250 = await page.evaluate(() => window.__world.flashProbe(4000, 250));

const cdp = await ctx.newCDPSession(page);
const perf = {};
for (const rate of [1, throttle]) {
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  const before = await page.evaluate(() => window.__world.play(8000, 'before'));
  const after = await page.evaluate(() => window.__world.play(8000, 'after'));
  perf[`cpu${rate}x`] = { before, after };
}
out.perf = perf;
await browser.close();

fs.mkdirSync('docs/worlds', { recursive: true });
fs.writeFileSync(`docs/worlds/${slug}-verify.json`, JSON.stringify(out, null, 2));
console.log(JSON.stringify(out, null, 2));
const fail = [];
if (out.pixelAudit.violations.length) fail.push(`pixel audit: ${out.pixelAudit.violations.length} violations`);
if (out.flash500.maxReversalsPerSecond > 3) fail.push(`flash@500ms ${out.flash500.maxReversalsPerSecond}/s`);
if (out.flash250.maxReversalsPerSecond > 3) fail.push(`flash@250ms ${out.flash250.maxReversalsPerSecond}/s`);
if (fail.length) { console.error('FAILED:', fail.join('; ')); process.exit(1); }
