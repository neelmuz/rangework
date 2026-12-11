import { expect, test } from '@playwright/test';

// Makes the app's database open take 6 seconds, as it might on a slow phone.
test('a slow database open shows the startup details instead of a bare Loading', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const real = IDBFactory.prototype.open;
    IDBFactory.prototype.open = function (this: IDBFactory, ...args: [string, number?]) {
      if (args[0] !== 'rangework') return real.apply(this, args);
      let target: IDBOpenDBRequest | null = null;
      const names = ['onsuccess', 'onerror', 'onupgradeneeded', 'onblocked'] as const;
      const proxy: Record<string, unknown> = {
        onsuccess: null,
        onerror: null,
        onupgradeneeded: null,
        onblocked: null,
        addEventListener() {},
        removeEventListener() {},
      };
      for (const key of ['result', 'transaction', 'error', 'readyState'] as const) {
        Object.defineProperty(proxy, key, {
          get: () => (target ? target[key] : key === 'readyState' ? 'pending' : null),
        });
      }
      setTimeout(() => {
        target = real.apply(this, args);
        for (const n of names) {
          (target as unknown as Record<string, unknown>)[n] = (e: Event) =>
            (proxy[n] as ((e: Event) => void) | null)?.call(proxy, e);
        }
      }, 6000);
      return proxy as unknown as IDBOpenDBRequest;
    };
  });
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Still loading' })).toBeVisible({
    timeout: 9000,
  });
  await expect(page.getByText(/^html-parsed: \d+ ms$/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  // When the database does open, the app carries on.
  await expect(page.getByText(/^Step 1 of/)).toBeVisible({ timeout: 15000 });
});
