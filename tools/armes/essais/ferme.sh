#!/bin/bash
# Scènes d'armes et écrans dans le vrai jeu, sur la ferme d'images : tools/armes/essais/ferme.sh [scenes|ecrans|tout|vue1,vue2…]  ->  shots/ferme_armes/
cd "$(dirname "$0")/../../.."; Q="${1:-tout}"
LOTS=$(python3 - "$Q" <<'P'
import json,sys
q=sys.argv[1]; V=json.load(open('tools/armes/essais/vues.json')); E=json.load(open('tools/armes/essais/etapes.json')); L=[]
noms=list(V) if q in ('scenes','tout') else [] if q=='ecrans' else q.split(',')
js='Object.assign(window.__VUES, '+json.dumps({k:V[k] for k in noms},ensure_ascii=False)+'); 1'
for i in range(0,len(noms),2): L.append({"vues":",".join(noms[i:i+2]),"js":js,"t":"1280x720","n":2})
if q in ('ecrans','tout'): L.append({"fumee":["--q","moyenne"],"etapes":E})
print(json.dumps(L,ensure_ascii=False))
P
)
[ -n "$2" ] && { echo "$LOTS" | head -c 1500; exit 0; }
tools/ferme/images.sh armes shots/ferme_armes "$LOTS"
