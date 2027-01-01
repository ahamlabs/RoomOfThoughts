#!/bin/bash
# Double-click to open the room. The first time: right-click, Open, Open.
cd "$(dirname "$0")" || exit 1
export PATH="$PATH:/usr/local/bin:/opt/homebrew/bin:$HOME/.volta/bin"; [ -s "$HOME/.nvm/nvm.sh" ] && . "$HOME/.nvm/nvm.sh" >/dev/null 2>&1
if ! command -v node >/dev/null; then echo "This needs Node.js, which is free. Its page is opening: install the LTS version, then double-click this file again."; open "https://nodejs.org/en/download"; read -r -p "Press Return to close."; exit 1; fi
node serve.mjs --open
