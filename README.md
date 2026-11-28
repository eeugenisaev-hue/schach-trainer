# Schach-Trainer

Ein lokaler, systematischer Schach-Trainer mit Coach und Partie-Analyse. Läuft komplett im Browser, offline, ohne Framework und ohne Build.

## Was drin ist

- **Lernpfad** in 8 Modulen nach belegter Didaktik: Figuren, Grundlagen, Sicherheit/Blundercheck, Matt in 1, Taktik, Eröffnungsprinzipien, Grundendspiele, Denkprozess.
- **Training** mit Spaced Repetition (Leitner): Gekonntes seltener, Wackelndes öfter.
- **Spielen** gegen die Engine (Stockfish), Stärke wählbar, mit Denkprozess-Checkliste.
- **Coach**: analysiert jede gespielte Partie, erkennt Fehler, ordnet sie Schwächen zu (hängende Figur, übersehene Taktik, Dame zu früh, Königssicherheit), erklärt den besseren Zug und verlinkt gezielte Übungen.

## Technik

- `chess.js` für die Regeln, `Stockfish` (asm.js, Web Worker) für Bewertung und Gegnerzüge.
- Alle Puzzle-Lösungen sind mit `node js/verify*.mjs` gegen die Engine geprüft (nur eindeutige Matts).
- Tests: `node js/test.mjs` (Logik), `node js/coach-e2e.mjs` (Engine + Coach end-to-end).

## Lokal starten

Doppelklick auf `Schach-Trainer starten.command` (oder `python3 -m http.server 8777` im Projektordner, dann `http://localhost:8777`). Direkt per Doppelklick auf `index.html` geht nicht: Browser blockieren ES-Module über `file://`.
