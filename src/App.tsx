import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Bot, ChevronRight, CircleHelp, RotateCcw, Undo2, Users, Volume2, VolumeX } from 'lucide-react';
import { Board, createBoard, getWinner, Player } from './engine';
import { chooseAiMove, Difficulty } from './ai';

const previewMoves: Array<[number, number, Player]> = [
  [5, 5, 'black'], [5, 6, 'white'], [6, 6, 'black'], [4, 5, 'white'],
  [6, 5, 'black'], [4, 6, 'white'], [7, 5, 'black'], [3, 7, 'white'],
  [8, 5, 'black'], [7, 6, 'white'], [5, 4, 'black'], [6, 4, 'white'],
];

function Brand() {
  return <a className="brand" href="#" aria-label="Fivefold home"><span className="brand-mark" aria-hidden="true">{Array.from({ length: 5 }, (_, i) => <i className={i === 4 ? 'copper' : ''} key={i} />)}</span><span>FIVEFOLD</span></a>;
}

function BoardPreview() {
  const [moves, setMoves] = useState(previewMoves);
  const [turn, setTurn] = useState<Player>('black');
  const occupied = new Map(moves.map(([r, c, color]) => [r + ':' + c, color]));
  function play(r: number, c: number) {
    if (occupied.has(r + ':' + c)) return;
    setMoves([...moves, [r, c, turn]]);
    setTurn(turn === 'black' ? 'white' : 'black');
  }
  return <div className="board-wrap"><div className="board-top"><span>QUICK PREVIEW</span><span className="turn"><i className={turn} /> {turn === 'black' ? 'BLACK' : 'WHITE'} TO MOVE</span></div><div className="board" role="grid" aria-label="Interactive Gomoku board preview">{Array.from({ length: 11 }, (_, r) => Array.from({ length: 11 }, (_, c) => { const color = occupied.get(r + ':' + c); return <button key={r + ':' + c} className="intersection" role="gridcell" aria-label={`Row ${r + 1}, column ${c + 1}${color ? ', ' + color : ''}`} onClick={() => play(r, c)}>{color && <i className={color} />}</button>; }))}</div><div className="board-bottom"><span>11 × 11 PREVIEW</span><button onClick={() => { setMoves(previewMoves); setTurn('black'); }}>RESET BOARD ↺</button></div></div>;
}

function playMoveSound(player: Player, winning = false) {
  try {
    const context = new window.AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = winning ? 660 : player === 'black' ? 220 : 285;
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(winning ? 0.12 : 0.055, context.currentTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + (winning ? 0.42 : 0.16));
    oscillator.connect(gain); gain.connect(context.destination);
    oscillator.start(); oscillator.stop(context.currentTime + (winning ? 0.44 : 0.18));
    oscillator.onended = () => { void context.close(); };
  } catch { /* Audio is an optional enhancement; gameplay never depends on it. */ }
}

function Game({ onExit, initialMode }: { onExit: () => void; initialMode: 'local' | 'ai' }) {
  const [size, setSize] = useState(15);
  const [starting, setStarting] = useState<Player>('black');
  const [board, setBoard] = useState<Board>(() => createBoard(15));
  const [turn, setTurn] = useState<Player>('black');
  const [history, setHistory] = useState<Array<{ row: number; col: number; player: Player }>>([]);
  const [winner, setWinner] = useState<Player | null>(null);
  const [winningCells, setWinningCells] = useState<string[]>([]);
  const [mode] = useState<'local' | 'ai'>(initialMode);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [setupOpen, setSetupOpen] = useState(true);
  const [draw, setDraw] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  useEffect(() => {
    if (startedAt === null || winner || draw) return;
    const timer = window.setInterval(() => setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [startedAt, winner, draw]);

  function reset(nextSize = size, first = starting) {
    setBoard(createBoard(nextSize)); setHistory([]); setTurn(first); setWinner(null); setDraw(false); setWinningCells([]); setStartedAt(null); setElapsedSeconds(0);
  }
  function chooseSize(nextSize: number) { setSize(nextSize); reset(nextSize, starting); }
  function chooseStarting(player: Player) { setStarting(player); reset(size, player); }
  function place(row: number, col: number) {
    if (winner || draw || board[row][col]) return;
    if (history.length === 0) setStartedAt(Date.now());
    const next = board.map(line => [...line]);
    next[row][col] = turn;
    const nextHistory = [...history, { row, col, player: turn }];
    setBoard(next); setHistory(nextHistory);
    if (getWinner(next, row, col, turn)) {
      setWinner(turn);
      const cells: string[] = [];
      const dirs: Array<[number, number]> = [[1,0],[0,1],[1,1],[1,-1]];
      for (const [dr, dc] of dirs) {
        const line = [{ row, col }];
        for (const sign of [-1,1]) {
          let r = row + dr * sign, c = col + dc * sign;
          while (r >= 0 && r < size && c >= 0 && c < size && next[r][c] === turn) { line.push({row:r,col:c}); r += dr * sign; c += dc * sign; }
        }
        if (line.length >= 5) { line.forEach(p => cells.push(p.row + ':' + p.col)); break; }
      }
      setWinningCells(cells);
      if (soundEnabled) playMoveSound(turn, true);
    } else if (nextHistory.length === size * size) {
      setDraw(true);
      if (soundEnabled) playMoveSound(turn);
    } else {
      setTurn(turn === 'black' ? 'white' : 'black');
      if (soundEnabled) playMoveSound(turn);
    }
  }
  function undo() {
    if (!history.length) return;
    const count = mode === 'ai' && history.length > 1 ? 2 : 1;
    const next = board.map(line => [...line]);
    const removed = history.slice(-count);
    removed.forEach(move => { next[move.row][move.col] = null; });
    setBoard(next); setHistory(history.slice(0, -count)); setTurn(removed[0].player); setWinner(null); setDraw(false); setWinningCells([]);
    if (history.length === count) { setStartedAt(null); setElapsedSeconds(0); }
  }
  useEffect(() => {
    if (mode !== 'ai' || turn !== 'white' || winner || draw) return;
    const timer = window.setTimeout(() => {
      const [row, col] = chooseAiMove(board, 'white', difficulty);
      place(row, col);
    }, 320);
    return () => window.clearTimeout(timer);
  }, [board, turn, mode, winner, draw, difficulty, soundEnabled]);

  return <main className="game-page">
    <header className="game-header"><button className="back-button" onClick={onExit}><ArrowLeft size={16}/> Back to Fivefold</button><Brand /><span className="game-mode-label">{mode === 'local' ? 'LOCAL TWO PLAYER' : 'YOU VS FIVEFOLD AI'}</span></header>
    <section className="game-layout">
      <div className="game-intro"><div className="eyebrow">THE BOARD IS YOURS</div><h1>Make your<br/><em>next move.</em></h1><p>Connect five or more stones in a line. Horizontal, vertical, or diagonal.</p>
        <div className="game-settings"><label>BOARD SIZE</label><div className="segmented">{[15,19].map(n => <button key={n} className={size === n ? 'selected' : ''} onClick={() => chooseSize(n)}>{n} × {n}</button>)}</div><label>FIRST PLAYER</label><div className="segmented"><button className={starting === 'black' ? 'selected' : ''} onClick={() => chooseStarting('black')}>● Black</button><button className={starting === 'white' ? 'selected' : ''} onClick={() => chooseStarting('white')}>○ White</button></div>{mode === 'ai' && <><label>AI DIFFICULTY</label><div className="segmented">{(['easy', 'medium', 'hard'] as Difficulty[]).map(level => <button key={level} className={difficulty === level ? 'selected' : ''} onClick={() => setDifficulty(level)}>{level[0].toUpperCase() + level.slice(1)}</button>)}</div></>}</div>
        <div className="game-controls"><button onClick={undo} disabled={!history.length || (mode === 'ai' && history.length === 1 && history[0].player === 'white')}><Undo2 size={15}/> Undo move</button><button onClick={() => reset()}><RotateCcw size={15}/> Restart</button><button className="sound-toggle" onClick={() => setSoundEnabled(value => !value)} aria-pressed={soundEnabled} aria-label={soundEnabled ? 'Mute game sounds' : 'Enable game sounds'}>{soundEnabled ? <Volume2 size={15}/> : <VolumeX size={15}/>} {soundEnabled ? 'Sound on' : 'Sound off'}</button></div>
        <button className="setup-link" onClick={() => setSetupOpen(!setupOpen)}>{setupOpen ? 'Hide' : 'Show'} game settings</button>
      </div>
      <div className="game-board-panel">
        <div className="game-status" aria-live="polite"><div className="status-player"><i className={winner || (draw ? '' : turn)} />{winner ? (winner === 'black' ? (mode === 'ai' ? 'You win!' : 'Black wins!') : (mode === 'ai' ? 'Fivefold AI wins!' : 'White wins!')) : draw ? 'Draw game' : (mode === 'ai' ? (turn === 'black' ? 'Your turn' : 'Fivefold is thinking…') : (turn === 'black' ? 'Black' : 'White') + ' to move')}</div><span>{history.length} / {size * size} MOVES · {String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:{String(elapsedSeconds % 60).padStart(2, '0')}</span></div>
        {winner && <div className="winner-banner" role="status"><span>Five in a row. Well played.</span><button onClick={() => reset()}>Play again</button></div>}
        {draw && <div className="winner-banner" role="status"><span>The board is full. It’s a draw.</span><button onClick={() => reset()}>Play again</button></div>}
        <div className="game-board-scroll"><div className="game-board" style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`, backgroundSize: `calc(100% / ${size - 1}) calc(100% / ${size - 1})` }} role="grid" aria-label={`${size} by ${size} Gomoku board`}>{board.map((line,r) => line.map((cell,c) => { const last = history[history.length - 1]; const isLastMove = last?.row === r && last?.col === c; return <button key={r + ':' + c} className={`game-point ${isLastMove ? 'last-move' : ''}`} role="gridcell" aria-label={`Row ${r+1}, column ${c+1}${cell ? ', ' + cell + (isLastMove ? ', last move' : '') : ', empty'}`} disabled={!!winner || draw || !!cell || (mode === 'ai' && turn === 'white')} onClick={() => place(r,c)}>{cell && <i className={`stone ${cell} ${winningCells.includes(r+':'+c) ? 'winning' : ''}`} />}</button>; }))}</div></div>
        <div className="game-legend"><span><i className="black"/> BLACK</span><span><i className="white"/> WHITE</span><span>FREESTYLE · 5 OR MORE</span></div>
      </div>
    </section>
    {setupOpen && <div className="setup-note"><strong>Game setup</strong><span>Choose a board size and who moves first. Changes start a fresh game. You are Black and Fivefold AI is White. Choose who moves first and set the AI difficulty; changing the board or first player starts a fresh game.</span><button onClick={() => setSetupOpen(false)}>Got it</button></div>}
  </main>;
}

export default function App() {
  const [screen, setScreen] = useState<'home' | 'game'>('home');
  const [mode, setMode] = useState<'local' | 'ai'>('local');
  function start(nextMode: 'local' | 'ai') { setMode(nextMode); setScreen('game'); window.scrollTo({ top: 0, behavior: 'instant' }); }
  if (screen === 'game') return <Game onExit={() => setScreen('home')} initialMode={mode} />;
  return <main>
    <header className="site-header"><Brand /><nav><a href="#how">How to play</a><a href="#about">About</a></nav><button className="header-cta" onClick={() => start('local')}>Play now <ArrowUpRight size={15} /></button></header>
    <section className="hero"><div className="hero-copy"><div className="eyebrow"><span /> THE CLASSIC, REIMAGINED</div><h1>Five in a row.<br /><em>Infinite</em> possibilities.</h1><p className="hero-sub">A simple game to learn. A lifetime to master. Take your place at the board.</p><div className="hero-actions"><button className="button button-dark" onClick={() => start('local')}>Play Gomoku <ChevronRight size={17} /></button><a className="text-link" href="#how">Discover the rules <ArrowUpRight size={15} /></a></div><div className="hero-note"><span className="avatar-pair"><i /><i /></span><span>Two players. One board. Endless strategy.</span></div></div><BoardPreview /><div className="hero-index">01 <span>—</span> THE BOARD</div></section>
    <section className="play-section" id="play"><div className="section-heading"><div><div className="eyebrow">YOUR NEXT MOVE</div><h2>How will you play?</h2></div><p>Choose your opponent.<br />The board is waiting.</p></div><div className="play-cards"><button className="play-card" onClick={() => start('local')}><div className="card-icon"><Users size={21} /></div><div className="card-kicker">01 / FACE TO FACE</div><h3>Play a friend</h3><p>Share a screen and go head to head. The best plans are made across the board.</p><span className="card-link">Start a local game <ArrowUpRight size={16} /></span><div className="card-decoration friend"><i /><i /></div></button><button className="play-card dark-card" onClick={() => start('ai')}><div className="card-icon"><Bot size={21} /></div><div className="card-kicker">02 / TEST YOURSELF</div><h3>Challenge the AI</h3><p>Sharpen your instincts against an opponent that always has a plan.</p><span className="card-link">Play against AI <ArrowUpRight size={16} /></span><div className="card-decoration ai">五</div></button></div></section>
    <section className="rules-section" id="how"><div className="rules-mark"><CircleHelp size={22} /></div><div><div className="eyebrow">THE RULES ARE SIMPLE</div><h2>Five stones.<br />One winning line.</h2></div><p>Take turns placing a stone on an open intersection. Be the first to connect five or more of your stones horizontally, vertically, or diagonally. That’s it. That’s Gomoku.</p></section>
    <footer id="about"><Brand /><span>Made for the love of the game.</span><span>© 2025 FIVEFOLD</span></footer>
  </main>;
}
