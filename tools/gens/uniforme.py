"""Uniforme de police inventé : bleu nuit, gilet pare-balles repris d'un autre corps de la même bibliothèque, brassard « POLICE », bandes claires, aucun insigne réel.
gilet(ident, base, R) greffe le gilet et la ceinture (page 2, « raide » : ni cheveux ni transparence) ; teinte(...) et brassard(...) repeignent les textures ; page_harnais(ident) dessine la page 2."""
from commun import *
from scipy.spatial import cKDTree
from PIL import Image, ImageDraw, ImageFont
import habits
SRC = 'police-male-06'; NUIT = (21, 27, 45); BANDE = (150, 156, 163); ORANGE = (214, 86, 24)
ZG = (.275, .105, .735, .765)                                              # le gilet dans la page du corps source (x0, y0, x1, y1)
CG = (.0, .0, .70, 1.0); CC = (.71, .0, .29, .42)                           # sa place, et celle de la ceinture, dans la page 2 (x, y, l, h)

def carte(uv, tri, V, S):
    """Attribut de sommet interpolé dans l'espace des UV -> (S, S, k), masque."""
    im = np.zeros((S, S, V.shape[1]), np.float32); ok = np.zeros((S, S), bool)
    for t in tri:
        q = uv[t] * S - .5; x0, y0 = np.floor(q.min(0)).astype(int) - 1; x1, y1 = np.ceil(q.max(0)).astype(int) + 1; x0, y0 = max(0, x0), max(0, y0); x1, y1 = min(S - 1, x1), min(S - 1, y1)
        if x1 < x0 or y1 < y0: continue
        (ax, ay), (bx, by), (cx, cy) = q; d = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
        if abs(d) < 1e-9: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); u = ((X - ax) * (cy - ay) - (cx - ax) * (Y - ay)) / d; v = ((bx - ax) * (Y - ay) - (X - ax) * (by - ay)) / d; m = (u > -.06) & (v > -.06) & (u + v < 1.06)
        if m.any(): im[Y[m], X[m]] = V[t[0]] + u[m][:, None] * (V[t[1]] - V[t[0]]) + v[m][:, None] * (V[t[2]] - V[t[0]]); ok[Y[m], X[m]] = True
    return im, ok

def tri_gilet():
    """Triangles du gilet dans le corps source : zone des UV, tissu sombre, trous rebouchés par le voisinage."""
    noms, R, pr = lit_brut(SRC); b = [p for p in pr if p['mat'] == 'body'][0]; uv, t = b['uv'], b['tri']; im = np.array(Image.open(BRUT + f'tex/{SRC}_body_c.webp').convert('RGB').resize((1024, 1024))).astype(float).mean(2); S = []
    for w in ((1, 1, 1), (4, 1, 1), (1, 4, 1), (1, 1, 4)): c = (uv[t] * np.array(w)[None, :, None]).sum(1) / sum(w); px = np.clip((c * 1024).astype(int), 0, 1023); S.append(im[px[:, 1], px[:, 0]])
    c = uv[t].mean(1); z = (b['P'][t].mean(1)[:, 1] > .93) & (c[:, 0] > ZG[0]) & (c[:, 0] < ZG[2]) & (c[:, 1] > ZG[1]) & (c[:, 1] < ZG[3]); m = z & (np.median(S, 0) < 78)
    key = np.unique(np.round(b['P'] * 2e3).astype(int), axis=0, return_inverse=True)[1].ravel(); T = key[t]; ar = {}
    for k, f in enumerate(T):
        for i in range(3): ar.setdefault(tuple(sorted((f[i], f[(i + 1) % 3]))), []).append(k)
    vo = [set() for _ in T]
    for l in ar.values():
        for x in l: vo[x].update(y for y in l if y != x)
    for _ in range(4):
        n = np.array([sum(m[y] for y in v) / max(1, len(v)) for v in vo]); m = z & np.where(n > .6, True, np.where(n < .34, False, m))
    return noms, R, b, m, key

def bords(tri, key):
    T = key[tri]; from collections import Counter; C = Counter(tuple(sorted((f[i], f[(i + 1) % 3]))) for f in T for i in range(3)); return {v for e, n in C.items() if n == 1 for v in e}

def poids(noms, b, garde): 
    vers = np.array([OS.index(os_vers(n)) for n in noms]); W = np.zeros((len(b['P']), len(OS)))
    for k in range(4): np.add.at(W, (np.arange(len(W)), vers[b['J'][:, k]]), b['w'][:, k])
    return (W / W.sum(1, keepdims=True))[garde]

def gilet(ident, base, R, ech=(1, 1, 1), marge=.007):
    """Ajoute le gilet au maillage ; la chemise dessous est rentrée ou retirée."""
    noms, R0, b, m, key = tri_gilet(); t = b['tri'][m]; g, inv = np.unique(t, return_inverse=True); t = inv.reshape(-1, 3); W = poids(noms, b, g); P, N = b['P'][g].copy(), b['N'][g].copy(); M = np.zeros((len(OS), 4, 4)); E = np.diag([*ech, 1.])
    if 'female' in ident:                                                  # d'un squelette à l'autre : chaque os emporte sa part, resserrée
        for k, o in enumerate(OS):
            if o in R0 and o in R: D = np.eye(4); D[:3, 3] = R[o][:3, 3]; A = np.eye(4); A[:3, 3] = -R0[o][:3, 3]; M[k] = D @ E @ A
            else: M[k] = np.eye(4)
        H = np.einsum('vk,kij->vij', W, M); P = np.einsum('vij,vj->vi', H[:, :3, :3], P) + H[:, :3, 3]
    co = base['page'] == 0; Pb = base['P']; bo = bords(t, key[g]); bv = np.array([k in bo for k in key[g]]); Q, src = habits.seme(P, t, .009); f = np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]]); f /= np.linalg.norm(f, axis=1, keepdims=True) + 1e-12; s = np.sign((f * N[t].mean(1)).sum(1)); f *= np.where(s == 0, 1, s)[:, None]
    ab = cKDTree(Q); db = cKDTree(P[bv]) if bv.any() else None; idx = np.where(co)[0]; torse = base['P'][idx]; d, q = ab.query(torse, k=6); n = f[src[q]].mean(1); n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9; sg = ((torse - Q[q[:, 0]]) * n).sum(1); tg = np.sqrt(np.maximum(0, d[:, 0] ** 2 - sg ** 2)); bras = np.isin(base['B'][idx, 0], [OS.index(c + ' ' + x) for c in 'LR' for x in ('Forearm', 'Hand')])
    sous = (tg < .012) & (d[:, 0] < .06) & ~bras & ~((torse[:, 1] > R['Neck'][1, 3] - .012) & (torse[:, 2] < R['Neck'][2, 3] + .03))       # derrière la nuque, le col reste dehors
    pointes = (tg < .035) & (d[:, 0] < .09) & (torse[:, 2] > R['Neck'][2, 3] + .05) & (torse[:, 1] < R['Neck'][1, 3] - .035) & (torse[:, 1] > R['Neck'][1, 3] - .16) & (np.abs(torse[:, 0]) > .04) & (np.abs(torse[:, 0]) < .13); sous |= pointes      # pointes du col
    k = np.clip(sg + marge * (1 + pointes), 0, None) * sous; base['P'][idx] = torse - n * k[:, None]; bas_ = torse[:, 1] < R['Spine2'][1, 3] - .02; prof = (db.query(torse)[0] if db else np.ones(len(idx))) > np.where(bas_, .020, .055); cache = np.zeros(len(Pb), bool); cache[idx] = sous & prof
    vu = ~cache[base['tri']].all(1); base['tri'] = base['tri'][vu]; uv = (b['uv'][g] - [ZG[0], ZG[1]]) / [ZG[2] - ZG[0], ZG[3] - ZG[1]] * [CG[2], CG[3]] + [CG[0], CG[1]]
    B, w = habits.haut4(W); print(ident, 'gilet', len(t), 'triangles, chemise retirée', int((~vu).sum()), 'rentrée de', round(float(k.max() * 1000)), 'mm au plus'); return dict(P=P, N=N, uv=uv, tri=t, B=B, W=w, page=2, opt=0)

def ceinture(prims, vers):
    """La ceinture d'origine (pochettes, étui) passe dans la page 2."""
    p = next((p for p in prims if p['mat'] == 'equipment'), None)
    if p is None: return None
    W = np.zeros((len(p['P']), len(OS)))
    for k in range(4): np.add.at(W, (np.arange(len(W)), vers[p['J'][:, k]]), p['w'][:, k])
    B, w = habits.haut4(W / W.sum(1, keepdims=True)); return dict(P=p['P'], N=p['N'], uv=np.clip(p['uv'], 0, 1) * [CC[2], CC[3]] + [CC[0], CC[1]], tri=p['tri'], B=B, W=w, page=2, opt=0)

police = lambda h: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', h)
def mot(t='POLICE', h=200):
    f = police(h); x0, y0, x1, y1 = f.getbbox(t); m = Image.new('L', (x1 - x0 + 8, y1 - y0 + 8), 0); ImageDraw.Draw(m).text((4 - x0, 4 - y0), t, 255, f); return np.array(m).astype(np.float32) / 255
def bilin(m, u, v):
    """valeur de l'image m aux coordonnées 0..1 (0 dehors)"""
    x = (u * m.shape[1]).astype(np.float32) - .5; y = (v * m.shape[0]).astype(np.float32) - .5; return cv2.remap(m, x, y, cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)

def teinte(im, cible=NUIT, depuis='bleu', force=.85, zone=None):
    """Reteint le tissu d'origine en gardant ses plis. im : (S, S, 3) uint8."""
    a = im.astype(np.float32); r, g, b = a[..., 0], a[..., 1], a[..., 2]; m = np.clip((b - r - 8) / 16, 0, 1) if depuis == 'bleu' else np.clip((78 - a.max(2)) / 14, 0, 1) * np.clip((20 - (a.max(2) - a.min(2))) / 6, 0, 1)
    if zone is not None: m = m * zone
    m = cv2.GaussianBlur(cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5))), (0, 0), .8)
    if depuis != 'bleu': m = m * np.clip((118 - a.max(2)) / 30, 0, 1)      # lettres et boucles restent claires
    y = a @ np.float32([.3, .59, .11]) + 2; moy = float((y * m).sum() / max(1, m.sum())); k = np.clip(y / moy, .25, 2.6)[..., None] ** force; return np.clip(a * (1 - m[..., None]) + np.float32(cible) * k * m[..., None], 0, 255).round().astype(np.uint8), m

def brassard(im, uv, tri, P, R, S, cote='L', t0=.40, t1=.72):
    """Brassard orange « POLICE » autour du bras (haut du bras, côté extérieur)."""
    a, b = R[cote + ' UpperArm'][:3, 3], R[cote + ' Forearm'][:3, 3]; ax = b - a; L = np.linalg.norm(ax); ax /= L; C, ok = carte(uv, tri, P, S); q = C - a; t = (q @ ax) / L; h = q - (q @ ax)[..., None] * ax; ext = np.array([1. if cote == 'L' else -1., 0, 0]); ext -= ax * (ext @ ax); ext = ext + np.array([0, .55, 0]) - ax * (np.array([0, .55, 0]) @ ax); ext /= np.linalg.norm(ext); d = np.array([0, 0, -1. if cote == 'L' else 1.]); r = np.linalg.norm(h, axis=2); phi = np.arctan2(h @ d, h @ ext)
    dans = ok & (r < .13); m = np.clip(np.minimum(t - t0, t1 - t) * L / .0015, 0, 1) * dans; o = im.astype(np.float32); y = (o @ np.float32([.3, .59, .11]) + 6); y = np.clip(y / max(1., float(np.median(y[m > .5])) if (m > .5).any() else 1.), .7, 1.25)[..., None]; o = o * (1 - m[..., None]) + np.float32(ORANGE) * y * m[..., None]
    li = np.clip(1 - np.abs(np.minimum(t - t0, t1 - t) * L - .009) / .0032, 0, 1) * m; o = o * (1 - .85 * li[..., None]) + np.float32((225, 228, 230)) * y * .85 * li[..., None]; T = mot(); hh = (t1 - t0) * .44; ra = float(np.median(r[m > .5])) if (m > .5).any() else .06; la = hh * L * T.shape[1] / T.shape[0] / ra; e = bilin(T, phi / la + .5, (t - (t0 + t1) / 2) / hh + .5) * m * (np.abs(phi) < 1.7)
    return np.clip(o * (1 - e[..., None]) + np.float32((22, 26, 44)) * e[..., None], 0, 255).round().astype(np.uint8), int((m > .5).sum())

def page_harnais(ident, S=1024):
    """Page 2 : gilet sombre de la source, bandes claires, « POLICE » d'origine en lettres simples ; ceinture. RGBA opaque."""
    noms, R0, b, m, key = tri_gilet(); a = np.array(Image.open(BRUT + f'tex/{SRC}_body_c.webp').convert('RGB').resize((S, S), Image.LANCZOS)); t = b['tri'][m]; C, ok = carte(b['uv'], t, b['P'], S); o = a.astype(np.float32); y = o.mean(2); yy, xx = np.mgrid[0:S, 0:S] / S; mots = (np.abs(xx - .497) < .052) & ((np.abs(yy - .601) < .024) | (np.abs(yy - .334) < .024)); y = np.where(mots, y, np.minimum(y, 34)); o = np.where(mots[..., None], o, np.minimum(o, 40)); fonce = np.clip((95 - y) / 30, 0, 1)[..., None]; # seul le mot POLICE reste clair o = o * (1 - fonce) + fonce * (o * .42 + np.float32((9, 12, 20)) * (y[..., None] / 26) ** .8 + 2)
    for h, e in ((1.118, .011), (1.300, .0)):
        if e: k = np.clip((e - np.abs(C[..., 1] - h)) / .0018, 0, 1) * ok; o = o * (1 - .9 * k[..., None]) + np.float32(BANDE) * .9 * k[..., None]
    x0, y0, x1, y1 = [int(v * S) for v in ZG]; from textures import deborde
    d = deborde(np.clip(o, 0, 255).astype(np.uint8), ok); z = np.zeros((S, S, 4), np.uint8); z[..., 3] = 255; z[..., :3] = (20, 24, 38); w, h = int(CG[2] * S), int(CG[3] * S); z[:h, :w, :3] = cv2.resize(d[y0:y1, x0:x1], (w, h), interpolation=cv2.INTER_CUBIC)
    f = BRUT + f'tex/{ident}_equipment_c.webp'
    if os.path.exists(f): w, h = int(CC[2] * S), int(CC[3] * S); z[:h, int(CC[0] * S):int(CC[0] * S) + w, :3] = (np.array(Image.open(f).convert('RGB').resize((w, h), Image.LANCZOS)) * .8).astype(np.uint8)
    return z
