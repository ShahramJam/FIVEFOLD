export type Player = 'black' | 'white';
export type Cell = Player | null;
export type Board = Cell[][];

export function createBoard(size: number): Board {
  return Array.from({ length: size }, () => Array<Cell>(size).fill(null));
}

export function getWinner(board: Board, row: number, col: number, player: Player): boolean {
  const directions: Array<[number, number]> = [[1, 0], [0, 1], [1, 1], [1, -1]];
  const size = board.length;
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
