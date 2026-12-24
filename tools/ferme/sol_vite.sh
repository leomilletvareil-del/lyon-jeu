#!/bin/bash
# Toute la ville sans refaire le kit : reprend les paquets de données ouvertes d'un envoi précédent (refs/ferme/sol-ville-base, copie de la branche sol/ville-…) et n'ajoute que ce qui a changé. Deux minutes au lieu d'une demi-heure.
#   tools/ferme/sol_vite.sh <nom> [avec | sans] [I_J …]      avec (défaut) : relevés de LASER du moment (relief à 1 m, arbres, hauteurs) ; sans : ceux du premier envoi. Avec une liste : ces secteurs seulement ; sans liste : tout, sauf le centre (0 à 3, 0 à 5). Récolte : tools/ferme/sol_recolte.sh sol/<nom-heure>
set -e; cd "$(dirname "$0")/../.."; NOM="$1-$(date +%H%M%S)"; AVEC=${2:-avec}; B=refs/ferme/sol-ville-base; git cat-file -e $B^{tree} || { echo "pas de base : git fetch --depth 1 origin +refs/heads/sol/ville-164721:$B"; exit 2; }
exec 8>/tmp/lyon-ferme-git; essaie() { for e in 1 2 3 4 5 6; do flock 8; "$@" 2>/tmp/ferme-git-$$ && { flock -u 8; return 0; }; flock -u 8; sleep $((e*5)); done; tail -3 /tmp/ferme-git-$$; return 1; }
W=$(mktemp -d /tmp/sol-vite-XXXX); trap 'rm -rf $W' EXIT; git show $B:tools/ferme/commande_sol.json > $W/base.json
shift 2 2>/dev/null || shift $#; python3 - "$W" "$NOM" "$@" <<'P'
import json, sys; W, nom, *SEUL = sys.argv[1:]; d = json.load(open(W + '/base.json')); L = []
for l in d['lots']:
    s = [q for q in l['secteurs'] if (q in SEUL if SEUL else not (0 <= int(q.split('_')[0]) <= 3 and 0 <= int(q.split('_')[1]) <= 5))]
    if s: L.append(dict(n=l['n'], secteurs=s))
json.dump(dict(nom=nom, lots=L), open(W + '/commande.json', 'w'), indent=1); print(len(L), 'lots', sum(len(l['secteurs']) for l in L), 'secteurs')
P
I=$(mktemp -u /tmp/ferme-idx-XXXX); export GIT_INDEX_FILE=$I; git read-tree --empty; git ls-tree -r $B -- kit | git update-index --index-info
git add -f -- .github/workflows/sol.yml tools/sol tools/ville tools/ferme tools/index_ville.py package.json public/assets/rues public/ville/relief public/ville/reseau.json $(ls public/assets/jeu/reseau.pk public/ville/monuments/emprises.json public/ville/sol/arbres.pk 2>/dev/null)
git ls-files | grep -E '\.(tmp|t|neuf|pyc)$|~$|__pycache__' | xargs -r git rm -q --cached -f
git update-index --add --cacheinfo 100644,$(git hash-object -w $W/commande.json),tools/ferme/commande_sol.json
if [ "$AVEC" = avec ]; then      # ce qui a changé depuis : kit/plus/X est recopié en /home/claude/raw/X par sol_lot.py
  python3 -W ignore - <<'P'
import sys, json; sys.path.insert(0, 'tools/sol'); from plan import _tabliers, EQ; _tabliers(); import ville_entiere as V; json.dump({f'{a}_{b}': V.relief(a, b) for a, b, *_ in json.load(open(EQ + 'src/secteurs.json'))}, open(EQ + 'empreintes.json', 'w'))
P
  (cd /home/claude/raw && ls laser/arbres/*.npz laser/haut/*.npz laser/relief/r_*.npz laser/arbres/especes.json eq_rues/tabliers.pkl eq_rues/empreintes.json) > $W/liste
  sed 's|^|/home/claude/raw/|' $W/liste | git -c core.compression=0 hash-object -w --stdin-paths > $W/sha; paste -d' ' $W/sha $W/liste | sed -E 's|^([0-9a-f]+) (.*)$|100644 \1 0\tkit/plus/\2|' | git update-index --index-info; echo "$(date +%H:%M:%S) relevés de LASER ajoutés : $(wc -l < $W/liste)"
fi
T=$(git write-tree); C=$(git -c user.name=Claude -c user.email=noreply@anthropic.com commit-tree $T -m "sol : $NOM"); rm -f $I; unset GIT_INDEX_FILE
essaie git -c core.compression=0 -c pack.compression=0 -c pack.window=0 push -q origin "$C:refs/heads/sol/$NOM"; echo "$(date +%H:%M:%S) envoyé : sol/$NOM"
