"""Retouches des plans revenus de la ferme : passages, points et volumes d'arrêt ajustés à la main, sans recalculer l'image. Appelé par recolte.py. Contrôle : node tools/interieurs/verifie.mjs <clé>"""
import json, os
def bloc(P, x, y, r=.2):
    """le volume d'arrêt centré près de (x, y)"""
    return min((b for b in P['blocs'] if abs((b[0] + b[1]) / 2 - x) < r and abs((b[2] + b[3]) / 2 - y) < r), key=lambda b: abs((b[0] + b[1]) / 2 - x) + abs((b[2] + b[3]) / 2 - y), default=None)
def planque(P):
    e = bloc(P, .87, 5.17)   # l'escalier : on doit pouvoir le monter, et s'y cogner quand on passe dessous
    if e and e[4] > .5: P['blocs'].remove(e); P['blocs'] += [[.52, 1.22, y, y + .3, max(0, (y - 3.42) * .904 - .35), (y - 3.42) * .904 + .1, 0, 'bois', ''] for y in (4.3, 4.6, 4.9)]
    for m in P['murs']:
        if m[1] == 3.7 and m[0] in (.5, 1.24): m[1] = 4.25
    c = bloc(P, .30, 3.02, .1)   # le canapé, puis la table basse : de quoi passer entre les deux et derrière
    if c: c[2], c[3] = 2.70, 3.26
    t = bloc(P, .15, 1.75, .1)
    if t: t[0], t[1], t[2], t[3] = t[0] + .13, t[1] - .13, t[2] + .13, t[3] - .15
    P['points'].update(cuisine=[-1.9, 7.35, 0, 0], canape=[.85, 2.27, 0, 180], fenetre=[1.05, 1.15, 0, 180], coffre=[-.3, 5.35, 0, 90])
def bouchon_mado(P):
    P['points'].update(dedans=[-.65, 1.65, 0, 0], sortie_secours=[2.85, 13.9, 0, 0])   # la première table est juste devant la porte
# hauteur du plancher au-dessus du seuil de l'immeuble. Au 1 rue Bodin, l'aile réelle ne fait que 4 à 5 m de profondeur : ses murs traverseraient la pièce à tout étage. Plancher juste au-dessus du vrai toit (84,9 m)
POSES = {'planque': {'dy': 30.2}}
def retouche(cle, P):
    if cle in ('planque', 'bouchon_mado'): globals()[cle](P)
    return P
# ---------- la maille elle-même : le modèle de table du kit porte trois tasses, dont deux livrées couchées à côté du plateau
FAIENCE, CAFE = (117, 112, 104, 46), (17, 11, 8, 56)
#            ce qu'on ôte : (teintes, boîte x0, x1, y0, y1, z0, z1 du milieu du morceau) ; ce qu'on lève : (hauteur, boîte)
MAILLES = {'planque': dict(ote=[((FAIENCE, CAFE), (-2.2, -2.0, 4.1, 4.3, .8, .95)), ((FAIENCE,), (-1.75, -1.58, 5.88, 5.96, .7, .95))], leve=[(.087, (-2.0, -1.4, 4.85, 5.45, .74, 1.06), (117, 112, 104, 46), (17, 11, 8, 56), (8, 8, 8, 112), (121, 120, 119, 36), (124, 124, 123, 216))]),
    'bouchon_mado': dict(ote=[((FAIENCE, CAFE), (-6, 6, -1, 12, .6, .80))])}
def maille(cle, chemin):
    """retouche le paquet dessiné (indices et sommets), une seule fois : la seconde ne trouve plus rien à ôter"""
    if cle not in MAILLES: return 0
    import sys, numpy as np; sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'ville')); from paquet import ecrit, lit
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    K, brut = lit(chemin), open(chemin, 'rb').read(); n = int.from_bytes(brut[4:8], 'little'); types = {k: v[2] for k, v in json.loads(brut[8:8 + n]).items()}; meta = K['meta']; regle = MAILLES[cle]; bilan = [0, 0]
    if meta.get('retouche'): return 0
    for q, L in meta['lots'].items():
        b, N, o, C = np.frombuffer(K[q], np.uint8), L['n'], 0, {}
        for nom, (k, t) in L['champs'].items():
            v = np.zeros((N, k), np.int64); ou = o
            for c in range(k):
                if t[1] == '2':
                    z = b[o:o + N].astype(np.int64) | b[o + N:o + 2 * N].astype(np.int64) << 8; o += 2 * N; d = (z >> 1) ^ -(z & 1) if t == 'i2' else z; x = np.cumsum(d) & 65535; v[:, c] = (x ^ 32768) - 32768 if t == 'i2' else x
                else: x = np.cumsum(b[o:o + N].astype(np.int64)) & 255; o += N; v[:, c] = (x ^ 128) - 128 if t == 'i1' else x
            C[nom] = (v, t, ou, o)
        I = L['i']; z = sum(b[o + j * I:o + (j + 1) * I].astype(np.int64) << (8 * j) for j in range(4)); T = np.cumsum((z >> 1) ^ -(z & 1)).reshape(-1, 3); assert o + 4 * I == len(b), (o, I, len(b))
        p = C['p'][0]; P = np.stack([p[:, 0] * L['f'] + L['o'][0], -(p[:, 2] * L['f'] - L['o'][1]), p[:, 1] * L['f'] + L['o'][2]], 1); _, u = np.unique(np.round(P * 500).astype(np.int64), axis=0, return_inverse=True); u = u.ravel(); t = u[T]
        m = t.max() + 1; _, lab = connected_components(coo_matrix((np.ones(len(t) * 2), (np.r_[t[:, 0], t[:, 0]], np.r_[t[:, 1], t[:, 2]])), (m, m)), directed=False); g = lab[t[:, 0]]; ng = lab.max() + 1; lo, hi = np.full((ng, 3), 1e9), np.full((ng, 3), -1e9)
        for c in range(3): np.minimum.at(lo, g, P[T[:, c]]); np.maximum.at(hi, g, P[T[:, c]])
        mi = (lo + hi) / 2; coul = C['t'][0][T[:, 0]]; dans = lambda B: np.all([(mi[g, e] >= B[2 * e]) & (mi[g, e] <= B[2 * e + 1]) for e in range(3)], 0); est = lambda ts: np.any([np.all(coul == np.array(x), 1) for x in ts], 0); ote = np.zeros(len(T), bool)
        for ts, B in regle.get('ote', ()): ote |= dans(B) & est(ts)
        for dz, B, *sauf in regle.get('leve', ()):
            k = dans(B) & ~ote & ~est(sauf); s = np.unique(T[k]); C['p'][0][s, 1] += round(dz / L['f']); bilan[1] += int(k.sum())
        T = T[~ote]; bilan[0] += int(ote.sum()); L['i'] = int(T.size); d = np.diff(T.ravel(), prepend=0); z = ((d << 1) ^ (d >> 63)) & 0xffffffff; suite = b''.join(((z >> (8 * j)) & 255).astype(np.uint8).tobytes() for j in range(4)); tete = bytearray(b[:o].tobytes())
        if regle.get('leve'):
            v, _, a, e = C['p']; z = []
            for c in range(v.shape[1]): d = np.diff(v[:, c], prepend=0); d = ((d + 32768) & 65535) - 32768; w = ((d << 1) ^ (d >> 63)) & 65535; z += [(w & 255).astype(np.uint8).tobytes(), (w >> 8).astype(np.uint8).tobytes()]
            z = b''.join(z); assert len(z) == e - a; tete[a:e] = z
        K[q] = bytes(tete) + suite
    meta['retouche'] = 1; ecrit(chemin + '.tmp', {k: (v, types[k]) for k, v in K.items()}); os.replace(chemin + '.tmp', chemin); return bilan
