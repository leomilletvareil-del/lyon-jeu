"""Une Cuisson -> public/assets/interieurs/<cle>.pk, matières communes dans mat/, et l'entrée du lieu dans reels.json. Lecture : src/interieurs/reel.js"""
import os, json, math, gzip, numpy as np, cv2
from cuisson import *
from paquet import ecrit as ecrit_pk
PUB = RAC + '/public/assets/interieurs/'; os.makedirs(PUB + 'mat', exist_ok=True); COTE = 768
def webp(im, q): return cv2.imencode('.webp', im, [cv2.IMWRITE_WEBP_QUALITY, q])[1].tobytes()
def matiere_jeu(t):
    """couleur, et normale x, y + rugosité, en WebP (partagées entre les lieux)"""
    a, b = f'{PUB}mat/{t}_c.webp', f'{PUB}mat/{t}_n.webp'
    if os.path.exists(a) and os.path.exists(b): return
    r = lambda im: cv2.resize(im, (COTE, COTE), interpolation=cv2.INTER_AREA); c, n, g = acg.carte(t, 'Color'), acg.carte(t, 'NormalGL'), acg.carte(t, 'Roughness'); n = r(n) if n is not None else np.full((COTE, COTE, 3), (255, 128, 128), np.uint8); g = r(g)[..., 0] if g is not None else np.full((COTE, COTE), 150, np.uint8)
    for p, d in ((a, webp(r(c), 76)), (b, webp(np.stack([g, n[..., 1], n[..., 2]], -1), 80))): open(p + '.tmp', 'wb').write(d); os.replace(p + '.tmp', p)
def flux(a):
    """composantes séparées, différences, octets bas puis hauts : se compresse deux fois mieux"""
    a = np.atleast_2d(a.T).T; out = []
    for k in range(a.shape[1]):
        v = a[:, k].astype(np.int64); d = np.diff(v, prepend=0); d = ((d + 32768) & 65535) - 32768 if a.dtype == np.int16 else d
        if a.dtype.itemsize == 1: out.append((d & 255).astype(np.uint8).tobytes())
        elif a.dtype.itemsize == 2: z = ((d << 1) ^ (d >> 63)) & 65535 if a.dtype.kind == 'i' else d & 65535; out += [(z & 255).astype(np.uint8).tobytes(), (z >> 8).astype(np.uint8).tobytes()]
        else: z = (d << 1) ^ (d >> 63); out += [((z >> (8 * j)) & 255).astype(np.uint8).tobytes() for j in range(4)]
    return b''.join(out)
def code_lum(L, ech): return np.clip(np.sqrt(np.maximum(L, 0) * ech / 4) * 255 + .5, 0, 255).astype(np.uint8)
def blocs_de(S, sols, plus=()):
    """meubles qui arrêtent la marche et les balles : boîtes orientées tirées des objets"""
    B = []
    for o in S.objets:
        p = o['props']; a, b = o['a'], o['b']; z0 = max([q[4] for q in sols if q[0] - .1 <= (a[0] + b[0]) / 2 <= q[1] + .1 and q[2] - .1 <= (a[1] + b[1]) / 2 <= q[3] + .1 and q[4] <= a[2] + .3] or [0])
        if p.get('sans') or not p.get('bloc') and (b[2] - z0 < .4 or a[2] - z0 > 1.15 or max(b[0] - a[0], b[1] - a[1]) < .22 or min(b[0] - a[0], b[1] - a[1]) < .02 and b[2] - a[2] < .5 or b[2] - a[2] < .05): continue
        W = o['W']; c, d = o['v']; e = np.linalg.norm(W[:3, :3], axis=0); up = abs(W[2, 2]) / e[2] > .98
        if up: m = W @ np.append((c + d) / 2, 1); h = (d - c) / 2 * e; rot = math.degrees(math.atan2(W[1, 0], W[0, 0])); x, y, l, q = m[0], m[1], h[0], h[1]
        else: x, y, l, q, rot = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (b[0] - a[0]) / 2, (b[1] - a[1]) / 2, 0
        B.append([round(float(v), 3) for v in (x - l, x + l, y - q, y + q, a[2], b[2], rot)] + [p.get('mat') or genre_mat(S, o), p.get('nom', '')])
    return B + [list(b) for b in plus]
def genre_mat(S, o):
    n = (o['me'] + ' ' + o['nom']).lower(); return 'verre' if re.search('verre|glass|vitr', n) else 'metal' if re.search('steel|metal|rack|safe|crate|sink|oven|stove|register', n) else 'tissu' if re.search('sofa|armchair|bed|cushion|rug|curtain|garment', n) else 'bois'
def ecrit(c, plan, centre, boite, ech=1., expo=None, sondes=True, mats_max=14, ouvert=False, mobiles=()):
    """plan : { H, sols, plafonds, murs, blocs?, lampes, points, ambiance, cadrages } ; ech = facteur qui amène la lumière à l'échelle du jeu"""
    S = c.S; dit('écriture', c.cle); vis = np.ones(len(S.P), bool); k = c.tri_sommet(); g = k >= 0; vis[g] = ~c.enterre[c.iv.reshape(-1, 3)[k[g]]].all(1) if hasattr(c, 'enterre') else True; ver = np.array([m['verre'] >= .3 for m in S.mats])[S.M]
    aire = {}; 
    for i, m in enumerate(S.mats):
        if m['tex']: aire[m['tex']] = aire.get(m['tex'], 0) + float(S.A[S.M == i].sum())
    lay = {t: n for n, t in enumerate(sorted(aire, key=lambda t: -aire[t])[:mats_max])}; [matiere_jeu(t) for t in lay]
    # images (tableaux, étiquettes, livres) rassemblées
    ims = sorted({S.mats[i]['img'] for i in np.unique(S.M) if S.mats[i]['img']}); rect, page = {}, None
    if ims:
        L = [(p, cv2.imread(p)) for p in ims]; L = [(p, cv2.resize(i, None, fx=q, fy=q, interpolation=cv2.INTER_AREA) if (q := min(1, 512 / max(i.shape[:2]))) < 1 else i) for p, i in L]; W = 1024 if sum(i.shape[0] * i.shape[1] for _, i in L) < 7e5 else 2048; page = np.zeros((W, W, 3), np.uint8); x = y = lig = 0
        for p, i in sorted(L, key=lambda q: -q[1].shape[0]):
            h, l = i.shape[:2]
            if x + l + 4 > W: x, y, lig = 0, y + lig, 0
            if y + h + 4 > W: print('image en trop', p); continue
            page[y:y + h + 4, x:x + l + 4] = cv2.copyMakeBorder(i, 2, 2, 2, 2, cv2.BORDER_REPLICATE); rect[p] = ((x + 2) / W, (y + 2) / W, l / W, h / W); x += l + 4; lig = max(lig, h + 4)
        page = page[:int(math.ceil((y + lig) / 64) * 64)]; rect = {p: (a, b * W / len(page), l, h * W / len(page)) for p, (a, b, l, h) in rect.items()}
    n = len(S.P); C = np.zeros((n, 3), np.float32); ro = np.zeros(n); me = np.zeros(n); la = np.zeros(n, np.int64); em = np.zeros(n); U = S.U.copy()
    for i, m in enumerate(S.mats):
        q = S.M == i
        if not q.any(): continue
        col = np.array(m['c'], np.float32) * S.T[q]; ro[q] = 255 if m['rt'] else min(254, round(max(.03, m['r']) * 254)); me[q] = round(m['m'] * 255); e = max(m['e'])
        if m['tex'] in lay: la[q] = lay[m['tex']] + 1
        elif m['tex']: col = col * np.array(m['moy']); ro[q] = min(ro[q][0], 254); 
        if m['img'] in rect: a, b, l, h = rect[m['img']]; u = np.clip(U[q], 0, 1); U[q] = np.stack([a + u[..., 0] * l, b + (1 - u[..., 1]) * h], -1); la[q] = 255
        elif m['img']: col = col * moyenne_img(m['img'])
        if e > .01: em[q] = np.clip(round(24 * (math.log2(e) + 3)) + 1, 1, 255); col = np.array(m['e']) / e * (1 if not m['img'] else 1) + 0 * col if not m['img'] else col
        if m['nom'].startswith('dehors'): em[q] = 255; col = np.array(m['c'], np.float32) * max(m['e']) * np.ones((int(q.sum()), 3))
        C[q] = col
    def lot(T):
        if not len(T): return None
        P = S.P[T].reshape(-1, 3); a, b = P.min(0), P.max(0); o = (a + b) / 2; f = float((b - a).max() / 2 / 32000); R3 = lambda x: np.repeat(x[T], 3, 0); X = {'p': np.round((P - o) / f).astype(np.int16)[:, [0, 2, 1]] * np.array([1, 1, -1], np.int16), 'n': np.round(S.N[T].reshape(-1, 3)[:, [0, 2, 1]] * [1, 1, -1] * 127).astype(np.int8)}
        ut = U[T].copy(); im = (la[T] == 255); ce = np.floor(ut.mean(1)); ut[~im] -= ce[~im][:, None]; X['u'] = np.where(np.repeat(im, 3)[:, None], np.round(ut.reshape(-1, 2) * 32000), np.clip(np.round(ut.reshape(-1, 2) * 512), -32767, 32767)).astype(np.int16); X['l'] = np.where(c.uvlm[T].reshape(-1, 2) < 0, 0, np.round(c.uvlm[T].reshape(-1, 2) * 32)).astype(np.uint16); X['t'] = np.concatenate([np.clip(np.sqrt(np.clip(R3(C), 0, 4) / 4) * 255 + .5, 0, 255), R3(ro)[:, None]], 1).astype(np.uint8); X['m'] = np.stack([R3(la), R3(me), R3(em), np.repeat(c.carte[T] >= 0, 3) * 255], 1).astype(np.uint8)
        for g in c.groupes: v = np.zeros((len(T) * 3, 3), np.float32); q = k[T] >= 0; v[np.repeat(q, 3)] = c.lv[g][c.iv.reshape(-1, 3)[k[T][q]]].reshape(-1, 3); X['v_' + g] = code_lum(v, ech)
        M = np.concatenate([q.astype(np.int32) for q in X.values()], 1); _, i, inv = np.unique(M, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); ordre = np.full(len(i), -1, np.int64); prem = np.full(len(i), len(inv), np.int64); np.minimum.at(prem, inv, np.arange(len(inv))); r = np.argsort(prem); ordre[r] = np.arange(len(i)); I = ordre[inv].astype(np.uint32); X = {q: v[i[r]] for q, v in X.items()}; return X, I, [float(v) for v in o], f
    o = np.argsort(S.O + S.M / 4096, kind='stable'); o = o[vis[o]]; lots = {'s': lot(o[~ver[o]]), 'v': lot(o[ver[o]])}; it, meta = {}, dict(v=1, lots={}, groupes=c.groupes, mats=[dict(tex=t) for t in lay], lm=[c.cote, None], centre=[float(v) for v in centre], boite=[float(v) for v in boite], ouvert=bool(ouvert), expo=expo)
    for q, L in lots.items():
        if not L: continue
        X, I, ori, f = L; meta['lots'][q] = dict(n=len(X['p']), i=len(I), o=ori, f=f, champs={a: [v.shape[1], {'int16': 'i2', 'uint16': 'u2', 'int8': 'i1', 'uint8': 'u1'}[v.dtype.name]] for a, v in X.items()}); it[q] = (b''.join([flux(v) for v in X.values()] + [flux(I.astype(np.int32)[:, None])]), 'bin.gz')
    h = int(math.ceil((c.haut_lm + 1) / 4) * 4); meta['lm'][1] = h
    for g in c.groupes: it['lm_' + g] = (webp(code_lum(c.lm[g][:h], ech)[..., ::-1], 88), 'webp')
    if sondes:
        for g in c.groupes:
            if g == 'soleil': continue
            a = c.sonde(centre, g); E = [a]; b = a
            for sg in (2.5, 5, 9, 16): x = np.concatenate([a[:, -64:], a, a[:, :64]], 1); x = cv2.GaussianBlur(x, (0, 0), sg)[:, 64:-64]; E.append(cv2.resize(x, None, fx=.5 ** len(E), fy=.5 ** len(E), interpolation=cv2.INTER_AREA))
            hh = a.shape[0] * 2; P = np.zeros((hh, a.shape[1], 3), np.float32); y = 0
            for e in E: P[y:y + e.shape[0], :e.shape[1]] = e; y += e.shape[0]
            it['sonde_' + g] = (webp(code_lum(P, ech)[..., ::-1], 90), 'webp')
    x0, x1, y0, y1 = min(q[0] for q in plan['sols']), max(q[1] for q in plan['sols']), min(q[2] for q in plan['sols']), max(q[3] for q in plan['sols']); nx, ny = max(2, int(math.ceil(x1 - x0)) + 1), max(2, int(math.ceil(y1 - y0)) + 1); zs = plan['points'].get('dedans', [0, 0, 0])[2] + 1.35; X, Y = np.meshgrid(np.linspace(x0 + .3, x1 - .3, nx), np.linspace(y0 + .3, y1 - .3, ny)); Pa = np.stack([X.ravel(), Y.ravel(), np.full(X.size, zs)], 1); six = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], np.float32); P6, N6 = np.repeat(Pa, 6, 0).astype(np.float32), np.tile(six, (len(Pa), 1)); I6, en = c.recueil(P6, N6, 48); meta['amb'] = dict(x0=round(x0 + .3, 2), x1=round(x1 - .3, 2), y0=round(y0 + .3, 2), y1=round(y1 - .3, 2), nx=nx, ny=ny, g={}); mort = (en.reshape(-1, 6).mean(1) > .3)
    for g in c.groupes:
        B = c.B[g]; e = np.where((I6 >= 0)[..., None], B[np.maximum(I6, 0)], 0).mean(1) + (0 if g == 'soleil' else c.direct(P6, N6, g, 6) * c.gd[g]); e = e.reshape(-1, 6, 3).mean(1) * ech; 
        if mort.any() and (~mort).any(): from scipy.spatial import cKDTree; e[mort] = e[~mort][cKDTree(Pa[~mort]).query(Pa[mort])[1]]
        meta['amb']['g'][g] = [round(float(v), 3) for v in e.ravel()]
    if page is not None: it['images'] = (webp(page, 82), 'webp')
    plan = {**plan, 'blocs': plan.get('blocs') or blocs_de(S, plan['sols'], plan.get('plus', ()))}; plan.pop('plus', None); meta['plan'] = plan; it = {'meta': (meta, 'json.gz'), **it}; f = PUB + c.cle + '.pk'; ecrit_pk(f + '.tmp', it); os.replace(f + '.tmp', f)
    p = PUB + 'reels.json'; J = json.load(open(p)) if os.path.exists(p) else {}; J[c.cle] = dict(plan=plan, pose=plan.get('pose', {})); open(p + '.tmp', 'w').write(json.dumps(J, ensure_ascii=False, separators=(',', ':'))); os.replace(p + '.tmp', p); dit(c.cle, round(os.path.getsize(f) / 1024), 'ko', {q: (L['n'], L['i'] // 3) for q, L in meta['lots'].items()}, {a: round(len(gzip.compress(v[0])) / 1024 if v[1] == 'bin.gz' else len(v[0]) / 1024 if isinstance(v[0], bytes) else 0) for a, v in it.items()})
