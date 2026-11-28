// Integrationstest der DOM-freien Kernlogik: SRS-Boxen + Zug-Prüfung wie im Brett.
import { Chess } from './chess.min.js';
import { ITEMS, TRAINABLE, MODULES } from './content.js';

// localStorage-Shim für Node
const store = {};
global.localStorage = {
  getItem: k => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
};
const { SRS } = await import('./srs.js');

let fails = 0;
const ok = (cond, msg) => { console.log((cond ? 'OK  ' : 'XX  ') + msg); if (!cond) fails++; };

// 1) Jede Puzzle-Lösung ist in ihrer Stellung legal und erzeugt genau die erwartete SAN
let puzzles = 0;
for (const id of Object.keys(ITEMS)) {
  const it = ITEMS[id];
  if (it.type !== 'puzzle') continue;
  puzzles++;
  const g = new Chess(it.fen);
  const mv = g.move(it.solution[0]);
  ok(mv && mv.san === it.solution[0], `Puzzle ${id}: Lösung ${it.solution[0]} legal & SAN-identisch`);
}
ok(puzzles >= 8, `mindestens 8 Puzzles vorhanden (${puzzles})`);

// 2) Jede Drill-Figur existiert in der Stellung und hat legale Züge
for (const id of Object.keys(ITEMS)) {
  const it = ITEMS[id];
  if (it.type !== 'drill') continue;
  const g = new Chess(it.fen);
  const moves = g.moves({ verbose: true }).filter(m => m.piece === it.piece);
  ok(moves.length > 0, `Drill ${id}: Figur '${it.piece}' hat ${moves.length} legale Züge`);
}

// 3) Jedes Quiz hat einen gültigen answer-Index
for (const id of Object.keys(ITEMS)) {
  const it = ITEMS[id];
  if (it.type !== 'quiz') continue;
  ok(Number.isInteger(it.answer) && it.answer >= 0 && it.answer < it.options.length, `Quiz ${id}: answer-Index gültig`);
}

// 4) Alle Modul-Item-Verweise existieren
for (const m of MODULES) for (const id of m.items) ok(!!ITEMS[id], `Modul ${m.id} verweist auf existierendes Item ${id}`);

// 5) SRS: neues Item ist fällig; richtig -> Box steigt; falsch -> Box 1
SRS.load();
const sample = TRAINABLE[0];
ok(SRS.isDue(sample), `SRS: neues Item ${sample} ist fällig`);
let first = SRS.buildSession(TRAINABLE);
ok(first.length > 0 && first.length <= 14, `SRS: Session hat ${first.length} Items (<=14)`);
SRS.grade(sample, true);
ok(SRS.state.items[sample].box === 2, 'SRS: richtig -> Box 2');
SRS.grade(sample, true);
ok(SRS.state.items[sample].box === 3 && SRS.state.items[sample].due > new Date().toISOString().slice(0,10), 'SRS: 2x richtig -> Box 3, nicht mehr heute fällig');
SRS.grade(sample, false);
ok(SRS.state.items[sample].box === 1, 'SRS: falsch -> zurück auf Box 1');
SRS.finishSession();
ok(SRS.state.stats.streak === 1, `SRS: Streak nach erster Einheit = ${SRS.state.stats.streak}`);
ok(SRS.state.stats.solvedTotal === 2, `SRS: solvedTotal zählt nur Richtige (${SRS.state.stats.solvedTotal})`);

console.log(`\n${fails === 0 ? 'ALLE TESTS BESTANDEN' : fails + ' TESTS FEHLGESCHLAGEN'}`);
process.exit(fails === 0 ? 0 : 1);
