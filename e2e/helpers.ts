import { expect, type Page } from '@playwright/test';

/** Skip through every onboarding step, then finish. Defaults are kept. */
export async function completeOnboarding(page: Page) {
  await page.goto('/');
  const finish = page.getByRole('button', { name: 'Finish', exact: true });
  const skip = page.getByRole('button', { name: 'Skip', exact: true });
  await expect(page.getByText(/^Step 1 of/)).toBeVisible();
  for (let i = 0; i < 12; i++) {
    await expect(finish.or(skip)).toBeVisible();
    if (await finish.isVisible()) break;
    await skip.click();
  }
  await finish.click();
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
}

export function tab(page: Page, name: string) {
  return page
    .getByRole('navigation', { name: 'Main' })
    .getByRole('link', { name, exact: true });
}
