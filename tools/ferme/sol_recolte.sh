#!/bin/bash
# Range les lots d'un envoi du sol au fur et à mesure qu'ils sont finis, sans attendre la fin ni passer par git. Reprend où il en était après un arrêt du serveur.
#   tools/ferme/sol_recolte.sh sol/ville-164721        (nom de la branche envoyée, écrit par sol.sh ; SANS_RELANCE=1 : ne pas relancer les lots échoués)
cd "$(dirname "$0")/../.."; B=$1; [ -n "$B" ] || { sed -n 2,4p "$0"; exit 2; }; D=$(python3 -c "import json; print(json.load(open('package.json'))['repository']['depot'])"); E=/home/claude/raw/eq_rues/ferme; V=$E/recus_$(echo "$B" | tr / _).txt; touch "$V"; R=$E/recolte_$$; mkdir -p $R
N=$(gh api "repos/$D/actions/runs?branch=$B&per_page=1" --jq '.workflow_runs[0].id'); [ -n "$N" ] || { echo "envoi inconnu : $B"; exit 1; }
exec 6>/tmp/lyon-sol-range
for k in $(seq 1 400); do
  ETAT=$(gh api "repos/$D/actions/runs/$N" --jq .status 2>/dev/null)
  gh api "repos/$D/actions/runs/$N/artifacts?per_page=100" --jq '.artifacts[] | [.id,.name] | @tsv' 2>/dev/null | while read id nom; do
    grep -qx "$id" "$V" && continue; rm -rf $R/l; mkdir -p $R/l
    if gh api "repos/$D/actions/artifacts/$id/zip" > $R/z.zip 2>/dev/null && python3 -I -m zipfile -e $R/z.zip $R/l 2>/dev/null; then
      flock 6; echo "$(date +%H:%M:%S) $nom : $(python3 -W ignore tools/ferme/sol_range.py $R/l | tail -1)"; [ -e public/ville/sol/bascule_0_0.json ] && python3 -W ignore tools/sol/tk_relief.py --publie $(ls $R/l/tk 2>/dev/null | sed 's/\.npz//') | cut -c1-120; flock -u 6
      grep -h "CHEC\|INCOMPLET" $R/l/journal_*.txt 2>/dev/null | tr -s ' ' | cut -c1-160; mkdir -p $E/journaux; cp $R/l/journal_*.txt $E/journaux/ 2>/dev/null; echo "$id" >> "$V"
    fi; rm -rf $R/l $R/z.zip
  done
  if [ "$ETAT" = completed ]; then      # un lot dont la photo aérienne n'a pas répondu a échoué exprès : on le relance sur une autre machine, trois fois au plus
    F=$(gh api "repos/$D/actions/runs/$N/jobs?per_page=100" --jq '[.jobs[] | select(.conclusion == "failure" and (.name | startswith("secteurs")))] | length' 2>/dev/null); X=$((${X:-0} + 1))
    [ -z "$SANS_RELANCE" ] && [ "${F:-0}" -gt 0 ] && [ $X -le 3 ] && gh api -X POST "repos/$D/actions/runs/$N/rerun-failed-jobs" >/dev/null 2>&1 && echo "$(date +%H:%M:%S) $F lots relancés (essai $X)" && { sleep 90; continue; }; break
  fi; sleep 45
done
rm -rf $R; echo "$(date +%H:%M:%S) récolte finie : $B ($ETAT), $(wc -l < "$V") lots"
