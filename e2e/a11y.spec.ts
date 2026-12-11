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

    // The new Today sheets, the swap sheet and the Tracks page.
    await tab(page, 'Today').click();
    await page
      .getByRole('button', { name: /^Open /, exact: false })
      .first()
      .click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await scan(page, 'Day sheet');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Edit week' }).click();
    await expect(page.getByRole('dialog', { name: 'Plan this week' })).toBeVisible();
    await scan(page, 'Plan this week sheet');
    await page.keyboard.press('Escape');
    await tab(page, 'Lift').click();
    await page
      .getByRole('button', { name: /^Swap / })
      .first()
      .click();
    await expect(page.getByRole('dialog', { name: 'Swap exercise' })).toBeVisible();
    await scan(page, 'Swap sheet');
    await page.getByRole('button', { name: 'Work a different muscle' }).click();
    await scan(page, 'Swap sheet, muscle groups');
    await page.keyboard.press('Escape');
    await tab(page, 'Settings').click();
    await page.getByRole('link', { name: /Tracks/ }).click();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await scan(page, 'Tracks settings');

    await tab(page, 'Lift').click();
    await page.getByRole('button', { name: 'Start session', exact: true }).click();
    await expect(
      page.getByRole('button', { name: /^Mark done, / }).first(),
    ).toBeVisible();
    await scan(page, 'Active lift session');
    await page.getByRole('button', { name: 'Discard session' }).click();
    await expect(
      page.getByRole('dialog', { name: 'Discard this session?' }),
    ).toBeVisible();
    await scan(page, 'Discard sheet');
    await page.keyboard.press('Escape');
    await page.getByRole('link', { name: 'Back to lift' }).click();
    await tab(page, 'Progress').click();
    await page.getByRole('radio', { name: 'Log' }).click();
    await expect(page.getByText(/No sessions logged yet/)).toBeVisible();
    await scan(page, 'Progress log');
    await tab(page, 'Settings').click();
    await page.getByRole('link', { name: 'About' }).click();
    await page.getByRole('button', { name: 'Run speed check' }).click();
    await expect(page.getByText(/^Single write:/)).toBeVisible();
    await scan(page, 'Speed check');
    await context.close();
  });
}

// Each color preset in both themes. The attribute is set directly, which is what the setting does.
const PRESET_IDS = ['sage', 'rose', 'blue', 'terracotta', 'plum', 'charcoal'];
for (const theme of ['light', 'dark'] as const) {
  for (const preset of PRESET_IDS) {
    test(`no serious accessibility findings, ${preset} preset, ${theme} theme`, async ({ browser }) => {
      const context = await browser.newContext({
        colorScheme: theme,
        viewport: test.info().project.use.viewport ?? null,
      });
      const page = await context.newPage();
      await completeOnboarding(page);
      await page.evaluate((id) => {
        if (id === 'sage') document.documentElement.removeAttribute('data-accent');
        else document.documentElement.setAttribute('data-accent', id);
      }, preset);
      for (const name of ['Today', 'Stretch', 'Lift', 'Progress', 'Settings']) {
        await tab(page, name).click();
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await scan(page, `${preset} ${theme} ${name}`);
      }
      await context.close();
    });
  }
}

test('no serious accessibility findings on the injury screens', async ({ page }) => {
  await completeOnboarding(page);
  await tab(page, 'Settings').click();
  await page.getByRole('link', { name: 'Exercises' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await scan(page, 'Exercises with injury checkboxes');
  // Center the box first, so the fixed tab bar is not on top of it.
  const box = page.getByRole('checkbox', { name: /^Injury: can’t do this/ }).first();
  await box.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  // The box is controlled by the saved flag, so it turns on after the write.
  await box.click();
  await expect(box).toBeChecked();
  await page.getByRole('link', { name: 'Back to settings' }).click();
  await page.getByRole('link', { name: 'Injuries' }).click();
  await expect(page.getByRole('list', { name: 'Flagged items' })).toBeVisible();
  await scan(page, 'Injuries settings');
});

test('no serious accessibility findings on the exercise library and a how-to', async ({ page }) => {
  await completeOnboarding(page);
  await page.goto('/#/lift/library');
  await expect(page.getByRole('heading', { level: 1, name: 'Exercise library' })).toBeVisible();
  await scan(page, 'Exercise library');
  await page.getByRole('list', { name: 'Exercises' }).getByRole('button').first().click();
  await expect(page.getByRole('dialog').getByRole('img')).toBeVisible();
  await scan(page, 'Exercise how-to sheet');
  await page.keyboard.press('Escape');
  await page.goto('/#/lift');
  await page.getByRole('button', { name: /^How to: / }).first().click();
  await expect(page.getByRole('img', { name: /start and finish positions/ })).toBeVisible();
  await scan(page, 'Lift start with a how-to open');
  await page.getByRole('button', { name: 'Start session' }).click();
  const card = page.getByRole('region').first();
  await card.getByRole('button', { name: /^How to: / }).click();
  await expect(card.getByRole('img', { name: /start and finish positions/ })).toBeVisible();
  await scan(page, 'Session card with a how-to open');
});
