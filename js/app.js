// Schach-Trainer, Hauptcontroller. Routing über location.hash.
import { MODULES, ITEMS, TRAINABLE, CHECKLIST } from './content.js';
import { Board } from './board.js';
import { SRS } from './srs.js';
import { Engine } from './engine.js';
import { analyzeGame, WEAKNESS } from './coach.js';
import { cloudEnabled, initCloud, signInWithGoogle, signOutUser, pull, push } from './cloud.js';

SRS.load();
const app = document.getElementById('app');
let currentUser = null; // angemeldeter Cloud-Nutzer (oder null im lokalen Modus)
function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const moduleOf = id => MODULES.find(m => m.items.includes(id));
const trainableIn = ids => ids.filter(id => ITEMS[id] && ITEMS[id].type !== 'info');

// Engine wird nur bei Bedarf geladen (1,5 MB Worker).
let engine = null;
function getEngine() { if (!engine) engine = new Engine('js/engine/stockfish.js'); return engine; }
let lastGame = null; // { history, humanColor } der zuletzt gespielten Partie

function setNav() {
  const h = location.hash || '#/';
  document.querySelectorAll('.nav a').forEach(a => {
    const href = a.getAttribute('href');
    // Wichtig: echten Boolean übergeben. toggle(cls, undefined) flippt sonst, statt zu entfernen.
    const active = href === h || (h === '#/' && !!a.dataset.home);
    a.classList.toggle('active', active);
  });
}

// ---------------- Übersicht ----------------
function viewDashboard() {
  const s = SRS.state.stats;
  const due = SRS.dueCount(TRAINABLE);
  const acc = s.attempts ? Math.round(100 * s.correct / s.attempts) : 0;
  const prof = SRS.weaknessProfile();
  const topW = prof[0];
  const mods = MODULES.map((m, i) => {
    const p = SRS.moduleProgress(trainableIn(m.items));
    const pct = p.total ? Math.round(100 * p.learned / p.total) : 0;
    return `<a class="card modcard" href="#/modul/${m.id}">
      <div class="modcard-top"><span class="modtitle">${i + 1}. ${esc(m.title)}</span><span class="pct">${pct}%</span></div>
      <div class="bar"><div class="bar-fill" style="width:${pct}%"></div></div>
      <div class="muted small">${esc(m.desc)}</div></a>`;
  }).join('');

  app.innerHTML = `
    <section class="hero">
      <div><h1>Dein Schach-Training</h1>
        <p class="muted">Systematisch nach belegter Didaktik. Lernen, spielen, vom Coach lernen.</p></div>
      <div class="hero-btns">
        <a class="btn btn-big" href="#/training">${due > 0 ? `Training · ${due} dran` : 'Training'}</a>
        <a class="btn btn-ghost btn-big" href="#/spielen">Gegen den Coach spielen</a>
      </div>
    </section>
    <div class="stats">
      <div class="stat"><div class="statnum">${s.streak || 0}</div><div class="statlab">Tage-Streak</div></div>
      <div class="stat"><div class="statnum">${s.solvedTotal || 0}</div><div class="statlab">gelöst</div></div>
      <div class="stat"><div class="statnum">${acc}%</div><div class="statlab">Trefferquote</div></div>
      <div class="stat"><div class="statnum">${SRS.state.games.length}</div><div class="statlab">Partien</div></div>
    </div>
    ${topW ? `<a class="card weakcard" href="#/coach">
      <div class="small muted">Deine größte Baustelle laut Coach</div>
      <div class="weaktitle">${esc(WEAKNESS[topW.cat].label)} <span class="muted small">· ${topW.count}x</span></div>
      <div class="muted small">Tippen für Schwächenprofil und gezielte Übungen →</div></a>` : ''}
    <h2>Lernpfad</h2>
    <div class="grid">${mods}</div>
    ${syncBox()}`;
  wireSyncBox();
  setNav();
}

function viewModules() {
  const mods = MODULES.map((m, i) => {
    const p = SRS.moduleProgress(trainableIn(m.items));
    const pct = p.total ? Math.round(100 * p.learned / p.total) : 0;
    return `<a class="card modcard" href="#/modul/${m.id}">
      <div class="modcard-top"><span class="modtitle">${i + 1}. ${esc(m.title)}</span><span class="pct">${p.learned}/${p.total}</span></div>
      <div class="bar"><div class="bar-fill" style="width:${pct}%"></div></div>
      <div class="muted small">${esc(m.desc)}</div></a>`;
  }).join('');
  app.innerHTML = `<h1>Lernpfad</h1><p class="muted">Der Reihe nach durcharbeiten. Reihenfolge nach belegter Didaktik: erst Sicherheit und Taktik, Eröffnungstheorie zuletzt.</p><div class="grid">${mods}</div>`;
  setNav();
}

function viewModule(id) {
  const m = MODULES.find(x => x.id === id);
  if (!m) return viewModules();
  const rows = m.items.map(iid => {
    const it = ITEMS[iid]; const prog = SRS.state.items[iid];
    const badge = it.type === 'info' ? '<span class="tag">Lektion</span>'
      : it.type === 'quiz' ? '<span class="tag tag-q">Quiz</span>'
      : it.type === 'drill' ? '<span class="tag tag-d">Übung</span>' : '<span class="tag tag-p">Puzzle</span>';
    const box = prog ? `Box ${prog.box}/5` : 'neu';
    return `<a class="row" href="#/lektion/${iid}">
      <span class="dot ${prog && prog.box >= 3 ? 'on' : ''}">${prog && prog.box >= 3 ? '●' : '○'}</span>
      <span class="rowtitle">${esc(it.title)}</span>${badge}
      <span class="muted small">${it.type === 'info' ? '' : box}</span></a>`;
  }).join('');
  app.innerHTML = `<a class="back" href="#/lernpfad">← Lernpfad</a>
    <h1>${esc(m.title)}</h1><p class="muted">${esc(m.desc)}</p><div class="list">${rows}</div>`;
  setNav();
}

function viewLesson(id) {
  const it = ITEMS[id]; if (!it) return viewModules();
  const mod = moduleOf(id); const back = mod ? `#/modul/${mod.id}` : '#/lernpfad';
  app.innerHTML = `<a class="back" href="${back}">← ${esc(mod ? mod.title : 'zurück')}</a><div id="stage"></div>`;
  renderItem(it, document.getElementById('stage'), {});
  setNav();
}

// ---------------- Item-Renderer ----------------
function renderItem(it, mount, opts = {}) {
  if (it.type === 'info') return renderInfo(it, mount, opts);
  if (it.type === 'quiz') return renderQuiz(it, mount, opts);
  if (it.type === 'drill') return renderDrill(it, mount, opts);
  if (it.type === 'puzzle') return renderPuzzle(it, mount, opts);
}
function renderInfo(it, mount, opts) {
  mount.innerHTML = `<h1>${esc(it.title)}</h1><div class="prose">${it.html}</div>
    ${it.fen ? '<div class="boardwrap"><div id="bd"></div></div>' : ''}
    <div class="actions">${opts.training ? '<button class="btn" id="next">Weiter</button>' : ''}</div>`;
  if (it.fen) new Board(document.getElementById('bd'), { fen: it.fen, mode: 'free' });
  if (opts.training) document.getElementById('next').onclick = () => opts.onFinish(true);
}
function renderQuiz(it, mount, opts) {
  mount.innerHTML = `<div class="tag tag-q">Quiz</div><h1>${esc(it.title)}</h1>
    <p class="question">${esc(it.question)}</p>
    <div class="options">${it.options.map((o, i) => `<button class="opt" data-i="${i}">${esc(o)}</button>`).join('')}</div>
    <div class="feedback" id="fb"></div><div class="actions" id="act"></div>`;
  let answered = false;
  mount.querySelectorAll('.opt').forEach(b => b.onclick = () => {
    if (answered) return; answered = true;
    const i = Number(b.dataset.i); const ok = i === it.answer;
    mount.querySelectorAll('.opt').forEach((x, j) => { x.classList.add('disabled'); if (j === it.answer) x.classList.add('right'); if (j === i && !ok) x.classList.add('wrong'); });
    document.getElementById('fb').innerHTML = `<div class="${ok ? 'good-fb' : 'bad-fb'}">${ok ? 'Richtig.' : 'Nicht ganz.'} ${esc(it.explain)}</div>`;
    document.getElementById('act').innerHTML = `<button class="btn" id="next">${opts.training ? 'Weiter' : 'Zur Übersicht'}</button>`;
    document.getElementById('next').onclick = () => opts.training ? opts.onFinish(ok) : history.back();
  });
}
function renderDrill(it, mount, opts) {
  let done = 0;
  mount.innerHTML = `<div class="tag tag-d">Übung</div><h1>${esc(it.title)}</h1>
    <p class="prose">${it.instruction}</p><div class="counter">Geschafft: <b id="cnt">0</b> / ${it.count}</div>
    <div class="boardwrap"><div id="bd"></div></div><div class="feedback" id="fb"></div><div class="actions" id="act"></div>`;
  const cnt = document.getElementById('cnt');
  const board = new Board(document.getElementById('bd'), {
    fen: it.fen, mode: 'drill', piece: it.piece,
    onMove: (mv, res) => {
      if (res.correct) {
        done++; cnt.textContent = done;
        if (done >= it.count) {
          document.getElementById('fb').innerHTML = `<div class="good-fb">Sitzt. Figur verstanden.</div>`;
          board.locked = true;
          document.getElementById('act').innerHTML = `<button class="btn" id="next">${opts.training ? 'Weiter' : 'Fertig'}</button>`;
          document.getElementById('next').onclick = () => opts.training ? opts.onFinish(true) : history.back();
        }
      } else document.getElementById('fb').innerHTML = `<div class="bad-fb">Das ist nicht die geübte Figur. Nimm den richtigen Stein.</div>`;
    },
  });
}
function renderPuzzle(it, mount, opts) {
  const side = it.fen.split(' ')[1] === 'w' ? 'Weiß' : 'Schwarz';
  let tries = 0, hintShown = false, finished = false;
  mount.innerHTML = `<div class="tag tag-p">Puzzle · ${esc(it.topic)}</div><h1>${esc(it.title)}</h1>
    <p class="muted"><b>${side} am Zug.</b> Finde den besten Zug.</p>
    <div class="boardwrap"><div id="bd"></div></div><div class="feedback" id="fb"></div>
    <div class="actions"><button class="btn btn-ghost" id="hint">Hinweis</button><span id="act"></span></div>`;
  const fb = document.getElementById('fb');
  const finish = (ok) => {
    finished = true;
    fb.innerHTML = `<div class="good-fb">${ok ? 'Gelöst.' : 'Lösung gezeigt.'} ${esc(it.explain)}</div>`;
    document.getElementById('hint').style.display = 'none';
    document.getElementById('act').innerHTML = `<button class="btn" id="next">${opts.training ? 'Weiter' : 'Fertig'}</button>`;
    document.getElementById('next').onclick = () => opts.training ? opts.onFinish(ok) : history.back();
  };
  const board = new Board(document.getElementById('bd'), {
    fen: it.fen, mode: 'puzzle', solution: it.solution,
    onMove: (mv, res) => {
      if (res.correct) { if (res.done) finish(tries === 0); }
      else { tries++; fb.innerHTML = `<div class="bad-fb">Nicht der stärkste Zug. Versuch es nochmal.</div>`; }
    },
  });
  document.getElementById('hint').onclick = () => {
    if (finished) return;
    if (!hintShown) { fb.innerHTML = `<div class="hint-fb">${esc(it.hint)}</div>`; hintShown = true; document.getElementById('hint').textContent = 'Lösung zeigen'; }
    else { board.locked = false; tries = Math.max(tries, 1); const probe = new (board.game.constructor)(board.game.fen()); const mv = probe.move(it.solution[0]); if (mv) board._tryMove(mv.from, mv.to); }
  };
}

// ---------------- Training (SRS) ----------------
function viewTraining() {
  const queue = SRS.buildSession(TRAINABLE);
  if (queue.length === 0) {
    app.innerHTML = `<div class="done-screen"><h1>Alles erledigt für heute</h1>
      <p class="muted">Keine fälligen Wiederholungen. Arbeite im <a href="#/lernpfad">Lernpfad</a> weiter oder <a href="#/spielen">spiel eine Partie</a>.</p>
      <a class="btn" href="#/">Zur Übersicht</a></div>`;
    setNav(); return;
  }
  runSession(queue, 0, { correct: 0, total: queue.length });
}
function runSession(queue, idx, score) {
  if (idx >= queue.length) {
    SRS.finishSession();
    app.innerHTML = `<div class="done-screen"><h1>Einheit geschafft</h1>
      <p class="big">${score.correct} / ${score.total} richtig</p>
      <p class="muted">Streak: ${SRS.state.stats.streak} Tage.</p><a class="btn" href="#/">Zur Übersicht</a></div>`;
    setNav(); return;
  }
  const id = queue[idx]; const it = ITEMS[id];
  app.innerHTML = `<div class="trainbar"><div class="trainbar-fill" style="width:${Math.round(100 * idx / queue.length)}%"></div></div>
    <div class="trainmeta muted small">Training · ${idx + 1} / ${queue.length}</div><div id="stage"></div>`;
  renderItem(it, document.getElementById('stage'), {
    training: true,
    onFinish: (ok) => { SRS.grade(id, ok); if (ok) score.correct++; runSession(queue, idx + 1, score); },
  });
  setNav();
}

// ---------------- Spielen gegen den Coach ----------------
const LEVELS = [
  { key: 0, label: 'Einsteiger', skill: 0, movetime: 200 },
  { key: 1, label: 'Leicht', skill: 2, movetime: 300 },
  { key: 2, label: 'Mittel', skill: 5, movetime: 450 },
];
function viewPlaySetup() {
  app.innerHTML = `<h1>Gegen den Coach spielen</h1>
    <p class="muted">Spiel eine Partie. Danach analysiert der Coach deine Züge, zeigt Fehler und deine Schwächen.</p>
    <div class="setup">
      <div class="setup-row"><div class="setup-lab">Deine Farbe</div>
        <div class="choices" id="color">
          <button class="choice active" data-c="w">Weiß</button>
          <button class="choice" data-c="b">Schwarz</button>
          <button class="choice" data-c="r">Zufall</button></div></div>
      <div class="setup-row"><div class="setup-lab">Stärke des Coachs</div>
        <div class="choices" id="level">
          ${LEVELS.map((l, i) => `<button class="choice ${i === 0 ? 'active' : ''}" data-l="${l.key}">${l.label}</button>`).join('')}</div></div>
      <button class="btn btn-big" id="start">Partie starten</button>
      <p class="muted small">Die Engine (Stockfish) wird beim Start geladen, einen Moment Geduld.</p>
    </div>`;
  let color = 'w', level = 0;
  app.querySelectorAll('#color .choice').forEach(b => b.onclick = () => { color = b.dataset.c; app.querySelectorAll('#color .choice').forEach(x => x.classList.toggle('active', x === b)); });
  app.querySelectorAll('#level .choice').forEach(b => b.onclick = () => { level = +b.dataset.l; app.querySelectorAll('#level .choice').forEach(x => x.classList.toggle('active', x === b)); });
  document.getElementById('start').onclick = () => {
    const hc = color === 'r' ? (Math.floor(SRS.state.stats.attempts + SRS.state.games.length) % 2 === 0 ? 'w' : 'b') : color;
    startGame(hc, LEVELS[level]);
  };
  setNav();
}

function startGame(humanColor, level) {
  const eng = getEngine();
  app.innerHTML = `<div class="gamewrap">
    <div class="gameboard"><div class="boardwrap"><div id="bd"></div></div>
      <div class="gamestatus" id="status">Partie läuft…</div></div>
    <aside class="gameside">
      <div class="checklist"><div class="checklist-h">Denk bei jedem Zug</div>
        ${CHECKLIST.map((c, i) => `<div class="chk"><b>${i + 1}. ${esc(c.t)}</b><span>${esc(c.d)}</span></div>`).join('')}</div>
      <div class="movelist" id="moves"></div>
      <div class="gamebtns">
        <button class="btn" id="analyze" disabled>Partie analysieren</button>
        <button class="btn btn-ghost" id="resign">Aufgeben &amp; analysieren</button>
        <a class="btn btn-ghost" href="#/spielen">Neue Partie</a></div>
    </aside></div>`;
  const statusEl = document.getElementById('status');
  const movesEl = document.getElementById('moves');
  const analyzeBtn = document.getElementById('analyze');
  let over = false;

  const board = new Board(document.getElementById('bd'), {
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
    mode: 'play', humanColor, orientation: humanColor === 'w' ? 'white' : 'black',
    onMove: () => afterHuman(),
  });

  function renderMoves() {
    const h = board.history(); let html = '';
    for (let i = 0; i < h.length; i += 2) {
      const n = i / 2 + 1;
      html += `<span class="mv"><b>${n}.</b> ${h[i].san}${h[i + 1] ? ' ' + h[i + 1].san : ''}</span>`;
    }
    movesEl.innerHTML = html;
    movesEl.scrollTop = movesEl.scrollHeight;
  }
  function finish() {
    over = true;
    lastGame = { history: board.history(), humanColor };
    const st = board.statusText();
    let who = '';
    if (board.game.in_checkmate()) who = board.turn() === humanColor ? ' Du bist matt.' : ' Du setzt matt, gewonnen!';
    statusEl.innerHTML = `<b>Partie vorbei.</b> ${esc(st)}.${who}`;
    analyzeBtn.disabled = false;
    analyzeBtn.classList.add('pulse');
  }
  async function engineMove() {
    statusEl.textContent = 'Coach denkt…';
    const uci = await eng.bestMove(board.fen(), { skill: level.skill, movetime: level.movetime });
    if (uci) { board.applyUci(uci); renderMoves(); }
    if (board.isGameOver()) finish();
    else statusEl.textContent = board.statusText() ? board.statusText() + ' · du bist dran' : 'Du bist dran';
  }
  async function afterHuman() {
    renderMoves();
    if (board.isGameOver()) { finish(); return; }
    await engineMove();
  }
  analyzeBtn.onclick = () => { if (lastGame) location.hash = '#/analyse'; };
  document.getElementById('resign').onclick = () => { if (!over) finish(); location.hash = '#/analyse'; };

  // Engine zieht zuerst, wenn der Mensch Schwarz spielt
  (async () => { await eng.ready(); if (board.turn() !== humanColor) { board.locked = true; await engineMove(); } else statusEl.textContent = 'Du bist dran (Weiß)'; })();
  setNav();
}

// ---------------- Analyse (der Coach) ----------------
function viewAnalyse() {
  if (!lastGame || !lastGame.history.length) {
    app.innerHTML = `<h1>Analyse</h1><p class="muted">Noch keine Partie zum Analysieren. <a href="#/spielen">Spiel zuerst gegen den Coach.</a></p>`;
    setNav(); return;
  }
  const { history, humanColor } = lastGame;
  app.innerHTML = `<h1>Der Coach analysiert…</h1>
    <p class="muted">Jeder Zug wird von der Engine bewertet. Das dauert einen Moment.</p>
    <div class="trainbar"><div class="trainbar-fill" id="pbar" style="width:0%"></div></div>
    <div class="muted small" id="pnum">0 %</div>`;
  setNav();
  const eng = getEngine();
  analyzeGame(eng, history, humanColor, {
    depth: 11,
    onProgress: (done, total) => {
      const pct = Math.round(100 * done / total);
      const bar = document.getElementById('pbar'), num = document.getElementById('pnum');
      if (bar) bar.style.width = pct + '%'; if (num) num.textContent = pct + ' %';
    },
  }).then(a => { SRS.recordAnalysis(a); renderAnalysis(a); });
}
function renderAnalysis(a) {
  const recMod = a.top ? MODULES.find(m => m.id === WEAKNESS[a.top].modul) : null;
  const mistakes = a.mistakes.map((m, i) => `
    <div class="mcard ${m.cls.cls}">
      <div class="mcard-top"><span class="mtag ${m.cls.cls}">${esc(m.cls.label)}</span>
        <span class="muted small">${m.evalBefore} → ${m.evalAfter}</span></div>
      <div class="mtext">${esc(m.text)}</div>
      ${m.best ? `<button class="btn btn-ghost btn-sm showbd" data-i="${i}">Stellung zeigen</button><div class="mbd" id="mbd${i}"></div>` : ''}
    </div>`).join('');
  app.innerHTML = `<a class="back" href="#/spielen">← Neue Partie</a>
    <h1>Analyse deiner Partie</h1>
    <div class="summary">
      <div class="sumrow"><span class="pill bad">${a.blunders} Blunder</span><span class="pill warn">${a.errors} Fehler</span><span class="pill">${a.inacc} Ungenauigkeiten</span></div>
      <p>${esc(a.summary)}</p>
      ${recMod ? `<a class="btn" href="#/modul/${recMod.id}">Jetzt gezielt üben: ${esc(recMod.title)}</a>` : ''}
    </div>
    ${a.mistakes.length ? `<h2>Deine Fehler, Zug für Zug</h2><div class="mlist">${mistakes}</div>`
      : `<div class="good-fb">Keine groben Fehler gefunden. Stark gespielt. Spiel die nächste Partie etwas offensiver.</div>`}
    <div class="actions"><a class="btn btn-ghost" href="#/coach">Mein Schwächenprofil</a></div>`;
  setNav();
  app.querySelectorAll('.showbd').forEach(btn => btn.onclick = () => {
    const i = +btn.dataset.i; const m = a.mistakes[i]; const mount = document.getElementById('mbd' + i);
    if (mount.dataset.on) { mount.innerHTML = ''; mount.dataset.on = ''; btn.textContent = 'Stellung zeigen'; return; }
    mount.innerHTML = '<div class="boardwrap small-bd"><div id="ibd' + i + '"></div></div><div class="muted small">Grün = der bessere Zug (' + esc(m.best) + ')</div>';
    const b = new Board(document.getElementById('ibd' + i), { fen: m.fenBefore, mode: 'free', orientation: a.humanColor === 'w' ? 'white' : 'black' });
    b.locked = true; if (m.bestUci) b.markMove(m.bestUci, 'good');
    mount.dataset.on = '1'; btn.textContent = 'Stellung ausblenden';
  });
}

// ---------------- Coach / Schwächenprofil ----------------
function viewCoach() {
  const prof = SRS.weaknessProfile();
  const games = SRS.state.games;
  const max = prof.length ? prof[0].count : 1;
  const bars = prof.map(w => {
    const info = WEAKNESS[w.cat]; const mod = MODULES.find(m => m.id === info.modul);
    return `<div class="wrow">
      <div class="wrow-top"><span class="wname">${esc(info.label)}</span><span class="muted small">${w.count}x</span></div>
      <div class="bar"><div class="bar-fill" style="width:${Math.round(100 * w.count / max)}%"></div></div>
      <div class="muted small">${esc(info.rat)}</div>
      ${mod ? `<a class="btn btn-sm" href="#/modul/${mod.id}">Üben: ${esc(mod.title)}</a>` : ''}
    </div>`;
  }).join('');
  const gl = games.slice(0, 8).map(g => `<div class="row"><span class="rowtitle small">${g.date} · ${g.moves} Züge</span>
    <span class="muted small">${g.blunders} Blunder, ${g.errors} Fehler</span></div>`).join('');
  app.innerHTML = `<h1>Dein Coach</h1>
    <p class="muted">Aus deinen Partien lernt der Coach, woran du arbeiten solltest. Feedback ist der stärkste Hebel beim Lernen.</p>
    ${prof.length ? `<h2>Schwächen, häufigste zuerst</h2><div class="wlist">${bars}</div>`
      : `<div class="card"><p>Noch keine Analyse. <a href="#/spielen">Spiel eine Partie</a>, danach zeigt dir der Coach hier deine Schwächen und was du üben solltest.</p></div>`}
    ${games.length ? `<h2>Letzte Partien</h2><div class="list">${gl}</div>` : ''}
    <div class="card tipcard"><b>Tipp vom Coach:</b> Zieh aus jeder Partie genau eine Lehre. Und beim Nachspielen guter Partien: rate erst den nächsten Zug, dann schau nach. Das ist laut Forschung der stärkste Einzelfaktor für Spielstärke.</div>`;
  setNav();
}

// ---------------- Router ----------------
function route() {
  const h = location.hash.replace(/^#/, '');
  window.scrollTo(0, 0);
  if (h === '' || h === '/') return viewDashboard();
  if (h === '/lernpfad') return viewModules();
  if (h === '/training') return viewTraining();
  if (h === '/spielen') return viewPlaySetup();
  if (h === '/analyse') return viewAnalyse();
  if (h === '/coach') return viewCoach();
  const mMod = h.match(/^\/modul\/(.+)$/); if (mMod) return viewModule(mMod[1]);
  const mLes = h.match(/^\/lektion\/(.+)$/); if (mLes) return viewLesson(mLes[1]);
  return viewDashboard();
}
window.addEventListener('hashchange', route);

// ---------------- Geräte-Sync (Firebase), läuft im Hintergrund ----------------
// Die App startet immer sofort aus dem lokalen Speicher und läuft offline weiter.
// Ist man angemeldet, wird der Stand mit Firestore zusammengeführt (nie überschrieben).
const LS_EXPORT = 'schachtrainer.exportKey';
const sync = { ready: false, failed: false, status: 'aus', last: null, msg: '' };
let exportKey = null;
try { exportKey = localStorage.getItem(LS_EXPORT); } catch {}
let syncRun = null, syncAgain = false, pushTimer = null;

const fmtTime = d => d ? d.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : '';
const STATUS_TEXT = {
  aus: 'Sync aus', laeuft: 'synchronisiere…', ok: 'synchronisiert', offline: 'offline, wird nachgeholt', fehler: 'Sync-Fehler',
};
function statusLine() {
  return STATUS_TEXT[sync.status] + (sync.status === 'ok' && sync.last ? ' · ' + fmtTime(sync.last) : '');
}
function setSync(status, msg = '') {
  sync.status = status; sync.msg = msg;
  const foot = document.querySelector('.foot');
  if (foot) foot.textContent = currentUser ? `Dein persönlicher Schach-Trainer · ${statusLine()}` : 'Dein persönlicher Schach-Trainer';
  const el = document.getElementById('syncstat'); if (el) el.textContent = statusLine();
}

// Lesbare Zusammenfassung für den Vault (das Portal schreibt sie nach "08 System/Portal/Schach-Trainer.md").
function exportMarkdown(st) {
  const s = st.stats || {};
  const acc = s.attempts ? Math.round(100 * s.correct / s.attempts) : 0;
  const stand = new Date().toLocaleString('sv-SE', { timeZone: 'Europe/Berlin' }).slice(0, 16);
  const learned = ids => ids.filter(id => st.items[id] && st.items[id].box >= 3).length;
  const L = ['---', 'tags: [system, portal]', 'quelle: Schach-Trainer', `stand: ${stand}`, '---', '',
    '# Schach-Trainer', '',
    'Lernfortschritt aus dem [[Schach-Trainer (Technik)|Schach-Trainer]], vom Portal nachts aus Firebase geholt. Projekt: [[Privat - Schach lernen]].', '',
    '## Überblick', '',
    `- Streak: ${s.streak || 0} Tage (Bestwert ${s.best || 0}), zuletzt trainiert: ${s.lastDate || 'noch nie'}`,
    `- Gelöst: ${s.solvedTotal || 0} von ${s.attempts || 0} Versuchen (${acc} %)`,
    `- Gelernt (Box 3 und höher): ${learned(TRAINABLE)} von ${TRAINABLE.length}`,
    `- Analysierte Partien: ${(st.games || []).length}`, '',
    '## Lernpfad', ''];
  MODULES.forEach((m, i) => { const ids = trainableIn(m.items); L.push(`- ${i + 1}. ${m.title}: ${learned(ids)} von ${ids.length}`); });
  const prof = Object.entries(st.weaknesses || {}).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  L.push('', '## Schwächen laut Coach', '');
  if (prof.length) prof.forEach(([c, n]) => L.push(`- ${WEAKNESS[c] ? WEAKNESS[c].label : c}: ${n}x`));
  else L.push('- noch keine Partie analysiert');
  const games = (st.games || []).slice(0, 10);
  if (games.length) {
    L.push('', '## Letzte Partien', '');
    games.forEach(g => L.push(`- ${g.date}: ${g.moves} Züge, ${g.blunders} Blunder, ${g.errors} Fehler, ${g.inacc} Ungenauigkeiten`));
  }
  return L.join('\n') + '\n';
}

// Nur Übersichtsseiten neu zeichnen, nie mitten in einer Übung oder Partie.
function refreshIfIdle() {
  const h = location.hash.replace(/^#/, '');
  if (h === '' || h === '/' || h === '/lernpfad' || h === '/coach' || h.startsWith('/modul/')) {
    const y = window.scrollY; route(); window.scrollTo(0, y);
  }
}

async function runSync() {
  if (!currentUser) return;
  if (syncRun) { syncAgain = true; return syncRun; }
  syncRun = (async () => {
    do {
      syncAgain = false;
      setSync('laeuft');
      try {
        const uid = currentUser.uid;
        const remote = await pull(uid);
        if (remote.exportKey && remote.exportKey !== exportKey) {
          exportKey = remote.exportKey; try { localStorage.setItem(LS_EXPORT, exportKey); } catch {}
        }
        if (SRS.mergeIn(remote.state)) refreshIfIdle();
        if (!remote.exportKey || JSON.stringify(SRS.state) !== JSON.stringify(remote.state)) {
          exportKey = await push(uid, SRS.state, exportKey, exportMarkdown(SRS.state));
          try { localStorage.setItem(LS_EXPORT, exportKey); } catch {}
        }
        sync.last = new Date();
        setSync('ok');
      } catch (e) {
        const code = String(e && (e.code || e.message) || e);
        console.warn('Sync:', e);
        if (/permission-denied/.test(code)) { setSync('fehler', 'Dieses Google-Konto hat keinen Zugang.'); await doSignOut(); refreshIfIdle(); break; }
        setSync(navigator.onLine === false || /offline|unavailable|network|failed-precondition/i.test(code) ? 'offline' : 'fehler', code);
      }
    } while (syncAgain);
    syncRun = null;
  })();
  return syncRun;
}
function schedulePush() { clearTimeout(pushTimer); pushTimer = setTimeout(() => { pushTimer = null; runSync(); }, 2000); }
function flushPush() { if (pushTimer) { clearTimeout(pushTimer); pushTimer = null; runSync(); } }

document.addEventListener('visibilitychange', () => {
  if (!currentUser) return;
  if (document.visibilityState === 'hidden') flushPush(); else runSync();
});
window.addEventListener('online', () => { if (currentUser) runSync(); });

function syncBox() {
  if (!cloudEnabled) return '';
  if (sync.failed) return `<div class="account muted small">Geräte-Sync gerade nicht erreichbar. Dein Fortschritt bleibt auf diesem Gerät gespeichert.</div>`;
  if (!sync.ready) return `<div class="account muted small">Geräte-Sync wird geladen…</div>`;
  if (!currentUser) return `<div class="card synccard">
      <div><b>Fortschritt auf allen Geräten</b>
      <div class="muted small">Einmal mit Google anmelden, dann ist dein Stand auf Handy und Rechner gleich und gesichert. Bisheriger Fortschritt auf diesem Gerät bleibt erhalten.</div>
      ${sync.msg ? `<div class="bad-fb small">${esc(sync.msg)}</div>` : ''}</div>
      <button class="btn" id="glogin">Mit Google anmelden</button></div>`;
  return `<div class="account">Angemeldet als ${esc(currentUser.email)} · <span id="syncstat">${statusLine()}</span> · <a href="#" id="signout">Abmelden</a>
    ${exportKey ? `<details class="small muted"><summary>Sicherung fürs Portal</summary>Schlüssel für die nächtliche Sicherung (Netlify-Variable SCHACH_EXPORT_KEY): <code id="expkey">${esc(exportKey)}</code> <a href="#" id="copykey">kopieren</a></details>` : ''}</div>`;
}
function wireSyncBox() {
  const gl = document.getElementById('glogin');
  if (gl) gl.onclick = async () => {
    gl.disabled = true; gl.textContent = 'Anmeldung läuft…';
    try { await signInWithGoogle(); }
    catch (e) { sync.msg = 'Anmeldung fehlgeschlagen: ' + (e.code || e.message || e); gl.disabled = false; refreshIfIdle(); }
  };
  const so = document.getElementById('signout');
  if (so) so.onclick = async (e) => { e.preventDefault(); await doSignOut(); refreshIfIdle(); };
  const ck = document.getElementById('copykey');
  if (ck) ck.onclick = async (e) => { e.preventDefault(); try { await navigator.clipboard.writeText(exportKey); ck.textContent = 'kopiert'; } catch { ck.textContent = 'bitte markieren und kopieren'; } };
}

export async function doSignOut() {
  try { await signOutUser(); } catch {}
  currentUser = null; SRS.cloudSave = null; setSync('aus');
}

function bootstrap() {
  route(); // sofort aus dem lokalen Speicher, egal ob online
  if (!cloudEnabled) return;
  initCloud((user) => {
    sync.ready = true;
    if (user) {
      currentUser = user; SRS.cloudSave = schedulePush; sync.msg = '';
      refreshIfIdle(); runSync();
    } else {
      currentUser = null; SRS.cloudSave = null; setSync('aus'); refreshIfIdle();
    }
  }).catch((e) => { console.warn('Firebase nicht erreichbar:', e); sync.failed = true; refreshIfIdle(); });
}
bootstrap();

// Offline-Fähigkeit: Service Worker hält die App-Dateien vor.
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
