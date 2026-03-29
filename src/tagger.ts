import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from '@playwright/test';

/** Directory where per-test tag files are written during a test run. */
export const TEMP_DIR = path.join(os.tmpdir(), 'playwright-dynamic-tagger');

/**
 * Explicitly tag the current test at runtime.
 *
 * Can be called from anywhere during a test run — inside a test body, a Page
 * Object method, a helper function, etc. — without needing to inject a fixture.
 *
 * The tag name should be provided **without** the prefix (e.g. `'slow'`, not
 * `'@auto:slow'`). The reporter applies the configured prefix when writing back
 * to source files.
 *
 * Duplicate calls with the same name are silently ignored.
 *
 * @throws If called outside of a running Playwright test.
 *
 * @example
 * ```ts
 * import { tag } from 'playwright-dynamic-tagger-plugin';
 *
 * test('checkout flow', async ({ page }) => {
 *   await page.goto('/checkout');
 *   tag('checkout');
 * });
 * ```
 */
export function tag(name: string): void {
  const testInfo = test.info();
  const tmpFile = path.join(TEMP_DIR, `${testInfo.testId}-${testInfo.retry}.json`);

  let existing: string[] = [];
  if (fs.existsSync(tmpFile)) {
    try {
      existing = JSON.parse(fs.readFileSync(tmpFile, 'utf-8')) as string[];
    } catch {
      existing = [];
    }
  }

  if (!existing.includes(name)) {
    existing.push(name);
    fs.mkdirSync(TEMP_DIR, { recursive: true });
    fs.writeFileSync(tmpFile, JSON.stringify(existing), 'utf-8');
  }
}
