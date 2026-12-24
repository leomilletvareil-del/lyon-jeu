#!/bin/bash
# Scènes d'armes, écrans et essais sans image dans le vrai jeu, sur la ferme : tools/armes/essais/ferme.sh [scenes|films|fin|ecrans|voiture|doigt|boutons|leger|riposte|calculs|tout|vue1,vue2…] [voir]  ->  shots/ferme_armes/ (journaux : journal_N.txt)
cd "$(dirname "$0")/../../.."; Q="${1:-tout}"
LOTS=$(python3 - "$Q" <<'P'
import json,sys
q=sys.argv[1].split('+'); V=json.load(open('tools/armes/essais/vues.json')); E=json.load(open('tools/armes/essais/etapes.json')); D=json.load(open('tools/armes/essais/etapes_doigt.json')); L=[]
noms=[]
for m in q:
    if m in ('scenes','tout'): noms+=list(V)
    elif m in ('ecrans','doigt','calculs','riposte','leger','films','boutons','voiture','fin'): pass
    elif m.startswith('film:'): pass
    else: noms+=m.split(',')
js='Object.assign(window.__VUES, '+json.dumps({k:V[k] for k in noms},ensure_ascii=False)+'); 1'
for i in range(0,len(noms),4): L.append({"vues":",".join(noms[i:i+4]),"js":js,"t":"1280x720","n":2})
if 'films' in q or 'tout' in q:
    for v in ('duel,chute,pompe','voiture,vitrine','riposte,sous_le_feu'): L.append({"page":"lab/armes_film.js","vues":v,"t":"640x360","n":1})
    L.append({"page":"lab/armes_film.js","vues":"vitrine@legere,duel@legere","t":"640x360","n":1,"q":"legere"})
for m in q:
    if m.startswith('film:'): L.append({"page":"lab/armes_film.js","vues":m[5:],"t":"640x360","n":1})
if 'voiture' in q or 'tout' in q: L.append({"fumee":["--q","moyenne"],"etapes":json.load(open('tools/armes/essais/etapes_voiture.json'))})
if 'fin' in q: L.append({"outil":"tools/armes/essais/serie.mjs","args":["cout","combat","jeu","commandes","mur","riposte:3:normal:detail","riposte:3:normal:detail","riposte:3:normal:detail:passif","riposte:3:normal:detail:passif","riposte:3:dur:detail:passif","riposte:3:doux:detail:passif"]})
if 'boutons' in q or 'tout' in q: L.append({"fumee":["--mobile","--q","legere"],"etapes":json.load(open('tools/armes/essais/etapes_boutons.json'))})
if 'leger' in q or 'tout' in q: L.append({"page":"lab/armes_tir.js","vues":"p_flammes_jour,p_flammes_nuit,p_impacts,p_boum,p_feux,p_combat","t":"640x360","n":2,"q":"legere"})
if 'ecrans' in q or 'tout' in q: L.append({"fumee":["--q","moyenne"],"etapes":E})
if 'doigt' in q or 'tout' in q: L.append({"fumee":["--mobile","--iphone","--q","legere"],"etapes":D})
if 'riposte' in q: L.append({"outil":"tools/armes/essais/serie.mjs","args":["riposte:3:normal:detail"]*4+["riposte:3:normal:detail:passif","riposte:3:dur:detail","riposte:3:doux:detail"]})
if 'calculs' in q or 'tout' in q: L.append({"outil":"tools/armes/essais/serie.mjs","args":[]})
print(json.dumps(L[:18],ensure_ascii=False))
P
)
[ -n "$2" ] && { echo "$LOTS" | python3 -c 'import sys,json; [print(json.dumps(l,ensure_ascii=False)[:170]) for l in json.load(sys.stdin)]'; exit 0; }
tools/ferme/images.sh armes shots/ferme_armes "$LOTS"
