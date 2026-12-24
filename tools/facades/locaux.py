"""Locaux du rez-de-chaussée : identifiants stables, verrou d'écriture des paquets, et application du registre des commerces de l'équipe DEVANTURES (nom, métier…), sans toucher aux images.
  python3 tools/facades/locaux.py I,J [I,J …]        applique les corrections aux paquets déjà faits (moins d'une seconde par secteur)
  python3 tools/facades/locaux.py --sol I,J [I,J …]  remet à jour le sol au pied des façades (clé `s`) d'après le relief du moment, sans relire les photos
L'export (export.py) les applique aussi tout seul : un secteur refait garde ses vrais commerces.

Identifiant d'un local : « immeuble / rang de la façade / rang du local », par exemple 69382AK11/0/3 (façade : clé `j`, local : clé `i`, les deux dans le paquet).
Corrections : public/ville/devantures/locaux/l_I_J.json
  { "69382AK11/0": [ { "i": 3, "u": 7.4, "nom": "…", "cat": "bakery", … } ] }
  `u` = milieu du local en mètres le long de la façade, tel que DEVANTURES l'a vu : si les locaux ont été relus depuis et que le rang ne tombe plus à moins de 1,5 m, on prend le local le plus proche de u.
  Toutes les autres clés remplacent celles du local ; une valeur null efface la clé (nom fermé, par exemple). Un local peut changer de type (« t »)."""
import os, sys, json, fcntl, contextlib
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, R + '/tools/ville')
from paquet import lit, ecrit
FAC, REG = R + '/public/ville/facades/', R + '/public/ville/devantures/locaux/'
@contextlib.contextmanager
def verrou(I, J):
    """à prendre par quiconque lit PUIS réécrit s_I_J.pk ou p_I_J.pk (attente courte ; l'écriture reste atomique : fichier .tmp puis os.replace)"""
    with open(f'/tmp/lyon-verrou-pk_{I}_{J}', 'w') as f:
        fcntl.flock(f, fcntl.LOCK_EX)
        try: yield
        finally: fcntl.flock(f, fcntl.LOCK_UN)
def numerote(im):
    """pose les identifiants stables sur les immeubles d'une tuile"""
    for b in im:
        for j, f in enumerate(b['f']):
            f['j'] = j
            for i, l in enumerate((f.get('rd') or {}).get('lots', [])): l['i'] = i
def corrige_locaux(I, J, im, reg=None):
    """applique les corrections du secteur aux immeubles `im` (modifiés sur place) -> nombre de locaux corrigés"""
    if reg is None:
        p = f'{REG}l_{I}_{J}.json'
        if not os.path.exists(p): return 0
        reg = json.load(open(p, encoding='utf-8'))
    n = 0
    for b in im:
        for f in b['f']:
            C = reg.get(f"{b['id']}/{f.get('j')}"); lots = (f.get('rd') or {}).get('lots')
            if not C or not lots: continue
            mil = lambda l: (l['u0'] + l['u1']) / 2
            for c in C:
                l = next((l for l in lots if l.get('i') == c.get('i')), None)
                if c.get('u') is not None and (l is None or abs(mil(l) - c['u']) > 1.5): l = min(lots, key=lambda l: abs(mil(l) - c['u'])); l = l if abs(mil(l) - c['u']) < max(1.5, (l['u1'] - l['u0']) / 2) else None
                if l is None: continue
                for k, v in c.items():
                    if k in ('i', 'u'): continue
                    if v is None: l.pop(k, None)
                    else: l[k] = v
                n += 1
    return n
def applique(I, J):
    with verrou(I, J):
        p = f'{FAC}s_{I}_{J}.pk'; T = {}; d = lit(p); n = 0
        for k, v in d.items():
            if k.startswith('t_'):
                if any('j' not in f for b in v['im'] for f in b['f']): numerote(v['im'])
                n += corrige_locaux(I, J, v['im']); T[k] = (v, 'json.gz')
            else: T[k] = (v, 'webp')
        ecrit(p + '.tmp', T); os.replace(p + '.tmp', p); return n
def resol(I, J, sol=None):
    """sol au pied de chaque façade, relu dans le relief d'aujourd'hui (à 1 m devant le mur) -> (façades changées, plus grand écart)"""
    import numpy as np
    if sol is None: from relief import Sol; sol = Sol()
    with verrou(I, J):
        p = f'{FAC}s_{I}_{J}.pk'; T = {}; d = lit(p); F = [f for k, v in d.items() if k.startswith('t_') for b in v['im'] for f in b['f']]
        if not F: return 0, 0.
        P = np.array([[f['o'][0] + f['d'][0] * u - f['d'][1], f['o'][1] + f['d'][1] * u + f['d'][0]] for f in F for u in (0, f['L'])]); h = sol.h(P[:, 0], P[:, 1]).reshape(-1, 2); n = 0; m = 0.
        for f, (a, b) in zip(F, h):
            if a != a or b != b: continue
            e = max(abs(a - f['s'][0]), abs(b - f['s'][1])); m = max(m, e); n += e > .06; f['s'] = [round(float(a), 2), round(float(b), 2)]
        if n:
            for k, v in d.items(): T[k] = (v, 'json.gz' if k.startswith('t_') else 'webp')
            ecrit(p + '.tmp', T); os.replace(p + '.tmp', p)
        else: os.utime(p)                                      # déjà à jour : la date suffit
        return n, round(m, 2)
if __name__ == '__main__':
    import re
    for s in sys.argv[1:]:
        if re.fullmatch(r'-?\d+,-?\d+', s):
            I, J = map(int, s.split(','))
            if '--sol' in sys.argv: n, m = resol(I, J); print(s, n, 'façades remises au sol, écart le plus grand', m, 'm')
            else: print(s, applique(I, J), 'locaux corrigés')
