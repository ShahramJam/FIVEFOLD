import { describe, expect, it } from 'vitest';
import { chooseAiMove } from './ai';
import { createBoard } from './engine';

describe('chooseAiMove', () => {
  it('opens at the centre of an empty board', () => {
    expect(chooseAiMove(createBoard(15), 'white', 'hard')).toEqual([7, 7]);
    expect(chooseAiMove(createBoard(19), 'black', 'hard')).toEqual([9, 9]);
  });

  it('always returns an unoccupied position on the board', () => {
    const board = createBoard(15);
    board[7][7] = 'black';
    const [row, col] = chooseAiMove(board, 'white', 'hard');
    expect(row).toBeGreaterThanOrEqual(0);
    expect(row).toBeLessThan(15);
    expect(col).toBeGreaterThanOrEqual(0);
    expect(col).toBeLessThan(15);
    expect(board[row][col]).toBeNull();
  });

  it('takes an immediate winning move instead of extending a weaker line', () => {
    const board = createBoard(15);
    for (let col = 3; col < 7; col++) board[7][col] = 'white';
    board[6][5] = 'black';
    expect(chooseAiMove(board, 'white', 'easy')).toEqual([7, 7]);
  });

  it('blocks an opponent one-move win at either end of a four', () => {
    const board = createBoard(15);
    for (let col = 4; col < 8; col++) board[7][col] = 'black';
    board[6][5] = 'white';
    const [row, col] = chooseAiMove(board, 'white', 'medium');
    expect(row).toBe(7);
    expect([3, 8]).toContain(col);
  });

  it('creates a fork when one move gives two immediate winning continuations', () => {
    const board = createBoard(15);
    board[7][5] = 'black';
    board[7][6] = 'black';
    board[7][8] = 'black';
    const [row, col] = chooseAiMove(board, 'black', 'hard');
    expect([row, col]).toEqual([7, 7]);
  });

  it('anticipates and blocks an opponent fork setup', () => {
    const board = createBoard(15);
    for (const [row, col] of [
      [7, 5], [7, 6], [7, 8],
      [5, 7], [6, 7], [8, 7],
    ]) board[row][col] = 'black';
    const [row, col] = chooseAiMove(board, 'white', 'hard');
    expect([row, col]).toEqual([7, 7]);
  });

  it('supports all three strategic personalities and returns legal moves', () => {
    const board = createBoard(15);
    board[7][7] = 'black';
    board[7][8] = 'white';
    board[8][7] = 'black';
    for (const personality of ['balanced', 'aggressive', 'defensive'] as const) {
      const [row, col] = chooseAiMove(board, 'white', 'hard', personality);
      expect(row).toBeGreaterThanOrEqual(0);
      expect(row).toBeLessThan(15);
      expect(col).toBeGreaterThanOrEqual(0);
      expect(col).toBeLessThan(15);
      expect(board[row][col]).toBeNull();
    }
  });

  it('finds an immediate diagonal win', () => {
    const board = createBoard(15);
    for (let i = 3; i < 7; i++) board[i][i] = 'black';
    const [row, col] = chooseAiMove(board, 'black', 'hard');
    expect([[2, 2], [7, 7]]).toContainEqual([row, col]);
  });
});
