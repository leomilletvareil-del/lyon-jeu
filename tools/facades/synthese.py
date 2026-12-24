"""Façades illisibles (cachées, prises de biais) : composées à partir d'une vraie façade voisine du même style, recolorées."""
from traite import *

def donneurs(F_sect, B):
    """[(immeuble, façade, résultat)] des façades exemplaires d'un secteur"""
    return [(b, f, r) for b in B for f, r in zip(b['facades'], F_sect[b['id']]['F']) if r.get('don') and exemplaire(f, r)]
def exemplaire(f, r):
    """bonne façade modèle : une fenêtre par case de sa grille et aucune en dehors (l'image et les ouvertures copiées se superposent), vitres franchement plus sombres que le mur, mur sans marbrures"""
    if '_ex' in r: return r['_ex']
    Ly, Lx, v1 = r['Ly'], r['Lx'], f['v1']; ou = r['e']['ou']; ok = False
    if ou and len(Ly) > 1 and len(Lx) > 1 and not r['e'].get('mr') and r['lo']:
        case = {(i, j) for o in ou for i, a in enumerate(Ly) if abs(sum(a) / 2 - (v1 - o[2] - o[4] / 2)) < .7 for j, c in enumerate(Lx) if abs(sum(c) / 2 - o[1] - o[3] / 2) < .7}
        dedans = sum(any(abs(sum(a) / 2 - (v1 - o[2] - o[4] / 2)) < .7 for a in Ly) and any(abs(sum(c) / 2 - o[1] - o[3] / 2) < .7 for c in Lx) for o in ou)
        if dedans >= .9 * len(ou) and len(case) >= .85 * len(Ly) * len(Lx):
            g = dec(r['lo']).max(2).astype(np.float32); ky, kx = g.shape[0] / (v1 - f['v0']), g.shape[1] / f['L']; q = [g[int((v1 - o[2] - o[4] * .8) * ky):int((v1 - o[2] - o[4] * .2) * ky) + 1, int((o[1] + .25 * o[3]) * kx):int((o[1] + .75 * o[3]) * kx) + 1] for o in ou]; q = [float(z.mean()) for z in q if z.size]
            w = float(max(r['T'])); ok = bool(q) and np.median(q) < .72 * w
            if ok and r['px']:                                 # mur uni, et comble gris de moins d'un quart de la hauteur
                m = dec(r['px']).astype(np.float32); m = m[:max(2, int(len(m) * .7))]; l = np.median(m, 1); c = l / np.maximum(l.max(1, keepdims=True), 1); d = np.abs(c - np.float32(r['T']) / w).max(1) > .07
                ok = bool(d.mean() < .3 and m[~d].max(2).std() < .085 * w) if (~d).any() else False
    r['_ex'] = ok; return ok
def carte1(ancres_c, ancres_s, n):
    return np.interp(np.arange(n) + .5, ancres_c, ancres_s).astype(np.float32) - .5
def reperes(L, a, z, n, garde=1.0):
    """n bandes régulières dans [a, z] à partir des bandes modèles L (mêmes largeurs) : -> [(début, fin, indice du modèle)]"""
    m = len(L); idx = [0] if n == 1 else [0] + [1 + (k % max(1, m - 2)) if m > 2 else k % m for k in range(n - 2)] + [m - 1]
    return idx
def compose(b, f, r, don, teinte=None):
    """remplit r (résultat de facade()) d'après le donneur"""
    bd, fd, rd_ = don; e = base(f, b); s = f['sol'] or (f['v0'], f['v0']); L, v0, v1 = f['L'], f['v0'], f['v1']; bas = max(f['v0'], min(max(s), f['v0'] + 6)); auf = f['v0'] - max(s) < 1.5
    # hauteurs depuis le haut du mur ; u depuis la gauche
    Ly, Lx, Hd = rd_['Ly'], rd_['Lx'], fd['v1'] - (rd_['rd'] if rd_['rd'] is not None else fd['v0']); hrd = (rd_['rd'] - rd_['bas']) if rd_['rd'] is not None else 3.6
    rue = f['cl'] == 'rue'; yrd = min(v1, bas + min(hrd, max(2.6, (v1 - bas) * .4 if v1 - bas < 8 else hrd))) if auf else None
    H = v1 - (yrd if yrd is not None else v0); py = np.median(np.diff([(p[0] + p[1]) / 2 for p in Ly])); px_ = np.median(np.diff([(p[0] + p[1]) / 2 for p in Lx])); hf, lf = np.median([p[1] - p[0] for p in Ly]), np.median([p[1] - p[0] for p in Lx])
    haut = Ly[0][0]; bas_d = max(.3, Hd - Ly[-1][1]); g0, d0 = Lx[0][0], max(.3, fd['L'] - Lx[-1][1])
    ny = max(0, int(round((H - haut - bas_d - hf) / py)) + 1) if H > 2.2 else 0
    nx = max(1, int(round((L - .6 * (g0 + d0) - lf) / px_)) + 1) if L > lf + .7 else 0
    def place(n, D, a, m, modele):                            # n ouvertures réparties, marges conservées
        if n == 0: return []
        idx = [0] if n == 1 else [0] + [1 + (k % max(1, len(modele) - 2)) if len(modele) > 2 else k % len(modele) for k in range(n - 2)] + [len(modele) - 1]
        lg = [modele[i][1] - modele[i][0] for i in idx]; t = sum(lg); lib = D - t; k = min(1, lib / max(1e-3, a + m + (n - 1) * .4))
        if n == 1: x = max(.2, min(a, lib - .2)) if len(modele) > 1 and lib > a + .3 and a < lib / 2 else lib / 2; return [(x, x + lg[0], idx[0])]
        a_, m_ = a * min(1, k), m * min(1, k); e_ = (lib - a_ - m_) / (n - 1); out = []; x = a_
        for i, w in zip(idx, lg): out.append((x, x + w, i)); x += w + e_
        return out
    RY, RX = place(ny, H, haut, bas_d, Ly), place(nx, L, g0, d0, Lx)
    while len(RX) > 1 and (RX[1][0] - RX[0][1]) < .45: nx -= 1; RX = place(nx, L, g0, d0, Lx)
    while len(RY) > 1 and (RY[1][0] - RY[0][1]) < .6: ny -= 1; RY = place(ny, H, haut, bas_d, Ly)
    def ancres(Rs, modele, D, Dd):                            # carte morceau par morceau : fenêtre sur fenêtre, mur sur mur (moitié voisine de chaque côté)
        c, s_ = [0.], [0.]
        for k, (x0, x1, i) in enumerate(Rs):
            m0, m1 = modele[i]; av = m0 - (modele[i - 1][1] if i else 0); ap = (modele[i + 1][0] if i + 1 < len(modele) else Dd) - m1
            ga = x0 - (Rs[k - 1][1] if k else 0); gp = (Rs[k + 1][0] if k + 1 < len(Rs) else D) - x1
            if k:
                q = min(ga / 2, av * .5)
                if x0 - q > c[-1] + .02 and abs(m0 - q - s_[-1]) > 1.5 * (x0 - q - c[-1]): c += [x0 - q - .01]; s_ += [s_[-1]]      # un étage du modèle est sauté : le mur se prolonge, l'étage sauté n'apparaît pas écrasé
                c += [x0 - q]; s_ += [m0 - q]
            else: s_[0] = max(0, m0 - ga) if ga < av else 0
            c += [x0, x1]; s_ += [m0, m1]
            if k + 1 < len(Rs): q = min(gp / 2, ap * .5); c += [x1 + q]; s_ += [m1 + q]
            else: c += [D]; s_ += [min(Dd, m1 + min(gp, ap))]
        if not Rs: c += [D]; s_ += [min(D, Dd)]
        return c, s_
    def image_(src, k, ppmd, vide):
        w, h = taille(f, k); D = dec(src); kx = D.shape[1] / fd['L']; ky = D.shape[0] / (fd['v1'] - fd['v0']); cy, sy = ancres(RY, Ly, H, Hd); cx, sx = ancres(RX, Lx, L, fd['L'])
        def crt(c, s_, n, kk): c = np.maximum.accumulate(np.array(c) + np.arange(len(c)) * 1e-6); return np.interp((np.arange(n) + .5) / k, c, s_).astype(np.float32) * kk - .5
        mx, my = crt(cx, sx, w, kx), crt(cy, sy, h, ky); im = cv2.remap(D, np.repeat(mx[None], h, 0), np.repeat(my[:, None], w, 1), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE).astype(np.float32); lim = int(round(H * k))
        if lim < h: im[lim:] = rd_['T']
        return im, lim
    T = rd_['T']
    if teinte is None:                                        # nuance propre à l'immeuble autour de celle du modèle
        l = lab(T); g = al(b['id'] + 'nuance'); l = l + np.array([(g - .5) * 12, (al(b['id'] + 'a') - .5) * 5, (al(b['id'] + 'b') - .5) * 11], np.float32); l[2] = max(l[2], 2); teinte = bgr(l)
    k = ppm_loin(f); lo, lim = image_(rd_['lo'], k, None, None); lo = reteinte(lo, T, teinte)
    ou = []; cible = {}
    for o in rd_['e']['ou']:                                  # ouverture modèle la plus proche de chaque case (rang, travée) du donneur
        cy, cx = fd['v1'] - o[2] - o[4] / 2, o[1] + o[3] / 2; i = min(range(len(Ly)), key=lambda i: abs(sum(Ly[i]) / 2 - cy)); j = min(range(len(Lx)), key=lambda j: abs(sum(Lx[j]) / 2 - cx))
        if abs(sum(Ly[i]) / 2 - cy) < .7 and abs(sum(Lx[j]) / 2 - cx) < .7: cible[i, j] = o
    for y0, y1, i in RY:
        for x0, x1, j in RX:
            o = cible.get((i, j)) or next((cible[q] for q in cible if q[0] == i), None) or next(iter(cible.values()), None)
            if o is None: continue
            op = dict(o[5]); op['s'] = 1; h_ = al(f"{b['id']}{x0:.1f}{y0:.1f}"); op['vf'] = 0. if h_ < .6 else r2((h_ - .6) * 2.5); ou.append([o[0], r2(x0), r2(v1 - y1), r2(x1 - x0), r2(y1 - y0), op])
    e['ou'] = ou; e['li'] = []
    for l in rd_['e']['li']:                                  # filants : replacés au même étage modèle
        dy = fd['v1'] - l[1]; i = min(range(len(Ly)), key=lambda i: abs(Ly[i][1] - dy))
        if l[0] == 'corniche': e['li'].append(['corniche', r2(v1 - dy), 0, r2(L), l[4], l[5]]) if dy < H else None
        elif abs(l[3] - l[2]) > .6 * fd['L']:
            for y0, y1, q in RY:
                if q == i and 0 < y1 + dy - Ly[i][1] < H and (l[0] != 'balcon' or al(b['id'] + 'balc') < .5): e['li'].append([l[0], r2(v1 - y1 - dy + Ly[i][1]), 0, r2(L), l[4], l[5]])
    e['syn'] = 1; e['q'] = 0.
    if rue and yrd is not None:
        d = dict(rd=yrd, bas=bas, ou=[dict(x0=a * 10, x1=z * 10, c=q) for q, (a, z, _) in enumerate(RX)], li=[]); vis = np.zeros((taille(f, 10)[1], taille(f, 10)[0]), bool); e['rd'] = rez(f, b, d, None, vis, None, 10); lo = peint_rez(lo, f, e['rd'], bas, teinte, np.zeros(lo.shape[:2], bool), k)
    r['lo'] = enc(lo); r['px'] = None
    if rue and rd_['px'] and v1 - v0 > 2.5 and L > 1.2: w_, h_ = taille(f, ppm_proche(f)); r['px'] = enc(reteinte(image_(rd_['px'], ppm_proche(f), None, None)[0], T, teinte)) if rd_.get('v', 0) >= 12 else enc(np.broadcast_to(np.float32(teinte), (h_, w_, 3)))      # modèle d'avant la version 12 : son mur portait encore des taches, on met un mur uni
    r.update(e=e, T=teinte, etat='synthèse'); return r

def choisit(b, f, D):
    """donneur : même immeuble, sinon même rue et même style, sinon le plus proche de style et d'époque ; varié d'un immeuble à l'autre"""
    if not D: return None
    H = f['v1'] - f['v0']; an = b['an'] or 1850
    def note(t):
        c, g, r = t; n = math.hypot(c['c'][0] - b['c'][0], c['c'][1] - b['c'][1]) / 150 + (0 if c['style'] == b['style'] else 2.5) + abs((c['an'] or 1850) - an) / 80 + abs(g['v1'] - g['v0'] - H) / 12 + (0 if g.get('rue') == f.get('rue') else .5) + .9 * al(b['id'] + c['id'])
        return n - (3 if c['id'] == b['id'] else 0) - .4 * r['vu']
    return min(D, key=note)
def teinte_sure(b, F, C=None):
    """couleur principale de l'immeuble : moyenne (Lab) des murs vraiment vus, la rue d'abord ; un mur très différent du plus grand n'y entre pas. C = couleurs recalées"""
    c = [(lab(t), (r.get('n') or 1.) * (3 if f['cl'] == 'rue' else 1)) for f, r, t in zip(b['facades'], F, C or [r['T'] for r in F]) if t is not None and r['etat'] in ('bon', 'partiel', 'mur')]
    if not c: return None
    m = max(c, key=lambda t: t[1])[0]; c = [(t, w) for t, w in c if np.hypot(*(t - m)[1:]) < 12]; return bgr(np.average([t for t, _ in c], axis=0, weights=[w for _, w in c]))
def harmonise(b, F, C):
    """couleurs finales des façades d'un immeuble : un mur peu vu prend celle du mur principal, deux mesures voisines se rapprochent, un pan coupé suit son voisin -> liste (None si rien n'est connu)"""
    P = teinte_sure(b, F, C)
    if P is None: return list(C)
    lp = lab(P); out = []
    for f, r, t in zip(b['facades'], F, C):
        if t is None or r['etat'] == 'illisible': out.append(P if t is None else bgr(lp + (lab(t) - lp) * .5)); continue
        t = lab(t); n = r.get('n') or 1.; k = n / (n + (12 if f['cl'] == 'rue' else 25 if f['cl'] == 'cour' else 40)); e = float(np.hypot(*(t - lp)[1:])); k *= .55 if e < 7 else .8 if e < 13 else 1.; out.append(bgr(lp + (t - lp) * k))
    return out
NEUVES = [(228, 226, 220), (236, 234, 230), (214, 208, 196), (198, 196, 192), (226, 216, 200), (176, 172, 168), (150, 112, 92), (92, 92, 94)]      # enduits, béton clair, terre cuite et métal des immeubles d'après 2018 (sRGB)
CLAIRES = [(198, 200, 202), (178, 180, 182), (214, 214, 212)]       # métal et verre des tours et des bureaux
def teinte_neuve(b):
    g = al(b['id'] + 'neuve')
    if b['h'] > 48 or b['usage'] == 'Tertiaire': return np.array(CLAIRES[int(g * 3) % 3][::-1], float)
    return np.array(NEUVES[int(g ** 1.35 * len(NEUVES)) % len(NEUVES)][::-1], float)
def verriere(b, f, r):
    """immeuble construit après les photos : bureaux, hôtels et tours en façade vitrée (mur-rideau), logements d'après une façade contemporaine"""
    e = r['e']; bas = e['rd']['y'] if e.get('rd') else f['v0']; H = f['v1'] - bas; g = al(b['id'] + 'verre')
    if H < 5 or f['L'] < 3 or not (b['usage'] == 'Tertiaire' or b['h'] > 48) or b['h'] < 48 and g < .25: return
    n = (b['niv'] - 1) if b.get('niv') and b['niv'] > 2 else 0; et = b['h'] / b['niv'] if n and 2.8 < b['h'] / b['niv'] < 4.6 else 3.6
    e['mr'] = dict(y0=r2(bas), y1=r2(f['v1'] - (.9 if b['h'] < 48 else .3)), et=r2(et), tr=(1.35, 1.5, 2.7, 1.2)[int(al(b['id'] + 'trame') * 4)], al=(0., .35, .9, .7)[int(g * 4) % 4]); e['ou'] = []; e['li'] = [l for l in e['li'] if l[0] != 'balcon']
