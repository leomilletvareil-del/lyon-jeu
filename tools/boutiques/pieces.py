"""Range les intérieurs rendus dans public/assets/boutiques/interieurs.pk (couleur WebP + profondeur grise à part).
   python3 tools/boutiques/pieces.py"""
import os, sys, json, cv2, numpy as np
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, RAC + '/tools/ville'); from paquet import ecrit
S = '/home/claude/raw/eq_boutiques/interieurs/'
ORDRE = 'boulangerie boucherie fromager fleuriste librairie mode_femme mode_homme mode_vive chaussures_ opticien bijoutier pharmacie coiffeur cafe bouchon restaurant pizzeria asiatique rapide bar banque agence_immo bureau superette primeur tabac antiquaire galerie deco caviste chocolatier cosmetique vide_ allee hotel musique jouets atelier_'.split()
if __name__ == '__main__':
    o, noms = {}, []; q = int(sys.argv[1]) if len(sys.argv) > 1 else 74
    for n in ORDRE:
        p = next((S + n + e + '.png' for e in ('', '_b') if os.path.exists(S + n + e + '.png')), None)
        if not p: print('manque', n); continue
        a = cv2.imread(p, -1); a = a if a.shape[1] == 1280 else cv2.resize(a, (1280, 820), interpolation=cv2.INTER_LINEAR); noms.append(n); o[n + '.c'] = (cv2.imencode('.webp', a[..., :3], [cv2.IMWRITE_WEBP_QUALITY, q])[1].tobytes(), 'webp'); d = a[..., 3]; o[n + '.p'] = (cv2.imencode('.webp', cv2.merge([d, d, d]), [cv2.IMWRITE_WEBP_QUALITY, 92])[1].tobytes(), 'webp')
    f = RAC + '/public/assets/boutiques/interieurs.pk'; ecrit(f, dict(meta=(dict(noms=noms, l=1280, h=820, panneaux=[json.load(open(S + n + '.json')) if os.path.exists(S + n + '.json') else [] for n in noms]), 'json'), **o)); c = sum(len(v[0]) for k, v in o.items() if k.endswith('.c')); print(len(noms), 'pièces', c // 1000, 'ko couleur', os.path.getsize(f) // 1000, 'ko')
