"""Assemble les paquets du jeu à partir des immeubles traités (traite.py) : s_I_J.pk (descriptions + images lointaines) et p_I_J.pk (images proches).
  tools/verrou.sh python3 tools/facades/export.py I,J [I,J …] [--provisoire]     (--provisoire : exporte même si le secteur n'est pas fini)"""
import sys
from synthese import *
from paquet import ecrit; from atlas import range_
from couleurs import releve, etalon, recale, de_la_rue, teinte_voisine
from locaux import verrou, numerote, corrige_locaux
from PIL import Image; import io
from shapely.geometry import Polygon as Poly
SORTIE = R + '/public/ville/facades/'; QLO, QPX = 32, 60          # qualités WebP (méthode 6) choisies à l'œil
RED = dict(rue=.95, cour=.88, pignon=.72, toit=.91)               # réduction des images lointaines à l'export (stockées à 4 / 2,5 / 2,5 / 3,3 px par mètre)
def webp(im, q): b = io.BytesIO(); Image.fromarray(im[..., ::-1]).save(b, 'WEBP', quality=q, method=6); return b.getvalue()
def mini(im, k): return im if k >= 1 or min(im.shape[:2]) < 6 else cv2.resize(im, (max(2, round(im.shape[1] * k)), max(2, round(im.shape[0] * k))), interpolation=cv2.INTER_AREA)
def net8(z): return np.clip(z, 0, 255).astype(np.uint8)
def pas(v, p): return round(round(v / p) * p, 2)
def allege(o):
    """arrondis sans effet visible : ouvertures à 5 cm près au plus fin de la photo, contours des pignons (bas caché dans le toit voisin) simplifiés"""
    for x in o['f']:
        x['s'] = [round(v, 2 if x['c'] == 0 else 1) for v in x['s']]; x['d'] = [round(v, 4) for v in x['d']]
        for q in x['ou']:
            q[1:5] = [pas(q[1], .05), pas(q[2], .05), pas(q[3], .05), pas(q[4], .05)]; op = q[5]
            if op.get('cv'): op['cv'] = [int(round(c / 8) * 8) for c in op['cv']]
            for k in ('v', 'vf', 'b', 'e', 'a'): op[k] = (pas(op[k], .1) if k in ('vf', 'a') and op[k] else op[k]) or 0
        for l in x['li']: l[1:6] = [pas(l[1], .05), round(l[2], 1), round(l[3], 1), l[4], round(l[5], 2)]
        if x['c'] == 2 and len(x['p']) > 6:
            P = Poly(x['p'])
            if P.is_valid:
                S = P.simplify(.22); c = list(S.exterior.coords)[:-1]
                if S.geom_type == 'Polygon' and len(c) > 2:
                    haut = lambda u: max((max(a[1], b[1]) if abs(a[0] - b[0]) < 1e-6 else a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0])) for a, b in zip(c, c[1:] + c[:1]) if min(a[0], b[0]) - 1e-6 <= u <= max(a[0], b[0]) + 1e-6)
                    x['p'] = [[r2(u), r2(v - (.25 if v < haut(u) - .3 else 0))] for u, v in c]
    for t in o['t']:
        t['p'] = [[pas(v, .05) for v in p] for p in t['p']]
        if t['lo']: t['lo'][1] = [[round(a), round(c)] for a, c in t['lo'][1]]
    for c in o.get('ch', []) + o.get('lu', []) + o.get('ed', []): c[:] = [round(c[0], 1), round(c[1], 1), round(c[2], 2), round(c[3], 2), round(c[4], 1), round(c[5], 1), round(c[6], 1), round(c[7], 1)]
    return o
def pages(L, W, H, pre, q):
    """L = [(poser(k, x, y, w, h), image)] -> {nom: (webp, type)}"""
    L = [(p, g if g.shape[1] <= W - 4 and g.shape[0] <= H - 4 else cv2.resize(g, (min(W - 4, g.shape[1]), min(H - 4, g.shape[0])), interpolation=cv2.INTER_AREA)) for p, g in L]
    pos, hs = range_([(g.shape[1], g.shape[0]) for _, g in L], W, H); P = [np.zeros((h, W, 3), np.uint8) for h in hs]
    for (poser, g), (n, x, y) in zip(L, pos):
        h, w = g.shape[:2]; P[n][y - 2:y + h + 2, x - 2:x + w + 2] = cv2.copyMakeBorder(g, 2, 2, 2, 2, cv2.BORDER_REPLICATE); poser(n, x, y, w, h)
    out = {}
    for n, p in enumerate(P):
        vide = np.ones(p.shape[:2], np.uint8)                 # le vide entre images prend une couleur voisine : moins d'octets, pas de liseré noir
        for (_, g), (k, x, y) in zip(L, pos):
            if k == n: vide[y - 2:y + g.shape[0] + 2, x - 2:x + g.shape[1] + 2] = 0
        if vide.any(): p[vide > 0] = np.median(p[vide == 0][::97], 0)
        out[f'{pre}_{n}'] = (webp(p, q), 'webp')
    return out
def poids(p, d): t = p + '.tmp'; ecrit(t, d); os.replace(t, p); return os.path.getsize(p) / 1e6
MOD = EQ + 'modeles_facades.pkl'                                    # une réserve de façades exemplaires, variée, pour composer celles qu'on ne voit pas
def modeles(sauf=()):
    try: return [t for t in pickle.load(open(MOD, 'rb')) if t[0]['id'] not in sauf and exemplaire(t[1], t[2])]
    except Exception: return []
def garde_modeles(D, par=26):
    """ajoute les meilleures façades du secteur à la réserve : au plus `par` par style et par tranche de hauteur"""
    L = modeles({t[0]['id'] for t in D}) + [({k: b[k] for k in ('id', 'c', 'style', 'an')}, {k: f[k] for k in ('cl', 'L', 'v0', 'v1', 'sol', 'poly', 'o', 'd', 'n')} | {'rue': f.get('rue')}, {k: r[k] for k in ('e', 'lo', 'px', 'T', 'vu', 'Ly', 'Lx', 'rd', 'bas', 'etat', '_ex', 'v') if k in r}) for b, f, r in D]
    G = {}
    for t in L: G.setdefault((t[0]['style'], int((t[1]['v1'] - t[1]['v0']) // 6)), []).append(t)
    L = [t for g in G.values() for t in sorted(g, key=lambda t: -t[2]['vu'] - .6 * al(t[0]['id']))[:par]]; pickle.dump(L, open(MOD + '.tmp', 'wb'), protocol=4); os.replace(MOD + '.tmp', MOD)
def teintes_ville(I, J, Bs, tuiles):
    """vraies couleurs de chaque immeuble, pour l'horizon (équipe FAÇADES-3D) : teintes_ville.pkl = { id: { te, tt, m, st, niv } }"""
    A = {b['id']: b for b in Bs}; D = {}
    for v in tuiles.values():
        for o in v:
            m = {}
            for t in o['t']: m[t['m']] = m.get(t['m'], 0) + abs(cv2.contourArea(np.float32([[p[0], p[2]] for p in t['p']]))) if len(t['p']) > 2 else m.get(t['m'], 0)
            D[o['id']] = dict(te=o['te'], tt=o['tt'], m=max(m, key=m.get) if m else 'tuile_canal', st=o['st'], niv=o['niv'])
    p = EQ + 'teintes_ville.pkl'; T = pickle.load(open(p, 'rb')) if os.path.exists(p) else {}; T.update(D); pickle.dump(T, open(p + '.tmp', 'wb'), protocol=4); os.replace(p + '.tmp', p)
def exporte(I, J, prov=False):
    dos = f'{F_}s_{I}_{J}/'; S = secteur(I, J, False); Bs = [b for T in S.values() for b in T]; R_ = {}
    for b in Bs:
        p = f"{dos}{b['id']}.pkl"
        if os.path.exists(p): R_[b['id']] = pickle.load(open(p, 'rb'))
    if len(R_) < len(Bs) and not prov: print(I, J, 'incomplet', len(R_), '/', len(Bs)); return False
    Bs = [b for b in Bs if b['id'] in R_]; mon = {}
    m = R + '/public/ville/monuments/emprises.json'
    if os.path.exists(m): mon = {i: x['cle'] for x in json.load(open(m)) for i in x.get('ids_batiments', [])}
    p = f'{RAW}laser/toits/{I}_{J}.json'; Lz = json.load(open(p)) if os.path.exists(p) else {}; D = donneurs(R_, Bs); p = f'{EQ}rue/{I}_{J}.pkl'; Dr = pickle.load(open(p, 'rb')) if os.path.exists(p) else {}; releve(I, J, Bs, R_); Et = etalon(I, J)
    if not prov: garde_modeles(D)
    if len(D) < 40: D += modeles({t[0]['id'] for t in D})                 # secteur pauvre : façades modèles gardées des autres quartiers
    bilan = {}; lo, px, tuiles = [], [], {}; loin = 1.
    def pose(e, cle): return lambda n, x, y, w, h: e.__setitem__(cle, [n, x, y, w, h])
    def pose_toit(e, uv, w0, h0): return lambda n, x, y, w, h: e.__setitem__('lo', [n, [[round(a * w / w0 + x, 1), round(c * h / h0 + y, 1)] for a, c in uv]])
    for (i, j), T in S.items():
        im = []
        for b in T:
            if b['id'] not in R_: continue
            Q = R_[b['id']]; Cb, Mr = de_la_rue(b, Q['F'], recale(b, Q['F'], Et), Dr); Ts = teinte_sure(b, Q['F'], Cb); Tf = [Mr.get(k, t) for k, t in enumerate(harmonise(b, Q['F'], Cb))]; Ts = Ts if Ts is not None or not Mr else next(iter(Mr.values())); laser = b['id'].startswith('N')
            if laser and Ts is None: Ts = teinte_neuve(b) if b.get('neuf') else teinte_voisine(b); Tf = [Ts if t is None else t for t in Tf]      # une seule couleur pour tout l'immeuble
            plat = laser and not (not b.get('neuf') and b['h'] < 12 and b['emprise'].area < 260)      # volumes du laser : toits plats ; seules les petites maisons des communes voisines gardent des tuiles
            o = dict(id=b['id'], adr=b['adr'], an=b['an'], niv=b['niv'], st=b['style'], us=b['usage'], vo=b['volets'], y0=r2(b['y0']), h=r2(b['h']), te=[205, 190, 165], tt=Q['tt'], f=[], t=[])
            if b['id'] in mon: o['mo'] = mon[b['id']]
            for f, r, tf in zip(b['facades'], Q['F'], Tf):
                H = f['v1'] - f['v0']; A = f['L'] * H
                if r['etat'] == 'illisible':
                    if f['cl'] != 'pignon' and H > 3.2 and f['L'] > 1.6 and A > (8 if f['cl'] == 'rue' else 25):
                        d = choisit(b, f, D)
                        if d: r = compose(b, f, r, d, tf if tf is not None or not b.get('neuf') else teinte_neuve(b))
                        if d and b.get('neuf'): verriere(b, f, r)
                    if r['lo'] is None and A > 3:             # aplat de la couleur de l'immeuble
                        t = tf if tf is not None else np.array([165, 190, 205.]); w, h = max(2, min(8, int(f['L'] * 2))), max(2, min(8, int(H * 2))); r['aplat'] = np.broadcast_to(np.uint8(np.clip(t, 0, 255)), (h, w, 3)).copy(); r['T'] = t
                bilan[f['cl'], r['etat']] = bilan.get((f['cl'], r['etat']), 0) + A
                e = r['e']; o['f'].append(e)
                teint = (lambda z: reteinte(z, r['T'], tf)) if r['T'] is not None and tf is not None and r['etat'] in ('bon', 'partiel', 'mur') and np.abs(np.float32(tf) - r['T']).max() > 1.5 else (lambda z: z)
                tm = (e.get('rd') or {}).get('tm')
                if tm and r['T'] is not None and tf is not None: L_ = lambda t: np.power(np.maximum(np.float32(t), 2) / 255, 2.2); e['rd']['tm'] = [int(round(v)) for v in 255 * np.power(np.clip(L_(tm) * L_(tf)[::-1] / L_(r['T'])[::-1], 0, 1), 1 / 2.2)]
                if r['lo']: lo.append((pose(e, 'lo'), mini(net8(teint(dec(r['lo']))), RED[f['cl']] * loin)))
                elif 'aplat' in r: lo.append((pose(e, 'lo'), r['aplat']))
                if r['px']: px.append((pose(e, 'px'), net8(teint(dec(r.get('pxh') or r['px'])))))
            if plat: o['tt'] = [int(v * (.9 + .2 * al(b['id'] + 'toit'))) for v in (142, 140, 136)]; Q['T'] = [dict(q, m='toit_bitume') for q in Q['T']] if Q['T'] else None
            if Ts is not None: o['te'] = [int(v) for v in Ts[::-1]]
            for t, q in zip(b['toits'], Q['T'] or [dict(m='toit_bitume' if plat else 'tuile_canal', lo=None)] * len(b['toits'])):
                e = dict(p=[[r2(v) for v in p] for p in t['r']], tr=[[[r2(v) for v in p] for p in z] for z in t['trous']], m=q['m'], lo=None); o['t'].append(e)
                if q['lo']: g = dec(q['lo']); lo.append((pose_toit(e, q['uv'], g.shape[1], g.shape[0]), mini(g, RED['toit'] * loin)))
            z = Lz.get(b['id'], {}); ch = z.get('ch') if z.get('vu', 0) > .5 else Q.get('ch')      # souches, lucarnes et édicules mesurés au laser (équipe LASER) ; à défaut, souches devinées d'après leur ombre
            for k, v in (('ch', ch), ('lu', z.get('lu')), ('ed', z.get('ed'))):
                if v: o[k] = [list(q) for q in v]
            im.append(o)
        tuiles[f't_{i}_{j}'] = im
    if not os.environ.get('FERME'): teintes_ville(I, J, [b for T in S.values() for b in T], tuiles)      # sur la ferme : relevées à la récolte
    il = pages(lo, 2048, 2048, 'lo', QLO); ip = pages(px, 2048, 2048, 'px', QPX); os.makedirs(SORTIE, exist_ok=True)
    for v in tuiles.values():
        for o in v: allege(o)
    nc = 0
    for v in tuiles.values(): numerote(v); nc += corrige_locaux(I, J, v)          # identifiants stables, puis vrais commerces du registre (équipe DEVANTURES)
    with verrou(I, J):
        b_ = poids(f'{SORTIE}p_{I}_{J}.pk', ip); a_ = poids(f'{SORTIE}s_{I}_{J}.pk', {**{k: (dict(v=1, co=1, im=v), 'json.gz') for k, v in tuiles.items()}, **il})
    tot = sum(v for (c, _), v in bilan.items() if c == 'rue') or 1
    print((I, J), len(R_), 'immeubles', len(il), 'pages loin', len(ip), 'pages proches', round(a_, 2), round(b_, 2), 'Mo', 'rue :', {e: f'{v / tot:.0%}' for (c, e), v in sorted(bilan.items()) if c == 'rue'}, flush=True); return True
if __name__ == '__main__':
    ok = [exporte(*map(int, s.split(',')), '--provisoire' in sys.argv) for s in sys.argv[1:] if ',' in s]; sys.exit(0 if all(ok) else 1)
