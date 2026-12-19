// The phone layout: bottom tab bar, markup tray with Apply, page counter, pinch and double-tap zoom.
import { test, expect, openDoc, pdfInfo, save } from './helpers';
import type { Page } from '@playwright/test';

const scale = (page: Page) => page.evaluate(() => Number(getComputedStyle(document.querySelector('.pdfViewer')!).getPropertyValue('--scale-factor')));

test.describe('F17 phone layout', () => {
  test('F17-H1 tab bar opens pages, sign and tools; a page thumbnail jumps and closes the sheet @phone @phone-only', async ({ page, errors }) => {
    await openDoc(page, 'report.pdf', 3);
    const tabs = page.getByRole('navigation', { name: 'Tools' });
    await tabs.getByRole('button', { name: 'Pages', exact: true }).click();
    await expect(page.locator('.mk-sidebar .thumb-item')).toHaveCount(3);
    await page.locator('.mk-sidebar .thumb-item').nth(2).click();
    await expect(page.locator('.mk-sidebar')).toBeHidden();
    await expect(page.locator('.ppill-page')).toHaveText('3 / 3');
    await tabs.getByRole('button', { name: 'Fill & Sign' }).click();
    await expect(page.locator('.panel h3')).toHaveText('Fill & Sign');
    await tabs.getByRole('button', { name: 'All tools' }).click();
    await expect(page.locator('.panel h3')).toHaveText('Edit PDF');
    await tabs.getByRole('button', { name: 'All tools' }).click();
    await expect(page.locator('.panel')).toBeHidden();
  });

  test('F17-H2 two-finger pinch zooms in, double tap goes back to the page width @phone @phone-only', async ({ page, errors }) => {
    await openDoc(page, 'report.pdf', 3);
    const before = await scale(page);
    const cdp = await page.context().newCDPSession(page);
    const box = (await page.locator('.viewer-container').boundingBox())!;
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    const pts = (d: number) => [{ x: cx - d, y: cy, id: 1 }, { x: cx + d, y: cy, id: 2 }];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(30) });
    for (let d = 35; d <= 90; d += 5) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts(d) });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await expect.poll(() => scale(page)).toBeGreaterThan(before * 2);
    await page.touchscreen.tap(cx, cy);
    await page.waitForTimeout(80);
    await page.touchscreen.tap(cx, cy);
    await expect.poll(() => scale(page)).toBeCloseTo(before, 2);
  });

  test('F17-H3 markup tray: select text, Apply highlights it @phone @phone-only', async ({ page, errors }) => {
    await openDoc(page, 'report.pdf', 3);
    await page.getByRole('button', { name: 'Markup', exact: true }).click();
    await page.locator('.ptray').getByTitle('Highlight', { exact: true }).click();
    await expect(page.locator('.phint')).toContainText('Select text');
    await page.evaluate(() => {
      const span = [...document.querySelectorAll('.page:first-child .textLayer span')].find((s) => (s.textContent ?? '').length > 10)!;
      const r = document.createRange();
      r.selectNodeContents(span);
      getSelection()!.removeAllRanges();
      getSelection()!.addRange(r);
    });
    await page.locator('.phint').getByRole('button', { name: 'Apply' }).click();
    await page.locator('.phint').getByRole('button', { name: 'Done' }).click();
    await expect(page.locator('.phint')).toBeHidden();
    expect((await pdfInfo((await save(page)).bytes)).annots[0]).toContain('Highlight');
  });
});
