// Erweiterter Puzzle-Prüfer: Matt in 1, Smothered Mate, Springergabeln, erzwungenes Matt in 2.
// Nur eindeutige Lösungen werden behalten. Aufruf: node js/verify2.mjs
import { Chess } from './chess.min.js';

function mateIn1Moves(fen) {
  const c = new Chess(fen);
  const out = [];
  for (const m of c.moves({ verbose: true })) { c.move(m); if (c.in_checkmate()) out.push(m.san); c.undo(); }
  return out;
}

// Erzwungenes Matt in 2: Weiß zieht, für JEDE schwarze Antwort hat Weiß Matt in 1.
function mateIn2FirstMoves(fen) {
  const c = new Chess(fen);
  const winners = [];
  for (const w of c.moves({ verbose: true })) {
    c.move(w);
    if (c.in_checkmate()) { c.undo(); continue; }       // schon Matt in 1, nicht Matt in 2
    const replies = c.moves({ verbose: true });
    if (replies.length === 0) { c.undo(); continue; }    // Patt oder bereits matt
    let allMated = true;
    for (const b of replies) {
      c.move(b);
      const whiteMates = mateIn1Moves(c.fen()).length > 0;
      c.undo();
      if (!whiteMates) { allMated = false; break; }
    }
    if (allMated) winners.push(w.san);
    c.undo();
  }
  return winners;
}

// Springergabel: Zug gibt Schach UND Springer greift vom Zielfeld die gegnerische Dame an.
function knightRoyalForks(fen) {
  const c = new Chess(fen);
  const out = [];
  for (const m of c.moves({ verbose: true })) {
    if (m.piece !== 'n') continue;
    c.move(m);
    const check = c.in_check();
    const enemy = m.color === 'w' ? 'b' : 'w';
    let hitsQueen = false;
    const b = c.board();
    for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
      const pc = b[r][f];
      if (pc && pc.type === 'q' && pc.color === enemy) {
        const sq = 'abcdefgh'[f] + (8 - r);
        const df = Math.abs(sq.charCodeAt(0) - m.to.charCodeAt(0));
        const dr = Math.abs(Number(sq[1]) - Number(m.to[1]));
        if ((df === 1 && dr === 2) || (df === 2 && dr === 1)) hitsQueen = true;
      }
    }
    c.undo();
    if (check && hitsQueen) out.push(m.san);
  }
  return out;
}

const m1cands = [
  { id: 'p-m1-smother', topic: 'Ersticktes Matt', fen: '6rk/6pp/8/6N1/8/8/8/7K w - - 0 1',
    hint: 'Der Springer gibt Schach. Der König ist von den eigenen Figuren eingemauert.',
    explain: 'Ersticktes Matt: Nf7 gibt Schach, und der König ist durch Turm g8 und die Bauern g7/h7 komplett eingesperrt. Das klassischste Springermatt.' },
  { id: 'p-m1-rook-edge', topic: 'Turmmatt', fen: '4k3/R7/4K3/8/8/8/8/8 w - - 0 1',
    hint: 'Der eigene König steht dem gegnerischen gegenüber (Opposition). Der Turm gibt Matt.',
    explain: 'Das Grundmatt König+Turm: Dein König nimmt dem Gegner die Fluchtfelder (Opposition), der Turm gibt auf der Reihe Matt. Dieses Endspiel musst du können.' },
  { id: 'p-m1-queen-opp', topic: 'Damenmatt', fen: '4k3/8/4K3/8/8/8/8/4Q3 w - - 0 1',
    hint: 'Könige stehen sich gegenüber. Die Dame gibt direkt vor dem König Matt.',
    explain: 'Dein König deckt d7, e7, f7. Die Dame rückt vor den gegnerischen König und gibt Matt. Grundmatt König+Dame.' },
  { id: 'p-m1-ladder', topic: 'Grundreihenmatt', fen: '3rk3/8/8/8/8/8/8/3RK2R w - - 0 1',
    hint: 'Welcher Turm kommt ungestört auf die Grundreihe des Gegners?',
    explain: 'Der h-Turm kommt auf h8 und gibt Matt, der König steht auf der e-Linie fest.' },
];

const m2cands = [
  { id: 'p-m2-tworooks', topic: 'Matt in 2', fen: '6k1/8/8/8/8/8/R7/1R5K w - - 0 1',
    hint: 'Treppenmatt mit zwei Türmen. Erst ein Turm gibt Schach, treibt den König, dann der zweite.',
    explain: 'Die Türmetreppe: Ein Turm gibt Schach und treibt den König zur Grundreihe, der zweite setzt matt. So gewinnst du mit zwei Türmen immer.' },
  { id: 'p-m2-qsupport', topic: 'Matt in 2', fen: '7k/8/5K2/8/8/8/8/7Q w - - 0 1',
    hint: 'Bringe die Dame näher und nimm dem König die Felder, dann Matt.',
    explain: 'Dame heran, König in die Ecke zwingen, dann Matt. Typisches Damenendspiel.' },
];

const forkcands = [
  { id: 'p-fork-2', topic: 'Familiengabel', fen: '3rk2r/pp3ppp/8/4N3/8/8/PPP2PPP/6K1 w k - 0 1',
    hint: 'Der Springer springt mit Schach auf ein Feld, von dem er auch den Turm angreift.' },
];

let out = [];
console.log('=== MATT IN 1 ===');
for (const p of m1cands) {
  const s = mateIn1Moves(p.fen);
  const ok = s.length === 1;
  console.log(`${ok ? 'OK ' : 'XX '} ${p.id.padEnd(16)} [${s.join(', ')}]`);
  if (ok) out.push({ id: p.id, type: 'puzzle', topic: p.topic, fen: p.fen, solution: [s[0]], hint: p.hint, explain: p.explain });
}

console.log('\n=== MATT IN 2 (erzwungen) ===');
for (const p of m2cands) {
  const first = mateIn2FirstMoves(p.fen);
  const ok = first.length === 1;
  console.log(`${ok ? 'OK ' : 'XX '} ${p.id.padEnd(16)} erster Zug: [${first.join(', ')}]`);
  // Hinweis: vollständige Zugfolge (mit Antwort) müsste je Variante gespeichert werden; hier nur Eindeutigkeit des 1. Zugs geprüft.
}

console.log('\n=== GABELN ===');
for (const p of forkcands) {
  const f = knightRoyalForks(p.fen);
  const ok = f.length >= 1;
  console.log(`${ok ? 'OK ' : 'XX '} ${p.id.padEnd(16)} [${f.join(', ')}]`);
}

console.log('\n=== JSON (verifizierte Matt-in-1) ===');
console.log(JSON.stringify(out, null, 0));
