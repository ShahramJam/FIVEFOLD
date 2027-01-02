import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('PWA manifest has a stable identity and an in-scope icon', async ({ page }) => {
  const manifestUrl = new URL('manifest.webmanifest', page.url()).toString();
  const response = await page.request.get(manifestUrl);
  expect(response.ok()).toBeTruthy();

  const manifest = await response.json();
  expect(manifest.name).toBe('Fivefold — Gomoku');
  expect(manifest.start_url).toBe('/FIVEFOLD/');
  expect(manifest.scope).toBe('/FIVEFOLD/');
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons?.length).toBeGreaterThan(0);

  for (const icon of manifest.icons) {
    const iconUrl = new URL(icon.src, page.url());
    expect(iconUrl.pathname.startsWith(manifest.scope)).toBeTruthy();
    const iconResponse = await page.request.get(iconUrl.toString());
    expect(iconResponse.ok(), `PWA icon failed to load: ${icon.src}`).toBeTruthy();
  }
});

test('service worker is served from the app scope and isolates its cache namespace', async ({ page }) => {
  const workerUrl = new URL('sw.js', page.url()).toString();
  const response = await page.request.get(workerUrl);
  expect(response.ok()).toBeTruthy();

  const source = await response.text();
  expect(source).toContain("const CACHE_PREFIX = 'fivefold-'");
  expect(source).toContain('key.startsWith(CACHE_PREFIX)');
  expect(source).toContain('self.clients.claim()');

  await page.waitForFunction(async () => {
    const registrations = await navigator.serviceWorker.getRegistrations();
    return registrations.some(registration => new URL(registration.scope).pathname === '/FIVEFOLD/');
  });
});

test('game board has no serious or critical automated accessibility violations', async ({ page }) => {
  await page.getByRole('button', { name: /Play Gomoku/i }).click();
  await expect(page.getByRole('group', { name: '15 by 15 Gomoku board' })).toBeVisible();

  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const serious = results.violations.filter(item => item.impact === 'serious' || item.impact === 'critical');
  expect(serious, serious.map(item => `${item.id}: ${item.help}`).join('\n')).toEqual([]);
});
