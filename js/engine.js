// Wrapper um Stockfish (läuft als Web Worker). Promise-API für Analyse und Gegnerzüge.
// Scores werden immer aus Sicht von WEISS normalisiert (positiv = gut für Weiß).

export class Engine {
  constructor(workerPath = 'js/engine/stockfish.js') {
    this.worker = new Worker(workerPath);
    this.listeners = [];
    this.worker.onmessage = (e) => {
      const raw = typeof e.data === 'string' ? e.data : (e.data && e.data.data) || '';
      for (const line of String(raw).split('\n')) {
        if (line === '') continue;
        for (const l of this.listeners) l(line);
      }
    };
    this._ready = this._handshake();
  }

  _send(cmd) { this.worker.postMessage(cmd); }

  _handshake() {
    return new Promise((resolve) => {
      let uciok = false;
      const onLine = (line) => {
        if (line.startsWith('uciok')) { uciok = true; this._send('isready'); }
        else if (line.startsWith('readyok') && uciok) {
          this.listeners = this.listeners.filter(l => l !== onLine);
          resolve();
        }
      };
      this.listeners.push(onLine);
      this._send('uci');
    });
  }

  ready() { return this._ready; }

  setSkill(level) { // 0..20
    const l = Math.max(0, Math.min(20, level | 0));
    this._send(`setoption name Skill Level value ${l}`);
  }

  // Analysiert eine Stellung. Liefert {bestmove, scoreCp, mate, pv, depth} aus Weiß-Sicht.
  async analyze(fen, { depth = 14, movetime = null } = {}) {
    await this._ready;
    const whiteToMove = fen.split(' ')[1] === 'w';
    return new Promise((resolve) => {
      let last = { scoreCp: null, mate: null, pv: '', depth: 0 };
      const onLine = (line) => {
        if (line.startsWith('info') && line.includes(' score ')) {
          const dM = line.match(/ depth (\d+)/);
          const cp = line.match(/ score cp (-?\d+)/);
          const mate = line.match(/ score mate (-?\d+)/);
          const pv = line.match(/ pv (.+)$/);
          if (dM) last.depth = +dM[1];
          if (cp) { last.scoreCp = +cp[1]; last.mate = null; }
          if (mate) { last.mate = +mate[1]; last.scoreCp = null; }
          if (pv) last.pv = pv[1];
        } else if (line.startsWith('bestmove')) {
          this.listeners = this.listeners.filter(l => l !== onLine);
          const bestmove = line.split(' ')[1];
          // aus Weiß-Sicht normalisieren
          let scoreCp = last.scoreCp, mate = last.mate;
          if (!whiteToMove) {
            if (scoreCp != null) scoreCp = -scoreCp;
            if (mate != null) mate = -mate;
          }
          resolve({ bestmove, scoreCp, mate, pv: last.pv, depth: last.depth });
        }
      };
      this.listeners.push(onLine);
      this._send('position fen ' + fen);
      this._send(movetime ? `go movetime ${movetime}` : `go depth ${depth}`);
    });
  }

  // Zug für den Gegner (Spielmodus). skill 0..20, denkzeit in ms.
  async bestMove(fen, { skill = 3, movetime = 300 } = {}) {
    await this._ready;
    this.setSkill(skill);
    return new Promise((resolve) => {
      const onLine = (line) => {
        if (line.startsWith('bestmove')) {
          this.listeners = this.listeners.filter(l => l !== onLine);
          const mv = line.split(' ')[1];
          resolve(mv === '(none)' ? null : mv);
        }
      };
      this.listeners.push(onLine);
      this._send('position fen ' + fen);
      this._send(`go movetime ${movetime}`);
    });
  }

  dispose() { try { this.worker.terminate(); } catch {} }
}

// Centipawn-Verlust in eine Fehlerklasse übersetzen (wie bei Lichess üblich).
// loss = wie viel schlechter der gespielte Zug gegenüber dem besten ist (immer >= 0).
export function classifyLoss(loss) {
  if (loss >= 300) return { key: 'blunder', label: 'Blunder', cls: 'bad' };
  if (loss >= 150) return { key: 'mistake', label: 'Fehler', cls: 'bad' };
  if (loss >= 70) return { key: 'inaccuracy', label: 'Ungenauigkeit', cls: 'warn' };
  if (loss >= 20) return { key: 'ok', label: 'ok', cls: 'ok' };
  return { key: 'best', label: 'stark', cls: 'good' };
}
