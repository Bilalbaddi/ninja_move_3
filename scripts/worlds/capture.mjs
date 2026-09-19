/**
 * capture.mjs — contact sheets from a real browser run.
 *
 *   node scripts/worlds/capture.mjs <slug> [--base http://localhost:3111] [--reduced]
 *
 * Drives /dev/worlds (which replays the game's recorded real-engine event timeline into
 * the same world runtime / overlay / end screen the game layers use, over a synthetic
 * camera) and saves screenshots at t = 2, 9, 11, 18, 21, 25 s, at a repScored burst, at a
 * collectibleEarned collect, and on the end screen, plus one contact-sheet.png montage.
 */
import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as os from 'node:os';

const args = process.argv.slice(2);
const slug = args[0];
const flag = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const base = flag('--base', 'http://localhost:3111');
const reduced = args.includes('--reduced');
if (!slug) { console.error('usage: capture.mjs <slug>'); process.exit(1); }

const chromeExe = process.env.CHROME_PATH
  ?? path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe');
const outDir = path.resolve('docs/worlds', `${slug}-contact-sheet${reduced ? '-reduced' : ''}`);
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath: chromeExe, headless: true, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.error('pageerror', e.message));
await page.goto(`${base}/dev/worlds?game=${slug}${reduced ? '&reduced=1' : ''}`, { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__world && window.__world.info().ready, null, { timeout: 60000 });
const info = await page.evaluate(() => window.__world.info());

const firstRep = info.events.find((e) => e.name === 'repScored');
const firstCollect = info.events.find((e) => e.name === 'collectibleEarned');
const shots = [
  ['01-t02s', 2000], ['02-t09s', 9000], ['03-t11s', 11000], ['04-t18s', 18000], ['05-t21s', 21000], ['06-t25s', 25000],
  ['07-rep-burst', (firstRep?.t ?? 3000) + 110], ['08-collect', (firstCollect?.t ?? 6000) + 330],
];
const stage = page.locator('[data-testid="harness-stage"]');
const files = [];
for (const [name, ms] of shots) {
  await page.evaluate((t) => window.__world.seek(t), ms);
  await page.waitForTimeout(120);
  const file = path.join(outDir, `${name}.png`);
  await stage.screenshot({ path: file });
  files.push([name, file]);
}
await page.evaluate(() => { window.__world.seek(30000); window.__world.showEnd(); });
await page.waitForTimeout(3200); // the haul counts up
const endFile = path.join(outDir, '09-end-screen.png');
await stage.screenshot({ path: endFile });
files.push(['09-end-screen', endFile]);

// Montage: one image, 3 x 3, so the sheet can be read at a glance.
const html = `<body style="margin:0;background:#111;display:grid;grid-template-columns:repeat(5,1fr);gap:8px;padding:8px;width:1900px">${
  files.map(([n, f]) => `<figure style="margin:0;color:#ddd;font:14px sans-serif"><img src="file:///${f.replace(/\\/g, '/')}" style="width:100%"><figcaption>${n}</figcaption></figure>`).join('')
}</body>`;
const sheetPage = await ctx.newPage();
await sheetPage.setViewportSize({ width: 1916, height: 1200 });
const htmlFile = path.join(outDir, '_sheet.html');
fs.writeFileSync(htmlFile, html);
await sheetPage.goto(`file:///${htmlFile.replace(/\\/g, '/')}`);
await sheetPage.waitForTimeout(500);
await sheetPage.screenshot({ path: path.join(outDir, 'contact-sheet.png'), fullPage: true });
fs.unlinkSync(htmlFile);
await browser.close();
console.log(`wrote ${files.length} screenshots + contact-sheet.png to ${outDir}`);
