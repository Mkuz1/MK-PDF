const { chromium } = require('playwright');
const OUT = '/tmp/mkpdf/raw/';
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  const p = await ctx.newPage();
  p.on('pageerror', e => console.log('ERR', e.message));
  await p.route(/github\.com/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await p.goto('http://localhost:5199/');
  await p.waitForTimeout(2000);
  await p.screenshot({ path: OUT + 'home.png' });
  const ch = p.waitForEvent('filechooser');
  await p.getByRole('button', { name: /^Open\b/ }).click();
  await (await ch).setFiles('/tmp/mkpdf/Green-Valley-Proposal.pdf');
  await p.locator('.page canvas').first().waitFor();
  await p.waitForTimeout(2500);
  await p.screenshot({ path: OUT + 'doc.png' });
  // Edit real text
  await p.getByRole('button', { name: 'Edit Text & Images' }).first().click();
  await p.waitForTimeout(2500);
  await p.screenshot({ path: OUT + 'edit0.png' });
  const t = p.locator('.mk-block[title^="Green Valley brings"]').first();
  if (await t.count()) { await t.click(); await p.waitForTimeout(800); await t.dblclick().catch(()=>{}); await p.waitForTimeout(1500); }
  await p.screenshot({ path: OUT + 'edit.png' });
  await p.keyboard.press('Escape');
  // Organize
  await p.getByTitle('Organize pages').click();
  await p.waitForTimeout(2500);
  await p.screenshot({ path: OUT + 'organize.png' });
  await p.getByTitle('Organize pages').click();
  await p.waitForTimeout(1000);
  // Sign on page 3
  await p.locator('input[aria-label="Page number"]').fill('3');
  await p.locator('input[aria-label="Page number"]').press('Enter');
  await p.waitForTimeout(1500);
  await p.getByTitle('Fill & Sign').first().click();
  await p.waitForTimeout(2000);
  await p.screenshot({ path: OUT + 'sign.png' });
  for (const name of ['Scan & OCR', 'Export', 'Protect', 'Comment']) {
    await p.getByTitle(name, { exact: true }).last().click().catch(async () => { await p.getByRole('button', { name }).last().click(); });
    await p.waitForTimeout(1500);
    await p.screenshot({ path: OUT + name.replace(/\W+/g, '').toLowerCase() + '.png' });
  }
  await b.close();
})();
