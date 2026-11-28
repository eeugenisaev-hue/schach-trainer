import { createRequire } from 'module';
import { resolve } from 'path';
const require = createRequire(import.meta.url);
const sfPath = resolve('engine/stockfish.js');

// Asynchrone Worker-Attrappe (wie ein echter Browser-Worker: Nachrichten über die Event-Queue).
global.Worker = class {
  constructor() {
    this.onmessage = null; this._h = null; this._q = [];
    const self = this;
    const setH = (fn) => { self._h = fn; while (self._q.length) { const c = self._q.shift(); setTimeout(() => fn({ data: c }), 0); } };
    global.self = global;
    global.importScripts = () => {};
    global.location = { href: 'file://' + sfPath, pathname: sfPath, origin: 'file://', protocol: 'file:' };
    global.addEventListener = (t, fn) => { if (t === 'message') setH(fn); };
    global.removeEventListener = () => {};
    Object.defineProperty(global, 'onmessage', { configurable: true, set: setH, get: () => self._h });
    global.postMessage = (line) => { const s = String(line); setTimeout(() => { if (self.onmessage) self.onmessage({ data: s }); }, 0); };
    require(sfPath);
  }
  postMessage(cmd) { if (this._h) setTimeout(() => this._h({ data: cmd }), 0); else this._q.push(cmd); }
  terminate() {}
};

const { Chess } = await import('./chess.min.js');
const { Engine } = await import('./engine.js');
const { analyzeGame } = await import('./coach.js');

const g = new Chess();
for (const m of ['e4', 'e5', 'Qh5', 'Nc6', 'Qxe5', 'Nxe5']) g.move(m);
const history = g.history({ verbose: true });

const guard = setTimeout(() => { console.log('>>> TIMEOUT'); process.exit(1); }, 45000);
const eng = new Engine(sfPath);
await eng.ready();
console.log('Engine bereit. Analysiere Partie (Weiß stellt die Dame ein)...');
const a = await analyzeGame(eng, history, 'w', { depth: 10, onProgress: () => {} });
clearTimeout(guard);

console.log(`Ergebnis: ${a.blunders} Blunder, ${a.errors} Fehler, ${a.inacc} Ungenau | Top-Schwäche: ${a.weaknessLabel}`);
for (const m of a.mistakes) console.log(`  Zug ${m.played}: ${m.cls.label} / ${m.cat}, loss=${m.loss}, besser war ${m.best}`);
const ok = a.mistakes.some(m => m.played.startsWith('Qxe5') && m.cls.key === 'blunder');
const safe = a.mistakes.some(m => m.played.startsWith('Qxe5') && m.cat === 'sicherheit');
console.log(ok ? '>>> OK: Damenblunder korrekt als Blunder erkannt' : '>>> FEHLER: Blunder nicht erkannt');
console.log(safe ? '>>> OK: korrekt als Sicherheit/hängend klassifiziert' : '>>> HINWEIS: andere Kategorie');
eng.dispose();
process.exit(ok ? 0 : 1);
