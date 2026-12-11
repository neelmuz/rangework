import { expect, test } from '@playwright/test';
import { completeOnboarding, tab } from './helpers';

// Phone widths from the smallest common one to the largest.
const WIDTHS = [320, 360, 390, 412, 430];

test('no screen scrolls sideways at common phone widths', async ({ page }) => {
  await completeOnboarding(page);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    for (const name of ['Today', 'Stretch', 'Lift', 'Progress', 'Settings']) {
      await tab(page, name).click();
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const over = await page.evaluate(() => ({
        doc: document.documentElement.scrollWidth - window.innerWidth,
        body: document.body.scrollWidth - window.innerWidth,
      }));
      expect(over, `${name} at ${width}px`).toEqual({ doc: 0, body: 0 });
    }
  }
});
