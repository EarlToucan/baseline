// Records the one-minute walkthrough as a .webm in video/. Signs in off camera first, then films
// home, Portfolio, Products, Export and Settings. Needs the demo server on 127.0.0.1:8765.
const { chromium } = require('playwright'); const { signIn, cursor } = require('./common');
const W = 1920, H = 1080;
(async () => {
  const b = await chromium.launch({ args: ['--lang=en-GB'], env: { ...process.env, LANG: 'en_GB.UTF-8' } });
  // sign in first (not filmed), then film with the saved session
  const c0 = await b.newContext({ viewport: { width: W, height: H }, locale: 'en-GB' });
  await signIn(await c0.newPage()); const state = await c0.storageState(); await c0.close();
  const ctx = await b.newContext({ viewport: { width: W, height: H }, locale: 'en-GB', storageState: state,
    recordVideo: { dir: 'video', size: { width: W, height: H } } });
  await ctx.addInitScript(cursor);
  const p = await ctx.newPage();
  const w = (ms) => p.waitForTimeout(ms);
  const glide = async (x, y, steps = 25) => { await p.mouse.move(x, y, { steps }); };
  const clickAt = async (loc) => { const bx = await loc.boundingBox(); await glide(bx.x + bx.width / 2, bx.y + bx.height / 2); await w(250); await loc.click(); };
  await p.goto('http://127.0.0.1:8765/'); await w(1500);
  // home: the wall moves while you interact
  await glide(300, 300, 5); for (const [x, y] of [[700, 400], [1100, 450], [1500, 380], [1200, 600], [900, 420]]) { await glide(x, y, 30); await w(150); }
  await w(600);
  const nav = p.locator('nav[aria-label="Pages"] button.t');
  // Portfolio
  await clickAt(nav.nth(0)); await w(2200);
  await glide(1200, 600, 30); await p.mouse.wheel(0, 500); await w(1200); await p.mouse.wheel(0, -500); await w(800);
  await p.mouse.wheel(600, 0); await w(1000); await p.mouse.wheel(-600, 0); await w(800);
  // thin tab grows on hover, slide to Products
  await glide(900, 1062, 30); await w(900);
  await p.mouse.click(900, 1062); await w(2200);
  // hover a bar to light its dependencies
  await glide(1650, 510, 30); await w(1500);
  // right-click a row shows Delete row (Escape closes it; nothing is deleted)
  await glide(200, 586, 30); await p.mouse.click(200, 586, { button: 'right' }); await w(1400); await p.keyboard.press('Escape'); await w(500);
  // Columns > "Just ID, Activity and Flag" gives the Gantt the room, then Show all
  const columns = async (choice) => { await clickAt(p.getByRole('button', { name: /^Columns/ })); await w(700);
    await clickAt(p.getByRole('menuitem', { name: choice })); await p.keyboard.press('Escape'); await w(1200); };
  await columns('Just ID, Activity and Flag');
  await glide(700, 510, 30); await w(1500);
  await columns('Show all');
  // Export
  await glide(900, 1072, 30); await w(800); await p.mouse.click(900, 1072); await w(2200);
  await clickAt(p.getByRole('radio', { name: 'MS Project' })); await w(1200);
  await clickAt(p.getByRole('radio', { name: 'P6' })); await w(1200);
  await clickAt(p.getByRole('radio', { name: 'CSV' })); await w(1000);
  // Settings: try the themes, then close without saving
  await clickAt(p.getByLabel('Settings', { exact: true }).first()); await w(1500);
  for (const t of ['Ultraviolet', 'Daylight', 'Graphite', 'Baseline']) { await clickAt(p.locator('section[aria-label="Settings"] button', { hasText: new RegExp('^' + t + '$') }).first()); await w(1100); }
  await clickAt(p.getByLabel('Settings', { exact: true }).first()); await w(1200);
  await clickAt(p.getByLabel('Baseline home')); await w(1500);
  await glide(1000, 450, 40); await w(1000);
  await ctx.close(); await b.close();
})();
