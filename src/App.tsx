import { useState } from 'react';
import { ArrowUpRight, Bot, ChevronRight, CircleHelp, Users } from 'lucide-react';

const previewMoves: Array<[number, number, 'black' | 'white']> = [
  [5, 5, 'black'], [5, 6, 'white'], [6, 6, 'black'], [4, 5, 'white'],
  [6, 5, 'black'], [4, 6, 'white'], [7, 5, 'black'], [3, 7, 'white'],
  [8, 5, 'black'], [7, 6, 'white'], [5, 4, 'black'], [6, 4, 'white'],
];

function Brand() {
  return <a className="brand" href="#" aria-label="Fivefold home">
    <span className="brand-mark" aria-hidden="true">
      {Array.from({ length: 5 }, (_, i) => <i className={i === 4 ? 'copper' : ''} key={i} />)}
    </span>
    <span>FIVEFOLD</span>
  </a>;
}

function BoardPreview() {
  const [moves, setMoves] = useState(previewMoves);
  const [turn, setTurn] = useState<'black' | 'white'>('black');
  const occupied = new Map(moves.map(([r, c, color]) => [r + ':' + c, color]));
  function play(r: number, c: number) {
    if (occupied.has(r + ':' + c)) return;
    setMoves([...moves, [r, c, turn]]);
    setTurn(turn === 'black' ? 'white' : 'black');
  }
  return <div className="board-wrap">
    <div className="board-top"><span>QUICK PREVIEW</span><span className="turn"><i className={turn} /> {turn === 'black' ? 'BLACK' : 'WHITE'} TO MOVE</span></div>
    <div className="board" role="grid" aria-label="Interactive Gomoku board preview">
      {Array.from({ length: 11 }, (_, r) => Array.from({ length: 11 }, (_, c) => {
        const color = occupied.get(r + ':' + c);
        return <button key={r + ':' + c} className="intersection" role="gridcell" aria-label={`Row ${r + 1}, column ${c + 1}${color ? ', ' + color : ''}`} onClick={() => play(r, c)}>
          {color && <i className={color} />}
        </button>;
      }))}
    </div>
    <div className="board-bottom"><span>11 × 11 PREVIEW</span><button onClick={() => { setMoves(previewMoves); setTurn('black'); }}>RESET BOARD ↺</button></div>
  </div>;
}

export default function App() {
  return <main>
    <header className="site-header"><Brand /><nav><a href="#how">How to play</a><a href="#about">About</a></nav><a className="header-cta" href="#play">Play now <ArrowUpRight size={15} /></a></header>
    <section className="hero">
      <div className="hero-copy"><div className="eyebrow"><span /> THE CLASSIC, REIMAGINED</div><h1>Five in a row.<br /><em>Infinite</em> possibilities.</h1><p className="hero-sub">A simple game to learn. A lifetime to master. Take your place at the board.</p>
        <div className="hero-actions"><a className="button button-dark" href="#play">Play Gomoku <ChevronRight size={17} /></a><a className="text-link" href="#how">Discover the rules <ArrowUpRight size={15} /></a></div>
        <div className="hero-note"><span className="avatar-pair"><i /><i /></span><span>Two players. One board. Endless strategy.</span></div>
      </div>
      <BoardPreview />
      <div className="hero-index">01 <span>—</span> THE BOARD</div>
    </section>
    <section className="play-section" id="play"><div className="section-heading"><div><div className="eyebrow">YOUR NEXT MOVE</div><h2>How will you play?</h2></div><p>Choose your opponent.<br />The board is waiting.</p></div>
      <div className="play-cards">
        <a className="play-card" href="#game"><div className="card-icon"><Users size={21} /></div><div className="card-kicker">01 / FACE TO FACE</div><h3>Play a friend</h3><p>Share a screen and go head to head. The best plans are made across the board.</p><span className="card-link">Start a local game <ArrowUpRight size={16} /></span><div className="card-decoration friend"><i /><i /></div></a>
        <a className="play-card dark-card" href="#game"><div className="card-icon"><Bot size={21} /></div><div className="card-kicker">02 / TEST YOURSELF</div><h3>Challenge the AI</h3><p>Sharpen your instincts against an opponent that always has a plan.</p><span className="card-link">Play against AI <ArrowUpRight size={16} /></span><div className="card-decoration ai">五</div></a>
      </div>
    </section>
    <section className="rules-section" id="how"><div className="rules-mark"><CircleHelp size={22} /></div><div><div className="eyebrow">THE RULES ARE SIMPLE</div><h2>Five stones.<br />One winning line.</h2></div><p>Take turns placing a stone on an open intersection. Be the first to connect five or more of your stones horizontally, vertically, or diagonally. That’s it. That’s Gomoku.</p></section>
    <footer id="about"><Brand /><span>Made for the love of the game.</span><span>© 2025 FIVEFOLD</span></footer>
  </main>;
}