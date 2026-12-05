// Shared by shots.js and video.js: signing in as the demo user, and a visible pointer for videos.
// fake cursor so the video shows where the pointer is
exports.cursor = () => { addEventListener('DOMContentLoaded', () => {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;z-index:99999;left:0;top:0;width:18px;height:18px;margin:-9px 0 0 -9px;border:2px solid #fff;border-radius:50%;background:rgba(185,255,0,.55);pointer-events:none;transition:transform .08s';
  document.body.appendChild(d);
  addEventListener('mousemove', e => { d.style.left = e.clientX + 'px'; d.style.top = e.clientY + 'px'; }, true);
  addEventListener('mousedown', () => d.style.transform = 'scale(.7)', true);
  addEventListener('mouseup', () => d.style.transform = '', true);
}); };
exports.signIn = async (p) => {
  await p.goto('http://127.0.0.1:8765/');
  await p.getByLabel('Username').fill('demo');
  await p.getByLabel('Password').fill('demo');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(2500);
};
