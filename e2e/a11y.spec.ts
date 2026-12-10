import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { completeOnboarding, tab } from './helpers';

// Serious and critical findings fail the test. Lesser ones are printed.
async function scan(page: Page, where: string) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const bad = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  const detail = bad.map(
    (v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`,
  );
  expect(detail, `${where}: ${detail.join('\n')}`).toEqual([]);
}

for (const theme of ['light', 'dark'] as const) {
  test(`no serious accessibility findings, ${theme} theme`, async ({ browser }) => {
    const context = await browser.newContext({
      colorScheme: theme,
      viewport: test.info().project.use.viewport ?? null,
    });
    const page = await context.newPage();
    await completeOnboarding(page);

    for (const name of ['Today', 'Stretch', 'Lift', 'Progress', 'Settings']) {
      await tab(page, name).click();
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      await scan(page, name);
    }

    await tab(page, 'Lift').click();
    await page.getByRole('button', { name: 'Start session', exact: true }).click();
    await expect(
      page.getByRole('button', { name: /^Mark done, / }).first(),
    ).toBeVisible();
    await scan(page, 'Active lift session');
    await context.close();
  });
}
