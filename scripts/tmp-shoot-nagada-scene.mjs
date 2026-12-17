import { chromium } from 'playwright-core';
import path from 'node:path';
import fs from 'node:fs';

const OUT = path.resolve(process.cwd(), 'five_game_findings', 'nagada-instruction-scene');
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
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT, `${label}.png`) });
  await page.screenshot({
    path: path.join(OUT, `${label}-zoom.png`),
    clip: { x: 20, y: 270, width: 380, height: 330 },
  });
  console.log('shot', label, 'at', ms);
}

await page.waitForTimeout(3000);

await shootAt(0, '01-hands');
await shootAt(2100, '02-forearms');
await shootAt(6560, '03-flourish-forearms');

await browser.close();
console.log('done', OUT);
