import { expect, test } from '@playwright/test';
import { completeOnboarding, tab } from './helpers';

test('plan the week, rest a day, and keep both after a reload', async ({ page }) => {
  await completeOnboarding(page);
  await tab(page, 'Today').click();

  // The banner asks for a plan until it is saved.
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Plan', exact: true })).toHaveCount(0);

  // Rest the last day of the week. It stays rest after a reload.
  await page.getByRole('list', { name: 'Week' }).getByRole('button').last().click();
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('button', { name: /rest day/ }).click();
  await expect(sheet.getByText('Rest day.')).toBeVisible();
  await page.keyboard.press('Escape');

  await page.reload();
  await expect(page.getByRole('button', { name: 'Plan', exact: true })).toHaveCount(0);
  await page.getByRole('list', { name: 'Week' }).getByRole('button').last().click();
  await expect(page.getByRole('dialog').getByText('Rest day.')).toBeVisible();
});

test('turning a track off hides its tab and keeps the app usable', async ({ page }) => {
  await completeOnboarding(page);
  await tab(page, 'Settings').click();
  await page.getByRole('link', { name: /Tracks/ }).click();
  await page.getByRole('switch', { name: /flexibility/i }).click();
  await expect(tab(page, 'Stretch')).toHaveCount(0);
  await tab(page, 'Today').click();
  await expect(page.getByRole('heading', { name: 'Stretch' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Lift' })).toBeVisible();
});
