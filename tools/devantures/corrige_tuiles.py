"""Les vrais commerces à leur place : calcule les lots définitifs des rez-de-chaussée à partir des paquets de façades (corrige), et peut les y réécrire sans toucher aux images.
Le jeu lit normalement public/ville/devantures/d_I_J.pk (publie.py) ; ceci ne sert que si un outil a besoin des lots corrigés dans s_I_J.pk :
  python3 tools/devantures/corrige_tuiles.py [I,J …] [--essai] [--force]        (--essai : n'écrit rien)
Les lots d'origine sont gardés dans /home/claude/raw/eq_devantures/lots0/ : relancer donne toujours le même résultat. Marque dans la tuile : dv = version du registre.
Dans un autre outil (export.py), avant d'écrire : from corrige_tuiles import corrige ; corrige(tuiles, I, J)       tuiles = { 't_i_j': [immeubles] ou { im: [immeubles] } }"""
import os, sys, json, glob, gzip, re, time, functools
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rattache import *
from compose import compose, CLES
import tuiles as tu
VERSION = 1
@functools.lru_cache(maxsize=1)
def registre(): D = pickle.load(open(EQ + 'registre.pkl', 'rb')); return {r['id']: r for r in D['commerces']}
def version(): return f"{VERSION}.{int(os.path.getmtime(EQ + 'registre.pkl')) % 10000000}"
@functools.lru_cache(maxsize=6)
def affectation(I, J):
    """{(immeuble, k): [commerces]} du secteur ; calculée à la demande (3 s) quand les immeubles ou le registre ont changé"""
    p = f'{EQ}aff/s_{I}_{J}.json'; src = f'{RAW}ville/s_{I}_{J}.pkl'
    if not (os.path.exists(p) and os.path.getmtime(p) > max(os.path.getmtime(q) for q in (src, EQ + 'registre.pkl', *[os.path.dirname(os.path.abspath(__file__)) + '/' + q for q in ('rattache.py', 'facades.py')]) if os.path.exists(q))):
        x0, z0 = TX0 + I * COTE, TZ0 + J * COTE; S, H = rattache(I, J, [r for r in a_placer(registre().values()) if x0 - 110 < r['x'] < x0 + COTE + 110 and z0 - 110 < r['z'] < z0 + COTE + 110]); os.makedirs(EQ + 'aff', exist_ok=True)
        json.dump(dict(facades={f'{b}/{k}': v for (b, k), v in S.items()}, hors=H), open(p + '.tmp', 'w'), ensure_ascii=False); os.replace(p + '.tmp', p)
    return json.load(open(p))
def retours(im, bilan):
    """vitrines sans nom d'un immeuble : le retour d'angle d'une boutique nommée, sinon une fenêtre (étroite) ou un local sans enseigne connue (inc : ni nom ni métier inventés)"""
    N, S = [], []
    for fa in im['f']:
        for l in (fa.get('rd') or {}).get('lots', []):
            if l['t'] != 'boutique': continue
            u = (l['u0'] + l['u1']) / 2; q = (fa['o'][0] + fa['d'][0] * u, fa['o'][1] + fa['d'][1] * u, fa, l)
            if l.get('nom') and not l.get('ang'): N.append(q)
            elif not l.get('nom') and not l.get('cat'): S.append(q)
    pris = collections.Counter()
    for x, z, fa, l in S:
        C = [(math.hypot(x - q[0], z - q[1]) - (l['u1'] - l['u0'] + q[3]['u1'] - q[3]['u0']) / 2, k) for k, q in enumerate(N) if q[2] is not fa and q[2]['d'][0] * fa['d'][0] + q[2]['d'][1] * fa['d'][1] < .8]; d, k = min(C, default=(99, 0))
        if d < 4 and pris[k] < 2 and l['u1'] - l['u0'] > 1.3: pris[k] += 1; q = N[k][3]; l.update({v: q[v] for v in ('nom', 'cat', 'cuisine', 'ho', 'tab', 'etat', 'conf', 'id') if v in q}, ang=1); bilan['retours d’angle'] += 1
        elif l['u1'] - l['u0'] < 1.75: l['t'] = 'fenetre'; l.pop('pt', None); bilan['fausses vitrines'] += 1
        else: l.update(cat='bureau:inconnu', inc=1, conf=0)
def corrige(T, I, J, lots0=None):
    """réécrit les lots des tuiles en mémoire -> bilan. lots0 : lots d'origine { 'id/k': lots } s'ils ont déjà été corrigés"""
    A = affectation(I, J); X = registre(); F = {(b['id'], f['k']): (f, b) for b in fiche(I, J) for f in b['fa']}; bilan = collections.Counter(); garde, absents = {}, []
    for t in T.values():
        for im in (t['im'] if isinstance(t, dict) else t):
            for k, fa in enumerate(im['f']):
                rd = fa.get('rd'); cle = f"{im['id']}/{k}"
                if not rd:                                      # façade illisible sur la photo : pas de rez-de-chaussée, mais de vrais commerces -> on en fait un
                    if fa['c'] != 0 or not any(q['rang'] < 3 and not q.get('angle') and not q.get('flou') for q in A['facades'].get(cle, [])) or not fa.get('s') or fa['L'] < 1.4 or im.get('mo'): continue
                    haut = max(q[1] for q in fa['p']); y = min(max(fa['s']) + (3.0 if im.get('st') in ('moderne', 'contemporain') else 3.5), haut - .3)
                    if y - max(fa['s']) < 2.4: continue
                    rd = fa['rd'] = dict(y=round(y, 2), lots=[], dev=1, aj=1); bilan['rez-de-chaussée ajoutés'] += 1
                if rd.get('aj'): rd['lots'] = []
                lots = lots0.get(cle, rd['lots']) if lots0 else rd['lots']; garde[cle] = [dict(l) for l in lots]
                f, b = F.get((im['id'], k), (None, None))
                if f is not None and abs(f['L'] - fa['L']) > .3: f = None                       # maquette refaite depuis : on se passe de la fiche
                C = [dict(q, com=X[q['id']]) for q in A['facades'].get(cle, []) if q['id'] in X]
                for q in C: q['u'] = min(q['u'], fa['L'] - .3)
                propres = [{q: v for q, v in l.items() if q not in CLES} for l in lots]
                L2, note = compose(fa['L'], propres, C, f, bool(rd.get('dev')), im.get('st') or '', cle); rd['lots'] = L2; bilan['façades'] += 1; bilan['portes déplacées'] += note['portes']; bilan['vitrines nommées par le registre'] += note['remplis']; absents += [(i, cle) for i in note['absents']]
            retours(im, bilan)
            for fa in im['f']:
                for l in (fa.get('rd') or {}).get('lots', []):
                    if l['t'] == 'boutique': bilan['locaux'] += 1; bilan['nommés' if l.get('nom') else 'vides' if l.get('etat') == 'vide' else 'sans enseigne connue' if l.get('inc') else 'métier seul'] += 1
    return bilan, garde, absents
def un(I, J, essai=False, force=False):
    p = f'{tu.FAC}s_{I}_{J}.pk'; q = f'{EQ}lots0/s_{I}_{J}.json.gz'
    for _ in range(4):
        with tu.verrou(I, J):
            T, idx, corps, m = tu.lit(p); v = version()
            if not essai and not force and all(t.get('dv') == v for t in T.values()): return None
            deja = any(t.get('dv') for t in T.values()); lots0 = json.load(gzip.open(q, 'rt')) if deja and os.path.exists(q) else None; bilan, garde, absents = corrige(T, I, J, lots0)
            if essai: return bilan, T, absents
            for t in T.values(): t['dv'] = v
            if not deja: os.makedirs(EQ + 'lots0', exist_ok=True); z = gzip.open(q + '.tmp', 'wt'); json.dump(garde, z, ensure_ascii=False); z.close(); os.replace(q + '.tmp', q)
            if tu.ecrit(p, T, idx, corps, m): return bilan, T, absents
    raise RuntimeError(f'{p} change sans arrêt')
if __name__ == '__main__':
    a = sys.argv[1:]; S = [tuple(map(int, q.split(','))) for q in a if re.fullmatch(r'-?\d+,-?\d+', q)] or sorted(tuple(map(int, re.match(r'.*s_(-?\d+)_(-?\d+)\.pk$', q).groups())) for q in glob.glob(tu.FAC + 's_*.pk'))
    for I, J in S:
        t = time.time(); r = un(I, J, '--essai' in a, '--force' in a)
        if r: print((I, J), dict(r[0]), len(r[2]), 'sans place', round(time.time() - t, 1), 's', flush=True)
