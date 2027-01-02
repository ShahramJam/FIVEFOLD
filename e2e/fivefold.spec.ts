import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('homepage renders key navigation and play choices', async ({ page }) => {
  await expect(page.getByRole('heading', { name: /Five in a row.*Infinite possibilities/i })).toBeVisible();
  await expect(page.getByRole('link', { name: /Discover the rules/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /Game centre/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /Daily challenge/i })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'How will you play?' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Play a friend/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /Challenge the AI/i })).toBeVisible();
});

test('homepage and game board do not overflow the viewport horizontally', async ({ page }) => {
  const home = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(home.scrollWidth).toBeLessThanOrEqual(home.clientWidth + 1);

  await page.getByRole('button', { name: /Play Gomoku/i }).click();
  await expect(page.getByRole('group', { name: '15 by 15 Gomoku board' })).toBeVisible();
  const game = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(game.scrollWidth).toBeLessThanOrEqual(game.clientWidth + 1);
});

test('responsive viewport sweep keeps homepage and game board within the screen', async ({ page }) => {
  const viewports = [
    { width: 320, height: 740 },
    { width: 360, height: 800 },
    { width: 375, height: 812 },
    { width: 390, height: 844 },
    { width: 430, height: 932 },
    { width: 768, height: 1024 },
    { width: 1024, height: 768 },
    { width: 1440, height: 900 },
  ];

  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(
      dimensions.scrollWidth,
      `Homepage overflows at ${viewport.width}x${viewport.height}`,
    ).toBeLessThanOrEqual(dimensions.clientWidth + 1);
  }

  await page.getByRole('button', { name: /Play Gomoku/i }).click();
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(
      dimensions.scrollWidth,
      `Game view overflows at ${viewport.width}x${viewport.height}`,
    ).toBeLessThanOrEqual(dimensions.clientWidth + 1);
  }
});

test('landscape mobile layout keeps the game board inside the viewport', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.getByRole('button', { name: /Play Gomoku/i }).click();
  const board = page.getByRole('group', { name: '15 by 15 Gomoku board' });
  await expect(board).toBeVisible();
  const bounds = await board.boundingBox();
  expect(bounds).not.toBeNull();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(845);
});

test('local game accepts touch or pointer moves and supports undo', async ({ page }, testInfo) => {
  await page.getByRole('button', { name: /Play Gomoku/i }).click();
  const board = page.getByRole('group', { name: '15 by 15 Gomoku board' });
  const firstCell = board.getByRole('button', { name: 'Row 1, column 1, empty' });
  if (testInfo.project.use.hasTouch) {
    await firstCell.tap();
  } else {
    await firstCell.click();
  }
  await expect(page.getByText('White to move')).toBeVisible();
  await expect(page.getByText('1 / 225 MOVES')).toBeVisible();
  await page.getByRole('button', { name: /Undo move/i }).click();
  await expect(page.getByText('0 / 225 MOVES')).toBeVisible();
});

test('local game records history and supports undo', async ({ page }) => {
  await page.getByRole('button', { name: /Play Gomoku/i }).click();
  const board = page.getByRole('group', { name: '15 by 15 Gomoku board' });
  await board.getByRole('button', { name: 'Row 1, column 1, empty' }).click();
  await board.getByRole('button', { name: 'Row 2, column 1, empty' }).click();
  await expect(page.getByText('2 / 225 MOVES')).toBeVisible();
  await page.locator('.move-history-toggle').click();
  await expect(page.locator('.move-history-list')).toBeVisible();
  await page.getByRole('button', { name: /Undo move/i }).click();
  await expect(page.getByText('1 / 225 MOVES')).toBeVisible();
});

test('AI game exposes board size, difficulty and personality settings', async ({ page }) => {
  await page.getByRole('button', { name: /Challenge the AI/i }).click();
  await expect(page.getByText('YOU VS FIVEFOLD AI')).toBeVisible();
  await expect(page.getByRole('button', { name: '15 × 15' })).toBeVisible();
  await expect(page.getByRole('button', { name: '19 × 19' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hard' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Aggressive' })).toBeVisible();
  await page.getByRole('button', { name: '19 × 19' }).click();
  await expect(page.getByRole('group', { name: '19 by 19 Gomoku board' })).toBeVisible();
  const bounds = await page.getByRole('group', { name: '19 by 19 Gomoku board' }).boundingBox();
  const viewport = page.viewportSize();
  expect(bounds).not.toBeNull();
  expect(bounds!.width).toBeLessThanOrEqual((viewport?.width ?? 0) + 1);
});

test('daily challenge opens and has an interactive puzzle board', async ({ page }) => {
  await page.getByRole('button', { name: /Daily challenge/i }).click();
  await expect(page.getByRole('heading', { name: /One move.*One solution/i })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Daily Gomoku puzzle' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Reset puzzle/i })).toBeVisible();
});

test('preference controls retain their selected appearance after reload', async ({ page }) => {
  const preferences = page.getByRole('region', { name: 'Personalise Fivefold' });
  await expect(preferences).toBeVisible();
  const appearance = preferences.locator('.personalization-grid > label').nth(2);
  const light = appearance.locator('button').nth(0);
  const dark = appearance.locator('button').nth(1);
  await expect(light).toHaveAttribute('aria-pressed', 'true');
  await dark.click();
  await expect(dark).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  const reloadedDark = page
    .getByRole('region', { name: 'Personalise Fivefold' })
    .locator('.personalization-grid > label')
    .nth(2)
    .locator('button')
    .nth(1);
  await expect(reloadedDark).toHaveAttribute('aria-pressed', 'true');
});


test('game setup exposes selected controls and accurate starting-player guidance', async ({ page }) => {
  await page.getByRole('button', { name: /Challenge the AI/i }).click();
  const boardSize = page.getByRole('group', { name: 'Board size' });
  await expect(boardSize.getByRole('button', { name: '15 × 15' })).toHaveAttribute('aria-pressed', 'true');
  await boardSize.getByRole('button', { name: '19 × 19' }).click();
  await expect(boardSize.getByRole('button', { name: '19 × 19' })).toHaveAttribute('aria-pressed', 'true');

  const firstPlayer = page.getByRole('group', { name: 'First player' });
  await firstPlayer.getByRole('button', { name: /White/ }).click();
  await expect(firstPlayer.getByRole('button', { name: /White/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#game-setup-note')).toContainText('Fivefold AI is Black and you are White.');

  const difficulty = page.getByRole('group', { name: 'AI difficulty' });
  await difficulty.getByRole('button', { name: 'Hard' }).click();
  await expect(difficulty.getByRole('button', { name: 'Hard' })).toHaveAttribute('aria-pressed', 'true');
});

test('game centre presents a helpful first-match empty state', async ({ page }) => {
  await page.getByRole('button', { name: /Game centre/i }).click();
  await expect(page.getByRole('heading', { name: 'Recent matches' })).toBeVisible();
  await expect(page.getByText('Your first match is waiting.')).toBeVisible();
  await page.getByRole('button', { name: 'Explore Fivefold' }).click();
  await expect(page.getByRole('heading', { name: /Five in a row.*Infinite possibilities/i })).toBeVisible();
});

test('production PWA manifest and service worker are available', async ({ page }) => {
  const manifestLink = page.locator('link[rel="manifest"]');
  await expect(manifestLink).toHaveAttribute('href', '/FIVEFOLD/manifest.webmanifest');
  const response = await page.request.get(new URL('manifest.webmanifest', page.url()).toString());
  expect(response.ok()).toBeTruthy();
  const manifest = await response.json();
  expect(manifest.start_url).toBe('/FIVEFOLD/');
  expect(manifest.scope).toBe('/FIVEFOLD/');
  await page.waitForFunction(async () => {
    const registrations = await navigator.serviceWorker.getRegistrations();
    return registrations.some(registration => new URL(registration.scope).pathname === '/FIVEFOLD/');
  });
});

test('cached app shell remains available after going offline', async ({ page, context }, testInfo) => {
  test.skip(!testInfo.project.name.includes('chromium'), 'Offline smoke test runs in Chromium profiles.');
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: /Five in a row.*Infinite possibilities/i })).toBeVisible();
});

test('homepage has no serious or critical automated accessibility violations', async ({ page }) => {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const serious = results.violations.filter(item => item.impact === 'serious' || item.impact === 'critical');
  expect(serious, serious.map(item => `${item.id}: ${item.help}`).join('\n')).toEqual([]);
});
