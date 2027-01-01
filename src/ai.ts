import { Board, Player } from './engine';

export type Difficulty = 'easy' | 'medium' | 'hard';
export type Personality = 'balanced' | 'aggressive' | 'defensive';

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

function scoreMove(board: Board, move: Position, player: Player, personality: Personality = 'balanced'): number {
  const next = board.map(line => [...line]);
  next[move.row][move.col] = player;
  const attack = lineScore(next, move.row, move.col, player);
  next[move.row][move.col] = other(player);
  const defence = lineScore(next, move.row, move.col, other(player));
  const centre = (board.length - 1) / 2;
  const centrality = board.length - Math.abs(centre - move.row) - Math.abs(centre - move.col);
  const attackWeight = personality === 'aggressive' ? 1.24 : personality === 'defensive' ? 0.88 : 1;
  const defenceWeight = personality === 'defensive' ? 1.28 : personality === 'aggressive' ? 0.78 : 0.96;
  return attack * attackWeight + defence * defenceWeight + centrality;
}

function rankedMoves(board: Board, player: Player, personality: Personality = 'balanced'): Move[] {
  return candidates(board)
    .map(move => ({ ...move, score: scoreMove(board, move, player, personality) }))
    .sort((a, b) => b.score - a.score);
}

function chooseHardMove(board: Board, player: Player, options: Move[], personality: Personality): Move {
  const opponent = other(player);

  // A real fork creates at least two distinct immediate winning continuations.
  // Check all legal moves before narrowing the search beam.
  for (const move of options) {
    const next = board.map(line => [...line]);
    next[move.row][move.col] = player;
    if (winningMoves(next, player).length >= 2) return move;
  }

  // Search a compact set of strong moves and plausible opponent replies.
  // The limits keep the search responsive on both supported board sizes.
  const beam = options.slice(0, 10);
  let best = beam[0];
  let bestValue = -Infinity;
  const occupied = board.reduce((sum, line) => sum + line.filter(Boolean).length, 0);
  const centre = (board.length - 1) / 2;

  for (const move of beam) {
    const afterMove = board.map(line => [...line]);
    afterMove[move.row][move.col] = player;
    if (lineScore(afterMove, move.row, move.col, player) >= 1_000_000) return move;

    const ownWinningReplies = winningMoves(afterMove, player).length;
    const opponentWinningReplies = winningMoves(afterMove, opponent).length;
    const ownForkBonus = ownWinningReplies >= 2 ? 220_000 : 0;
    const forcedLossPenalty = opponentWinningReplies > 0
      ? 1_200_000 + opponentWinningReplies * 120_000
      : 0;

    // When the board is still sparse, favour compact, central development.
    const distanceFromCentre = Math.abs(centre - move.row) + Math.abs(centre - move.col);
    const openingBonus = occupied <= 4 ? Math.max(0, 5 - distanceFromCentre) * 90 : 0;

    const opponentReplies = rankedMoves(afterMove, opponent, personality === 'aggressive' ? 'balanced' : personality).slice(0, 7);
    let worstReply = -Infinity;

    for (const reply of opponentReplies) {
      const afterReply = afterMove.map(line => [...line]);
      afterReply[reply.row][reply.col] = opponent;

      if (lineScore(afterReply, reply.row, reply.col, opponent) >= 1_000_000) {
        worstReply = Math.max(worstReply, 1_200_000);
        continue;
      }

      const opponentWinsNext = winningMoves(afterReply, opponent).length;
      const ourWinsNext = winningMoves(afterReply, player).length;
      const opponentFork = opponentWinsNext >= 2 ? 220_000 : 0;

      // A forcing continuation is more valuable than a merely attractive shape.
      if (ourWinsNext > 0) {
        worstReply = Math.max(worstReply, reply.score - 180_000);
        continue;
      }

      // A shallow third ply estimates whether we retain a useful follow-up
      // after the opponent's strongest candidate response.
      const ourContinuations = rankedMoves(afterReply, player, personality).slice(0, 4);
      const bestContinuation = ourContinuations[0]?.score ?? 0;
      const replyValue = reply.score + opponentFork + (opponentWinsNext > 0 ? 1_000_000 : 0)
        - bestContinuation * 0.42;
      worstReply = Math.max(worstReply, replyValue);
    }

    const replyWeight = personality === 'defensive' ? 0.9 : personality === 'aggressive' ? 0.52 : 0.68;
    const forkWeight = personality === 'aggressive' ? 1.3 : personality === 'defensive' ? 0.9 : 1;
    const value = move.score + ownForkBonus * forkWeight + openingBonus - forcedLossPenalty
      - (Number.isFinite(worstReply) ? worstReply * replyWeight : 0);
    if (value > bestValue) {
      bestValue = value;
      best = move;
    }
  }
  return best;
}

export function chooseAiMove(board: Board, player: Player, difficulty: Difficulty, personality: Personality = 'balanced'): [number, number] {
  const opponent = other(player);
  const options = rankedMoves(board, player, personality);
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
    selected = chooseHardMove(board, player, options, personality);
  } else {
    selected = options[0];
  }
  return [selected.row, selected.col];
}
