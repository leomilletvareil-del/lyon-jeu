"""Remplit le tableau des lieux dans docs/equipes/interieurs.md (entre les deux repères) à partir de public/assets/interieurs/lieux.json.
   python3 tools/interieurs/doc.py"""
import json, os, re
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); D = json.load(open(RAC + '/public/assets/interieurs/lieux.json'))['lieux']; F = RAC + '/docs/equipes/interieurs.md'
import sys; sys.path.insert(0, RAC + '/tools/interieurs'); from lieux import GENRES, PROPRES
T, g0 = [], None
ET = {0: '', -1: 'sous-sol', -2: 'sous terre', 1: '1er étage', 15: '16e et dernier étage'}
for l in D:
    if l['genre'] != g0:
        g0 = l['genre']; T += ['', f"**{GENRES[g0][0]}** (genre `{g0}`). Points : " + ', '.join(f'`{p}`' for p in GENRES[g0][1]) + '.', '', '| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |', '|---|---|---|---|---|']
    ar = f", {l['arr']}" if l.get('arr') else ''; et = ET.get(l['etage'], f"{l['etage']}e étage"); so = ' ; sorties : ' + ', '.join(f"{s['rue']} ({s['x']:.0f}, {s['z']:.0f})" for s in l['sorties']) if l.get('sorties') else ''
    pl = [p for p in l['points'] if p not in GENRES[g0][1] or l['cle'] in PROPRES]
    T.append(f"| `{l['cle']}` | {l['nom']} | {l['adresse']}{ar}{' (' + et + ')' if et else ''}{so} | {l['x']:.0f}, {l['z']:.0f} | {l['desc']}{(' Points de ce lieu : ' if l['cle'] in PROPRES else ' En plus : ') + ', '.join(f'`{p}`' for p in pl) + '.' if pl else ''} |")
s = open(F).read(); s = re.sub(r'(<!-- lieux -->\n).*(<!-- fin lieux -->)', lambda m: m[1] + '\n'.join(T).strip() + '\n' + m[2], s, flags=re.S); open(F, 'w').write(s); print(len(D), 'lieux dans', F)
