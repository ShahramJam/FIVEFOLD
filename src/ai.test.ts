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
});
