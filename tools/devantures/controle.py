"""Les enseignes lues sur les photos tombent-elles là où la carte met les commerces ? Écart le long de la rue, façade par façade puis par rue : un décalage commun à toute une rue trahit un calage sur la fenêtre d'à côté.
  python3 tools/devantures/controle.py I,J …      -> par secteur : enseignes reconnues, écart médian, façades suspectes ; raw/eq_devantures/controle/s_I_J.json"""
import sys, json, pickle, collections, time
from habille import *
from corrige_tuiles import affectation, registre
def releve(I, J):
    X, A, R_ = photos(I, J), affectation(I, J)['facades'], registre(); F = {f"{b['id']}/{f['k']}": f for b in fiche(I, J) for f in b['fa']}; out = []
    for c, q in X.items():
        f = F.get(c)
        if f is None: continue
        T = [t for t in q['textes'] if t[5] > .5 and t[3] - t[2] > .07]
        for o in A.get(c, []):
            n = R_.get(o['id'], {}).get('nom')
            if not n or o['rang'] > 2: continue
            v, k = accord(n, T)
            if v < .74 or len(nu(n)) < 4: continue
            K = [T[i] for i in k]; m = float(np.median([(t[0] + t[1]) / 2 for t in K])); e = m - o['u']; out.append(dict(cle=c, nom=n, e=round(e, 2), x=f['o'][0] + f['d'][0] * m, z=f['o'][1] + f['d'][1] * m, dx=e * f['d'][0], dz=e * f['d'][1], rue=f['rue'], w=q['vues'][0]['w']))
    return out, len(X), sum(bool(q['textes']) for q in X.values())
def suspects(L, rayon=35.):
    """décalage commun des enseignes voisines (vecteur médian dans un rayon de 35 m)"""
    if len(L) < 3: return []
    P = np.array([[l['x'], l['z']] for l in L]); D = np.array([[l['dx'], l['dz']] for l in L]); t = cKDTree(P); S = []
    for i, l in enumerate(L):
        k = t.query_ball_point(P[i], rayon); m = np.median(D[k], 0); s = np.median(np.hypot(*(D[k] - m).T))
        if len(k) >= 3 and np.hypot(*m) > 1.5 and s < .6 * np.hypot(*m): S.append(dict(l, n=len(k), decal=[round(float(v), 2) for v in m]))
    return S
if __name__ == '__main__':
    os.makedirs(EQ + 'controle', exist_ok=True); tot = []
    for q in [a for a in sys.argv[1:] if ',' in a]:
        I, J = map(int, q.split(',')); L, n, nt = releve(I, J); S = suspects(L); e = np.abs([l['e'] for l in L]) if L else np.zeros(1); tot += list(e); print((I, J), n, 'façades photographiées,', nt, 'avec du texte,', len(L), 'enseignes reconnues ; écart à la carte médian', round(float(np.median(e)), 2), 'm, neuf sur dix à moins de', round(float(np.percentile(e, 90)), 1), 'm ;', len(S), 'dans un groupe décalé', collections.Counter(s['rue'] for s in S).most_common(4)); json.dump(dict(enseignes=L, suspects=S), open(f'{EQ}controle/s_{I}_{J}.json', 'w'), ensure_ascii=False)
        if '-v' in sys.argv: [print('   ', l['rue'], l['cle'], l['nom'], l['e']) for l in L]
