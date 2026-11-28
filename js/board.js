// Interaktives Schachbrett. Regeln/Legalität über chess.js.
// Modi: 'free' (alles Legale), 'drill' (nur Züge einer Figurenart), 'puzzle' (nur die Lösung),
//       'play' (Mensch spielt humanColor, Gegnerzug wird von außen über applyUci gesetzt).
import { Chess } from './chess.min.js';

const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];

export class Board {
  constructor(el, opts = {}) {
    this.el = el;
    this.el.classList.add('board');
    this.onMove = opts.onMove || (() => {});
    this.onDone = opts.onDone || (() => {});
    this.mode = opts.mode || 'free';
    this.piece = opts.piece || null;      // für drill: Figurenart ('n','b',...)
    this.humanColor = opts.humanColor || 'w'; // für play
    this.solution = opts.solution || null; // für puzzle: Array von SAN
    this.solIdx = 0;
    this.selected = null;
    this.locked = false;
    this.orientation = 'white';
    this.initialFen = opts.fen || 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
    this.setPosition(this.initialFen, opts.orientation);
  }

  setPosition(fen, orientation) {
    this.game = new Chess(fen);
    this.orientation = orientation || (this.game.turn() === 'w' ? 'white' : 'black');
    this.selected = null;
    this._buildGrid();
    this._render();
  }

  _buildGrid() {
    this.el.innerHTML = '';
    this.squares = {};
    const ranks = this.orientation === 'white' ? [8, 7, 6, 5, 4, 3, 2, 1] : [1, 2, 3, 4, 5, 6, 7, 8];
    const files = this.orientation === 'white' ? FILES : [...FILES].reverse();
    const bottomRank = ranks[ranks.length - 1]; // unterste sichtbare Reihe -> Spaltenbuchstaben
    const leftFile = files[0];                   // linke Spalte -> Reihennummern
    for (const r of ranks) {
      for (const f of files) {
        const sq = f + r;
        const fi = FILES.indexOf(f);
        const d = document.createElement('div');
        d.className = 'sq ' + (((fi + r) % 2 === 0) ? 'dark' : 'light');
        d.dataset.square = sq;
        if (r === bottomRank) d.dataset.file = f;  // Koordinaten am Rand (a–h, 1–8)
        if (f === leftFile) d.dataset.rank = r;
        d.addEventListener('click', () => this._clickSquare(sq));
        this.el.appendChild(d);
        this.squares[sq] = d;
      }
    }
  }

  _render() {
    for (const sq in this.squares) {
      const cell = this.squares[sq];
      cell.classList.remove('sel', 'target', 'target-cap', 'good', 'bad');
      cell.innerHTML = '';
      // Koordinaten-Beschriftung am Rand (bleibt bei jedem Neuzeichnen erhalten)
      if (cell.dataset.file) { const c = document.createElement('span'); c.className = 'coord coord-file'; c.textContent = cell.dataset.file; cell.appendChild(c); }
      if (cell.dataset.rank) { const c = document.createElement('span'); c.className = 'coord coord-rank'; c.textContent = cell.dataset.rank; cell.appendChild(c); }
      const p = this.game.get(sq);
      if (p) {
        const span = document.createElement('span');
        span.className = 'piece piece-' + p.color;
        // U+FE0E (Text-Variationsselektor) erzwingt einfarbige Textdarstellung.
        // Sonst rendert iOS-Safari z. B. den Bauern ♟ als farbiges Emoji und ignoriert die CSS-Farbe.
        span.textContent = GLYPH[p.type] + '︎';
        cell.appendChild(span);
      }
    }
  }

  _highlight(from) {
    const moves = this.game.moves({ square: from, verbose: true });
    this.squares[from].classList.add('sel');
    for (const m of moves) {
      this.squares[m.to].classList.add(m.flags.includes('c') || m.flags.includes('e') ? 'target-cap' : 'target');
    }
    return moves;
  }

  _clickSquare(sq) {
    if (this.locked) return;
    const p = this.game.get(sq);
    if (this.selected) {
      if (sq === this.selected) { this._render(); this.selected = null; return; }
      const legal = this.game.moves({ square: this.selected, verbose: true }).some(m => m.to === sq);
      if (legal) { this._tryMove(this.selected, sq); this.selected = null; return; }
      // andere eigene Figur gewählt
      if (p && p.color === this.game.turn()) { this._render(); this.selected = sq; this._highlight(sq); return; }
      this._render(); this.selected = null; return;
    }
    if (p && p.color === this.game.turn()) { this.selected = sq; this._render(); this._highlight(sq); }
  }

  _tryMove(from, to) {
    // Zug auf einer Kopie testen, um SAN/Legalität zu bekommen
    const probe = new Chess(this.game.fen());
    const mv = probe.move({ from, to, promotion: 'q' });
    if (!mv) return;

    if (this.mode === 'drill') {
      if (mv.piece !== this.piece) { this._flashBad(to); this.onMove(mv, { correct: false, reason: 'wrong-piece' }); return; }
      this._flashGood(from, to);
      this.onMove(mv, { correct: true });
      // für Wiederholung: kurz zeigen, dann Ausgangsstellung
      this.locked = true;
      setTimeout(() => { this.locked = false; this.setPosition(this.initialFen, this.orientation); }, 550);
      return;
    }

    if (this.mode === 'puzzle') {
      const expected = this.solution[this.solIdx];
      if (mv.san !== expected) { this._flashBad(to); this.onMove(mv, { correct: false }); return; }
      this.game.move({ from, to, promotion: 'q' });
      this._render(); this._flashGood(from, to);
      this.solIdx++;
      if (this.solIdx >= this.solution.length) { this.onMove(mv, { correct: true, done: true }); this.onDone(); return; }
      // Gegnerzug automatisch ausführen
      this.locked = true;
      setTimeout(() => {
        const reply = this.game.move(this.solution[this.solIdx]);
        this.solIdx++;
        this._render();
        if (reply) { this.squares[reply.from].classList.add('good'); this.squares[reply.to].classList.add('good'); }
        this.locked = false;
        this.onMove(mv, { correct: true, done: this.solIdx >= this.solution.length });
        if (this.solIdx >= this.solution.length) this.onDone();
      }, 450);
      return;
    }

    if (this.mode === 'play') {
      if (this.game.turn() !== this.humanColor) return;
      this.game.move({ from, to, promotion: 'q' });
      this._render(); this._flashGood(from, to);
      this.locked = true; // warten, bis der Gegner über applyUci antwortet
      this.onMove(mv, { correct: true });
      return;
    }

    // free
    this.game.move({ from, to, promotion: 'q' });
    this._render(); this._flashGood(from, to);
    this.onMove(mv, { correct: true });
  }

  // Einen Zug programmatisch ausführen (z. B. Engine-Antwort im Spielmodus). uci wie 'e2e4' oder 'e7e8q'.
  applyUci(uci) {
    const mv = this.game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci.slice(4, 5) || 'q' });
    if (mv) { this._render(); this._flashGood(mv.from, mv.to); }
    this.locked = false;
    return mv;
  }

  // Einen Zug optisch markieren (für die Analyse-Anzeige). cls z. B. 'good' oder 'target-cap'.
  markMove(uci, cls = 'good') {
    const from = uci.slice(0, 2), to = uci.slice(2, 4);
    if (this.squares[from]) this.squares[from].classList.add(cls);
    if (this.squares[to]) this.squares[to].classList.add(cls);
  }

  fen() { return this.game.fen(); }
  turn() { return this.game.turn(); }
  isGameOver() { return this.game.game_over(); }
  history() { return this.game.history({ verbose: true }); }
  statusText() {
    if (this.game.in_checkmate()) return 'Schachmatt';
    if (this.game.in_stalemate()) return 'Patt (remis)';
    if (this.game.insufficient_material()) return 'Remis (nicht genug Material)';
    if (this.game.in_threefold_repetition()) return 'Remis (Stellungswiederholung)';
    if (this.game.in_draw()) return 'Remis (50-Züge-Regel)';
    if (this.game.in_check()) return 'Schach';
    return '';
  }

  _flashGood(from, to) {
    if (from && this.squares[from]) this.squares[from].classList.add('good');
    if (this.squares[to]) this.squares[to].classList.add('good');
  }

  _flashBad(to) {
    const cell = this.squares[to];
    if (!cell) return;
    cell.classList.add('bad');
    this.el.classList.add('shake');
    setTimeout(() => { this.el.classList.remove('shake'); this._render(); }, 450);
  }
}
