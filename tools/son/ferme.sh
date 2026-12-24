#!/bin/bash
# Voix et sons calculés sur les machines gratuites de GitHub.
#   tools/son/ferme.sh envoie <nom> [commande.json]     envoie les outils du son et la commande sur la branche voix/<nom>-<heure> ; écrit ce nom et rend la main
#   tools/son/ferme.sh outils                           publie l'état actuel de tools/son et des répliques : tout lot qui démarre ensuite s'en sert (consignes, voix choisies, réglages)
#   tools/son/ferme.sh etat <nom-heure>                 lots déjà rendus
#   tools/son/ferme.sh recolte <nom-heure> <dossier>    récupère tous les lots rendus (une fois chacun) dans <dossier>/<lot>/
# L'envoi est un commit sans parent, dans un index jetable : rien ne bouge dans notre dépôt.
set -e; cd "$(dirname "$0")/../.."; exec 8>/tmp/lyon-ferme-git; U=$(git remote get-url origin)
essaie() { for e in 1 2 3 4 5 6; do flock 8; "$@" 2>/tmp/ferme-git-$$ && { flock -u 8; return 0; }; flock -u 8; sleep $((e*5)); done; tail -3 /tmp/ferme-git-$$ >&2; return 1; }
case "$1" in
  envoie) N="$2-$(date +%H%M%S)"; [ -n "$3" ] && cp "$3" tools/son/commande.json; python3 -c "import json; json.load(open('tools/son/commande.json'))"
    I=$(mktemp -u /tmp/ferme-idx-XXXX); export GIT_INDEX_FILE=$I; git read-tree --empty; git add -f -- .github/workflows/voix.yml tools/son src/histoire/repliques src/histoire/personnages.js package.json
    git ls-files | grep -E '\.(tmp|pyc)$|~$|__pycache__' | xargs -r git rm -q --cached -f; T=$(git write-tree); C=$(git -c user.name=Claude -c user.email=noreply@anthropic.com commit-tree $T -m "voix : $N"); rm -f $I; unset GIT_INDEX_FILE
    essaie git push -q origin "$C:refs/heads/voix/$N"; echo "$N"; echo "$(date '+%d/%m %H:%M') $N" >> /home/claude/raw/eq_son/envois.txt;;
  outils) I=$(mktemp -u /tmp/ferme-idx-XXXX); export GIT_INDEX_FILE=$I; git read-tree --empty; git add -f -- tools/son src/histoire/repliques src/histoire/personnages.js; git ls-files | grep -E '\.(tmp|pyc)$|~$|__pycache__' | xargs -r git rm -q --cached -f
    T=$(git write-tree); C=$(git -c user.name=Claude -c user.email=noreply@anthropic.com commit-tree $T -m "outils du son $(date '+%d/%m %H:%M')"); rm -f $I; unset GIT_INDEX_FILE; essaie git push -q -f origin "$C:refs/heads/resultats/voix-outils"; echo "outils publiés";;
  etat) git ls-remote --heads "$U" "refs/heads/resultats/voix-$2-*" | sed "s#.*resultats/voix-$2-##" | tr '\n' ' '; echo;;
  recolte) mkdir -p "$3"; for b in $(git ls-remote --heads "$U" "refs/heads/resultats/voix-$2-*" | sed 's#.*refs/heads/##'); do L=${b#resultats/voix-$2-}; [ -d "$3/$L" ] && continue
      essaie git fetch -q --depth 1 origin "+refs/heads/$b:refs/ferme/$b"; mkdir -p "$3/$L"; git archive "refs/ferme/$b" | tar -x -C "$3/$L"; git update-ref -d "refs/ferme/$b"; echo "reçu $L : $(ls "$3/$L" | wc -l) fichiers"; done;;
  *) sed -n 2,7p "$0"; exit 2;;
esac
