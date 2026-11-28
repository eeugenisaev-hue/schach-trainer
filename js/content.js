// Lerninhalt des Schach-Trainers. Reihenfolge nach belegter Didaktik:
// Figuren -> Grundlagen -> Sicherheit/Blundercheck -> Matt in 1 -> Taktik -> Eröffnung -> Endspiel -> Denkprozess.
// Grundlage: 04 Ressourcen/Schach/Schach lernen - Didaktik und Methode.md (recherchiert, belegt).
// Puzzle-FENs/-Lösungen sind mit js/verify*.mjs gegen die Engine geprüft.

export const ITEMS = {
  // ---------- Figuren ----------
  'l-brett': { type: 'info', title: 'Das Brett',
    html: `<p>Das Schachbrett hat <b>64 Felder</b>, 8 Spalten (a–h) und 8 Reihen (1–8). Jedes Feld hat eine Adresse wie <b>e4</b>. Rechts unten muss ein <b>weißes Feld</b> sein.</p><p>Unten die Grundstellung. Zieh frei und probier aus.</p>`,
    fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', sandbox: true },
  'd-springer': { type: 'drill', title: 'Der Springer', piece: 'n', count: 4,
    instruction: 'Der Springer zieht im <b>L</b>: zwei gerade, eins zur Seite. Er <b>springt</b> über Figuren. Zieh ihn viermal.',
    fen: '7k/8/8/4N3/8/8/8/K7 w - - 0 1' },
  'd-laeufer': { type: 'drill', title: 'Der Läufer', piece: 'b', count: 3,
    instruction: 'Der Läufer zieht <b>diagonal</b>, beliebig weit, nie über Figuren. Immer auf seiner Feldfarbe. Zieh ihn dreimal.',
    fen: '7k/8/8/8/3B4/8/8/K7 w - - 0 1' },
  'd-turm': { type: 'drill', title: 'Der Turm', piece: 'r', count: 3,
    instruction: 'Der Turm zieht <b>gerade</b>: waagerecht oder senkrecht. Zieh ihn dreimal.',
    fen: '7k/8/8/8/3R4/8/8/K7 w - - 0 1' },
  'd-dame': { type: 'drill', title: 'Die Dame', piece: 'q', count: 3,
    instruction: 'Die Dame vereint Turm und Läufer: <b>gerade und diagonal</b>. Die stärkste Figur. Zieh sie dreimal.',
    fen: '7k/8/8/8/3Q4/8/8/K7 w - - 0 1' },
  'd-koenig': { type: 'drill', title: 'Der König', piece: 'k', count: 3,
    instruction: 'Der König zieht <b>ein Feld</b> in jede Richtung. Zieh ihn dreimal.',
    fen: '7k/8/8/8/3K4/8/8/8 w - - 0 1' },
  'd-bauer': { type: 'drill', title: 'Der Bauer', piece: 'p', count: 2,
    instruction: 'Der Bauer zieht <b>ein Feld vor</b> (vom Start zwei) und schlägt <b>diagonal</b>. Nie zurück. Zieh ihn zweimal.',
    fen: '7k/8/8/8/8/8/4P3/K7 w - - 0 1' },

  // ---------- Grundlagen ----------
  'l-schlagen': { type: 'info', title: 'Schlagen',
    html: `<p>Eine Figur <b>schlägt</b>, indem sie auf das Feld einer gegnerischen Figur zieht. Die geschlagene Figur kommt vom Brett.</p><p>Ausnahme Bauer: zieht gerade, schlägt <b>diagonal</b>.</p>` },
  'q-schach': { type: 'quiz', title: 'Was ist Schach?',
    question: 'Dein König wird angegriffen ("Schach"). Was musst du tun?',
    options: ['Woanders ziehen und den König stehen lassen', 'Das Schach sofort aufheben: wegziehen, dazwischenstellen oder den Angreifer schlagen', 'Automatisch verloren'],
    answer: 1, explain: 'Bei Schach musst du im selben Zug reagieren: König wegziehen, dazwischenstellen oder den Angreifer schlagen. Den König nie im Schach stehen lassen.' },
  'q-matt': { type: 'quiz', title: 'Schachmatt',
    question: 'Was bedeutet Schachmatt?',
    options: ['Der König wird geschlagen', 'Der König steht im Schach und es gibt keinen legalen Zug dagegen. Partie vorbei', 'Beide Könige stehen nebeneinander'],
    answer: 1, explain: 'Schachmatt: Der König steht im Schach und kann nicht gerettet werden. Die Partie endet davor, der König wird nie wirklich geschlagen.' },
  'q-patt': { type: 'quiz', title: 'Patt',
    question: 'Dein Gegner ist am Zug, steht NICHT im Schach, hat aber keinen legalen Zug. Was ist das?',
    options: ['Er verliert', 'Patt: unentschieden (remis)', 'Er setzt aus'],
    answer: 1, explain: 'Kein Schach, aber kein legaler Zug = Patt = Remis. Falle: Wenn du klar führst, setz den gegnerischen König nicht patt, sonst verschenkst du den Sieg.' },

  // ---------- Sicherheit / Blundercheck ----------
  'l-safety': { type: 'info', title: 'Blundercheck: Ist mein Zug sicher?',
    html: `<p>Der häufigste Grund, warum Anfänger verlieren, sind <b>hängende Figuren</b>: Figuren, die angegriffen und nicht gedeckt sind.</p>
      <p>Die wichtigste Gewohnheit überhaupt: Bevor du einen Zug machst, prüfe <b>"Ist er sicher?"</b>. Steht danach eine meiner Figuren im Angriff und ungedeckt? Kann der Gegner mich einfach schlagen?</p>
      <p>Dan Heisman nennt das den Unterschied zwischen <b>Real Chess</b> (ich prüfe alle Drohungen des Gegners, bevor er sie ausführt) und <b>Hope Chess</b> (ich ziehe und hoffe). Wer Hope Chess spielt, verbessert sich kaum.</p>` },
  'q-safety-1': { type: 'quiz', title: 'Der erste Check',
    question: 'Du hast einen Zug im Kopf. Was prüfst du, bevor du ihn ausführst?',
    options: ['Ob er schön aussieht', 'Ob er sicher ist: steht danach eine meiner Figuren angegriffen und ungedeckt?', 'Ob der Gegner ihn erwartet'],
    answer: 1, explain: 'Der Blundercheck geht vor allem anderen. Erst wenn dein Zug sicher ist, lohnt sich der Rest. Das verhindert die meisten Anfänger-Niederlagen.' },
  'q-safety-2': { type: 'quiz', title: 'Counting',
    question: 'Deine Figur wird einmal angegriffen und ist einmal gedeckt. Der Gegner schlägt. Was gilt?',
    options: ['Ich verliere die Figur sofort', 'Ich kann zurückschlagen, es ist ein fairer Tausch, kein Verlust', 'Ich muss wegziehen'],
    answer: 1, explain: 'So oft angegriffen wie gedeckt heißt: ein Tausch, kein Verlust. Gefährlich wird es, wenn öfter angegriffen als gedeckt wird. Dieses Nachzählen ("Counting") gehört zu jedem Zug.' },

  // ---------- Matt in einem Zug ----------
  'p-m1-backrank-1': { type: 'puzzle', title: 'Grundreihenmatt I', topic: 'Grundreihenmatt',
    fen: '6k1/5ppp/8/8/8/8/8/R6K w - - 0 1', solution: ['Ra8#'],
    hint: 'Der Turm auf die freie Grundreihe. Die eigenen Bauern werden dem König zum Verhängnis.',
    explain: 'Der König ist durch seine Bauern eingemauert. Ein Turm auf der offenen 8. Reihe gibt Matt. Sorg selbst immer für ein Luftloch.' },
  'p-m1-backrank-2': { type: 'puzzle', title: 'Grundreihenmatt II', topic: 'Grundreihenmatt',
    fen: '6k1/5ppp/8/8/8/8/5PPP/4R1K1 w - - 0 1', solution: ['Re8#'],
    hint: 'Turm auf die Grundreihe. Hat der König wirklich kein Fluchtfeld?',
    explain: 'Die Bauern f7/g7/h7 sperren den König ein. Re8 ist matt.' },
  'p-m1-backrank-3': { type: 'puzzle', title: 'Grundreihenmatt III', topic: 'Grundreihenmatt',
    fen: '6k1/5ppp/8/8/8/8/8/2R3K1 w - - 0 1', solution: ['Rc8#'],
    hint: 'Der Turm hat die ganze Grundreihe für sich.',
    explain: 'Egal von welchem Feld: Ein Turm auf die eingemauerte Grundreihe gibt Matt.' },
  'p-m1-tworooks-1': { type: 'puzzle', title: 'Zwei-Türme-Matt', topic: 'Zwei-Türme-Matt',
    fen: '7k/R7/1R6/8/8/8/8/7K w - - 0 1', solution: ['Rb8#'],
    hint: 'Ein Turm hält die 7. Reihe, der andere gibt Schach auf der 8.',
    explain: 'Die Treppe: Ein Turm nimmt die 7. Reihe, der zweite gibt auf der 8. Reihe Matt. Zwei Türme setzen allein matt.' },
  'p-m1-queenside-1': { type: 'puzzle', title: 'Damenmatt am Rand', topic: 'Damenmatt',
    fen: '1k6/8/1K6/8/8/8/7Q/8 w - - 0 1', solution: ['Qh8#'],
    hint: 'Die Dame auf die 8. Reihe, dein König deckt die Flucht.',
    explain: 'Dein König auf b6 nimmt dem schwarzen König a7, b7, c7. Die Dame auf die 8. Reihe gibt Matt.' },
  'p-m1-queen-corner': { type: 'puzzle', title: 'Dame gegen Eckkönig', topic: 'Damenmatt',
    fen: '7k/6pp/8/8/8/8/8/Q6K w - - 0 1', solution: ['Qa8#'],
    hint: 'Die Dame auf die 8. Reihe. Die Bauern sperren den König.',
    explain: 'König in der Ecke, die eigenen Bauern g7/h7 blockieren. Qa8 ist matt.' },
  'p-m1-scholar-1': { type: 'puzzle', title: 'Schäfermatt', topic: 'Schäfermatt',
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w - - 0 1', solution: ['Qxf7#'],
    hint: 'Dame schlägt den Bauern vor dem König, der Läufer deckt sie.',
    explain: 'Das Schäfermatt: Dame schlägt f7, gedeckt vom Läufer c4. Kenn es, um es zu geben UND dich dagegen zu wehren (f7/f2 ist am Start das schwächste Feld).' },

  // ---------- Taktik ----------
  'l-gabel': { type: 'info', title: 'Die Gabel',
    html: `<p>Eine <b>Gabel</b> greift mit einer Figur <b>zwei Ziele gleichzeitig</b> an. Der Gegner rettet nur eins, du gewinnst das andere.</p><p>Der Springer ist der König der Gabel. Die stärkste Form ist die <b>Familiengabel</b>: Schach dem König und gleichzeitig Angriff auf die Dame.</p>` },
  'p-fork-royal-1': { type: 'puzzle', title: 'Familiengabel', topic: 'Gabel',
    fen: 'r3k2r/pp4pp/8/5q2/2N5/8/PP4PP/6K1 w - - 0 1', solution: ['Nd6+'],
    hint: 'Ein Springerzug greift König und Dame gleichzeitig an. Danach steht die Dame zum Schlagen.',
    explain: 'Nd6+ gibt Schach UND greift die Dame auf f5 an. Der König muss aus dem Schach, dann schlägst du die Dame.' },
  'l-fesselung': { type: 'info', title: 'Die Fesselung',
    html: `<p>Bei einer <b>Fesselung</b> steht eine gegnerische Figur vor einer wertvolleren (oft dem König). Sie kann nicht wegziehen, ohne die hintere Figur preiszugeben.</p><p>Steht sie vor dem König, ist der Zug sogar illegal (absolute Fesselung). Eine gefesselte Figur kannst du oft zusätzlich angreifen und gewinnen.</p>` },
  'l-spiess': { type: 'info', title: 'Der Spieß',
    html: `<p>Der <b>Spieß</b> ist die Fesselung umgekehrt: Du greifst eine wertvolle Figur an, sie zieht weg, und dahinter steht eine geringere, die du schlägst.</p><p>Typisch mit Turm/Läufer/Dame auf einer Linie oder Diagonale.</p>` },

  // ---------- Eröffnungsprinzipien ----------
  'q-open-center': { type: 'quiz', title: 'Das Zentrum',
    question: 'Was ist in der Eröffnung das wichtigste erste Ziel?',
    options: ['Sofort mit der Dame angreifen', 'Das Zentrum besetzen oder kontrollieren (e- oder d-Bauer)', 'Viele Randbauern ziehen'],
    answer: 1, explain: 'Wer das Zentrum kontrolliert, hat mehr Raum und seine Figuren wirken auf mehr Felder. Darum 1.e4 oder 1.d4.' },
  'q-open-develop': { type: 'quiz', title: 'Entwicklung',
    question: 'Du hast 1.e4 gespielt. Was ist jetzt am sinnvollsten?',
    options: ['Springer und Läufer entwickeln, Richtung Rochade', 'Mit demselben Bauern noch dreimal ziehen', 'Die Dame früh herausbringen'],
    answer: 0, explain: 'Entwickle schnell die Leichtfiguren (Springer vor Läufer), ziel auf die Rochade. Nicht dieselbe Figur mehrfach ziehen, die Dame nicht zu früh.' },
  'q-open-king': { type: 'quiz', title: 'Königssicherheit',
    question: 'Warum rochiert man meist früh?',
    options: ['Weil es doppelt zählt', 'Um den König in Sicherheit zu bringen und den Turm zu aktivieren', 'Weil man sonst die Dame verliert'],
    answer: 1, explain: 'Die Rochade bringt den König hinter die Bauern in Sicherheit und aktiviert einen Turm. Eines der ersten strategischen Ziele.' },

  // ---------- Grundendspiele ----------
  'l-endspiel': { type: 'info', title: 'Warum zuerst das Endspiel?',
    html: `<p>Weltmeister Capablanca brachte Anfängern Schach <b>rückwärts</b> bei: zuerst das Endspiel. Begründung: Mit wenigen Figuren lernst du sauberes Technik-Denken, bevor das volle Brett überfordert.</p>
      <p>Das Wichtigste zuerst: die <b>Grundmatts</b> (König+Dame, König+Turm) und die <b>Opposition</b> (die Könige stehen sich mit einem Feld dazwischen gegenüber, wer nicht ziehen muss, hat sie). Damit gewinnst du gewonnene Stellungen auch wirklich.</p>` },
  'p-m1-kq-1': { type: 'puzzle', title: 'Grundmatt König+Dame', topic: 'Grundmatt',
    fen: '7k/5Q2/5K2/8/8/8/8/8 w - - 0 1', solution: ['Qg7#'],
    hint: 'Dein König deckt das Fluchtfeld, die Dame rückt heran.',
    explain: 'König+Dame: Der eigene König deckt g7, die Dame gibt gedeckt Matt. Pflichtwissen.' },
  'p-m1-rook-edge': { type: 'puzzle', title: 'Grundmatt König+Turm I', topic: 'Grundmatt',
    fen: '4k3/R7/4K3/8/8/8/8/8 w - - 0 1', solution: ['Ra8#'],
    hint: 'Die Könige stehen sich gegenüber (Opposition). Der Turm gibt Matt.',
    explain: 'König+Turm: Dein König in Opposition nimmt dem Gegner die Felder, der Turm gibt auf der Reihe Matt.' },
  'p-m1-kr-2': { type: 'puzzle', title: 'Grundmatt König+Turm II', topic: 'Grundmatt',
    fen: '3k4/8/3K4/8/8/8/8/R7 w - - 0 1', solution: ['Ra8#'],
    hint: 'Opposition der Könige, dann Turm auf die Grundreihe.',
    explain: 'Dasselbe Muster auf einem anderen Feld: König deckt, Turm setzt matt.' },
  'p-m1-kr-3': { type: 'puzzle', title: 'König+Turm am Rand', topic: 'Grundmatt',
    fen: 'k7/8/1K6/8/8/8/8/7R w - - 0 1', solution: ['Rh8#'],
    hint: 'Der König steht am Rand, dein König deckt a7 und b7.',
    explain: 'Gegnerischer König am Rand, dein König deckt die Fluchtfelder, der Turm setzt matt.' },
  'p-m1-knightrook': { type: 'puzzle', title: 'Springer-Turm-Matt', topic: 'Zusammenspiel',
    fen: '7k/8/5N2/8/8/8/8/6RK w - - 0 1', solution: ['Rg8#'],
    hint: 'Der Turm gibt Schach, der Springer deckt das einzige Fluchtfeld.',
    explain: 'Zusammenspiel Springer+Turm: Rg8 gibt Schach, der Springer f6 deckt h7. Der König kann nicht fliehen.' },
  'p-m1-smother': { type: 'puzzle', title: 'Ersticktes Matt', topic: 'Springermatt',
    fen: '6rk/6pp/8/6N1/8/8/8/7K w - - 0 1', solution: ['Nf7#'],
    hint: 'Der Springer gibt Schach. Der König ist von eigenen Figuren eingemauert.',
    explain: 'Ersticktes Matt: Nf7 gibt Schach, der König ist durch Turm g8 und die Bauern komplett eingesperrt. Das klassischste Springermatt.' },

  // ---------- Denkprozess / Real Chess ----------
  'l-denk': { type: 'info', title: 'Der Denkprozess: Real Chess',
    html: `<p>Gute Spieler denken bei jedem Zug nach demselben Muster. Für dich reichen drei Schritte:</p>
      <ol>
        <li><b>Was macht der Gegner?</b> Was droht sein letzter Zug (Schach, Schlag, Angriff)?</li>
        <li><b>Kandidaten suchen.</b> Welche guten Züge habe ich? Erst Schläge, Schachs, Drohungen. Siehst du einen guten Zug, <b>suche einen besseren</b>.</li>
        <li><b>Blundercheck.</b> Ist mein Zug sicher? Hängt danach eine Figur? Kann er mich gabeln?</li>
      </ol>
      <p>Heisman: höre mit dem Rechnen nicht auf, solange noch Schachs, Schläge oder Drohungen offen sind. Genau deshalb löst man Puzzles, übersieht dieselbe Taktik aber in der Partie.</p>
      <p>Diese drei Schritte stehen dir beim Spielen gegen den Coach immer am Rand.</p>` },
  'q-denk-1': { type: 'quiz', title: 'Real Chess vs Hope Chess',
    question: 'Was ist "Real Chess" nach Heisman?',
    options: ['Nur gegen echte Menschen spielen', 'Vor dem eigenen Zug prüfen, ob ich auf alle Drohungen des Gegners antworten kann', 'Möglichst schnell ziehen'],
    answer: 1, explain: 'Real Chess: Ich stelle vor meinem Zug sicher, dass ich allen Drohungen begegnen kann. Hope Chess (ziehen und hoffen) führt kaum zu Verbesserung.' },
  'q-denk-2': { type: 'quiz', title: 'Einen besseren Zug suchen',
    question: 'Du hast einen guten Zug gefunden. Was tust du?',
    options: ['Sofort ausführen', 'Noch kurz nach einem besseren Zug suchen, dann den Blundercheck', 'Aufgeben, wenn du unsicher bist'],
    answer: 1, explain: '"If you see a good move, look for a better one." Der erste gute Zug ist oft nicht der beste. Danach immer der Blundercheck.' },
};

export const MODULES = [
  { id: 'm-figuren', title: 'Die Figuren und ihre Züge', desc: 'Wie jede Figur zieht, direkt am Brett.',
    items: ['l-brett', 'd-springer', 'd-laeufer', 'd-turm', 'd-dame', 'd-koenig', 'd-bauer'] },
  { id: 'm-grundlagen', title: 'Grundlagen: Schlagen, Schach, Matt', desc: 'Schlagen, Schach, Schachmatt, Patt.',
    items: ['l-schlagen', 'q-schach', 'q-matt', 'q-patt'] },
  { id: 'm-safety', title: 'Sicherheit: der Blundercheck', desc: 'Hängende Figuren vermeiden. Der größte Hebel für Anfänger.',
    items: ['l-safety', 'q-safety-1', 'q-safety-2'] },
  { id: 'm-matt', title: 'Matt in einem Zug', desc: 'Die wichtigsten Mattmuster. Finde den Mattzug.',
    items: ['p-m1-backrank-1', 'p-m1-backrank-2', 'p-m1-backrank-3', 'p-m1-tworooks-1', 'p-m1-queenside-1', 'p-m1-queen-corner', 'p-m1-scholar-1'] },
  { id: 'm-tactics', title: 'Taktik: Gabel, Fesselung, Spieß', desc: 'Material gewinnen durch Muster. Der größte Skill-Hebel.',
    items: ['l-gabel', 'p-fork-royal-1', 'l-fesselung', 'l-spiess'] },
  { id: 'm-opening', title: 'Eröffnungsprinzipien', desc: 'Zentrum, Entwicklung, Rochade. Keine Theorie, nur Prinzipien.',
    items: ['q-open-center', 'q-open-develop', 'q-open-king'] },
  { id: 'm-endspiel', title: 'Grundendspiele', desc: 'Zuerst das Endspiel (Capablanca): Grundmatts und Opposition.',
    items: ['l-endspiel', 'p-m1-kq-1', 'p-m1-rook-edge', 'p-m1-kr-2', 'p-m1-kr-3', 'p-m1-knightrook', 'p-m1-smother'] },
  { id: 'm-denkprozess', title: 'Der Denkprozess (Real Chess)', desc: 'Wie du bei jedem Zug denkst. Die Meta-Fähigkeit.',
    items: ['l-denk', 'q-denk-1', 'q-denk-2'] },
];

// Die 3-Schritte-Checkliste, die beim Spielen gegen den Coach angezeigt wird.
export const CHECKLIST = [
  { t: 'Was macht der Gegner?', d: 'Was droht sein letzter Zug? Schach, Schlag, Angriff auf eine Figur?' },
  { t: 'Kandidaten suchen', d: 'Welche guten Züge habe ich? Erst Schläge, Schachs, Drohungen. Siehst du einen guten, suche einen besseren.' },
  { t: 'Blundercheck', d: 'Ist mein Zug sicher? Hängt danach eine Figur? Kann er mich schlagen oder gabeln?' },
];

export const TRAINABLE = Object.keys(ITEMS).filter(id => ITEMS[id].type !== 'info');
