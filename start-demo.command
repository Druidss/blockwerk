#!/bin/bash
# Demo: only Shot 01 (Hero + Proof-of-Work) and Shot 02 (Wallet)
# macOS: double-click in Finder (or run ./start-demo.command in Terminal). Stop with Ctrl+C.
cd "$(dirname "$0")" || exit 1
PY=$(command -v python3 || command -v python)
if [ -z "$PY" ]; then
  echo "Python 3 not found. Install it with: xcode-select --install  (or from python.org)"
  read -r -p "Press Enter to close..."
  exit 1
fi
(sleep 1; open "http://localhost:5182/?demo") &
"$PY" serve.py 5182
