import { Board, Player } from './engine';

export type Difficulty = 'easy' | 'medium' | 'hard';

type Move = { row: number; col: number; score: number };

const DIRECTIONS: Array<[number, number]> = [[1, 0], [0, 1], [1, 1], [1, -1]];

function lineScore(board: Board, row: number, col: number, player: Player): number {
  let total = 0;
  const size = board.length;
  for (const [dr, dc] of DIRECTIONS) {
    let count = 1;
    let open = 0;
    for (const sign of [-1, 1]) {
      let r = row + dr * sign;
      let c = col + dc * sign;
      while (r >= 0 && r < size && c >= 0 && c < size && board[r][c] === player) {
        count++;
        r += dr * sign;
        c += dc * sign;
      }
      if (r >= 0 && r < size && c >= 0 && c < size && board[r][c] === null) open++;
    }
    if (count >= 5) total += 1_000_000;
    else if (count === 4 && open === 2) total += 90_000;
    else if (count === 4 && open === 1) total += 18_000;
    else if (count === 3 && open === 2) total += 7_000;
    else if (count === 3 && open === 1) total += 900;
    else if (count === 2 && open === 2) total += 500;
    else if (count === 2 && open === 1) total += 80;
    else total += count * 5;
  }
  return total;
}

function candidates(board: Board): Array<[number, number]> {
  const size = board.length;
  const occupied: Array<[number, number]> = [];
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) if (board[r][c]) occupied.push([r, c]);
  if (!occupied.length) return [[Math.floor(size / 2), Math.floor(size / 2)]];
  const nearby = new Set<string>();
  for (const [r, c] of occupied) {
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < size && nc >= 0 && nc < size && board[nr][nc] === null) nearby.add(nr + ':' + nc);
    }
  }
  return Array.from(nearby, key => key.split(':').map(Number) as [number, number]);
}

export function chooseAiMove(board: Board, player: Player, difficulty: Difficulty): [number, number] {
  const opponent: Player = player === 'black' ? 'white' : 'black';
  const options: Move[] = candidates(board).map(([row, col]) => {
    const next = board.map(line => [...line]);
    next[row][col] = player;
    const attack = lineScore(next, row, col, player);
    next[row][col] = opponent;
    const defence = lineScore(next, row, col, opponent);
    const center = board.length / 2;
    const centrality = board.length - Math.abs(center - row) - Math.abs(center - col);
    return { row, col, score: attack + defence * 0.92 + centrality };
  }).sort((a, b) => b.score - a.score);

  if (difficulty === 'easy' && options.length > 1) {
    const pool = options.slice(0, Math.min(5, options.length));
    const selected = pool[Math.floor(Math.random() * pool.length)];
    return [selected.row, selected.col];
  }
  if (difficulty === 'medium' && options.length > 1) {
    const pool = options.slice(0, Math.min(2, options.length));
    const selected = pool[Math.floor(Math.random() * pool.length)];
    return [selected.row, selected.col];
  }
  return [options[0].row, options[0].col];
}
