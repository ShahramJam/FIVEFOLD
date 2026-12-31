import { describe, expect, it } from 'vitest';
import { createBoard, getWinner } from './engine';

describe('createBoard', () => {
  it('creates an empty square board of the requested size', () => {
    const board = createBoard(15);
    expect(board).toHaveLength(15);
    expect(board.every((row) => row.length === 15 && row.every((cell) => cell === null))).toBe(true);
  });
});

describe('getWinner', () => {
  it('detects five horizontal stones', () => {
    const board = createBoard(15);
    for (let col = 3; col < 8; col++) board[7][col] = 'black';
    expect(getWinner(board, 7, 5, 'black')).toBe(true);
  });

  it('detects vertical and diagonal wins', () => {
    const vertical = createBoard(15);
    const diagonal = createBoard(15);
    for (let i = 0; i < 5; i++) {
      vertical[i + 2][6] = 'white';
      diagonal[i + 2][i + 2] = 'black';
    }
    expect(getWinner(vertical, 4, 6, 'white')).toBe(true);
    expect(getWinner(diagonal, 4, 4, 'black')).toBe(true);
  });

  it('detects an overline as a win', () => {
    const board = createBoard(15);
    for (let col = 2; col < 9; col++) board[5][col] = 'white';
    expect(getWinner(board, 5, 5, 'white')).toBe(true);
  });

  it('does not report a win for fewer than five stones', () => {
    const board = createBoard(15);
    for (let col = 4; col < 8; col++) board[5][col] = 'black';
    expect(getWinner(board, 5, 6, 'black')).toBe(false);
  });
});
