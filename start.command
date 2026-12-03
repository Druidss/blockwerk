#!/bin/bash
# BLOCKWERK full site: Shot 01-07
# macOS: double-click in Finder (or run ./start.command in Terminal). Stop with Ctrl+C.
cd "$(dirname "$0")" || exit 1
PY=$(command -v python3 || command -v python)
if [ -z "$PY" ]; then
  echo "Python 3 not found. Install it with: xcode-select --install  (or from python.org)"
  read -r -p "Press Enter to close..."
  exit 1
fi
(sleep 1; open "http://localhost:5180/") &
"$PY" serve.py 5180
