import { expect, test } from '@playwright/test';
import { completeOnboarding, tab } from './helpers';

test('works offline after the first visit', async ({ page, context }) => {
  // The first visit must be cached even before onboarding is finished.
  await page.goto('/');
  await expect(page.getByText(/^Step 1 of/)).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });

  await completeOnboarding(page);

  // The worker is registered on first load. It controls the page after the next load.
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null))
    .toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();

  // Quick stretch session, stepped through to the end.
  await tab(page, 'Stretch').click();
  await page.getByRole('radio', { name: 'Quick full body' }).click();
  await page.getByRole('button', { name: 'Start session', exact: true }).click();
  const finish = page.getByRole('button', { name: 'Finish', exact: true });
  const next = page.getByRole('button', { name: 'Next', exact: true });
  for (let i = 0; i < 200; i++) {
    await expect(finish.or(next)).toBeVisible();
    if (await finish.isVisible()) break;
    await next.click();
  }
  await finish.click();
  await expect(page.getByRole('heading', { name: 'Session done' })).toBeVisible();
  await page.getByRole('button', { name: 'Back to stretch' }).click();

  // One lift set.
  await tab(page, 'Lift').click();
  await page.getByRole('button', { name: 'Start session', exact: true }).click();
  await expect(page.getByRole('button', { name: /^Mark done, / }).first()).toBeVisible();
  const mark = page.getByRole('button', { name: /^Mark done, / }).first();
  if (await mark.isDisabled()) {
    await page
      .getByRole('button', { name: /^Increase .* load$/ })
      .first()
      .click();
  }
  await mark.click();
  await expect(
    page.getByRole('button', { name: /^Undo .* done$/ }).first(),
  ).toBeVisible();

  // The reload keeps the logged set because storage is on the device.
  await page.reload();
  await expect(
    page.getByRole('button', { name: /^Undo .* done$/ }).first(),
  ).toBeVisible();
});
