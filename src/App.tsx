import { useEffect, useRef, useState } from 'react';
import packageJson from '../package.json';
import { ArrowLeft, ArrowRight, ArrowUpRight, Bot, ChevronRight, CircleHelp, RotateCcw, SkipBack, SkipForward, Undo2, Users, Volume2, VolumeX } from 'lucide-react';
import { Board, createBoard, getWinner, Player } from './engine';
import { chooseAiMove, Difficulty, Personality } from './ai';

const previewMoves: Array<[number, number, Player]> = [
  [5, 5, 'black'], [5, 6, 'white'], [6, 6, 'black'], [4, 5, 'white'],
  [6, 5, 'black'], [4, 6, 'white'], [7, 5, 'black'], [3, 7, 'white'],
  [8, 5, 'black'], [7, 6, 'white'], [5, 4, 'black'], [6, 4, 'white'],
];


type BoardTheme = 'classic' | 'midnight' | 'walnut';
type StoneStyle = 'classic' | 'matte' | 'porcelain';
type Preferences = { theme: BoardTheme; stones: StoneStyle; appearance: 'light' | 'dark' | 'system'; sound: boolean };
const PREFERENCES_KEY = 'fivefold-preferences-v1';
const DEFAULT_PREFERENCES: Preferences = { theme: 'classic', stones: 'classic', appearance: 'light', sound: false };
function readPreferences(): Preferences {
  try {
    const saved = window.localStorage.getItem(PREFERENCES_KEY);
    if (!saved) return DEFAULT_PREFERENCES;
    const value: unknown = JSON.parse(saved);
    if (!value || typeof value !== 'object') return DEFAULT_PREFERENCES;
    const data = value as Record<string, unknown>;
    return {
      theme: ['classic', 'midnight', 'walnut'].includes(String(data.theme)) ? data.theme as BoardTheme : DEFAULT_PREFERENCES.theme,
      stones: ['classic', 'matte', 'porcelain'].includes(String(data.stones)) ? data.stones as StoneStyle : DEFAULT_PREFERENCES.stones,
      appearance: ['light', 'dark', 'system'].includes(String(data.appearance)) ? data.appearance as Preferences['appearance'] : DEFAULT_PREFERENCES.appearance,
      sound: typeof data.sound === 'boolean' ? data.sound : DEFAULT_PREFERENCES.sound,
    };
  } catch { return DEFAULT_PREFERENCES; }
}
function savePreferences(value: Preferences) { try { window.localStorage.setItem(PREFERENCES_KEY, JSON.stringify(value)); } catch { /* Optional storage. */ } }
function Personalization({ value, onChange }: { value: Preferences; onChange: (next: Preferences) => void }) {
 function update<K extends keyof Preferences>(key: K, next: Preferences[K]) { onChange({ ...value, [key]: next }); }
 return <section className="personalization" role="region" aria-label="Personalise Fivefold"><div className="personalization-heading"><div><div className="eyebrow">MAKE IT YOURS</div><h2>Your board, your style.</h2></div><span>YOUR PREFERENCES STAY ON THIS DEVICE</span></div><div className="personalization-grid">
 <label>BOARD THEME<div className="preference-options">{(['classic','midnight','walnut'] as BoardTheme[]).map(theme => <button key={theme} className={value.theme===theme?'selected':''} onClick={() => update('theme',theme)} aria-pressed={value.theme===theme}>{theme[0].toUpperCase()+theme.slice(1)}</button>)}</div></label>
 <label>STONE MATERIAL<div className="preference-options">{(['classic','matte','porcelain'] as StoneStyle[]).map(style => <button key={style} className={value.stones===style?'selected':''} onClick={() => update('stones',style)} aria-pressed={value.stones===style}>{style[0].toUpperCase()+style.slice(1)}</button>)}</div></label>
 <label>APPEARANCE<div className="preference-options">{(['light','dark','system'] as Preferences['appearance'][]).map(mode => <button key={mode} className={value.appearance===mode?'selected':''} onClick={() => update('appearance',mode)} aria-pressed={value.appearance===mode}>{mode[0].toUpperCase()+mode.slice(1)}</button>)}</div></label>
 <label className="preference-sound">MOVE SOUNDS <button className={value.sound?'selected':''} onClick={() => update('sound',!value.sound)} aria-pressed={value.sound}>{value.sound?'On':'Off'}</button></label>
 </div></section>;
}

type MatchRecord = { id: string; date: string; mode: 'local' | 'ai'; size: number; result: 'win' | 'loss' | 'draw' | 'black' | 'white'; moves: Array<{ row: number; col: number; player: Player }>; duration: number };
type GameCentreData = { matches: MatchRecord[]; wins: number; losses: number; draws: number; localGames: number; currentStreak: number; bestStreak: number };
const STORAGE_KEY = 'fivefold-game-centre-v1';
const emptyGameCentre: GameCentreData = { matches: [], wins: 0, losses: 0, draws: 0, localGames: 0, currentStreak: 0, bestStreak: 0 };
function readGameCentre(): GameCentreData {
  try { const raw = window.localStorage.getItem(STORAGE_KEY); return raw ? { ...emptyGameCentre, ...JSON.parse(raw) } : emptyGameCentre; }
  catch { return emptyGameCentre; }
}
function saveCompletedMatch(match: MatchRecord) {
  const data = readGameCentre();
  const next = { ...data, matches: [match, ...data.matches].slice(0, 50) };
  if (match.mode === 'local') next.localGames += 1;
  else if (match.result === 'win') { next.wins += 1; next.currentStreak += 1; next.bestStreak = Math.max(next.bestStreak, next.currentStreak); }
  else if (match.result === 'loss') { next.losses += 1; next.currentStreak = 0; }
  else { next.draws += 1; next.currentStreak = 0; }
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); } catch { /* Optional storage. */ }
}
function GameCentre({ onBack, preferences }: { onBack: () => void; preferences: Preferences }) {
  const [data] = useState<GameCentreData>(() => readGameCentre());
  const [expanded, setExpanded] = useState<string | null>(null);
  const [replay, setReplay] = useState<MatchRecord | null>(null);
  const [replayIndex, setReplayIndex] = useState(0);
  const total = data.wins + data.losses + data.draws;
  const winRate = data.wins + data.losses ? Math.round(data.wins / (data.wins + data.losses) * 100) : 0;
  const replayBoard = replay ? (() => {
    const next = createBoard(replay.size);
    replay.moves.slice(0, replayIndex).forEach(move => { next[move.row][move.col] = move.player; });
    return next;
  })() : null;
  function openReplay(match: MatchRecord) {
    setReplay(match);
    setReplayIndex(0);
    setExpanded(match.id);
  }
  useEffect(() => {
    if (!replay) return;
    const moveCount = replay.moves.length;
    function handleReplayKeys(event: KeyboardEvent) {
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return;
      if (event.key === 'ArrowLeft') { event.preventDefault(); setReplayIndex(index => Math.max(0, index - 1)); }
      else if (event.key === 'ArrowRight') { event.preventDefault(); setReplayIndex(index => Math.min(moveCount, index + 1)); }
      else if (event.key === 'Home') { event.preventDefault(); setReplayIndex(0); }
      else if (event.key === 'End') { event.preventDefault(); setReplayIndex(moveCount); }
      else if (event.key === 'Escape') { setReplay(null); setExpanded(null); }
    }
    window.addEventListener('keydown', handleReplayKeys);
    return () => window.removeEventListener('keydown', handleReplayKeys);
  }, [replay]);
  return <main className={`centre-page theme-${preferences.theme} stones-${preferences.stones} ${preferences.appearance === 'dark' ? 'appearance-dark' : preferences.appearance === 'system' ? 'appearance-system' : ''}`}>
    <header className="game-header"><button className="back-button" onClick={onBack}><ArrowLeft size={16}/> Back to Fivefold</button><Brand /><span className="game-mode-label">YOUR GAME CENTRE</span></header>
    <section className="centre-content">
      <div className="eyebrow">YOUR FIVEFOLD JOURNEY</div><h1>Your game <em>story.</em></h1><p className="centre-lead">A quiet record of your matches, milestones and progress. Your game data stays on this device.</p>
      <div className="centre-stats">
        <article><span>AI WINS</span><strong>{data.wins}</strong></article><article><span>AI LOSSES</span><strong>{data.losses}</strong></article><article><span>DRAWS</span><strong>{data.draws}</strong></article><article><span>WIN RATE</span><strong>{winRate}%</strong></article><article><span>CURRENT STREAK</span><strong>{data.currentStreak}</strong></article><article><span>BEST STREAK</span><strong>{data.bestStreak}</strong></article>
      </div>
      <div className="centre-summary"><span>{total} completed AI {total === 1 ? 'match' : 'matches'}</span><span>{data.localGames} local {data.localGames === 1 ? 'game' : 'games'}</span></div>
      <div className="history-heading"><div><div className="eyebrow">THE RECORD</div><h2>Recent matches</h2></div><span>LAST 50 MATCHES</span></div>
      {data.matches.length === 0 ? <div className="empty-history"><strong>Your first match is waiting.</strong><p>Play against Fivefold AI or a friend. Completed matches will appear here.</p><button onClick={onBack}>Explore Fivefold</button></div> : <div className="match-list">{data.matches.map(match => <article className="match-item" key={match.id}><button className="match-summary" onClick={() => expanded === match.id ? (setExpanded(null), setReplay(null)) : openReplay(match)} aria-expanded={expanded === match.id}><b>{match.mode === 'local' ? (match.result === 'black' ? 'Black wins' : match.result === 'white' ? 'White wins' : 'Draw') : match.result === 'win' ? 'Victory' : match.result === 'loss' ? 'Defeat' : 'Draw'}</b><span>{match.mode === 'ai' ? 'VS FIVEFOLD AI' : 'LOCAL TWO PLAYER'}</span><span>{match.size} × {match.size}</span><span>{match.moves.length} moves</span><span>{new Date(match.date).toLocaleDateString()}</span><span>{expanded === match.id ? '−' : '+'}</span></button>{expanded === match.id && <div className="match-review"><p>{match.moves.length} moves played in {Math.floor(match.duration / 60)}:{String(match.duration % 60).padStart(2, '0')}.</p><button className="replay-open" onClick={() => openReplay(match)}>Replay this match <ArrowRight size={14}/></button><ol>{match.moves.map((move, index) => <li key={index}><b>{index + 1}.</b> {move.player === 'black' ? 'Black' : 'White'} — row {move.row + 1}, column {move.col + 1}</li>)}</ol></div>}</article>)}</div>}
      {replay && replayBoard && <section className="replay-panel" aria-label="Match replay">
        <div className="replay-heading"><div><div className="eyebrow">MATCH REPLAY</div><h2>Every move, revisited.</h2><p>{replay.mode === 'ai' ? 'VS FIVEFOLD AI' : 'LOCAL TWO PLAYER'} · {replay.size} × {replay.size}</p></div><button className="replay-close" onClick={() => { setReplay(null); setExpanded(null); }}>Close replay</button></div>
        <div className="replay-status" aria-live="polite"><span>{replayIndex === 0 ? 'Starting position' : `Move ${replayIndex} · ${replay.moves[replayIndex - 1].player === 'black' ? 'Black' : 'White'}`}</span><strong>{replayIndex} / {replay.moves.length}</strong></div>
        <div className="replay-board-scroll"><div className="game-board replay-board" style={{ gridTemplateColumns: `repeat(${replay.size}, minmax(0, 1fr))`, backgroundSize: `calc(100% / ${replay.size - 1}) calc(100% / ${replay.size - 1})` }} role="grid" aria-label={`Replay board, move ${replayIndex} of ${replay.moves.length}`}>{replayBoard.map((line, row) => line.map((cell, col) => { const last = replayIndex > 0 ? replay.moves[replayIndex - 1] : null; const isLast = last?.row === row && last?.col === col; return <div key={row + ':' + col} className={`replay-point ${isLast ? 'last-move' : ''}`} role="gridcell" aria-label={`Row ${row + 1}, column ${col + 1}${cell ? ', ' + cell : ', empty'}`}>{cell && <i className={`stone ${cell}`}/>}</div>; }))}</div></div>
        <label className="replay-timeline"><span>MOVE TIMELINE</span><input type="range" min={0} max={replay.moves.length} step={1} value={replayIndex} onChange={event => setReplayIndex(Number(event.target.value))} aria-label="Replay move timeline" aria-valuetext={replayIndex === 0 ? 'Starting position' : `Move ${replayIndex} of ${replay.moves.length}`} /><span className="replay-timeline-ends"><span>START</span><span>FINISH</span></span></label>
        <div className="replay-controls"><button onClick={() => setReplayIndex(0)} disabled={replayIndex === 0} aria-label="Go to first move"><SkipBack size={16}/> First</button><button onClick={() => setReplayIndex(index => Math.max(0, index - 1))} disabled={replayIndex === 0} aria-label="Previous move"><ArrowLeft size={16}/> Previous</button><span>MOVE {replayIndex} OF {replay.moves.length}</span><button onClick={() => setReplayIndex(index => Math.min(replay.moves.length, index + 1))} disabled={replayIndex === replay.moves.length} aria-label="Next move">Next <ArrowRight size={16}/></button><button onClick={() => setReplayIndex(replay.moves.length)} disabled={replayIndex === replay.moves.length} aria-label="Go to final position">Final <SkipForward size={16}/></button></div>
      </section>}
    </section>
  </main>;
}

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
  return <div className="board-wrap"><div className="board-top"><span>QUICK PREVIEW</span><span className="turn"><i className={turn} /> {turn === 'black' ? 'BLACK' : 'WHITE'} TO MOVE</span></div><div className="board" role="group" aria-label="Interactive Gomoku board preview">{Array.from({ length: 11 }, (_, r) => Array.from({ length: 11 }, (_, c) => { const color = occupied.get(r + ':' + c); return <button key={r + ':' + c} className="intersection" aria-label={`Row ${r + 1}, column ${c + 1}${color ? ', ' + color : ''}`} onClick={() => play(r, c)}>{color && <i className={color} />}</button>; }))}</div><div className="board-bottom"><span>11 × 11 PREVIEW</span><button onClick={() => { setMoves(previewMoves); setTurn('black'); }}>RESET BOARD ↺</button></div></div>;
}

let sharedAudioContext: AudioContext | null = null;

function getMoveAudioContext(): AudioContext | null {
  if (typeof window === 'undefined' || typeof window.AudioContext === 'undefined') return null;
  try {
    sharedAudioContext ??= new window.AudioContext();
    return sharedAudioContext.state === 'closed' ? null : sharedAudioContext;
  } catch { return null; }
}

function resumeMoveAudio(): Promise<void> {
  const context = getMoveAudioContext();
  if (!context || context.state === 'running') return Promise.resolve();
  return context.resume().catch(() => undefined);
}

function playMoveSound(player: Player, winning = false) {
  const context = getMoveAudioContext();
  if (!context) return;
  void resumeMoveAudio().then(() => {
    if (context.state !== 'running') return;
    try {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const duration = winning ? 0.42 : 0.16;
      oscillator.type = 'sine';
      oscillator.frequency.value = winning ? 660 : player === 'black' ? 220 : 285;
      gain.gain.setValueAtTime(0.0001, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(winning ? 0.12 : 0.055, context.currentTime + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + duration + 0.02);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
    } catch { /* Audio is optional; gameplay never depends on it. */ }
  });
}

function Game({ onExit, initialMode, preferences }: { onExit: () => void; initialMode: 'local' | 'ai'; preferences: Preferences }) {
  const [size, setSize] = useState(15);
  const [starting, setStarting] = useState<Player>('black');
  const [board, setBoard] = useState<Board>(() => createBoard(15));
  const [turn, setTurn] = useState<Player>('black');
  const [history, setHistory] = useState<Array<{ row: number; col: number; player: Player }>>([]);
  const [winner, setWinner] = useState<Player | null>(null);
  const [winningCells, setWinningCells] = useState<string[]>([]);
  const [mode] = useState<'local' | 'ai'>(initialMode);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');
  const [personality, setPersonality] = useState<Personality>('balanced');
  const [setupOpen, setSetupOpen] = useState(true);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [draw, setDraw] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(preferences.sound);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const completedRef = useRef(false);

  useEffect(() => {
    if (!soundEnabled) return;
    const unlock = () => { void resumeMoveAudio(); };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [soundEnabled]);

  useEffect(() => {
    if (startedAt === null || winner || draw) return;
    const timer = window.setInterval(() => setElapsedSeconds(Math.floor((Date.now() - startedAt) / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, [startedAt, winner, draw]);

  function reset(nextSize = size, first = starting) {
    setBoard(createBoard(nextSize)); setHistory([]); setTurn(first); setWinner(null); setDraw(false); setWinningCells([]); setStartedAt(null); setElapsedSeconds(0); completedRef.current = false;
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
      if (!completedRef.current) { completedRef.current = true; saveCompletedMatch({ id: String(Date.now()), date: new Date().toISOString(), mode, size, result: mode === 'ai' ? (turn === 'black' ? 'win' : 'loss') : turn, moves: nextHistory, duration: Math.floor((Date.now() - (startedAt ?? Date.now())) / 1000) }); }
      if (soundEnabled) playMoveSound(turn, true);
    } else if (nextHistory.length === size * size) {
      setDraw(true);
      if (!completedRef.current) { completedRef.current = true; saveCompletedMatch({ id: String(Date.now()), date: new Date().toISOString(), mode, size, result: 'draw', moves: nextHistory, duration: Math.floor((Date.now() - (startedAt ?? Date.now())) / 1000) }); }
      if (soundEnabled) playMoveSound(turn);
    } else {
      setTurn(turn === 'black' ? 'white' : 'black');
      if (soundEnabled) playMoveSound(turn);
    }
  }
  function undo() {
    if (!history.length || winner || draw) return;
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
      const [row, col] = chooseAiMove(board, 'white', difficulty, personality);
      place(row, col);
    }, 320);
    return () => window.clearTimeout(timer);
  }, [board, turn, mode, winner, draw, difficulty, personality, soundEnabled]);

  return <main className={`game-page theme-${preferences.theme} stones-${preferences.stones} ${preferences.appearance === "dark" ? "appearance-dark" : preferences.appearance === "system" ? "appearance-system" : ""}`}>
    <header className="game-header"><button className="back-button" onClick={onExit}><ArrowLeft size={16}/> Back to Fivefold</button><Brand /><span className="game-mode-label">{mode === 'local' ? 'LOCAL TWO PLAYER' : 'YOU VS FIVEFOLD AI'}</span></header>
    <section className="game-layout">
      <div className="game-intro"><div className="eyebrow">THE BOARD IS YOURS</div><h1>Make your<br/><em>next move.</em></h1><p>Connect five or more stones in a line. Horizontal, vertical, or diagonal.</p><div className="first-game-guide" aria-label="How to play in three steps"><div className="guide-heading">NEW TO GOMOKU? <span>THREE QUICK STEPS</span></div><ol><li><b>Place a stone</b><span>Choose any empty intersection.</span></li><li><b>Build your line</b><span>Connect your stones and watch for your opponent’s threats.</span></li><li><b>Make five</b><span>Five or more in a row wins — across, down or diagonally.</span></li></ol></div>
        <div className="game-settings"><label>BOARD SIZE</label><div className="segmented" role="group" aria-label="Board size">{[15,19].map(n => <button key={n} className={size === n ? 'selected' : ''} aria-pressed={size === n} onClick={() => chooseSize(n)}>{n} × {n}</button>)}</div><label>FIRST PLAYER</label><div className="segmented" role="group" aria-label="First player"><button className={starting === 'black' ? 'selected' : ''} aria-pressed={starting === 'black'} onClick={() => chooseStarting('black')}>● Black</button><button className={starting === 'white' ? 'selected' : ''} aria-pressed={starting === 'white'} onClick={() => chooseStarting('white')}>○ White</button></div>{mode === 'ai' && <><label>AI DIFFICULTY</label><div className="segmented" role="group" aria-label="AI difficulty">{(['easy', 'medium', 'hard'] as Difficulty[]).map(level => <button key={level} className={difficulty === level ? 'selected' : ''} aria-pressed={difficulty === level} onClick={() => setDifficulty(level)}>{level[0].toUpperCase() + level.slice(1)}</button>)}</div><label>AI PERSONALITY</label><div className="segmented personality-options" role="group" aria-label="AI personality">{(['balanced', 'aggressive', 'defensive'] as Personality[]).map(style => <button key={style} className={personality === style ? 'selected' : ''} aria-pressed={personality === style} onClick={() => setPersonality(style)}>{style[0].toUpperCase() + style.slice(1)}</button>)}</div><p className="personality-note">{personality === 'aggressive' ? 'Prioritises pressure, initiative and creating threats.' : personality === 'defensive' ? 'Prioritises safety, blocking threats and resilient positions.' : 'A measured mix of attack, defence and flexible play.'}</p></>}</div>
        <div className="game-controls"><button onClick={undo} disabled={!!winner || draw || !history.length || (mode === 'ai' && history.length === 1 && history[0].player === 'white')}><Undo2 size={15}/> Undo move</button><button onClick={() => reset()}><RotateCcw size={15}/> Restart</button><button className="sound-toggle" onClick={() => { const next = !soundEnabled; setSoundEnabled(next); if (next) void resumeMoveAudio(); }} aria-pressed={soundEnabled}>{soundEnabled ? <Volume2 size={15}/> : <VolumeX size={15}/>} {soundEnabled ? 'Sound on' : 'Sound off'}</button></div>
        <button className="setup-link" onClick={() => setSetupOpen(!setupOpen)} aria-expanded={setupOpen} aria-controls="game-setup-note">{setupOpen ? 'Hide' : 'Show'} setup note</button>
      </div>
      <div className="game-board-panel">
        <div className="game-status" aria-live="polite"><div className="status-player"><i className={winner || (draw ? '' : turn)} />{winner ? (winner === 'black' ? (mode === 'ai' ? 'You win!' : 'Black wins!') : (mode === 'ai' ? 'Fivefold AI wins!' : 'White wins!')) : draw ? 'Draw game' : (mode === 'ai' ? (turn === 'black' ? 'Your turn' : 'Fivefold is thinking…') : (turn === 'black' ? 'Black' : 'White') + ' to move')}</div><span>{history.length} / {size * size} MOVES · {String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:{String(elapsedSeconds % 60).padStart(2, '0')}</span></div>
        {winner && <div className="winner-banner" role="status"><span>Five in a row. Well played.</span><button onClick={() => reset()}>Play again</button></div>}
        {draw && <div className="winner-banner" role="status"><span>The board is full. It’s a draw.</span><button onClick={() => reset()}>Play again</button></div>}
        <div className="game-board-scroll"><div className="game-board" style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`, backgroundSize: `calc(100% / ${size - 1}) calc(100% / ${size - 1})` }} role="group" aria-label={`${size} by ${size} Gomoku board`}>{board.map((line,r) => line.map((cell,c) => { const last = history[history.length - 1]; const isLastMove = last?.row === r && last?.col === c; return <button key={r + ':' + c} className={`game-point ${isLastMove ? 'last-move' : ''}`} aria-label={`Row ${r+1}, column ${c+1}${cell ? ', ' + cell + (isLastMove ? ', last move' : '') : ', empty'}`} disabled={!!winner || draw || !!cell || (mode === 'ai' && turn === 'white')} onClick={() => place(r,c)}>{cell && <i className={`stone ${cell} ${winningCells.includes(r+':'+c) ? 'winning' : ''}`} />}</button>; }))}</div></div>
        <div className="game-legend"><span><i className="black"/> BLACK</span><span><i className="white"/> WHITE</span><span>FREESTYLE · 5 OR MORE</span></div>
      </div>
      <section className="move-history" aria-label="Match move history">
        <button className="move-history-toggle" onClick={() => setHistoryOpen(value => !value)} aria-expanded={historyOpen} aria-controls="move-history-list">
          <span><strong>Move history</strong><small>{history.length} {history.length === 1 ? 'move' : 'moves'} played</small></span>
          <span>{historyOpen ? 'Hide −' : 'View +'}</span>
        </button>
        {historyOpen && <ol id="move-history-list" className="move-history-list" aria-live="polite">
          {history.length === 0 ? <li className="move-history-empty">Moves will appear here as the game unfolds.</li> : history.map((move, index) => <li key={index} className={index === history.length - 1 ? 'current' : ''}>
            <span>{index + 1}</span><i className={move.player}/><b>{move.player === 'black' ? 'Black' : 'White'}</b><span>R{move.row + 1}, C{move.col + 1}</span>{index === history.length - 1 && <em>Latest</em>}
          </li>)}
        </ol>}
      </section>
    </section>
    {setupOpen && <div className="setup-note" id="game-setup-note" role="note"><strong>Game setup</strong><span>Choose a board size and who moves first. Changes start a fresh game. {mode === 'ai' ? (starting === 'black' ? 'You are Black and Fivefold AI is White.' : 'Fivefold AI is Black and you are White.') : (starting === 'black' ? 'Black moves first.' : 'White moves first.')} Set the AI difficulty and personality when playing against Fivefold.</span><button onClick={() => setSetupOpen(false)}>Got it</button></div>}
  </main>;
}


const DAILY_PUZZLES = [
 { title:'The open edge', clue:'Black has built a four. Find the winning extension.', stones:[[7,5,'black'],[7,6,'black'],[7,7,'black'],[7,8,'black'],[6,6,'white'],[8,7,'white'],[6,9,'white']] as Array<[number,number,Player]>, solution:[7,9] as [number,number] },
 { title:'A diagonal finish', clue:'Read the diagonal and complete the line.', stones:[[4,4,'black'],[5,5,'black'],[6,6,'black'],[7,7,'black'],[4,6,'white'],[8,6,'white'],[5,8,'white']] as Array<[number,number,Player]>, solution:[8,8] as [number,number] },
 { title:'Across the board', clue:'Four stones are waiting for their final connection.', stones:[[9,3,'black'],[9,4,'black'],[9,5,'black'],[9,6,'black'],[8,4,'white'],[10,5,'white'],[7,7,'white']] as Array<[number,number,Player]>, solution:[9,7] as [number,number] },
];
function DailyChallenge({ onBack, preferences }: { onBack: () => void; preferences: Preferences }) {
 const day=Math.floor(Date.now()/86400000), puzzle=DAILY_PUZZLES[day%DAILY_PUZZLES.length], dateKey=new Date().toISOString().slice(0,10);
 const [solved,setSolved]=useState(()=>window.localStorage.getItem('fivefold-daily-'+dateKey)==='solved');
 const [mistakes,setMistakes]=useState(0);
 const [board,setBoard]=useState<Board>(()=>{const b=createBoard(15);puzzle.stones.forEach(([r,c,p])=>{b[r][c]=p;});return b;});
 function resetPuzzle(){const b=createBoard(15);puzzle.stones.forEach(([r,c,p])=>{b[r][c]=p;});setBoard(b);setMistakes(0);setSolved(false);}
 function play(r:number,c:number){if(solved||board[r][c])return;if(r===puzzle.solution[0]&&c===puzzle.solution[1]){const b=board.map(line=>[...line]);b[r][c]='black';setBoard(b);setSolved(true);try{window.localStorage.setItem('fivefold-daily-'+dateKey,'solved');}catch{/* optional */}}else setMistakes(v=>v+1);}
 return <main className={`challenge-page theme-${preferences.theme} stones-${preferences.stones} ${preferences.appearance === 'dark' ? 'appearance-dark' : preferences.appearance === 'system' ? 'appearance-system' : ''}`}><header className="game-header"><button className="back-button" onClick={onBack}><ArrowLeft size={16}/> Back to Fivefold</button><Brand/><span className="game-mode-label">DAILY CHALLENGE</span></header><section className="challenge-content"><div className="eyebrow">A NEW PUZZLE EVERY DAY</div><h1>One move.<br/><em>One solution.</em></h1><p className="centre-lead">Take a moment, read the board, and find the winning move. A fresh challenge arrives each day.</p><div className="challenge-meta"><span>{new Date().toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</span><span>PUZZLE {day%DAILY_PUZZLES.length+1} / 3</span></div><div className="challenge-layout"><div className="game-board-panel"><div className="game-status"><div className="status-player"><i className="black"/> BLACK TO MOVE</div><span>15 × 15 · FREESTYLE</span></div><div className="game-board-scroll"><div className="game-board challenge-board" style={{gridTemplateColumns:'repeat(15,minmax(0,1fr))',backgroundSize:'calc(100% / 14) calc(100% / 14)'}} role="grid" aria-label="Daily Gomoku puzzle">{board.map((line,r)=>line.map((cell,c)=><button key={r+':'+c} className="game-point" role="gridcell" aria-label={'Row '+(r+1)+', column '+(c+1)+(cell?', '+cell:', empty')} disabled={!!cell||solved} onClick={()=>play(r,c)}>{cell&&<i className={'stone '+cell}/>}</button>))}</div></div><div className="game-legend"><span><i className="black"/> BLACK</span><span><i className="white"/> WHITE</span><span>FIND THE WINNING MOVE</span></div></div><aside className="challenge-card"><div className="eyebrow">TODAY'S POSITION</div><h2>{puzzle.title}</h2><p>{puzzle.clue}</p>{solved?<div className="challenge-success"><strong>Beautifully played.</strong><span>Challenge complete. Come back tomorrow for a new position.</span></div>:<div className="challenge-hint"><strong>{mistakes?'Not quite — keep looking.':'Your move.'}</strong><span>{mistakes?'Look for the move that completes five stones in a row.':'Select an empty intersection on the board.'}</span></div>}<div className="challenge-actions"><button onClick={resetPuzzle}>Reset puzzle</button><span>{mistakes} {mistakes===1?'try':'tries'}</span></div></aside></div></section></main>;
}

export default function App() {
  const [screen, setScreen] = useState<'home' | 'game' | 'centre' | 'challenge'>('home');
  const [mode, setMode] = useState<'local' | 'ai'>('local');
  const [preferences, setPreferences] = useState<Preferences>(readPreferences);
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL }).catch(() => {
      // Offline support is an enhancement; the game remains usable if registration fails.
    });
  }, []);
  useEffect(() => { savePreferences(preferences); }, [preferences]);
  function start(nextMode: 'local' | 'ai') { setMode(nextMode); setScreen('game'); window.scrollTo({ top: 0, behavior: 'instant' }); }
  if (screen === 'game') return <Game onExit={() => setScreen('home')} initialMode={mode} preferences={preferences} />;
  if (screen === 'centre') return <GameCentre onBack={() => setScreen('home')} preferences={preferences} />;
  if (screen === 'challenge') return <DailyChallenge onBack={() => setScreen('home')} preferences={preferences} />;
  return <main className={`app-shell theme-${preferences.theme} stones-${preferences.stones} ${preferences.appearance === 'dark' ? 'appearance-dark' : preferences.appearance === 'system' ? 'appearance-system' : ''}`}>
    <header className="site-header"><Brand /><nav><a href="#how">How to play</a><a href="#about">About</a></nav><button className="centre-cta" onClick={() => setScreen("centre")}>Game centre</button><button className="centre-cta" onClick={() => setScreen("challenge")}>Daily challenge</button><button className="header-cta" onClick={() => start('local')}>Play now <ArrowUpRight size={15} /></button></header>
    <section className="hero"><div className="hero-copy"><div className="eyebrow"><span /> THE CLASSIC, REIMAGINED</div><h1>Five in a row.<br /><em>Infinite</em> possibilities.</h1><p className="hero-sub">A simple game to learn. A lifetime to master. Take your place at the board.</p><div className="hero-actions"><button className="button button-dark" onClick={() => start('local')}>Play Gomoku <ChevronRight size={17} /></button><a className="text-link" href="#how">Discover the rules <ArrowUpRight size={15} /></a></div><div className="hero-note"><span className="avatar-pair"><i /><i /></span><span>Two players. One board. Endless strategy.</span></div></div><BoardPreview /><div className="hero-index">01 <span>—</span> THE BOARD</div></section>
    <section className="play-section" id="play"><div className="section-heading"><div><div className="eyebrow">YOUR NEXT MOVE</div><h2>How will you play?</h2></div><p>Choose your opponent.<br />The board is waiting.</p></div><div className="play-cards"><button className="play-card" onClick={() => start('local')}><div className="card-icon"><Users size={21} /></div><div className="card-kicker">01 / FACE TO FACE</div><h3>Play a friend</h3><p>Share a screen and go head to head. The best plans are made across the board.</p><span className="card-link">Start a local game <ArrowUpRight size={16} /></span><div className="card-decoration friend"><i /><i /></div></button><button className="play-card dark-card" onClick={() => start('ai')}><div className="card-icon"><Bot size={21} /></div><div className="card-kicker">02 / TEST YOURSELF</div><h3>Challenge the AI</h3><p>Sharpen your instincts against an opponent that always has a plan.</p><span className="card-link">Play against AI <ArrowUpRight size={16} /></span><div className="card-decoration ai">五</div></button></div></section>
    <Personalization value={preferences} onChange={setPreferences} /><section className="daily-promo"><div><div className="eyebrow">A LITTLE STRATEGY, EVERY DAY</div><h2>Your daily move<br/><em>awaits.</em></h2><p>A fresh Gomoku puzzle every day. Find the winning move, keep your mind sharp, and return tomorrow.</p><button onClick={() => setScreen("challenge")}>Play today’s challenge <ArrowUpRight size={15}/></button></div><div className="daily-promo-mark">五</div></section><section className="rules-section" id="how"><div className="rules-mark"><CircleHelp size={22} /></div><div><div className="eyebrow">THE RULES ARE SIMPLE</div><h2>Five stones.<br />One winning line.</h2></div><p>Take turns placing a stone on an open intersection. Be the first to connect five or more of your stones horizontally, vertically, or diagonally. That’s it. That’s Gomoku.</p></section>
    <footer id="about"><Brand /><span>Made for the love of the game.</span><span>© 2025 FIVEFOLD</span><small className="app-version" aria-label={`Fivefold version ${packageJson.version}`}>v{packageJson.version}</small></footer>
  </main>;
}
