import { expect, test } from '@playwright/test';
import { completeOnboarding, tab } from './helpers';

test('the color preset chips change the page and survive a reload', async ({ page }) => {
  await completeOnboarding(page);
  await tab(page, 'Settings').click();
  await page.getByRole('link', { name: 'Appearance' }).click();
  const group = page.getByRole('radiogroup', { name: 'Color preset' });
  await group.getByRole('radio', { name: 'Plum' }).click();
  await expect(group.getByRole('radio', { name: 'Plum' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'plum');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-accent', 'plum');
});

test('the stretch region chips select one region at a time', async ({ page }) => {
  await completeOnboarding(page);
  await tab(page, 'Stretch').click();
  const group = page.getByRole('radiogroup', { name: 'Region' });
  const radios = group.getByRole('radio');
  await expect(radios.first()).toBeVisible();
  const count = await radios.count();
  expect(count).toBeGreaterThan(1);
  await radios.nth(1).click();
  await expect(radios.nth(1)).toHaveAttribute('aria-checked', 'true');
  await expect(group.locator('[aria-checked="true"]')).toHaveCount(1);
});
