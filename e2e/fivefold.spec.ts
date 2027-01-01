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
  await expect(page.getByRole('grid', { name: '15 by 15 Gomoku board' })).toBeVisible();
  const game = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(game.scrollWidth).toBeLessThanOrEqual(game.clientWidth + 1);
});

test('local game accepts moves, records history and supports undo', async ({ page }) => {
  await page.getByRole('button', { name: /Play Gomoku/i }).click();
  const board = page.getByRole('grid', { name: '15 by 15 Gomoku board' });
  await board.getByRole('gridcell', { name: 'Row 1, column 1, empty' }).click();
  await expect(page.getByText('White to move')).toBeVisible();
  await board.getByRole('gridcell', { name: 'Row 2, column 1, empty' }).click();
  await expect(page.getByText('2 / 225 MOVES')).toBeVisible();
  await page.getByRole('button', { name: /View \+/ }).click();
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
  await expect(page.getByRole('grid', { name: '19 by 19 Gomoku board' })).toBeVisible();
});

test('daily challenge opens and has an interactive puzzle board', async ({ page }) => {
  await page.getByRole('button', { name: /Daily challenge/i }).click();
  await expect(page.getByRole('heading', { name: /One move.*One solution/i })).toBeVisible();
  await expect(page.getByRole('grid', { name: 'Daily Gomoku puzzle' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Reset puzzle/i })).toBeVisible();
});

test('preference controls expose accessible selected state', async ({ page }) => {
  const preferences = page.getByRole('region', { name: 'Personalise Fivefold' });
  await expect(preferences).toBeVisible();
  const appearance = preferences.locator('.personalization-grid > label').nth(2);
  const light = appearance.locator('button').nth(0);
  const dark = appearance.locator('button').nth(1);
  await expect(light).toHaveAttribute('aria-pressed', 'true');
  await dark.click();
  await expect(dark).toHaveAttribute('aria-pressed', 'true');
});

test('homepage has no serious or critical automated accessibility violations', async ({ page }) => {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const serious = results.violations.filter(item => item.impact === 'serious' || item.impact === 'critical');
  expect(serious, serious.map(item => `${item.id}: ${item.help}`).join('\n')).toEqual([]);
});

// Keep the preference test selectors aligned with the rendered Appearance controls.
