export type Player = 'black' | 'white';
export type Cell = Player | null;
export type Board = Cell[][];

export function createBoard(size: number): Board {
  if (!Number.isInteger(size) || size < 5 || size > 25) throw new RangeError('Board size must be an integer between 5 and 25.');
  return Array.from({ length: size }, () => Array<Cell>(size).fill(null));
}

export function getWinner(board: Board, row: number, col: number, player: Player): boolean {
  const size = board.length;
  if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0 || row >= size || col >= size) return false;
  if (board[row]?.[col] !== player || !board.every((line) => Array.isArray(line) && line.length === size)) return false;
  const directions: Array<[number, number]> = [[1, 0], [0, 1], [1, 1], [1, -1]];
  return directions.some(([dr, dc]) => {
    let count = 1;
    for (const sign of [-1, 1]) {
      let r = row + dr * sign;
      let c = col + dc * sign;
      while (r >= 0 && r < size && c >= 0 && c < size && board[r][c] === player) {
        count += 1;
        r += dr * sign;
        c += dc * sign;
      }
    }
    return count >= 5;
  });
}
