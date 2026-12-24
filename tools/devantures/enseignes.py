"""Lire le rez-de-chaussée d'une façade sur sa bande nette (robes.robe) : enseignes, ouvertures, portes, couleurs, puis placer les vrais commerces du registre là où on les voit.
  lire(r, f) -> ajoute à la bande : textes [(u0, u1, y0, y1, texte, confiance)], ouv (part de vitrine, de porte, de mur par colonne de 5 cm)
  unites(r, f, lots) -> lots recalés sur la photo ;  mesure(r, f, lot) -> dv (format BOUTIQUES)"""
import os, sys, math, re, functools
import numpy as np, cv2
from facades import *
import lecteur
import unicodedata
def nu(s): return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9]", " ", unicodedata.normalize("NFD", (s or "").lower().replace("œ", "oe").replace("æ", "ae")).encode("ascii", "ignore").decode())).strip()
sys.path[:0] = [R + '/tools/facades']
VIDES = set('et le la les de du des au aux en sur chez the lyon sarl sas eurl restaurant cafe bar boutique magasin salon maison coiffure agence pharmacie boulangerie patisserie tabac presse institut centre services service'.split())
def segmente(net, ppm, s=28):
    os.environ.setdefault('LYON_CMP', '/home/claude/raw/eq_photo/modeles/cmp3.onnx'); n = lecteur.reseau(os.environ['LYON_CMP']); h, w = net.shape[:2]; H, W = max(64, int(round(h / ppm * s / 32)) * 32), max(64, int(round(w / ppm * s / 32)) * 32); x = cv2.resize(net, (W, H), interpolation=cv2.INTER_AREA); x = ((cv2.cvtColor(x, cv2.COLOR_BGR2RGB).astype(np.float32) / 255 - [.485, .456, .406]) / [.229, .224, .225]).transpose(2, 0, 1)[None].astype(np.float32); A = np.zeros((13, H // 4, W // 4), np.float32); B = np.zeros((1, H // 4, W // 4), np.float32); T = 640
    for x0 in ([0] if W <= T else list(range(0, W - T, 448)) + [W - T]): r = n.run(None, {'x': x[..., x0:x0 + T]})[0][0]; r = np.exp(r - r.max(0)); r /= r.sum(0); p = np.minimum(np.minimum(np.arange(r.shape[2]) + 1, np.arange(r.shape[2])[::-1] + 1), 24)[None, None].astype(np.float32); A[:, :, x0 // 4:x0 // 4 + r.shape[2]] += r * p; B[:, :, x0 // 4:x0 // 4 + r.shape[2]] += p
    return A / B                                                 # (13, H/4, W/4) : 2 mur, 3 fenêtre, 4 porte, 7 balcon, 10 corniche, 11 pilastre, 12 vitrine
def profil_ouv(P, f, y1, ppm, h, l):
    """part de vitrine, de porte, de mur par colonne de 5 cm, entre 50 cm et 2,60 m du sol"""
    kx, ky = P.shape[2] / l, P.shape[1] / h; s = max(f['s']); n = int(f['L'] / .05); us = (np.arange(n) + .5) * .05; cx = np.clip(((us + .4) * ppm * kx).astype(int), 0, P.shape[2] - 1); lig = lambda y: int(np.clip((y1 - y) * ppm * ky, 0, P.shape[1])); a, b = lig(s + 2.6), lig(s + .5); return {k: P[c, a:b].sum(0).mean(0)[cx] if isinstance(c, list) else P[c, a:b].mean(0)[cx] for k, c in dict(vitrine=[12, 3], porte=4, mur=[2, 11], reste=[0, 1, 7, 8, 9, 10]).items()}
def resegmente(r, f):
    """seconde lecture, à deux échelles : les portes d'allée en bois se reconnaissent mieux de près, les vitrines de loin"""
    net, ppm = r['net'], r['ppm']; h, l = net.shape[:2]; A, B = segmente(net, ppm, 21), segmente(net, ppm, 34); A = np.stack([cv2.resize(q, B.shape[:0:-1], interpolation=cv2.INTER_LINEAR) for q in A]); P = .5 * (A + B); lab = cv2.cvtColor(cv2.resize(net, B.shape[:0:-1], interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2LAB).astype(np.float32); a, b = lab[..., 1] - 128, lab[..., 2] - 128
    bois = np.clip((a - 3) / 6, 0, 1) * np.clip((b - 7) / 8, 0, 1) * (b > .75 * a) * np.clip((lab[..., 0] - 28) / 20, 0, 1) * np.clip((165 - lab[..., 0]) / 25, 0, 1); bois = cv2.boxFilter(bois.astype(np.float32), -1, (5, 9)); x = np.clip(bois * 1.2 - .25, 0, 1) * np.clip(P[12] + P[4] + P[3] + P[9], 0, 1); P[4] = np.maximum(P[4], x); P[12] = np.minimum(P[12], 1 - P[4]); P[3] = np.minimum(P[3], 1 - P[4]); r['seg'] = P.argmax(0).astype(np.uint8); r['ouv'] = profil_ouv(P, f, r['y1'], ppm, h, l); return r
def lire(r, f):
    net, ppm, y0, y1 = r['net'], r['ppm'], r['y0'], r['y1']; h, l = net.shape[:2]; P = segmente(net, ppm); r['seg'] = P; s = max(f['s']); r['ouv'] = profil_ouv(P, f, y1, ppm, h, l)
    ya, yb = s + 1.7, min(y1, s + 5.6); z = net[int((y1 - yb) * ppm):int((y1 - ya) * ppm)]; T = []; pas, larg = int(9 * ppm), int(11 * ppm)
    for x in range(0, max(1, l - int(2 * ppm)), pas):
        q = z[:, x:x + larg]
        for t, c, b in lecteur.textes(q, .5):
            u = (b[:, 0] + x) / ppm - .4; y = yb - b[:, 1] / ppm; k = (float(u.min()), float(u.max()), float(y.min()), float(y.max()), t, float(c))
            j = next((i for i, o in enumerate(T) if min(o[1], k[1]) - max(o[0], k[0]) > .5 * min(o[1] - o[0], k[1] - k[0]) and min(o[3], k[3]) - max(o[2], k[2]) > .5 * min(o[3] - o[2], k[3] - k[2])), None)
            if j is None: T.append(k)
            elif len(t) * c > len(T[j][4]) * T[j][5]: T[j] = k
    r['textes'] = sorted(T); return r
def lignes(g, ppm):
    """lignes d'écriture probables d'un bandeau, sans réseau (lettres en relief, écriture liée) -> [(x0, y0, x1, y1)]"""
    z = cv2.GaussianBlur(cv2.cvtColor(g, cv2.COLOR_BGR2GRAY), (0, 0), max(.8, .006 * ppm)).astype(np.float32); e = np.abs(cv2.Sobel(z, cv2.CV_32F, 1, 0)) + .5 * np.abs(cv2.Sobel(z, cv2.CV_32F, 0, 1)); m = (e > max(18., np.percentile(e, 88))).astype(np.uint8); m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((max(3, int(.05 * ppm)), max(5, int(.22 * ppm))), np.uint8)); m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((max(3, int(.05 * ppm)), max(5, int(.18 * ppm))), np.uint8)); n, _, st, _ = cv2.connectedComponentsWithStats(m); L = []
    for x, y, w, h, a in st[1:]:
        if .07 * ppm < h < .75 * ppm and w > 1.6 * h and w > .3 * ppm: L.append((a, x, y, x + w, y + h))
    return [l[1:] for l in sorted(L, reverse=True)[:7]]
def relire(r, f, noms, dens=None, d=0., sc=1.):
    """seconde lecture des enseignes attendues et pas encore lues, sur la photo d'origine en pleine définition (150 px par mètre) -> textes en plus. noms : [(u0, u1, nom)] ; d, sc : recalage déjà appliqué à la bande"""
    import pano
    s = max(f['s']); L = f['L']; T = list(r['textes']); W, Q = 150, 0; ori = lambda u: (u - L / 2) * sc + L / 2 + d; inv = lambda u: (u - d - L / 2) / sc + L / 2
    for u0, u1, nom in noms:
        a, b = max(-.4, ori(u0 - 1.0)), min(L + .4, ori(u1 + 1.0)); m = (a + b) / 2; V = sorted((v for v in r['vues'] if (dens or {}).get(v['id'])), key=lambda v: math.hypot(m - v['uc'], v['w']) * (1 + .5 * (max(q['t'] for q in r['vues']) - v['t'] > 4e7))); best = 0.
        if b - a < .8: continue
        for v in V[:2]:
            if abs(m - v['uc']) > 1.9 * v['w']: continue
            z, n = pano.redresse_hd(v['id'], dens[v['id']], f, v['pose'], a, b, s + 2.0, min(f['v1'], s + 5.0), W)
            if z is None: continue
            Q += 1; N = []; h = z.shape[0]; pos = lambda x0, y0, x1, y1: (inv(a + x0 / W), inv(a + x1 / W), min(f['v1'], s + 5.0) - y1 / W, min(f['v1'], s + 5.0) - y0 / W)
            for t, c, q in lecteur.textes(z, .4): N.append((*pos(q[:, 0].min(), q[:, 1].min(), q[:, 0].max(), q[:, 1].max()), t, float(max(c, .56))))
            v_, i = accord(nom, N)
            if v_ < .7:
                for x0, y0, x1, y1 in lignes(z, W):
                    e = int(.12 * (y1 - y0)) + 2; q = z[max(0, y0 - e):y1 + e, max(0, x0 - e):x1 + e]
                    for q in (q, 255 - q):
                        t, c = lecteur.lit(q)
                        if t and accord(nom, [(0, 0, 0, 0, t, c)])[0] >= .7: N.append((*pos(x0, y0, x1, y1), t, .6)); break
                v_, i = accord(nom, N)
            if v_ >= .7 and v_ > best: best = v_; T += [N[k] for k in i]
            if best > .85: break
    r['textes'] = sorted(T, key=lambda t: t[:4]); return r
def ressemble(a, b):
    """0 à 1 : mêmes lettres dans le même ordre (distance d'édition), un mot peut être coupé"""
    if not a or not b: return 0.
    n, m = len(a), len(b)
    if min(n, m) >= 4 and (a in b or b in a): return .75 + .25 * min(n, m) / max(n, m)
    D = np.arange(m + 1, dtype=float)
    for i in range(1, n + 1):
        p = D.copy(); D[0] = i
        for j in range(1, m + 1): D[j] = min(p[j] + 1, D[j - 1] + 1, p[j - 1] + (a[i - 1] != b[j - 1]))
    return 1 - D[m] / max(n, m)
def dedans(t, n):
    """t (lettres collées) retrouvé dans un morceau de n, à quelques lettres près -> 0 à 1"""
    if len(t) < 4 or not n: return 0.
    p = np.zeros(len(n) + 1)
    for i in range(1, len(t) + 1):
        q = np.empty(len(n) + 1); q[0] = i
        for j in range(1, len(n) + 1): q[j] = min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (t[i - 1] != n[j - 1]))
        p = q
    return float(1 - p.min() / len(t))
METIERS = dict(pharmacy='pharmacie parapharmacie herboristerie', bakery='boulangerie patisserie boulanger', pastry='patisserie boulangerie', post_office='laposte', newsagent='tabac presse loto', tobacco='tabac presse', hairdresser='coiffure coiffeur barbier barber', optician='optique opticien lunettes', laundry='laverie lavomatique pressing', dry_cleaning='pressing nettoyage', butcher='boucherie charcuterie boucher', florist='fleurs fleuriste', hotel='hotel', convenience='alimentation epicerie', supermarket='supermarche', jewelry='bijouterie joaillerie horlogerie bijoux', shoe_repair='cordonnerie', locksmith='serrurerie', tattoo='tattoo tatouage', beauty='esthetique ongles institut beaute', travel_agency='voyages', driving_school='autoecole', books='librairie', wine='caviste vins cave', alcohol='caviste vins cave', cheese='fromagerie cremerie', gold_buyer='achator orargent', chocolate='chocolats chocolatier', theatre='theatre', cinema='cinema', casino='casino', veterinary='veterinaire', funeral_directors='pompesfunebres', seafood='poissonnerie', greengrocer='primeur primeurs fruits')
def mots(t): return [w for w in re.split(r'[^a-z0-9]+', nu(t)) if w]
def accord(nom, T):
    """combien du nom est écrit dans ces textes (0 à 1), et lesquels"""
    N = mots(nom); X = [(w, k) for k, t in enumerate(T) for w in mots(t[4])]
    if not N or not X: return 0., []
    P = [len(w) * (.25 if w in VIDES else 1.) for w in N]; s, qui, mot = 0., [], False
    for w, p in zip(N, P):
        q, k = max((ressemble(w, x) if len(x) > 1 else .8 * (x == w[0] and len(w) > 2), k) for x, k in X)
        if q >= (.74 if len(w) > 4 or q == .8 else .99): s += p * q; qui.append(k); mot |= q != .8 or len(mots(T[k][4])[0]) > 1
    if not mot: s, qui = 0., []                                   # une initiale seule ne prouve rien
    v = s / sum(P); tout = ''.join(N)                             # nom écrit d'un trait, ou coupé autrement
    for k, t in enumerate(T):
        c = ''.join(mots(t[4])); q = ressemble(tout, c) if len(c) >= 3 else float(len(c) == 2 and c == tout)      # H&M, SG
        if q > max(v, .56): v, qui = q, [k]
    if v < .74 and len(tout) >= 5:                                # bout de nom lu (lettres cachées, pliées dans un store, mal lues)
        for k, t in enumerate(T):
            c = ''.join(mots(t[4]))
            if len(c) < 5 or c in VIDES: continue
            q = dedans(c, tout) * min(1., len(c) / max(5., .42 * len(tout))) if len(c) <= len(tout) else dedans(tout, c)
            if q >= .8 and .94 * q > v: v, qui = .94 * q, [k]
    return v, sorted(set(qui))
def metier_lu(cat, T):
    """le métier seul est écrit en grand (« PHARMACIE », « TABAC ») -> rangs des textes"""
    M = METIERS.get((cat or '').split(';')[0], '').split(); return [k for k, t in enumerate(T) if M and t[3] - t[2] > .13 and any(len(c) >= .7 * len(m) and dedans(m, c) >= .8 for c in [''.join(mots(t[4]))] for m in M)]
# ---------- placer les lots
def profils(r, f):
    """par colonne de 5 cm : vitrine, porte, mur (0 à 1 ; .5 = pas vu), force d'une arête verticale continue, couleur moyenne du bas"""
    net, vu, ppm, y1 = r['net'], r['vu'], r['ppm'], r['y1']; s = max(f['s']); l = net.shape[1]; a, b = int((y1 - s - 3.0) * ppm), int((y1 - s - .4) * ppm); g = cv2.cvtColor(net, cv2.COLOR_BGR2LAB).astype(np.float32); z = cv2.GaussianBlur(g[a:b], (0, 0), 1.2); m = vu[a:b]
    E = np.sqrt((cv2.Sobel(z, cv2.CV_32F, 1, 0, ksize=3) ** 2).sum(2)); k = int(.35 * ppm); E = cv2.boxFilter(E * m, -1, (3, k)); E = np.sort(E, 0)[int(.35 * E.shape[0])]     # forte sur les deux tiers de la hauteur
    n = int(f['L'] / .05); x = np.clip((((np.arange(n) + .5) * .05 + .4) * ppm).astype(int), 0, l - 1); e = cv2.dilate(E[None], np.ones((1, max(3, int(.06 * ppm)))))[0][x]; e = np.clip(e / (np.percentile(e, 97) + 1e-3), 0, 1); v = vu[a:b].mean(0)[x] > .45; O = r['ouv']; f_ = lambda q: np.where(v, q, .5); pe = pierre(r, f, g); mu = np.ones(n)
    if pe is not None:                                            # un coffre peint, même lu « mur » par le réseau, n'a pas la couleur de la pierre
        c0, c1 = int((y1 - s - 2.9) * ppm), int((y1 - s - .5) * ppm); M_ = np.median(g[c0:c1], 0)[x]; d_ = M_ - pe; d_[:, 0] = np.where(d_[:, 0] > 0, .15, .42) * d_[:, 0]; mu = np.clip(2. - np.linalg.norm(d_ * (1, 1.1, 1.1), axis=1) / 13., 0, 1)
    return dict(pierre=np.where(v, mu, .5), vit=f_(np.clip(np.maximum(O['vitrine'], (1 - mu) * np.clip(1 - 1.4 * O['porte'], 0, 1) * .9), 0, 1)), por=f_(O['porte']), mur=f_(O['mur']), are=np.where(v, e, 0), vu=v)
def pierre(r, f, g=None):
    """couleur (Lab) du mur de l'immeuble, vue au-dessus des boutiques"""
    g = cv2.cvtColor(r['net'], cv2.COLOR_BGR2LAB).astype(np.float32) if g is None else g; sg = r['seg'] if r['seg'].ndim == 2 else r['seg'].argmax(0).astype(np.uint8); s = cv2.resize(sg, g.shape[1::-1], interpolation=cv2.INTER_NEAREST); y = r['y1'] - (np.arange(g.shape[0]) + .5) / r['ppm']; m = (s == 2) & r['vu'] & (y > max(f['s']) + 3.9)[:, None]; return np.median(g[m], 0) if m.sum() > 1500 else None
def unites(r, f, lots, portes=()):
    """lots dans l'ordre, chacun recalé sur ce que montre la photo -> [(u0, u1)], coût ; un mur libre peut se glisser entre deux lots"""
    q = profils(r, f); n = len(q['vit']); c = lambda x: np.r_[0, np.cumsum(x)] * .05; V, Po, Mu = c(q['vit']), c(q['por']), c(q['mur']); A = np.r_[0, q['are']]; A = np.r_[A, 0][:n + 1]; A[0] = A[n] = .6; ouv = c(np.clip(q['vit'] + .7 * q['por'], 0, 1)); T = r['textes']; g = np.arange(n + 1) * .05; W = g[None] - g[:, None]; INF = 1e6; S = np.zeros(n + 1); S[1:] = INF; H = []
    libre = lambda S: S[:, None] + np.where(W >= 0, .9 * (ouv[None] - ouv[:, None]), INF)      # mur ou vide entre deux lots : aucune vitrine ne doit s'y trouver
    for l in lots:
        X = libre(S); i = X.argmin(0); S1 = X[i, np.arange(n + 1)]; m0, w0 = (l['u0'] + l['u1']) / 2, l['u1'] - l['u0']; mid = (g[None] + g[:, None]) / 2
        if l['t'] in ('porte', 'cochere'):
            sur = next((p for p in portes if abs((p[0] + p[1]) / 2 - m0) < 1.2), None); C = np.where((W > .85) & (W < (4.2 if l['t'] == 'cochere' else 2.6)), 0, INF) + 1.1 * (W - (ouv[None] - ouv[:, None])) + (2.2 * np.abs(mid - (sur[0] + sur[1]) / 2) if sur else .07 * np.abs(mid - m0)) - 1.3 * (Po[None] - Po[:, None])
        else:
            C = np.where(W > 1.4, 0, INF) + .55 * (W - (ouv[None] - ouv[:, None])) + 1.2 * np.maximum(Po[None] - Po[:, None] - 1.0, 0) + .35 * np.log(np.maximum(W, .3) / max(w0, 1.5)) ** 2; t = l.get('_txt')
            if t: C = C + 6 * np.maximum(g[:, None] - t[0] - .15, 0) + 6 * np.maximum(t[1] - .15 - g[None], 0) + .10 * np.abs(mid - (t[0] + t[1]) / 2)
            else: C = C + .22 * np.abs(mid - m0)
        C = C - .7 * (A[:, None] + A[None]); Y = S1[:, None] + C; j = Y.argmin(0); H.append((i, j)); S = Y[j, np.arange(n + 1)]
    X = libre(S)[:, n]; b = int(X.argmin()); tot = float(X[b]); out = []
    for i, j in reversed(H): a = int(j[b]); out.append((round(a * .05, 2), round(b * .05, 2))); b = int(i[a])
    return out[::-1], tot, q
# ---------- mesurer une devanture
def _lab(z): return cv2.cvtColor(np.uint8(z).reshape(-1, 1, 3), cv2.COLOR_BGR2LAB).reshape(-1, 3).astype(np.float32)
def _med(z, m=None): q = z[m] if m is not None else z.reshape(-1, 3); return np.median(q.reshape(-1, 3), 0) if len(q) else None
def _ecart(a, b): return float(np.linalg.norm((_lab(a) - _lab(b))[0] * (.5, 1, 1)))
def bandeau(r, f, a, b, T):
    """l'enseigne : ligne de texte la plus grande, étendue tant que la couleur du fond ne change pas -> {b: [u0, u1, y0, y1], fond, let} ou None"""
    net, ppm, y1 = r['net'], r['ppm'], r['y1']; s = max(f['s']); px = lambda u: int(np.clip((u + .4) * ppm, 0, net.shape[1])); py = lambda y: int(np.clip((y1 - y) * ppm, 0, net.shape[0])); T = [t for t in T if s + 1.9 < (t[2] + t[3]) / 2 < s + 5.3 and t[3] - t[2] > .09]
    if not T: return None
    g = max(T, key=lambda t: (t[3] - t[2]) * (t[1] - t[0]) * t[5]); L = [t for t in T if min(t[3], g[3]) - max(t[2], g[2]) > .4 * min(t[3] - t[2], g[3] - g[2])]; u0, u1, v0, v1 = min(t[0] for t in L), max(t[1] for t in L), min(t[2] for t in L), max(t[3] for t in L); z = net[py(v1):py(v0), px(u0):px(u1)]
    if z.size < 60: return None
    Z = np.float32(z.reshape(-1, 3)); _, lab, C = cv2.kmeans(Z, 2, None, (3, 12, .5), 2, cv2.KMEANS_PP_CENTERS); lab = lab.ravel(); bord = np.zeros(z.shape[:2], bool); e = max(1, int(.04 * z.shape[0])); bord[:e] = bord[-e:] = True; bord[:, :e] = bord[:, -e:] = True; fo = int(np.bincount(lab[bord.ravel()], minlength=2).argmax()); fond, let = _med(Z[lab == fo][None]), _med(Z[lab != fo][None])
    if _ecart(fond, let) < 9: return None
    F_ = _lab(fond)[0]; Q = np.linalg.norm((cv2.cvtColor(net, cv2.COLOR_BGR2LAB).astype(np.float32) - F_) * (.5, 1, 1), axis=2) < 13; h = v1 - v0; ha, ba = v1, v0; xa, xb = px(max(a, u0 - .1)), px(min(b, u1 + .1))
    for y in np.arange(v1, min(v1 + max(.55, .8 * h), y1 - .03), .03):       # vers le haut
        if Q[py(y + .03):py(y) or 1, xa:xb].mean() < .5: break
        ha = y + .03
    for y in np.arange(v0, max(v0 - max(.45, .8 * h), s + 1.8), -.03):
        if Q[py(y):py(y - .03), xa:xb].mean() < .5: break
        ba = y - .03
    ya, yb = py(ha), max(py(ba), py(ha) + 2); g0, g1 = u0, u1; col = cv2.blur(np.float32(Q[ya:yb].mean(0))[None], (max(1, int(.06 * ppm)), 1))[0]
    for u in np.arange(u0, a - .001, -.05):
        if col[min(px(u), len(col) - 1)] < .42: break
        g0 = u
    for u in np.arange(u1, b + .001, .05):
        if col[min(px(u), len(col) - 1)] < .42: break
        g1 = u
    return dict(b=[max(a, min(g0, u0 - .06)), min(b, max(g1, u1 + .06)), min(ba, v0 - .03), max(ha, v1 + .03)], fond=fond, let=let, txt=' '.join(t[4] for t in L), lignes=L)
def horizontales(r, f, a, b):
    """force des arêtes horizontales entre u = a et b, par pas de 2 cm au-dessus du sol -> (hauteurs, force)"""
    net, ppm, y1 = r['net'], r['ppm'], r['y1']; x0, x1 = int((a + .4) * ppm), int((b + .4) * ppm); z = cv2.GaussianBlur(cv2.cvtColor(net[:, x0:x1], cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 1.); E = np.abs(cv2.Sobel(z, cv2.CV_32F, 0, 1)); E = np.sort(E, 1)[:, int(.4 * E.shape[1]):].mean(1); return y1 - (np.arange(len(E)) + .5) / ppm, E
def mesure(r, f, lot, portes=(), voisins=()):
    """vraies mesures du local [u0, u1] -> dv (format de docs/equipes/boutiques.md), avec 'tx' : morceau de la bande nette à garder comme image de l'enseigne"""
    a, b = lot['u0'], lot['u1']; net, vu, ppm, y1 = r['net'], r['vu'], r['ppm'], r['y1']; s0 = float(np.interp((a + b) / 2, [0, f['L']], f['s'])); px = lambda u: int(np.clip((u + .4) * ppm, 0, net.shape[1])); py = lambda y: int(np.clip((y1 - y) * ppm, 0, net.shape[0])); z = net[py(s0 + 3.2):py(s0 + .3), px(a):px(b)]
    if z.size == 0 or vu[py(s0 + 3.2):py(s0 + .3), px(a):px(b)].mean() < .55: return None
    T = [t for t in r['textes'] if a - .25 < (t[0] + t[1]) / 2 < b + .25 and t[1] - t[0] < b - a + .6]; B = bandeau(r, f, a, b, T); dv = {}; haut = B['b'][2] if B else None
    H, E = horizontales(r, f, a + .1, b - .1); k = (H > s0 + 2.0) & (H < (haut + .15 if haut and haut > s0 + 2.1 else s0 + 3.7))
    linteau = float(H[k][E[k].argmax()]) if k.any() else s0 + 2.6; k = (H > s0 + .06) & (H < s0 + 1.05); bas = float(H[k][E[k].argmax()]) if k.any() and E[k].max() > 1.6 * np.median(E) else s0 + .12
    P = []                                                      # portes : seuils relevés par la Ville, confirmés par une ouverture qui descend au sol
    for u, w, y in f['seuils']:
        y = s0 if y is None else y
        if a + .2 < u < b - .2 and .6 < w < 3.4 and not any(abs(u - (p[0] + p[1]) / 2) < .5 for p in portes): P.append([max(a + .05, u - w / 2), min(b - .05, u + w / 2), y, max(linteau, y + 2.0)])
    M = _montants(r, a, b, s0 + .5, linteau - .1); bords = [a + .08] + [m for m in M if a + .35 < m < b - .35] + [b - .08]; G = []
    for u0, u1 in zip(bords[:-1], bords[1:]):
        m = (u0 + u1) / 2
        if any(p[0] - .1 < m < p[1] + .1 for p in P) or u1 - u0 < .3: continue
        c = r['ouv']['vitrine'][int(np.clip(u0 / .05, 0, len(r['ouv']['vitrine']) - 1)):int(u1 / .05) + 1]
        if len(c) and c.mean() < .3: continue
        G.append([u0 + .03, u1 - .03, bas, linteau])
    lab = cv2.cvtColor(net, cv2.COLOR_BGR2LAB); C = [_med(net[py(s0 + 2.6):py(s0 + .5), px(u):px(u + .16)]) for u in (a + .02, b - .18)]; cof = None
    if B: cof = B['fond']; proches = [c for c in C if _ecart(c, B['fond']) < 16]; cof = np.mean([B['fond']] + proches, 0)
    elif _ecart(*C) < 14: cof = np.mean(C, 0)
    if B: dv['bandeau'] = B['b']; dv['fond'] = B['fond']; dv['let'] = B['let']; dv['_txt'] = B['txt']
    if cof is not None: dv['coffre'] = cof
    if M: q = [_med(net[py(linteau - .2):py(bas + .2), px(m - .03):px(m + .03) + 1]) for m in M if a + .3 < m < b - .3]; dv['menuiserie'] = np.median(q, 0) if q else None
    dv['soub'] = _med(net[py(bas):py(s0 + .05), px(a + .1):px(b - .1)]) if bas > s0 + .22 else None; dv['portes'] = P; dv['glaces'] = G; return {k: v for k, v in dv.items() if v is not None}
def _montants(r, a, b, y0, y1_):
    """montants : arêtes verticales continues de la vitrine -> abscisses"""
    net, ppm, y1 = r['net'], r['ppm'], r['y1']; x0, x1 = int((a + .4) * ppm), int((b + .4) * ppm); z = cv2.GaussianBlur(cv2.cvtColor(net[int((y1 - y1_) * ppm):int((y1 - y0) * ppm), x0:x1], cv2.COLOR_BGR2GRAY).astype(np.float32), (0, 0), 1.1)
    if z.shape[0] < 20 or z.shape[1] < 20: return []
    E = np.abs(cv2.Sobel(z, cv2.CV_32F, 1, 0)); E = cv2.blur(E, (3, 9)); e = np.sort(E, 0)[int(.3 * E.shape[0])]; e = cv2.blur(e[None], (max(3, int(.05 * ppm)) | 1, 1))[0]; s = max(np.percentile(e, 80), 2.2 * np.median(e), 3.); out = []
    for i in np.argsort(-e):
        if e[i] < s: break
        u = a + (i + .5) / ppm
        if all(abs(u - o) > .42 for o in out): out.append(u)
    return sorted(out)
