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
  // Stand aus der Cloud übernehmen (beim Login auf einem anderen Gerät).
  adopt(remote) {
    if (remote) { this.state = remote; this._ensure(); localStorage.setItem(KEY, JSON.stringify(this.state)); }
    return this;
  },
  save() {
    localStorage.setItem(KEY, JSON.stringify(this.state));
    if (this.cloudSave) this.cloudSave();
  },

  // Ergebnis einer Partie-Analyse übernehmen: Schwächen aufsummieren, Partie protokollieren.
  recordAnalysis(a) {
    for (const cat in a.tally) this.state.weaknesses[cat] = (this.state.weaknesses[cat] || 0) + a.tally[cat];
    this.state.games.unshift({ date: today(), blunders: a.blunders, errors: a.errors, inacc: a.inacc, top: a.top, moves: a.humanMoves });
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
