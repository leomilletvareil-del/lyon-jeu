#!/bin/bash
# Sol, arbres, mobilier et réseau à pied de tout Lyon sur les machines gratuites de GitHub. Rend la main quand tout est revenu et rangé dans public/ville/sol/.
#   tools/ferme/sol.sh <nom> [tout | reste | I_J I_J …]      ex. : tools/ferme/sol.sh ville reste
# Envoie seulement les outils, le relief, les images des rues et un kit de données ouvertes (tools/ferme/sol_kit.py), sur la branche temporaire sol/<nom>-<heure> ; ne touche ni à la branche courante ni à l'index.
set -e; cd "$(dirname "$0")/../.."; NOM="$1-$(date +%H%M%S)"; shift; [ -n "$NOM" ] || exit 2; KIT=/home/claude/raw/eq_rues/ferme/kit; R=/home/claude/raw/eq_rues/ferme/retour; D=$(python3 -c "import json; print(json.load(open('package.json'))['repository']['depot'])")
exec 7>/tmp/lyon-ferme-sol; flock 7                                           # un seul envoi du sol à la fois : le kit et la commande sont uniques
python3 tools/ferme/sol_kit.py "$NOM" "${@:-tout}" 7>&-
exec 8>/tmp/lyon-ferme-git
essaie() { for e in 1 2 3 4 5 6; do flock 8; "$@" 2>/tmp/ferme-git-$$ && { flock -u 8; return 0; }; flock -u 8; sleep $((e*5)); done; tail -3 /tmp/ferme-git-$$; return 1; }
I=$(mktemp -u /tmp/ferme-idx-XXXX); export GIT_INDEX_FILE=$I; git read-tree --empty
git add -f -- .github/workflows/sol.yml tools/sol tools/ville tools/ferme tools/index_ville.py package.json public/assets/rues public/ville/relief public/ville/reseau.json $(ls public/assets/jeu/reseau.pk public/ville/monuments/emprises.json public/ville/sol/arbres.pk 2>/dev/null)
git ls-files | grep -E '\.(tmp|t|neuf|pyc)$|~$|__pycache__' | xargs -r git rm -q --cached -f
for f in $KIT/*.xz; do B=$(git hash-object -w "$f"); git update-index --add --cacheinfo 100644,$B,kit/$(basename "$f"); done
T=$(git write-tree); C=$(git -c user.name=Claude -c user.email=noreply@anthropic.com commit-tree $T -m "sol : $NOM"); rm -f $I; unset GIT_INDEX_FILE
essaie git push -q origin "$C:refs/heads/sol/$NOM"; echo "$(date +%H:%M:%S) envoyé : sol/$NOM"; flock -u 7
for k in $(seq 1 1200); do sleep 20; if gh api "repos/$D/git/ref/heads/resultats/sol-$NOM" >/dev/null 2>&1; then
  essaie git fetch -q origin "+refs/heads/resultats/sol-$NOM:refs/ferme/sol-$NOM"; rm -rf $R; mkdir -p $R public/ville/sol /home/claude/raw/eq_rues/tk; git archive "refs/ferme/sol-$NOM" | tar -x -C $R
  python3 tools/ferme/sol_range.py $R; git update-ref -d "refs/ferme/sol-$NOM"; essaie git push -q origin --delete "sol/$NOM" "resultats/sol-$NOM" || true; exit 0; fi; done
echo "rien reçu en 6 h 40 (voir : gh api repos/$D/actions/runs?per_page=3)"; exit 1
