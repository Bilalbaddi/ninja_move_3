/** check-audio.mjs — every audio file in the spec must load and decode in a real Chromium. */
import { chromium } from 'playwright-core';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';

const base = process.argv[2] ?? 'http://localhost:3111';
const spec = JSON.parse(fs.readFileSync('src/config/games/audio-spec.json', 'utf8'));
const exe = process.env.CHROME_PATH ?? path.join(os.homedir(), 'AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe');
const browser = await chromium.launch({ executablePath: exe, headless: true });
const page = await (await browser.newContext()).newPage();
await page.goto(`${base}/dev/worlds?game=bhangra-kickback`, { waitUntil: 'networkidle' });
const urls = Object.values(spec).flatMap((g) => [...Object.values(g.sfx), ...Object.values(g.voice)].map((e) => g.base + e.file));
const results = await page.evaluate(async (list) => Promise.all(list.map((u) => new Promise((res) => {
  const a = new Audio(u); const done = (ok, d) => res({ u, ok, d });
  a.oncanplaythrough = () => done(true, a.duration); a.onerror = () => done(false, 0);
  a.load(); setTimeout(() => done(false, -1), 8000);
}))), urls);
await browser.close();
const bad = results.filter((r) => !r.ok);
console.log(`${results.length - bad.length}/${results.length} files loaded and decoded in Chromium; total playable ${results.reduce((a, r) => a + (r.d > 0 ? r.d : 0), 0).toFixed(0)} s`);
if (bad.length) { console.error('FAILED', bad); process.exit(1); }
