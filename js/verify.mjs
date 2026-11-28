// Puzzle-Prüfer: findet zu jeder Stellung alle Matt-in-1-Züge und behält nur
// Rätsel mit genau einer Lösung. Garantiert korrekte Puzzles in der App.
import { Chess } from './chess.verify.mjs';

// Kandidaten: FEN + Thema + Hinweis. Lösung wird von der Engine ermittelt.
const mateIn1 = [
  { id: 'm1-backrank-1', topic: 'Grundreihenmatt', fen: '6k1/5ppp/8/8/8/8/8/R6K w - - 0 1',
    hint: 'Der Turm auf die freie Grundreihe. Die eigenen Bauern des Königs werden ihm zum Verhängnis.' },
  { id: 'm1-queenking-1', topic: 'Damenmatt', fen: '7k/8/6K1/8/8/8/8/Q7 w - - 0 1',
    hint: 'Dein König deckt die Fluchtfelder. Die Dame muss nur noch Schach bieten.' },
  { id: 'm1-scholar-1', topic: 'Schäfermatt', fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w - - 0 1',
    hint: 'Dame schlägt den Bauern vor dem König. Der Läufer deckt sie.' },
  { id: 'm1-rook-1', topic: 'Turmmatt', fen: '7k/8/6K1/8/8/8/8/R7 w - - 0 1',
    hint: 'Turm auf die 8. Reihe, der eigene König nimmt dem Gegner die Fluchtfelder.' },
  { id: 'm1-tworooks-1', topic: 'Zwei-Türme-Matt', fen: '7k/R7/1R6/8/8/8/8/7K w - - 0 1',
    hint: 'Ein Turm hält die 7. Reihe, der andere gibt Schach auf der 8.' },
  { id: 'm1-queenside-1', topic: 'Damenmatt', fen: '1k6/8/1K6/8/8/8/7Q/8 w - - 0 1',
    hint: 'Die Dame kommt auf die 8. Reihe, dein König deckt die Flucht.' },
  { id: 'm1-backrank-2', topic: 'Grundreihenmatt', fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1',
    hint: 'Turm auf die Grundreihe. Achtung: hat der König wirklich kein Fluchtfeld?' },
  { id: 'm1-backrank-3', topic: 'Grundreihenmatt', fen: '6k1/5ppp/8/8/8/8/8/2R3K1 w - - 0 1',
    hint: 'Der Turm hat die ganze Grundreihe für sich.' },
  { id: 'm1-queen-corner', topic: 'Damenmatt', fen: '7k/6pp/8/8/8/8/8/Q6K w - - 0 1',
    hint: 'Die Dame auf die 8. Reihe. Die Bauern sperren dem König die Flucht.' },
  { id: 'm1-queen-support', topic: 'Damenmatt (gedeckt)', fen: '6k1/8/5K2/8/8/8/5Q2/8 w - - 0 1',
    hint: 'Dein König steht schon neben dem Fluchtfeld. Die Dame rückt dicht heran.' },
];

// Gabel-Kandidaten: Zug gibt Schach UND der Springer greift zusätzlich die Dame an.
const forks = [
  { id: 'fork-royal-1', topic: 'Familiengabel', fen: 'r3k2r/pp4pp/8/5q2/2N5/8/PP4PP/6K1 w - - 0 1',
    goal: 'knight-forks-king-queen', hint: 'Ein Springerzug greift König und Dame gleichzeitig an. Danach steht die Dame zum Schlagen.' },
];

function findMatesIn1(fen) {
  const c = new Chess(fen);
  const mates = [];
  for (const m of c.moves({ verbose: true })) {
    c.move(m);
    if (c.in_checkmate()) mates.push(m.san);
    c.undo();
  }
  return mates;
}

console.log('=== MATT IN 1 ===');
const goodMates = [];
for (const p of mateIn1) {
  const mates = findMatesIn1(p.fen);
  const ok = mates.length === 1;
  console.log(`${ok ? 'OK ' : 'XX '} ${p.id.padEnd(16)} Lösungen: [${mates.join(', ')}]`);
  if (ok) goodMates.push({ ...p, solution: mates[0] });
}

console.log('\n=== GABELN ===');
for (const p of forks) {
  const c = new Chess(p.fen);
  const results = [];
  for (const m of c.moves({ verbose: true })) {
    if (m.piece !== 'n') continue;
    c.move(m);
    const givesCheck = c.in_check();
    // greift der Springer von seinem Zielfeld die Dame an?
    const enemy = m.color === 'w' ? 'b' : 'w';
    let attacksQueen = false;
    const test = new Chess(c.fen());
    for (const sq of ['a8','b8','c8','d8','e8','f8','g8','h8','a7','b7','c7','d7','e7','f7','g7','h7','a1','b1','c1','d1','e1','f1','g1','h1','a2','b2','c2','d2','e2','f2','g2','h2','a3','b3','c3','d3','e3','f3','g3','h3','a4','b4','c4','d4','e4','f4','g4','h4','a5','b5','c5','d5','e5','f5','g5','h5','a6','b6','c6','d6','e6','f6','g6','h6']) {
      const pc = test.get(sq);
      if (pc && pc.type === 'q' && pc.color === enemy) {
        // Springer-Distanz von m.to zu sq?
        const df = Math.abs(sq.charCodeAt(0) - m.to.charCodeAt(0));
        const dr = Math.abs(Number(sq[1]) - Number(m.to[1]));
        if ((df === 1 && dr === 2) || (df === 2 && dr === 1)) attacksQueen = true;
      }
    }
    if (givesCheck && attacksQueen) results.push(m.san);
    c.undo();
  }
  const ok = results.length === 1;
  console.log(`${ok ? 'OK ' : 'XX '} ${p.id.padEnd(16)} Gabel-Züge: [${results.join(', ')}]`);
  if (ok) goodMates.push({ ...p, solution: results[0], type: 'fork' });
}

console.log('\n=== JSON (verifizierte Puzzles) ===');
console.log(JSON.stringify(goodMates.map(p => ({ id: p.id, topic: p.topic, fen: p.fen, solution: p.solution, hint: p.hint })), null, 0));
