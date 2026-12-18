// Captures MK PDF's real phone and tablet screens for the App Store and Google Play.
// Serve the built web app first (cd cross && npm run build && npx vite preview --port 5199), then:
//   node store/appstore/raw/shots-mobile.cjs <phone|tablet> <out dir>
// phone = 440x956 points (iPhone 6.9"), tablet = 1032x1376 points (iPad 13"), both at 3x / 2x.
const { chromium } = require('playwright');
const path = require('path');
const [kind = 'phone', outDir = '/tmp/mkpdf-shots'] = process.argv.slice(2);
const SAMPLE = path.join(__dirname, '..', '..', 'winstore', 'raw', 'Green-Valley-Proposal.pdf');
const size = kind === 'tablet' ? { width: 1032, height: 1376, scale: 2 } : { width: 440, height: 956, scale: 3 };
(async () => {
  require('fs').mkdirSync(outDir, { recursive: true });
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.scale, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('ERR', e.message));
  await p.route(/github\.com/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await p.addInitScript(() => document.addEventListener('DOMContentLoaded', () => document.documentElement.dataset.platform = 'ios'));
  const shot = async (name) => { await p.waitForTimeout(2200); await p.screenshot({ path: path.join(outDir, `${name}.png`) }); console.log(name); };
  await p.goto('http://localhost:5199/');
  await shot('home');
  const ch = p.waitForEvent('filechooser');
  await p.getByRole('button', { name: /^Open\b/ }).first().click();
  await (await ch).setFiles(SAMPLE);
  await p.locator('.page canvas').first().waitFor();
  await shot('doc');
  const tools = async (tab) => {
    if (!(await p.locator('.panel-tab:visible').count())) await p.getByTitle(kind === 'phone' ? 'Tools' : 'All tools').first().click().catch(() => p.getByRole('button', { name: 'Tools' }).click());
    await p.waitForTimeout(600);
    await p.locator('.panel-tab', { hasText: tab }).first().click();
  };
  for (const [tab, name] of [['Fill & Sign', 'sign'], ['Organize', 'organize'], ['Scan & OCR', 'scanocr'], ['Export', 'export'], ['Protect', 'protect'], ['Edit PDF', 'editpanel']]) {
    await tools(tab);
    await shot(name);
  }
  // Edit the real text of a paragraph.
  if (kind === 'phone') await p.getByTitle('Close tools').click().catch(() => {});
  await p.getByRole('button', { name: 'Edit Text & Images' }).first().click();
  await p.waitForTimeout(2000);
  const t = p.locator('.mk-block[title^="Green Valley brings"]').first();
  if (await t.count()) { await t.click(); await p.waitForTimeout(600); await t.dblclick().catch(() => {}); }
  await shot('edit');
  await b.close();
})();
