// Der Coach: analysiert eine gespielte Partie mit der Engine, findet Fehler,
// ordnet sie Schwächen zu und erklärt sie in Klartext mit dem besseren Zug.
import { Chess } from './chess.min.js';
import { classifyLoss } from './engine.js';

const VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

// Schwächen-Kategorien -> wohin zum Üben + Klartext.
export const WEAKNESS = {
  sicherheit:       { label: 'Hängende Figuren / Blundercheck', modul: 'm-safety',
    rat: 'Prüfe nach jedem Zug: Steht jetzt eine meiner Figuren angegriffen und ungedeckt? Das ist der häufigste Fehler unter 1000 Elo.' },
  taktik_verpasst:  { label: 'Übersehene Taktik', modul: 'm-tactics',
    rat: 'Such vor dem Ziehen aktiv nach Schlägen, Schachs und Drohungen. Und wenn du einen guten Zug siehst, suche einen besseren.' },
  koenigssicherheit:{ label: 'Königssicherheit', modul: 'm-opening',
    rat: 'Bring deinen König früh durch die Rochade in Sicherheit, meist in den ersten 10 Zügen.' },
  dame_zu_frueh:    { label: 'Dame zu früh', modul: 'm-opening',
    rat: 'Entwickle erst Springer und Läufer. Die Dame wird früh herausgebracht nur gejagt und kostet Tempo.' },
  entwicklung:      { label: 'Entwicklung', modul: 'm-opening',
    rat: 'Bring in der Eröffnung zügig deine Leichtfiguren ins Spiel, nicht denselben Stein mehrfach ziehen.' },
  stellung:         { label: 'Stellungsfehler', modul: 'm-tactics',
    rat: 'Dieser Zug hat die Stellung verschlechtert, ohne direkt Material zu kosten. Mit mehr Taktik- und Stellungsgefühl kommt das.' },
};

function toCp(a) {
  if (!a) return 0;
  if (a.mate != null) return a.mate > 0 ? 100000 - a.mate * 100 : -100000 - a.mate * 100;
  return a.scoreCp != null ? a.scoreCp : 0;
}
function moveInfo(fen, uci) {
  if (!uci || uci === '(none)') return null;
  const c = new Chess(fen);
  return c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4, 5) || 'q' });
}
function fmtEval(a) {
  if (!a) return '';
  if (a.mate != null) return 'Matt in ' + Math.abs(a.mate);
  const v = (a.scoreCp || 0) / 100;
  return (v >= 0 ? '+' : '') + v.toFixed(1);
}

// history: verbose move list (chess.js history({verbose:true})). humanColor: 'w'|'b'.
export async function analyzeGame(engine, history, humanColor, { depth = 11, onProgress = () => {} } = {}) {
  // Stellungen rekonstruieren: fens[i] = Stellung VOR Halbzug i. N+1 Einträge.
  const chess = new Chess();
  const fens = [chess.fen()];
  for (const m of history) { chess.move(m.san); fens.push(chess.fen()); }
  const N = history.length;

  // Jede Stellung einmal bewerten.
  const analyses = [];
  for (let i = 0; i <= N; i++) {
    const over = new Chess(fens[i]).game_over();
    analyses[i] = over ? null : await engine.analyze(fens[i], { depth });
    onProgress(i + 1, N + 1);
  }

  const mistakes = [];
  const tally = {};
  let blunders = 0, errors = 0, inacc = 0, humanMoves = 0;

  for (let i = 0; i < N; i++) {
    const mv = history[i];
    if (mv.color !== humanColor) continue;
    humanMoves++;
    const before = analyses[i], after = analyses[i + 1];
    if (!before) continue;
    const eB = toCp(before), eA = toCp(after);
    const lossW = humanColor === 'w' ? eB - eA : eA - eB; // >0 = schlecht für den Menschen
    const loss = Math.max(0, lossW);
    const cls = classifyLoss(loss);
    const bestUci = before.bestmove;
    const bestSan = (() => { const m = moveInfo(fens[i], bestUci); return m ? m.san : null; })();
    if (cls.key === 'best' || cls.key === 'ok') continue;      // guter Zug
    if (bestSan && bestSan === mv.san) continue;                // war doch der Beste
    if (cls.key === 'blunder') blunders++; else if (cls.key === 'mistake') errors++; else inacc++;

    // Kategorie bestimmen
    let cat = 'stellung';
    const oppBest = after && after.bestmove ? moveInfo(fens[i + 1], after.bestmove) : null;
    if (oppBest && oppBest.captured && loss >= 150) {
      // Gegner gewinnt nach dem Zug Material durch Schlagen -> Sicherheit/hängend
      cat = 'sicherheit';
    } else if (loss >= 150) {
      const ownBest = moveInfo(fens[i], bestUci);
      if (ownBest && (ownBest.captured || ownBest.san.includes('+') || ownBest.san.includes('#'))) cat = 'taktik_verpasst';
      else cat = 'taktik_verpasst';
    }
    tally[cat] = (tally[cat] || 0) + 1;

    const moveNo = Math.floor(i / 2) + 1;
    const dots = mv.color === 'w' ? '.' : '...';
    mistakes.push({
      ply: i, moveNo, color: mv.color, played: mv.san, best: bestSan,
      fenBefore: fens[i], fenAfter: fens[i + 1], bestUci,
      loss, cls, cat,
      evalBefore: fmtEval(before), evalAfter: fmtEval(after),
      oppReply: oppBest ? oppBest.san : null,
      text: buildText({ moveNo, dots, played: mv.san, best: bestSan, cls, cat, oppSan: oppBest ? oppBest.san : null }),
    });
  }

  // Eröffnungs-Gewohnheiten (unabhängig vom Verlust)
  habitChecks(history, humanColor, tally);

  // Top-Schwäche
  const cats = Object.keys(tally).sort((a, b) => tally[b] - tally[a]);
  const top = cats[0] || null;

  return {
    humanColor, humanMoves, blunders, errors, inacc,
    mistakes, tally, top,
    weaknessLabel: top ? WEAKNESS[top].label : null,
    summary: buildSummary({ blunders, errors, inacc, top, tally }),
  };
}

function buildText({ moveNo, dots, played, best, cls, cat, oppSan }) {
  let reason;
  if (cat === 'sicherheit') reason = oppSan
    ? `Danach gewinnt der Gegner mit ${oppSan} Material, deine Figur stand ungedeckt im Angriff.`
    : 'Danach stand eine Figur ungedeckt im Angriff.';
  else if (cat === 'taktik_verpasst') reason = 'Es gab eine deutlich stärkere Fortsetzung, die du übersehen hast.';
  else if (cat === 'koenigssicherheit') reason = 'Dein König blieb zu lange unsicher in der Mitte.';
  else reason = 'Der Zug verschlechtert deine Stellung.';
  const better = best ? ` Besser war ${best}.` : '';
  const princip = ' ' + (WEAKNESS[cat] ? WEAKNESS[cat].rat : '');
  return `${moveNo}${dots} ${played} — ${cls.label}. ${reason}${better}${princip}`;
}

function habitChecks(history, humanColor, tally) {
  const mine = history.filter(m => m.color === humanColor);
  // Rochade gespielt?
  const castled = mine.some(m => m.flags.includes('k') || m.flags.includes('q'));
  if (!castled && history.length >= 20) tally['koenigssicherheit'] = (tally['koenigssicherheit'] || 0) + 1;
  // Dame zu früh: erster Damenzug, bevor zwei Leichtfiguren entwickelt wurden
  let minorsDeveloped = 0, flaggedQueen = false;
  const seen = new Set();
  for (let k = 0; k < mine.length && k < 12; k++) {
    const m = mine[k];
    if ((m.piece === 'n' || m.piece === 'b') && !seen.has(m.piece + m.from)) { minorsDeveloped++; seen.add(m.piece + m.from); }
    if (m.piece === 'q' && minorsDeveloped < 2 && !flaggedQueen && k < 6) { tally['dame_zu_frueh'] = (tally['dame_zu_frueh'] || 0) + 1; flaggedQueen = true; }
  }
  // Entwicklung: nach 12 eigenen Zügen weniger als 2 Leichtfiguren bewegt
  if (mine.length >= 12 && minorsDeveloped < 2) tally['entwicklung'] = (tally['entwicklung'] || 0) + 1;
}

function buildSummary({ blunders, errors, inacc, top, tally }) {
  const parts = [];
  parts.push(`${blunders} Blunder, ${errors} Fehler, ${inacc} Ungenauigkeiten.`);
  if (top) {
    const w = WEAKNESS[top];
    parts.push(`Größte Baustelle: ${w.label} (${tally[top]}x). ${w.rat}`);
  } else {
    parts.push('Keine groben Schnitzer. Sauber gespielt.');
  }
  return parts.join(' ');
}
