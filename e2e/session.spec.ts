import { expect, test, type Page } from '@playwright/test';
import { completeOnboarding, tab } from './helpers';

/** Reads the stored reps of every set straight from IndexedDB, bypassing the app. */
async function storedReps(page: Page): Promise<number[]> {
  return page.evaluate(
    () =>
      new Promise<number[]>((resolve, reject) => {
        const open = indexedDB.open('rangework');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const req = db.transaction('liftSets').objectStore('liftSets').getAll();
          req.onsuccess = () => {
            db.close();
            resolve(
              (req.result as { kind: string; order: number; reps: number }[])
                .filter((r) => r.kind === 'working')
                .sort((a, b) => a.order - b.order)
                .map((r) => r.reps),
            );
          };
          req.onerror = () => reject(req.error);
        };
      }),
  );
}

test('a tap on the session screen shows at once and is saved once', async ({ page }) => {
  await completeOnboarding(page);
  await tab(page, 'Lift').click();
  await page.getByRole('button', { name: 'Start session' }).click();
  const first = page.getByRole('region').first();
  await expect(first).toBeVisible();
  const before = (await storedReps(page))[0];

  const plus = first.getByRole('button', { name: /Increase Set 1 reps/ });
  const value = first
    .getByRole('group', { name: 'Set 1 reps' })
    .locator('output, button')
    .nth(1);
  const started = Date.now();
  for (let i = 0; i < 5; i++) await plus.click();
  await expect(value).toContainText(String(before + 5));
  expect(Date.now() - started).toBeLessThan(1500);

  // The saves wait for the taps to stop, then go in as one change.
  await expect
    .poll(async () => (await storedReps(page))[0], { timeout: 4000 })
    .toBe(before + 5);
});

test('the Progress log opens and says when it is empty', async ({ page }) => {
  await completeOnboarding(page);
  await tab(page, 'Progress').click();
  await page.getByRole('radio', { name: 'Log' }).click();
  await expect(page.getByText(/No sessions logged yet/)).toBeVisible();
});

test('an exercise can be swapped mid-session when a machine is taken', async ({ page }) => {
  await completeOnboarding(page);
  await tab(page, 'Lift').click();
  await page.getByRole('button', { name: 'Start session' }).click();
  const first = page.getByRole('region').first();
  const name = (await first.getByRole('heading', { level: 2 }).textContent())!;
  await first.getByRole('button', { name: `Swap ${name}` }).click();
  const sheet = page.getByRole('dialog', { name: 'Swap exercise' });
  const option = sheet.getByRole('listitem').first().getByRole('button');
  const picked = (await option.locator('span').first().textContent())!;
  await option.click();
  await expect(page.getByRole('region', { name: picked })).toBeVisible();
  await expect(page.getByRole('region', { name })).toHaveCount(0);
});
