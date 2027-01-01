import { Board, Player } from './engine';

export type Difficulty = 'easy' | 'medium' | 'hard';

type Position = { row: number; col: number };
type Move = Position & { score: number };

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
    else if (count === 4 && open === 2) total += 120_000;
    else if (count === 4 && open === 1) total += 25_000;
    else if (count === 3 && open === 2) total += 8_000;
    else if (count === 3 && open === 1) total += 1_100;
    else if (count === 2 && open === 2) total += 600;
    else if (count === 2 && open === 1) total += 100;
    else total += count * 5;
  }
  return total;
}

function candidates(board: Board): Position[] {
  const size = board.length;
  const occupied: Position[] = [];
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (board[row][col] !== null) occupied.push({ row, col });
    }
  }
  if (!occupied.length) return [{ row: Math.floor(size / 2), col: Math.floor(size / 2) }];

  const nearby = new Map<string, Position>();
  for (const { row, col } of occupied) {
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const r = row + dr, c = col + dc;
        if (r >= 0 && r < size && c >= 0 && c < size && board[r][c] === null) {
          nearby.set(r + ':' + c, { row: r, col: c });
        }
      }
    }
  }
  return [...nearby.values()];
}

function other(player: Player): Player {
  return player === 'black' ? 'white' : 'black';
}

function winningMoves(board: Board, player: Player): Position[] {
  return candidates(board).filter(({ row, col }) => {
    const next = board.map(line => [...line]);
    next[row][col] = player;
    return lineScore(next, row, col, player) >= 1_000_000;
  });
}

function scoreMove(board: Board, move: Position, player: Player): number {
  const next = board.map(line => [...line]);
  next[move.row][move.col] = player;
  const attack = lineScore(next, move.row, move.col, player);
  next[move.row][move.col] = other(player);
  const defence = lineScore(next, move.row, move.col, other(player));
  const centre = (board.length - 1) / 2;
  const centrality = board.length - Math.abs(centre - move.row) - Math.abs(centre - move.col);
  return attack + defence * 0.96 + centrality;
}

function rankedMoves(board: Board, player: Player): Move[] {
  return candidates(board)
    .map(move => ({ ...move, score: scoreMove(board, move, player) }))
    .sort((a, b) => b.score - a.score);
}

function chooseHardMove(board: Board, player: Player, options: Move[]): Move {
  const opponent = other(player);

  // Check every legal candidate for a true fork before beam pruning. A fork
  // creates at least two distinct immediate winning moves on the next turn.
  for (const move of options) {
    const next = board.map(line => [...line]);
    next[move.row][move.col] = player;
    if (winningMoves(next, player).length >= 2) return move;
  }

  // A small beam keeps look-ahead responsive even on a busy 19x19 board.
  const beam = options.slice(0, 8);
  let best = beam[0];
  let bestValue = -Infinity;

  for (const move of beam) {
    const next = board.map(line => [...line]);
    next[move.row][move.col] = player;
    if (lineScore(next, move.row, move.col, player) >= 1_000_000) return move;

    // Reward moves that create two separate winning continuations (a fork).
    const ownWinningReplies = winningMoves(next, player).length;
    const opponentWinningReplies = winningMoves(next, opponent).length;
    const replies = rankedMoves(next, opponent).slice(0, 8);
    let strongestReply = 0;
    let opponentForks = 0;

    for (const reply of replies) {
      const afterReply = next.map(line => [...line]);
      afterReply[reply.row][reply.col] = opponent;
      if (lineScore(afterReply, reply.row, reply.col, opponent) >= 1_000_000) {
        strongestReply = 1_000_000;
        break;
      }
      strongestReply = Math.max(strongestReply, reply.score);
      if (winningMoves(afterReply, opponent).length >= 2) opponentForks++;
    }

    const forkBonus = ownWinningReplies >= 2 ? 180_000 : 0;
    const forcedLossPenalty = opponentWinningReplies > 0
      ? 1_000_000 + opponentWinningReplies * 100_000
      : 0;
    const forkPenalty = opponentForks > 0 ? 160_000 : 0;
    const value = move.score + forkBonus - forcedLossPenalty - forkPenalty - strongestReply * 0.72;
    if (value > bestValue) {
      bestValue = value;
      best = move;
    }
  }
  return best;
}

export function chooseAiMove(board: Board, player: Player, difficulty: Difficulty): [number, number] {
  const opponent = other(player);
  const options = rankedMoves(board, player);
  if (!options.length) throw new Error('No legal moves remain.');

  // Never miss a win. Block a single immediate threat directly; Hard evaluates
  // multi-threat positions through its tactical search rather than guessing.
  const wins = winningMoves(board, player);
  if (wins.length) return [wins[0].row, wins[0].col];
  const threats = winningMoves(board, opponent);
  if (threats.length === 1) return [threats[0].row, threats[0].col];

  let selected: Move;
  if (difficulty === 'easy' && options.length > 1) {
    const pool = options.slice(0, Math.min(5, options.length));
    selected = pool[Math.floor(Math.random() * pool.length)];
  } else if (difficulty === 'medium' && options.length > 1) {
    const pool = options.slice(0, Math.min(2, options.length));
    selected = pool[Math.floor(Math.random() * pool.length)];
  } else if (difficulty === 'hard') {
    selected = chooseHardMove(board, player, options);
  } else {
    selected = options[0];
  }
  return [selected.row, selected.col];
}
