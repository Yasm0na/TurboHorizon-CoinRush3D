#!/usr/bin/env bash
# Starts a simple local web server and opens the game at http://localhost:8000
cd "$(dirname "$0")"
echo "Starting local server at http://localhost:8000  (press Ctrl+C to stop)"
(command -v xdg-open >/dev/null && xdg-open http://localhost:8000) || (command -v open >/dev/null && open http://localhost:8000) || true
python3 -m http.server 8000
