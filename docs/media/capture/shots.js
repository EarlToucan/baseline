// Takes one screenshot of each page. Usage: node shots.js <width> <scale>, e.g. node shots.js 1280 2.
// Needs the demo server on 127.0.0.1:8765 (see ../README.md).
const { chromium } = require('playwright'); const { signIn } = require('./common');
const W = +process.argv[2], H = W === 1920 ? 1080 : 800, S = +process.argv[3] || 1;
(async () => {
  const b = await chromium.launch({ args: ['--lang=en-GB'], env: { ...process.env, LANG: 'en_GB.UTF-8', LANGUAGE: 'en_GB' } });
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: S, locale: 'en-GB' });
  const p = await ctx.newPage(); await signIn(p);
  const out = `shots-${W}x${S}`; require('fs').mkdirSync(out, { recursive: true });
  const home = async () => { await p.getByLabel('Baseline home').click(); await p.waitForTimeout(1300); };
  const go = async (i) => { await home(); await p.locator('nav[aria-label="Pages"] button.t').nth(i).click(); await p.waitForTimeout(2300); };
  await p.mouse.move(W * 0.45, H * 0.4); await p.waitForTimeout(800); await p.mouse.move(W * 0.55, H * 0.35); await p.waitForTimeout(800);
  await p.screenshot({ path: `${out}/home.png` });
  await go(0); await p.screenshot({ path: `${out}/portfolio.png` });
  await go(1); await p.screenshot({ path: `${out}/products.png` });
  // Columns > "Just ID, Activity and Flag" leaves the most room for the Gantt; "Show all" puts them back.
  const columns = async (choice) => { await p.getByRole('button', { name: /^Columns/ }).click(); await p.getByRole('menuitem', { name: choice }).click(); await p.keyboard.press('Escape'); await p.waitForTimeout(900); };
  await columns('Just ID, Activity and Flag');
  await p.screenshot({ path: `${out}/products-gantt.png` });
  await columns('Show all');
  await go(2); await p.screenshot({ path: `${out}/export.png` });
  await go(0); await p.getByLabel('Settings', { exact: true }).first().click(); await p.waitForTimeout(1500);
  await p.screenshot({ path: `${out}/settings.png` });
  await b.close();
})();
