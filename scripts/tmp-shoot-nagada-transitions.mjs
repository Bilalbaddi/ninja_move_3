import { chromium } from 'playwright-core';
import path from 'node:path';
import fs from 'node:fs';

const OUT = path.resolve(process.cwd(), 'five_game_findings', 'nagada-instruction-scene', 'transitions');
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 420, height: 760 }, deviceScaleFactor: 2 });
page.on('console', (msg) => console.log('[console]', msg.type(), msg.text()));
page.on('pageerror', (err) => console.log('[pageerror]', err.message));

await page.goto('http://localhost:3000/dev/instruction-scene', { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForSelector('input[type=range]', { timeout: 30000 });

async function shootAt(ms, label) {
  const slider = page.locator('input[type=range]').first();
  await slider.evaluate((el, v) => {
    const proto = Object.getPrototypeOf(el);
    const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
    setter.call(el, String(v));
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }, ms);
  await page.waitForTimeout(400);
  await page.screenshot({
    path: path.join(OUT, `${label}.png`),
    clip: { x: 20, y: 270, width: 380, height: 330 },
  });
  console.log('shot', label, 'at', ms);
}

await page.waitForTimeout(2000);

// Held poses, for reference.
await shootAt(0, '00-hands-held');
await shootAt(2100, '00-forearms-held');

// Drop 1: t=1300 (hold end) -> 1500 (left down, right still up) -> 1700 (both forearms).
// Sample every ~50ms across the whole 1300-1700 span.
for (let t = 1300; t <= 1700; t += 50) {
  await shootAt(t, `01-drop1-${t}`);
}

// Press 1: t=3000 (hold end) -> 3200 (right up, left still forearms) -> 3400 (both hands).
for (let t = 3000; t <= 3400; t += 50) {
  await shootAt(t, `02-press1-${t}`);
}

// Faster drop: t=4900 -> 5050 -> 5200.
for (let t = 4900; t <= 5200; t += 25) {
  await shootAt(t, `03-drop2-${t}`);
}

// Flourish window: t=5900 -> 7550, sample every 55ms (a bit denser than the ~165ms legs).
for (let t = 5900; t <= 7550; t += 55) {
  await shootAt(t, `04-flourish-${t}`);
}

await browser.close();
console.log('done', OUT);
