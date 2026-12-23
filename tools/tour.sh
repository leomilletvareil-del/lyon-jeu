#!/bin/bash
# Tour permanent : photographie le vrai jeu assemblé en une seule ouverture (la plus coûteuse), pour toutes les équipes. Résultat : shots/tour/<vue>.jpg, planche.jpg, journal.txt.
#   Demander une vue : l'ajouter dans shots/tour/vues.json : { "maboutique_nuit": [x, z, vers x, vers z, à pied (true|false), "ambiance", "caméra"|null, options|null] } ; elle est prise au tour suivant puis retirée au bout de 4 tours.
exec 7>/tmp/lyon-tour; flock -n 7 || { echo "un tour est déjà en route"; exit 0; }
cd /home/claude/lyon-jeu; D=shots/tour; k=0
A="bellecour,republique,jacobins,terreaux,saint_jean,quai_saint_antoine"; B="grande_cote,fourviere,bellecour_nuit,republique_nuit,quai_pluie,accueil"
while :; do
  k=$((k+1)); [ $((k%2)) = 1 ] && V=$A || V=$B
  X=$(python3 - <<'P'
import json; p='shots/tour/vues.json'
try: d=json.load(open(p))
except Exception: d={}
print(','.join(list(d)[:8]))
P
)
  J=$(cat $D/vues.json 2>/dev/null || echo '{}')
  node tools/photo.mjs lab/jeu.js "$V${X:+,$X}" --t 960x540 --n 3 --out $D --js "Object.assign(window.__VUES, $J); 1" > $D/journal.neuf 2>&1 7>&-
  { date '+%H:%M:%S'; cat $D/journal.neuf; } > $D/journal.txt; rm -f $D/journal.neuf
  python3 - <<'P'
import json,os,glob,time
p='shots/tour/vues.json'; c='shots/tour/.compte.json'
try: d=json.load(open(p))
except Exception: d={}
try: n=json.load(open(c))
except Exception: n={}
for k in list(d):
    n[k]=n.get(k,0)+1
    if n[k]>=4: d.pop(k); n.pop(k)
json.dump(d,open(p+'.t','w'),ensure_ascii=False,indent=0); os.replace(p+'.t',p); json.dump(n,open(c,'w'))
import cv2,numpy as np
L=sorted((f for f in glob.glob('shots/tour/*.jpg') if 'planche' not in f and time.time()-os.path.getmtime(f)<5400),key=os.path.getmtime,reverse=True)[:12]; T=[]
for f in L:
    im=cv2.imread(f)
    if im is None: continue
    im=cv2.resize(im,(640,360),interpolation=cv2.INTER_AREA); cv2.putText(im,os.path.basename(f)[:-4]+time.strftime(' %H:%M',time.localtime(os.path.getmtime(f))),(8,20),0,.55,(0,0,0),3); cv2.putText(im,os.path.basename(f)[:-4]+time.strftime(' %H:%M',time.localtime(os.path.getmtime(f))),(8,20),0,.55,(255,255,255),1); T.append(im)
while len(T)%3: T.append(np.zeros((360,640,3),np.uint8))
if T: cv2.imwrite('shots/tour/planche.jpg',np.vstack([np.hstack(T[i:i+3]) for i in range(0,len(T),3)]),[1,82])
P
  sleep 150
done
