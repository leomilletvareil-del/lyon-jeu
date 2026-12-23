#!/bin/bash
# Suite de fabrications, chacune dans sa tranche de la file de fond : tools/interieurs/serie.sh "planque.py" "bouchon.py --brouillon" "pieces superette,opticien"
cd "$(dirname "$0")/../.." || exit 1; J=/home/claude/raw/eq_boutiques/serie.log
for t in "$@"; do
  echo "== $(date +%H:%M:%S) $t" >> $J
  case "$t" in pieces*) tools/verrou.sh --fond timeout 1150 python3 tools/boutiques/pieces_vite.py ${t#pieces } >> $J 2>&1; python3 tools/boutiques/pieces.py >> $J 2>&1;; *) tools/verrou.sh --fond timeout 1150 python3 tools/interieurs/$t >> $J 2>&1;; esac
  echo "-- $(date +%H:%M:%S) fin $t ($?)" >> $J
done
