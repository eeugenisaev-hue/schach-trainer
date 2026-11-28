#!/bin/bash
# Doppelklick-Starter für den Schach-Trainer.
# Startet lokal einen kleinen Webserver (nötig, weil Browser ES-Module per Doppelklick blockieren)
# und öffnet den Trainer im Browser. Fenster offen lassen beim Üben, zum Beenden einfach schließen.
cd "$(dirname "$0")" || exit 1
PORT=8777
echo "Schach-Trainer läuft auf http://localhost:$PORT"
echo "Zum Beenden dieses Fenster schließen oder Strg+C drücken."
( sleep 1; open "http://localhost:$PORT" ) &
python3 -m http.server "$PORT" >/dev/null 2>&1
