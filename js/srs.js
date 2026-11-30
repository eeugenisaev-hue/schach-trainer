// Spaced Repetition nach Leitner. Fortschritt in localStorage.
const KEY = 'schachtrainer.v1';
// Box 1..5 -> Tage bis zur nächsten Fälligkeit. Box 1 = heute wieder dran.
const INTERVALS = { 1: 0, 2: 1, 3: 3, 4: 7, 5: 16 };
const NEW_PER_SESSION = 8;   // so viele neue Items höchstens pro Einheit
const SESSION_CAP = 14;      // Obergrenze Items pro Einheit

function today() { return new Date().toISOString().slice(0, 10); }
function addDays(iso, n) {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}

export const SRS = {
  state: null,

  cloudSave: null, // wird von app.js gesetzt, wenn Cloud-Sync aktiv ist (debounced)

  _ensure() {
    if (!this.state) this.state = { items: {}, stats: null };
    if (!this.state.items) this.state.items = {};
    if (!this.state.stats) this.state.stats = { solvedTotal: 0, attempts: 0, correct: 0, lastDate: null, streak: 0, best: 0 };
    if (!this.state.weaknesses) this.state.weaknesses = {};   // { kategorie: anzahl }
    if (!this.state.games) this.state.games = [];             // Verlauf analysierter Partien
  },
  load() {
    try { this.state = JSON.parse(localStorage.getItem(KEY)); } catch { this.state = null; }
    this._ensure();
    return this;
  },
  // Stand aus der Cloud mit dem lokalen zusammenführen (nie überschreiben).
  // Gibt zurück, ob sich der lokale Stand dadurch geändert hat.
  mergeIn(remote) {
    if (!remote) return false;
    const before = JSON.stringify(this.state);
    this.state = mergeStates(this.state, remote);
    const changed = JSON.stringify(this.state) !== before;
    if (changed) localStorage.setItem(KEY, JSON.stringify(this.state));
    return changed;
  },
  save() {
    localStorage.setItem(KEY, JSON.stringify(this.state));
    if (this.cloudSave) this.cloudSave();
  },

  // Ergebnis einer Partie-Analyse übernehmen: Schwächen aufsummieren, Partie protokollieren.
  recordAnalysis(a) {
    for (const cat in a.tally) this.state.weaknesses[cat] = (this.state.weaknesses[cat] || 0) + a.tally[cat];
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    this.state.games.unshift({ id, date: today(), blunders: a.blunders, errors: a.errors, inacc: a.inacc, top: a.top, moves: a.humanMoves });
    this.state.games = this.state.games.slice(0, 50);
    this.save();
  },
  // Schwächen sortiert (häufigste zuerst).
  weaknessProfile() {
    return Object.keys(this.state.weaknesses)
      .map(cat => ({ cat, count: this.state.weaknesses[cat] }))
      .filter(w => w.count > 0)
      .sort((a, b) => b.count - a.count);
  },

  item(id) {
    if (!this.state.items[id]) this.state.items[id] = { box: 1, due: today(), seen: 0, correct: 0, wrong: 0 };
    return this.state.items[id];
  },

  isNew(id) { return !this.state.items[id] || this.state.items[id].seen === 0; },
  isDue(id) {
    const it = this.state.items[id];
    if (!it) return true;           // noch nie gesehen = fällig
    return it.due <= today();
  },

  // Welche Items sind heute dran (fällige zuerst, dann neue, gedeckelt)?
  buildSession(allIds) {
    const t = today();
    const dueOld = allIds.filter(id => this.state.items[id] && this.state.items[id].seen > 0 && this.state.items[id].due <= t);
    const fresh = allIds.filter(id => this.isNew(id)).slice(0, NEW_PER_SESSION);
    const queue = [...dueOld, ...fresh].slice(0, SESSION_CAP);
    return queue;
  },

  dueCount(allIds) {
    return this.buildSession(allIds).length;
  },

  // Bewertung eines Items. ok=true richtig gelöst.
  grade(id, ok) {
    const it = this.item(id);
    it.seen++;
    this.state.stats.attempts++;
    if (ok) {
      it.correct++;
      this.state.stats.correct++;
      this.state.stats.solvedTotal++;
      it.box = Math.min(it.box + 1, 5);
      it.due = addDays(today(), INTERVALS[it.box]);
    } else {
      it.wrong++;
      it.box = 1;
      it.due = today(); // bleibt fällig
    }
    this.save();
  },

  // Einmal am Ende einer Einheit aufrufen: Streak pflegen.
  finishSession() {
    const s = this.state.stats;
    const t = today();
    if (s.lastDate === t) { /* heute schon trainiert */ }
    else {
      const y = addDays(t, -1);
      s.streak = (s.lastDate === y) ? s.streak + 1 : 1;
      s.lastDate = t;
      s.best = Math.max(s.best || 0, s.streak);
    }
    this.save();
  },

  // Fortschritt über eine Liste trainierbarer Items: wie viele sind "gelernt" (box>=3)?
  moduleProgress(trainableIds) {
    let learned = 0;
    for (const id of trainableIds) {
      const it = this.state.items[id];
      if (it && it.box >= 3) learned++;
    }
    return { learned, total: trainableIds.length };
  },
};

// ---------------- Zusammenführen zweier Stände (Geräte-Sync) ----------------
// Regel: Fortschritt geht nie verloren. Je Item gewinnt der Stand mit mehr Versuchen,
// bei Gleichstand der mit späterer Fälligkeit. Zähler nehmen das Maximum,
// Partien werden vereinigt (ohne Doppel). Reine Funktion, ändert a und b nicht.
function itemScore(it) { return it ? (it.seen || 0) : -1; }
function gameKey(g) {
  return g.id || [g.date, g.blunders, g.errors, g.inacc, g.moves, JSON.stringify(g.top || null)].join('|');
}
export function mergeStates(a, b) {
  a = a || {}; b = b || {};
  const out = { ...b, ...a, items: {}, stats: {}, weaknesses: {}, games: [] }; // unbekannte Felder mitnehmen

  const ia = a.items || {}, ib = b.items || {};
  for (const id of new Set([...Object.keys(ia), ...Object.keys(ib)])) {
    const x = ia[id], y = ib[id];
    let win;
    if (!x) win = y; else if (!y) win = x;
    else if (itemScore(x) !== itemScore(y)) win = itemScore(x) > itemScore(y) ? x : y;
    else win = (x.due || '') >= (y.due || '') ? x : y;
    out.items[id] = { ...win };
  }

  const sa = a.stats || {}, sb = b.stats || {};
  const sum = k => Object.values(out.items).reduce((n, it) => n + (it[k] || 0), 0);
  const later = (sa.lastDate || '') >= (sb.lastDate || '') ? sa : sb;
  const sameDay = (sa.lastDate || '') === (sb.lastDate || '');
  out.stats = {
    attempts: Math.max(sa.attempts || 0, sb.attempts || 0, sum('seen')),
    correct: Math.max(sa.correct || 0, sb.correct || 0, sum('correct')),
    solvedTotal: Math.max(sa.solvedTotal || 0, sb.solvedTotal || 0, sum('correct')),
    lastDate: later.lastDate || null,
    streak: sameDay ? Math.max(sa.streak || 0, sb.streak || 0) : (later.streak || 0),
    best: 0,
  };
  out.stats.best = Math.max(sa.best || 0, sb.best || 0, out.stats.streak);

  const wa = a.weaknesses || {}, wb = b.weaknesses || {};
  for (const k of new Set([...Object.keys(wa), ...Object.keys(wb)])) out.weaknesses[k] = Math.max(wa[k] || 0, wb[k] || 0);

  const seen = new Set();
  for (const g of [...(a.games || []), ...(b.games || [])]) {
    const k = gameKey(g);
    if (seen.has(k)) continue;
    seen.add(k); out.games.push({ ...g });
  }
  // Neueste zuerst (Datum absteigend, stabil), höchstens 50.
  out.games = out.games.map((g, i) => [g, i]).sort((p, q) => (q[0].date || '').localeCompare(p[0].date || '') || p[1] - q[1]).map(p => p[0]).slice(0, 50);
  return out;
}
