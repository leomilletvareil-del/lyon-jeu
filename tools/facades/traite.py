"""Traite les immeubles d'un secteur : photo -> façade propre + description. Un fichier par immeuble (reprise possible), puis export.py assemble.
  tools/verrou.sh python3 tools/facades/traite.py I,J [I,J …] [--duree s] [--ids a,b] [--refaire]"""
import sys, time, re, warnings
from refait import *
from segmente import lis, cle, utile, probas, comprime, finesse, central, garde
from toits import toiture, souches
from propre import carte, pose, masques_mur, mesure_teinte, teinte_vraie, neutre, CAL
from rue import marie
warnings.filterwarnings('ignore', category=RuntimeWarning)
VERSION = 12
def signature(b):
    """tout ce qui, dans un immeuble, décide de ses images : murs, photos, commerces, portes, étages (un immeuble inchangé n'est pas refait quand son bloc est réassemblé)"""
    return hashlib.md5(repr([[(f['cl'], r2(f['L']), r2(f['v0']), r2(f['v1']), len(f['poly']), [r2(v) for v in f['o']], [round(v) for v in f['sol'] or ()], len(f['src']), [(q.get('nom'), q.get('cat'), q.get('u')) for q in f['boutiques']], f.get('nums'), f.get('seuils'), f.get('peint'), f.get('rue')) for f in b['facades']], b['an'], b['niv'], b['style'], len(b['toits'])]).encode()).hexdigest()[:12]
def fait_a_jour(p, b=None):
    """l'immeuble a-t-il déjà été traité par cette version, avec les mêmes données ?"""
    try: q = pickle.load(open(p, 'rb')); return q['v'] == VERSION and (b is None or q.get('sg') in (None, signature(b)))
    except Exception: return False
F_ = EQ + 'fait/'
GRANDES = ('place', 'quai', 'cours', 'avenue', 'boulevard'); MAJEURES = {'Rue de la République', 'Rue du Président Édouard Herriot', 'Rue Président Édouard Herriot', 'Rue Victor Hugo', 'Rue Mercière', 'Rue Saint-Jean', 'Rue du Bœuf', 'Montée de la Grande-Côte', 'Rue Auguste Comte', 'Rue de Brest', 'Rue Édouard Herriot', "Rue d'Algérie", 'Rue Lanterne', 'Rue de la Charité', 'Rue Gasparin', 'Rue Émile Zola', 'Rue des Archers', 'Rue Grenette', 'Rue Juiverie', 'Rue Lainerie', 'Rue des Trois Maries', 'Rue du Garet', 'Rue de la Bourse', 'Rue Paul Chenavard', 'Rue Childebert', 'Rue Longue', 'Rue Sainte-Catherine', 'Montée du Gourguillon', 'Rue Saint-Georges', 'Rue Vaubecour', 'Rue des Marronniers'}
def grande(r): r = r or ''; return r.lower().split(' ')[0] in GRANDES or r in MAJEURES
def enc(im, q=95): return cv2.imencode('.jpg', np.clip(im, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, q, cv2.IMWRITE_JPEG_SAMPLING_FACTOR, cv2.IMWRITE_JPEG_SAMPLING_FACTOR_444])[1].tobytes()
def dec(b): return cv2.imdecode(np.frombuffer(b, np.uint8), 1)
def lab(bgr): v = cv2.cvtColor(np.float32([[np.clip(bgr, 0, 255) / 255.]]), cv2.COLOR_BGR2LAB)[0, 0]; return v
def bgr(l): return np.clip(cv2.cvtColor(np.float32([[l]]), cv2.COLOR_LAB2BGR)[0, 0], 0, 1) * 255

def albedo(T, lum, st=None): return teinte_vraie(T, lum, st=st)                 # repères du centre ; l'export recale quartier par quartier (couleurs.py)
def teinte_image(c, T, Tv):
    """gain par canal (linéaire) de la teinte T vers la teinte Tv, hautes lumières adoucies"""
    g = mil(np.float32(Tv)) / np.maximum(mil(np.float32(T)), 2e-3); L = mil(np.asarray(c, np.float32)) * g; m = L.max(2, keepdims=True); k = np.where(m > .75, (.75 + .25 * (1 - np.exp(-(m - .75) / .25))) / np.maximum(m, 1e-3), 1)
    return mil(L * k, True)

def reteinte(c, T, Tv):
    """change la couleur du mur sans toucher à celle des vitres, des volets ni du comble : la clarté suit partout, la teinte seulement là où l'image a la couleur du mur"""
    t, v = np.log(np.maximum(mil(np.float32(T)), 2e-3)), np.log(np.maximum(mil(np.float32(Tv)), 2e-3)); Y = np.float32([.0722, .7152, .2126]); g = v - t; gl = float(g @ Y); gc = g - gl
    if np.abs(gc).max() < .02: return np.clip(255 * np.power(np.clip(mil(np.float32(c)) * math.exp(gl), 0, 1), 1 / 2.2), 0, 255)
    L = np.log(mil(np.float32(c)) + 1e-3); ch = L - (L @ Y)[..., None]; w = np.clip(1.6 - np.abs(ch - (t - float(t @ Y))).max(-1) / .3, 0, 1)[..., None]; return np.clip(255 * np.power(np.clip(np.exp(L + gl + gc * w) - 1e-3, 0, 1), 1 / 2.2), 0, 255)
def volet_type(b, d):
    V = (b['volets'] or ''); st = b['style']; clos = [o for o in d['ou'] if o.get('vu') and o.get('vf', 0) > .12 and o.get('cv')]
    if clos:
        c = np.median([o['cv'] for o in clos], 0); sat = c.max() - c.min()
        if st in ('moderne', 'contemporain'): return 'roulant', c
        if sat > 38 and c.max() < 190 or c.max() < 75: return 'persienne', c
        return ('lambrequin' if st in ('haussmann', 'art_deco') else 'jalousie'), c
    if 'olet' in V or 'ersienne' in V or 'alousie' in V or 'ermeture sans' in V: return ('roulant' if st in ('moderne', 'contemporain') else 'persienne' if 'battant' in V and 'alousie' not in V else 'lambrequin' if st == 'haussmann' else 'jalousie'), None
    return ({'haussmann': 'lambrequin', 'canut': 'jalousie', 'classique': 'jalousie', 'art_deco': 'roulant'}.get(st, 0)), None

def ouvertures(f, b, d, gain=None):
    vt, cv = volet_type(b, d); out = []; L = f['L']
    for o in sorted(d['ou'], key=lambda o: (o['y0'], o['x0'])):
        k = d.get('ppm', PPM); u0, u1 = max(0, o['x0'] / k), min(L, o['x1'] / k); w, h = u1 - u0, (o['y1'] - o['y0']) / k; y = f['v1'] - o['y1'] / k
        if w < .25 or h < .3: continue
        vf = o.get('vf', 0.) if o['vu'] else (0. if al(f"{b['id']}{u0:.1f}{y:.1f}") < .6 else round(al(f"{b['id']}{y:.1f}{u0:.1f}") ** 2, 2))
        op = dict(v=vt if vt else ('roulant' if vf > .3 else 0), vf=r2(vf), b=o['b'], e=o['e'], a=o['a'])
        c = o.get('cv') if vf > .12 else None; c = c if c is not None else cv
        if c is not None: c = eteint(np.uint8(np.clip(c, 0, 255))[::-1].reshape(1, 1, 3))[0, 0, ::-1].astype(float); op['cv'] = [int(v) for v in np.clip((gain(c) if gain else c), 20, 245)]
        if not o['vu']: op['s'] = 1                             # déduite, non vue sur la photo
        out.append([o['t'], r2(u0), r2(y), r2(w), r2(h), op])
    return out
def lignes(f, b, d):
    out = []; ou = d['ou']; k = d.get('ppm', PPM)
    for l in d['li']:
        y = l[1]; l = list(l)
        if l[0] != 'balcon' and l[3] - l[2] > .55 * f['L']: l[2], l[3] = 0., f['L']
        if l[0] == 'balcon' and l[7] == 0: out.append([l[0], r2(y), r2(l[2]), r2(l[3]), l[4], l[5]]); continue      # lu sous un rang de fenêtres
        if l[0] == 'balcon':                                  # la photo oblique montre le garde-corps SOUS le niveau du plancher : le plancher est en haut de la bande
            y = l[1] + l[7] / 2; bas = [f['v1'] - o['y1'] / k for o in ou if l[2] - .3 < (o['x0'] + o['x1']) / 2 / k < l[3] + .3]; pres = [v for v in bas if abs(v - y) < 1.0]
            if not pres: continue
            y = float(np.median(pres)) - .06
        out.append([l[0], r2(y), r2(l[2]), r2(l[3]), l[4], r2(l[5])])
    if not any(l[0] == 'corniche' for l in out) and f['cl'] == 'rue' and b['style'] in ('haussmann', 'classique', 'canut', 'art_deco') and f['v1'] - (d['rd'] or f['v0']) > 5:
        haut = [p[0] for p in f['poly'] if p[1] > f['v1'] - .35]
        if haut and max(haut) - min(haut) > .7 * f['L'] and not any(o['y0'] / k < .35 for o in ou): out.append(['corniche', r2(f['v1'] - .4), 0, r2(f['L']), .4, .4])
    return out

def portes_vraies(f, b, lots, L, hr, vu=False):
    """portes d'allée numérotées, à leur place : entrée relevée (OpenStreetMap), seuil du plan à 10 cm, porte vue sur la photo. Le point « numéro » de la Métropole est au milieu de la façade trois fois sur quatre
    (mesure de l'équipe DEVANTURES) : là, il ne vaut que confirmé ; sinon la porte va où elle gêne le moins (au bout de la façade, entre deux boutiques), comme dans les immeubles étroits de la Presqu'île."""
    se = []; P = []; pris = set(); libres = []; E = [u for u, t in f['portes'] if t not in ('shop', 'exit', 'emergency', 'garage', 'service')]; large = b['style'] == 'haussmann' and L > 18 and hr > 3.8; lgd = lambda num: 3.0 if large and al(b['id'] + num) > .6 else 1.45
    for q in sorted(f.get('seuils', []), key=lambda q: q[:2]):
        if not se or q[0] - se[-1][0] > .35: se.append(list(q))      # le même seuil figure parfois dans deux relevés
    def au_seuil(u, d): return min((k for k in range(len(se)) if k not in pris and abs(se[k][0] - u) < d and .7 < se[k][1] < 4.4), key=lambda k: abs(se[k][0] - u), default=None)
    def pose_(k, num): pris.add(k); P.append([se[k][0], min(max(se[k][1], 1.1), 4.2), se[k][2], num])
    for u, num in sorted(f.get('nums', [])):
        milieu = abs(u / L - .5) < .12
        if not milieu and any(abs(u - q[0]) < 1.1 for q in P): q = min(P, key=lambda q: abs(u - q[0])); q[3] = q[3] or num; continue      # 12 et 12 bis sur la même porte
        e = min((e for e in E if abs(e - u) < (L / 2 if milieu else 3) and not any(abs(e - q[0]) < 1.1 for q in P)), key=lambda e: abs(e - u), default=None); k = au_seuil(e, 1.2) if e is not None else au_seuil(u, .6 if milieu else 1.4)
        if k is not None: pose_(k, num)
        elif e is not None: P.append([e, lgd(num), None, num])
        elif not milieu: P.append([u, lgd(num), None, num])
        else: libres.append(num)
    bout = [l for l in lots if l['t'] == 'boutique']; com = [q['u'] for q in f['boutiques']]
    for num in libres:
        lg = lgd(num); C = [((l['u0'] + l['u1']) / 2, l['u1'] - l['u0'], None, -1.6 if vu else -.2) for l in lots if l['t'] in ('porte', 'cochere') and l['u1'] - l['u0'] < 3.4]; C += [(se[k][0], min(max(se[k][1], 1.1), 4.2), k, -1.1) for k in range(len(se)) if k not in pris and .75 < se[k][1] < 3.4]
        g = al(b['id'] + 'cote'); vaste = L > 13 or b['style'] == 'haussmann' and L > 11; C += [(.12 + lg / 2, lg, None, (.5 if vaste else 0) + .25 * g), (L - .12 - lg / 2, lg, None, (.5 if vaste else 0) + .25 * (1 - g)), (L / 2, lg, None, .1 if vaste else .55)] + [((u + v) / 2, lg, None, .35) for u, v in zip(sorted(com), sorted(com)[1:])]
        def gene(c):
            u, w, k, m = c; a, z = u - w / 2, u + w / 2
            if a < -.05 or z > L + .05 or any(min(z, q[0] + q[1] / 2) - max(a, q[0] - q[1] / 2) > -.3 for q in P): return 99.
            abime = sum((3. if max(a - .25 - l['u0'], l['u1'] - z - .25) < 1.6 else .3) for l in bout if min(l['u1'], z) - max(l['u0'], a) > .05)      # une boutique réduite à rien, ou seulement rognée
            return m + abime + 1.4 * sum(a - .15 < x < z + .15 for x in com) + (1.3 * sum(l['u0'] + .6 < a and z < l['u1'] - .6 for l in bout) if vu else 0)
        u, w, k, _ = min(C, key=gene)
        if k is not None: pose_(k, num)
        else: P.append([u, w, None, num])
    for k, (u, w, y) in enumerate(se):                             # seuil sans numéro : porte de la boutique, sinon passage, garage ou porte de service
        if k in pris or any(abs(u - q[0]) < (w + q[1]) / 2 + .1 for q in P): continue
        l = next((l for l in bout if l['u0'] - .3 < u < l['u1'] + .3), None)
        if l is not None: l.setdefault('pt', []).append([r2(max(l['u0'], u - w / 2)), r2(min(l['u1'], u + w / 2))]); continue
        P.append([u, min(max(w, .95), 4.2), y, None])
    for u, w, y, num in P:
        a, z = max(.1, u - w / 2), min(L - .1, u + w / 2)
        if z - a < .7: continue
        vieux = b['style'] not in ('moderne', 'contemporain'); neuf = dict(u0=r2(a), u1=r2(z), t='porte' if w <= 2.1 else 'cochere' if num or vieux and not any(l['t'] == 'cochere' for l in lots) else 'garage', **({'num': num} if num else {})); out = []
        for l in lots:
            c = min(l['u1'], z) - max(l['u0'], a)
            if c <= .05: out.append(l); continue
            if l['t'] in ('porte', 'cochere', 'garage') and l.get('num') is None and c > .3 * (l['u1'] - l['u0']): neuf.update({'te': l['te']} if l.get('te') else {}); continue          # la même porte, vue sur la photo
            g, d = dict(l, u1=r2(a - .25)), dict(l, u0=r2(z + .25)); m = 1.3 if l['t'] == 'boutique' else .8; q = [t for t in (g, d) if t['u1'] - t['u0'] > m]
            if len(q) == 2 and l['t'] == 'boutique': min(q, key=lambda t: t['u1'] - t['u0']).pop('nom', None)
            for t in q: t['pt'] = [v for v in t.get('pt', []) if v[0] >= t['u0'] - .2 and v[1] <= t['u1'] + .2]; t['pt'] or t.pop('pt')
            out += q
        lots = out + [neuf]
    return lots
def rez(f, b, d, p, vis, im, ppm, T=None):
    """lots du rez-de-chaussée : vitrines, portes et fenêtres vues sur la photo, commerces d'OpenStreetMap à leur place"""
    if d['rd'] is None: return None
    L = f['L']; h, w = vis.shape; y1, y0 = int((f['v1'] - d['rd']) * ppm), int((f['v1'] - d['bas']) * ppm); segs = []; hr = d['rd'] - d['bas']
    a, z = int(y1 + (y0 - y1) * .3), int(y1 + (y0 - y1) * .85); lis_ = z - a > 6 and vis[a:min(z, h)].size and vis[a:z].mean() > .62
    if lis_ and p is not None:
        q = {k: cv2.resize(p[c].astype(np.float32), (w, h))[a:z] for k, c in dict(b=12, p=4, f=3).items()}; v = vis[a:z]; n = np.maximum(v.sum(0), 1); pr = {k: (x * v).sum(0) / n for k, x in q.items()}
        t = pr['b'] + pr['p'] + pr['f']; t = np.convolve(t, np.ones(5) / 5, 'same'); on = t > .42; e = np.nonzero(np.diff(np.r_[0, on, 0]))[0].reshape(-1, 2)
        for i, j in e:
            if j - i < .7 * ppm: continue
            k = max(pr, key=lambda k: pr[k][i:j].mean()); wd = (j - i) / ppm; segs.append([i / ppm, j / ppm, 'boutique' if k == 'b' else 'fenetre' if k == 'f' else 'cochere' if wd > 2.1 and hr > 3 else 'porte', float(pr['p'][i:j].mean())])
    vu = len(segs) > 0; cols = sorted({(round(o['x0'] / ppm, 2), round(o['x1'] / ppm, 2)) for o in d['ou'] if o['c'] >= 0}); cx = []
    for c in cols:
        m = (c[0] + c[1]) / 2
        if not cx or m - cx[-1] > 1.9: cx.append(m)
    if vu and not f['boutiques'] and len(cx) > 2 and not any(s[2] == 'boutique' for s in segs):       # rez-de-chaussée d'habitation : une baie par travée, même là où l'ombre l'a noyée
        lg = max(.9, float(np.median([c[1] - c[0] for c in cols])))
        for s in segs:
            if s[2] == 'fenetre' and s[1] - s[0] < lg: m = (s[0] + s[1]) / 2; s[0], s[1] = max(.15, m - lg / 2), min(L - .15, m + lg / 2)
        if sum(any(s[0] - .35 < c < s[1] + .35 for s in segs) for c in cx) >= .45 * len(cx): segs += [[max(.15, c - lg / 2), min(L - .15, c + lg / 2), 'fenetre', 0.] for c in cx if not any(min(s[1], c + lg / 2) - max(s[0], c - lg / 2) > -.3 for s in segs)]; segs.sort()
    if not segs and not cx and not f['boutiques'] and not f['portes'] and not f.get('nums') and not f.get('seuils'):      # mur aveugle, pignon, hangar, mur de clôture : rien ne dit qu'il y ait une ouverture, on n'en invente pas
        return dict(y=r2(d['rd']), lots=[dict(u0=0., u1=r2(L), t='mur')], **({} if lis_ else dict(dev=1)))
    if not segs:                                              # pas lisible : on suit les travées des étages
        if not cx or len(cx) < L / 7 and (f['boutiques'] or len(cx) > 2): n = max(1, round(L / 3.4)); cx = [(k + .5) * L / n for k in range(n)]      # une ou deux travées sur un long mur : c'est un mur presque aveugle
        pas = min(np.diff(cx)) if len(cx) > 1 else min(L, 3.2); lg = max(1., min(pas * .72, 2.9)); segs = [[max(.15, c - lg / 2), min(L - .15, c + lg / 2), 'fenetre', 0.] for c in cx]
    bo = sorted(f['boutiques'], key=lambda q: q['u']); ETAGE = ('bureau:', 'doctors', 'dentist', 'clinic', 'veterinary', 'social_facility', 'school', 'college')
    etage = [q for q in bo if str(q.get('cat', '')).startswith(ETAGE)]; bo = [q for q in bo if q not in etage]      # bureaux et cabinets : souvent à l'étage, servis en dernier
    prop = [None] * len(segs); rue_com = bool(bo) or (vu and sum(s[2] == 'boutique' for s in segs) >= .4 * len(segs))
    if vu and rue_com:                                        # dans une rangée de vitrines, une grande baie sombre est une vitrine ; une seule porte d'allée
        pt = [k for k in range(len(segs)) if segs[k][2] in ('porte', 'cochere')]; garde = max(pt, key=lambda k: segs[k][3]) if pt else None
        for k in range(len(segs)):
            if segs[k][2] == 'fenetre' and segs[k][1] - segs[k][0] > 1.25 or k in pt and k != garde and segs[k][1] - segs[k][0] > 1.6: segs[k][2] = 'boutique'
    for liste_, seuil in ((bo, 0), (etage, 2)):               # chaque commerce prend la baie la plus proche
        for q in liste_:
            lib = [k for k in range(len(segs)) if prop[k] is None and (segs[k][2] not in ('porte', 'cochere') or not vu)]
            if len(lib) <= seuil: continue
            prop[min(lib, key=lambda k: abs((segs[k][0] + segs[k][1]) / 2 - q['u']))] = q
    if bo or etage:                                           # puis il s'étend vers ses voisines vitrées
        for _ in range(6):
            for k in range(len(segs)):
                if prop[k] is not None or (segs[k][2] in ('porte', 'cochere') and vu): continue
                for v in (k - 1, k + 1):
                    if 0 <= v < len(segs) and prop[v] is not None and max(segs[k][1], segs[v][1]) - min(segs[k][0], segs[v][0]) < 7.5 and (vu and segs[k][2] == 'boutique' or not vu):
                        i = [x for x in range(len(segs)) if prop[x] is prop[v]]
                        if max(segs[max(i)][1], segs[k][1]) - min(segs[min(i)][0], segs[k][0]) < 11 and (vu or len(i) * 1.0 < max(1, (len(segs) - 1) / max(1, len(bo)))): prop[k] = prop[v]; break
    if vu:                                                    # vitrines sans nom voisines : une seule boutique
        anon = None
        for k in range(len(segs)):
            if prop[k] is None and segs[k][2] == 'boutique':
                if anon is not None and segs[k][0] - segs[k - 1][1] < 1.3 and segs[k][1] - anon['_u'] < 8: prop[k] = anon
                else: anon = dict(_u=segs[k][0]); prop[k] = anon
            else: anon = None
    lots = []
    for k, s in enumerate(segs):
        q = prop[k]
        if q is not None and lots and lots[-1].get('_q') is q: lots[-1]['u1'] = r2(s[1]); continue
        l = dict(u0=r2(s[0]), u1=r2(s[1]), t='boutique' if q is not None else s[2])
        if q is not None: l['_q'] = q; l.update({z_: q[z_] for z_ in ('nom', 'cat', 'cuisine', 'terrasse') if q.get(z_)})
        lots.append(l)
    lots = portes_vraies(f, b, lots, L, hr, vu)
    if not any(l['t'] in ('porte', 'cochere') for l in lots) and L > 4.5 and not any(g.get('nums') for g in b['facades']):      # immeuble sans numéro connu : une porte plausible
        ent_ = [e for e in f['portes'] if e[1] not in ('exit', 'emergency', 'service', 'garage')]; lib = [l for l in lots if '_q' not in l and l['t'] != 'mur'] or None; g = al(b['id'] + 'porte')
        if lib:
            c = ent_[0][0] if ent_ else (.5 if g < .5 else .12 if g < .75 else .88) * L; l = min(lib, key=lambda l: abs((l['u0'] + l['u1']) / 2 - c)); m = (l['u0'] + l['u1']) / 2
            co = b['style'] in ('haussmann', 'classique', 'canut') and L > 15 and hr > 3.6 and g > .35; lg = min(l['u1'] - l['u0'], 3.0 if co else 1.5); l.update(t='cochere' if co else 'porte', u0=r2(m - lg / 2), u1=r2(m + lg / 2))
        else:
            l = max(lots, key=lambda l: l['u1'] - l['u0']); lg = 1.5
            if l['u1'] - l['u0'] > 4.4:
                if al(b['id'] + 'cote') < .5: lots.append(dict(u0=l['u0'], u1=r2(l['u0'] + lg), t='porte')); l['u0'] = r2(l['u0'] + lg + .35)
                else: lots.append(dict(u0=r2(l['u1'] - lg), u1=l['u1'], t='porte')); l['u1'] = r2(l['u1'] - lg - .35)
    if b['style'] in ('moderne', 'contemporain') and not bo:
        for l in lots:
            if l['t'] in ('boutique', 'fenetre') and l['u1'] - l['u0'] > 2.4 and al(b['id'] + str(l['u0'])) < .3: l['t'] = 'garage'
    lots.sort(key=lambda l: l['u0']); prec = 0.
    for l in lots:
        l.pop('_q', None); l['u0'] = r2(max(l['u0'], prec)); l['u1'] = r2(min(max(l['u1'], l['u0'] + .3), L)); prec = l['u1']
        if lis_:                                              # couleur de la devanture : bandeau au-dessus de la vitrine
            i0, i1 = int(l['u0'] * ppm), int(l['u1'] * ppm); s = im[y1 + int(.25 * ppm):y1 + int(.9 * ppm), i0:max(i0 + 1, i1)]
            if l['t'] == 'boutique' and s.size:
                z_ = im[y1 + int(.2 * ppm):max(y1 + 3, y0 - int(.3 * ppm)), max(0, i0 - int(.3 * ppm)):i1 + int(.3 * ppm)].reshape(-1, 3); T_ = np.float32(T if T is not None else [165, 185, 200]); lu = z_.max(1); e_ = np.abs(z_ / np.maximum(lu, 1)[:, None] - T_ / T_.max()).max(1); k_ = (lu > 45) & (e_ > .2)
                l['te'] = [int(v) for v in np.median(z_[k_] if k_.mean() > .12 else s.reshape(-1, 3), 0)[::-1]]      # peinture de la devanture si elle tranche sur le mur
            if l['t'] in ('porte', 'cochere', 'garage') and i1 - i0 > .7 * ppm:       # couleur du vantail
                e_ = max(1, int((i1 - i0) * .2)); z_ = im[max(0, int(y0 - 2.1 * ppm)):max(1, int(y0 - .5 * ppm)), i0 + e_:max(i0 + e_ + 1, i1 - e_)].reshape(-1, 3)
                if len(z_) > 12: m_ = np.median(z_, 0); l.update(te=[int(v) for v in m_[::-1]]) if 26 < m_.max() < 215 else None
    return dict(y=r2(d['rd']), lots=[l for l in lots if l['u1'] - l['u0'] > .28], **({} if lis_ else dict(dev=1)))

def peint_rez(im, f, rd, bas, T, vis, ppm):
    """vue lointaine : rez-de-chaussée caché -> devantures sombres simples à la place des lots"""
    if rd is None: return im
    h, w = vis.shape; y1, y0 = int((f['v1'] - rd['y']) * ppm), int((f['v1'] - bas) * ppm)
    for l in rd['lots']:
        if l['t'] == 'mur': continue
        x0, x1 = int(l['u0'] * ppm), int(l['u1'] * ppm); a = y1 + int((.75 if l['t'] == 'boutique' else 1.0) * ppm); z = y0 - int((.35 if l['t'] == 'boutique' else 1.1 if l['t'] == 'fenetre' else 0) * ppm)
        if z - a < 3 or x1 - x0 < 3 or vis[max(0, a):z, x0:x1].mean() > .5: continue
        te = l.get('te'); c = np.float32({'boutique': (58, 54, 50), 'porte': (38, 48, 62), 'cochere': (40, 52, 66), 'garage': (112, 114, 114)}.get(l['t'], (66, 62, 56))); c = np.float32(te[::-1]) * .9 if te and l['t'] in ('porte', 'cochere', 'garage') else c; im[max(0, a):min(z, h), x0:x1] = c
        if l['t'] == 'boutique': im[max(0, y1 + int(.2 * ppm)):max(0, a - 1), x0:x1] = te[::-1] if te else np.array(T) * (.35 + .5 * al(str(l.get('nom')) + 't'))
    return im

def base(f, b): 
    s = f['sol'] or (f['v0'], f['v0'])
    return dict(c=dict(rue=0, cour=1, pignon=2)[f['cl']], o=[r2(v) for v in f['o']], d=[round(v, 5) for v in f['d']], L=r2(f['L']), p=[[r2(u), r2(v)] for u, v in f['poly']], tr=[[[r2(u), r2(v)] for u, v in t] for t in f['trous']], s=[r2(s[0]), r2(s[1])], r=f.get('rue'), px=None, lo=None, rd=None, ou=[], li=[])
def ppm_proche(f): return 12 if grande(f.get('rue')) else 10
def ppm_loin(f): return 4 if f['cl'] == 'rue' else 2.5
def taille(f, k): return max(2, int(round(f['L'] * k))), max(2, int(round((f['v1'] - f['v0']) * k)))
def reduit(im, f, k): return eteint(cv2.resize(im.astype(np.uint8), taille(f, k), interpolation=cv2.INTER_AREA))
def eteint(z):
    l = cv2.cvtColor(z, cv2.COLOR_BGR2LAB).astype(np.float32); b = l[..., 2] - 128; a = l[..., 1] - 128
    l[..., 2] = 128 + np.where(b < -4, -4 + (b + 4) * .35, b); l[..., 1] = 128 + np.where(a < -9, -9 + (a + 9) * .5, np.where(b < -4, a * .6, a)); return cv2.cvtColor(np.clip(l, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR)   # bleus de l'ombre éteints

def fenetres(lo, im, d, Tv, ppm):
    """vue lointaine : les vraies fenêtres de la photo (vitres, rideaux, volets baissés) reposées sur le mur propre"""
    h, w = lo.shape[:2]; t = float(np.max(Tv))
    for o in d['ou']:
        x0, x1, y0, y1 = [int(round(v)) for v in (o['x0'], o['x1'], o['y0'], o['y1'])]; x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, w), min(y1, h)
        if x1 - x0 < 2 or y1 - y0 < 2: continue
        z = im[y0:y1, x0:x1].astype(np.float32); l = z.max(2); g = z.mean(2, keepdims=True); z = g + (z - g) * .7; k = np.clip(l, .20 * t, .92 * t) / np.maximum(l, 1)      # couleurs un peu éteintes, ni trou noir ni reflet brûlé
        if np.median(l) > 1.05 * t and l.std() < .06 * t and not o.get('vf'): k = .42 * t / np.maximum(l, 1)                                                              # fenêtre rebouchée par la reconstruction : vitre sombre
        lo[y0:y1, x0:x1] = z * k[..., None]
    return lo

PEINT = re.compile(r"fresque|mur (des|du|à|peint :|de la cour)|mur69|biblioth|bocuse|boulevard de la b\.d|humanisme|sc[ée]nographique|cinq [âa]ges|poster|m[ée]moires d|biotechnologies|charpennes|montchat|nature vous|mur insa", re.I); PAS_PEINT = re.compile(r"v[ée]g[ée]tale|tag |parking|aerosol", re.I)
def peinture(f):
    """le mur porte-t-il une vraie grande fresque ? (OpenStreetMap note aussi de petits collages : ceux-là, sans nom connu, sont ignorés)"""
    n = f.get('peint') or ''; return bool(PEINT.search(n)) and not PAS_PEINT.search(n)
def moderne(f, b, d, e, p, n, vis, ppm):
    """après 1950 : murs-rideaux (plus de 60 % de verre) et balcons ou loggias (larges baies répétées d'un étage à l'autre), avec leur garde-corps"""
    if (b['an'] or 1900) < 1950 or not e['ou']: return
    h, w = vis.shape; bas = e['rd']['y'] if e['rd'] else f['v0']; L, H = f['L'], f['v1'] - bas; lum = n.max(2).astype(np.float32); k = sorted(e['ou'], key=lambda o: o[2]); et = [k[0][2]]
    for o in k:
        if o[2] - et[-1] > 1.6: et.append(o[2])
    pas_ = float(np.median(np.diff(et))) if len(et) > 1 else 3.3; pl = cv2.resize((p[3] + p[12] + .7 * p[4]).astype(np.float32), (w, h)); lim = int(max(0, min(h, (f['v1'] - bas) * ppm))); zone = vis[:lim]; verre = float((pl[:lim] > .4)[zone].mean()) if zone.sum() > 40 * ppm else 0.; aire = sum(o[3] * o[4] for o in k) / max(1., L * H)
    if H > 5 and L > 5 and (verre > .60 or aire > .60):
        ha = float(np.median([o[4] for o in k])); lg = float(np.median([o[3] for o in k])); e['mr'] = dict(y0=r2(bas), y1=r2(min(f['v1'] - .1, max(o[2] + o[4] for o in k) + .3)), et=r2(np.clip(pas_, 2.6, 4.5)), tr=r2(np.clip(lg if lg < 2.2 else lg / max(1, round(lg / 1.4)), .9, 2.2)), al=r2(np.clip(pas_ - ha, 0, 1.4))); e['ou'] = []; e['li'] = [l for l in e['li'] if l[0] != 'balcon']; return
    if b.get('neuf') or not (b['usage'] or 'Résidentiel').startswith('Résidentiel'):
        W_, H_ = np.array([o[3] for o in k]), np.array([o[4] for o in k])      # bureaux récents tout en verre : les reflets donnent des ouvertures de toutes tailles, sans rang ni travée
        if (b['an'] or 1900) >= 1985 and len(k) > 11 and W_.std() > .45 * W_.mean() and H_.std() > .45 * H_.mean() and H > 7 and L > 5:
            et_ = b['h'] / b['niv'] if b.get('niv') and b['niv'] > 2 and 2.9 < b['h'] / b['niv'] < 4.6 else 3.5; e['mr'] = dict(y0=r2(bas), y1=r2(f['v1'] - .3), et=r2(et_), tr=1.35, al=.35, br=1); e['ou'] = []; e['li'] = [l for l in e['li'] if l[0] == 'corniche']
            return
        if not b.get('neuf'): return
    for l in e['li']:                                         # balcons déjà lus : seul leur garde-corps manque
        if l[0] == 'balcon' and len(l) == 6: l.append('barreaux' if (b['an'] or 1900) < 1965 else 'verre' if al(b['id'] + 'gc') < .35 else 'barreaux')
    larges = [o for o in e['ou'] if o[3] > 2.2 and .8 < o[4] < 2.7]
    if len(larges) < 2: return
    ref = np.median(lum[vis & (pl < .25)]) if (vis & (pl < .25)).any() else 180.
    for o in larges:
        t, u, y, ww, hh, op = o; a, z = int((f['v1'] - y) * ppm) + 1, int((f['v1'] - y + .85) * ppm); i, j = int(u * ppm), int((u + ww) * ppm); q = lum[a:z, i:j][vis[a:z, i:j]] if z <= h else np.zeros(0)
        cl, tx = (float(np.median(q)) / ref, float(q.std()) / ref) if len(q) > 20 else (1., 0.); g = 'plein' if cl > .74 else 'verre' if cl > .42 and tx < .22 else 'barreaux'; sol_ = y - .95 if g == 'plein' and hh < 1.9 else y
        if any(l[0] == 'balcon' and abs(l[1] - sol_) < .8 and min(l[3], u + ww) - max(l[2], u) > .5 * ww for l in e['li']) or sol_ < bas + .3: continue
        o[0] = 'pf'; o[2] = r2(sol_ + .02); o[4] = r2(min(hh + y - sol_, 2.45)); op['b'] = 0; e['li'].append(['balcon', r2(sol_ - .02), r2(max(0, u - .12)), r2(min(L, u + ww + .12)), 1.1, .22, g])
def peint_mr(im, f, m, T, ppm):
    """mur-rideau dans l'image lointaine : une bande de verre par étage"""
    y = m['y0']
    while y < m['y1'] - .8: a, z = int((f['v1'] - min(y + m['et'] - .3, m['y1'])) * ppm), int((f['v1'] - y - m['al']) * ppm); im[max(0, a):max(0, z)] = np.float32(T) * .34 + np.float32([46, 42, 37]); y += m['et']
    return im
def facade(b, f, P, sans_px=False):
    """-> dict(e=description, px=octets, lo=octets, T=teinte, etat='bon'|'partiel'|'illisible'|'mur', n=mur vraiment vu en m²)"""
    e = base(f, b); H = f['v1'] - f['v0']; r_ = dict(e=e, px=None, lo=None, T=None, etat='illisible', vu=0., n=0.); rue = f['cl'] == 'rue'
    ppm = PPM if rue and (grande(f.get('rue')) or central(f) and f['L'] < 22) else 12 if rue else 8 if f['cl'] == 'cour' else 5
    if H < .5 or not f['src'] and not rue: return r_
    a = apprete(f, ppm, not rue)
    if rue and H > 3.2 and f['L'] > 1.8 and not peinture(f):   # ce que l'avion ne voit pas, la rue le montre
        try: a = marie(f, b, next(i for i, g in enumerate(b['facades']) if g is f), a, ppm) or a
        except Exception as x: print('  ! rue', b['id'], type(x).__name__, x, flush=True)
    if a is None or a['res'] < 5.2 or a['cos'] < .2: return r_
    vis = ~a['cache']; r_['res'] = a['res']; q = cle(f) + (('rue',) if 'rue' in a or 'seul' in a else ()); c0 = n0 = None
    if q in P: p = probas(P[q])
    elif utile(f) and not peinture(f) and vis.mean() >= .12 and (rue or vis.sum() > 22 * ppm * ppm and vis.mean() > .3 and ouverture(f) > .33):      # au fond d'une cour étroite, fenêtres composées plutôt que lues : on ne les voit que d'avion   # lecture par le réseau, sur l'image à la lumière normalisée
        c0, _ = corrige(a['g'], a['m'], a['cache'], a['omb'], a['genre']); n0 = norme(c0, vis); n0[~vis] = 128; p = segmente_vu(n0, vis, ppm, finesse(f)); P[q] = comprime(p) if central(f) else None; P['neuf'] = 1
    else:
        p = None
        if utile(f) and not peinture(f) and vis.mean() >= .12 and f['L'] * H > 25:      # on garde sa couleur ; l'export compose ses fenêtres d'après une vraie façade
            T, lum, n = mesure_teinte(a['g'], vis, a['omb'], ppm)
            if T is not None and T.max() > 24: r_.update(T=albedo(T, lum, b['style']), Tb=T, lum=lum, n=.4 * n / ppm ** 2, vu=float(vis.mean()))
            return r_
    chroma = .045 if a['genre'] == 'ombre' else .09
    if peinture(f) and vis.mean() > .4 and f['L'] * H > 25:   # mur peint : la photo elle-même, éclairage retiré, sans fenêtre ni rez-de-chaussée ajoutés
        c, _ = corrige(a['g'], a['m'], a['cache'], a['omb'], a['genre']); c = bouche(c, vis); lum = 'soleil' if (a['omb'][vis] < .05).mean() > .25 and np.percentile(a['g'][vis].max(1), 80) > 118 else 'ombre'
        Tr = (np.float32([101, 108, 115]) if lum == 'ombre' else np.float32([222, 229, 232])); e_ = float(np.clip(np.percentile(c[vis].max(1), 90) / (150. if lum == 'ombre' else 240.), .55, 1.6)); c = teinte_image(c, Tr * e_, np.float32([178, 196, 206])); k = min(16, 2030 / max(f['L'], H)); g_ = redresse(f, max(ppm, 16))[0] if ppm < 16 else a['g']
        z = c if ppm >= 16 else np.clip(cv2.resize(c.astype(np.float32), (g_.shape[1], g_.shape[0]), interpolation=cv2.INTER_CUBIC) * (g_ + 6.) / (cv2.resize(a['g'], (g_.shape[1], g_.shape[0]), interpolation=cv2.INTER_CUBIC) + 6.), 0, 255)
        r_.update(etat='peint', vu=float(vis.mean()), n=float(vis.sum()) / ppm ** 2, lo=enc(cv2.resize(np.uint8(np.clip(c, 0, 255)), taille(f, 6), interpolation=cv2.INTER_AREA)), px=enc(cv2.resize(np.uint8(np.clip(z, 0, 255)), taille(f, k), interpolation=cv2.INTER_AREA))); e['mp'] = f['peint']; return r_
    if p is None:                                             # mur aveugle ou minuscule
        if vis.mean() < .12: return r_
        c, _ = corrige(a['g'], a['m'], a['cache'], a['omb'], a['genre']); c = bouche(c, vis); con = contour(f, vis.shape[1], vis.shape[0], ppm) > 0
        g = int(.36 * ppm) | 1; N = np.ones((g, g), np.uint8); rac = np.zeros(vis.shape, bool)
        for q in ((a['omb'] > .5) if a['genre'] == 'mixte' else None, a['cache']):
            if q is not None and q.any() and not q.all(): q = q.astype(np.uint8); rac |= cv2.dilate(q, N) != cv2.erode(q, N)
        det = vis & con & ~rac; M, Z, Zo = carte(c, det, det, ppm, 0, vis, chroma); T, lum, n = mesure_teinte(a['g'], vis & con & Z, a['omb'], ppm)
        if T is None: return r_
        Tv = albedo(T, lum, b['style']); c = pose(M, Tv, Zo, T, lum, b['style']); r_.update(T=Tv, Tb=T, etat='mur', vu=float(vis.mean()), n=n / ppm ** 2, lum=lum); r_['lo'] = enc(reduit(c, f, ppm_loin(f)))
        if rue and H > 2.5 and f['L'] > 1.2: r_['px'] = enc(reduit(c, f, ppm_proche(f)))
        if rue and H > 2.4 and f['L'] > 1.5 and f['v0'] - max(f['sol'] or [f['v0']]) < 1.5: d = dict(rd=min(f['v1'], max(f['sol'] or [f['v0']]) + min(H, 3.6)), bas=max(f['sol'] or [f['v0']]), ou=[], li=[]); e['rd'] = rez(f, b, d, None, vis, c, ppm)
        return r_
    if n0 is None: c0, _ = corrige(a['g'], a['m'], a['cache'], a['omb'], a['genre']); n0 = norme(c0, vis); n0[~vis] = 128
    n = n0; d = lit(f, b, n, vis, p, ppm); d['ppm'] = ppm; r = refait(f, b, a, p, d, ppm); mur, det = masques_mur(f, a, p, d, r, ppm)
    M, Z, Zo = carte(r['im'], mur, det, ppm, d.get('comble', 0), ~r['bad'], chroma); T, lum, nm = mesure_teinte(a['g'], mur & ~r['bad'] & Z, a['omb'], ppm)
    if T is None: T, lum, nm = mesure_teinte(a['g'], vis & (matiere_mur(p, vis, ppm) | (r['T'] is None)), a['omb'], ppm)
    if 'seul' in a: lum = 'rue'; r_['seul'] = 1
    r_['vu'] = r['vu']; r_['n'] = nm / ppm ** 2; r_['lum'] = lum; r_['Tb'] = T; reste = f['v1'] - (d['rd'] or f['v0']); attendu = rue and reste > 4 and f['L'] > 4
    if T is not None and T.max() < 25 and len([o for o in d['ou'] if o['vu']]) < 4: T = None; r_['Tb'] = None                     # noir : on ne voit rien
    vues = [o for o in d['ou'] if o['vu']]; assez = r['vu'] > .13 and len(vues) >= 4 and len({o['c'] for o in vues}) >= (2 if f['L'] < 7 else 3)      # un ou deux étages bien lus suffisent : mieux vaut les vraies travées que celles d'un voisin
    if T is None or r['vu'] < (.28 if reste > 8 else .16) and not assez or (attendu and r['vu'] < .45 and len(d['ou']) < 2): r_['T'] = None if T is None or r['vu'] < .05 else albedo(T, lum, b['style']); return r_
    Tv = albedo(T, lum, b['style']); mur_ = pose(M, Tv, Zo, T, lum, b['style'], d.get('comble', 0)); Ti = couleur(r['im'], mur & Z); Ti = Ti if Ti is not None else r['T'] if r['T'] is not None else T; Ti, Tn = neutre(Ti, lum, Tv); im = teinte_image(r['im'], Ti, Tn)
    # couleurs des volets : remesurées sur l'image finale
    for o in d['ou']:
        if o['vu'] and o.get('vf', 0) > .12:
            x0, x1, y0, y1 = [int(v) for v in (o['x0'], o['x1'], o['y0'], o['y1'])]; z = im[y0 + 2:y0 + max(5, int((y1 - y0) * o['vf']) - 1), x0 + 2:max(x0 + 3, x1 - 2)]
            if z.size: o['cv'] = [int(v) for v in np.median(z.reshape(-1, 3), 0)[::-1]]; o['vf'] = 0. if max(o['cv']) < .44 * float(np.max(Tv)) else o['vf']      # vitre sombre et unie, pas un volet
    e['ou'] = ouvertures(f, b, d); e['li'] = lignes(f, b, d); e['q'] = r2(r['vu'])
    if 'rue' in a or 'seul' in a: e['vr'] = 1                  # complétée (ou lue) depuis la rue
    if rue: e['rd'] = rez(f, b, d, p, vis, im, ppm, Tv)
    if rue: moderne(f, b, d, e, p, n, vis, ppm)
    if e.get('rd') and r['lim'] < len(mur) - ppm:              # vraie couleur du mur au rez-de-chaussée (pierre, souvent d'une autre teinte), quand on en voit assez
        z = r['mur'][r['lim']:] & ~r['bad'][r['lim']:]; hau, bas_ = couleur(r['im'], mur & Z), couleur(r['im'][r['lim']:], z) if z.sum() > 2.5 * ppm * ppm else None
        if hau is not None and bas_ is not None: L_ = lambda t: np.power(np.maximum(np.float32(t), 2) / 255, 2.2); e['rd']['tm'] = [int(round(v)) for v in (255 * np.power(np.clip(L_(Tv) * np.clip(L_(bas_) / L_(hau), .3, 1.6), 0, 1), 1 / 2.2))[::-1]]
    lim = r['lim']; br = (e.get('mr') or {}).pop('br', 0)
    if br: mur_ = np.broadcast_to(np.float32(Tv), mur_.shape).copy(); d['ou'] = []
    loin = peint_mr(mur_.copy(), f, e['mr'], Tv, ppm) if br else fenetres(mur_.copy(), im, d, Tv, ppm)
    if e['rd']: loin[lim:] = Tv; loin = peint_rez(loin, f, e['rd'], d['bas'], Tv, np.zeros(vis.shape, bool), ppm)
    r_['lo'] = enc(reduit(loin, f, ppm_loin(f)))
    if rue and not sans_px:                                   # le mur seul : la 3D pose fenêtres, volets et balcons ; sous rd.y, l'équipe boutiques dessine
        if e['rd']: mur_[min(len(mur_), lim + int(.5 * ppm)):] = Tv
        r_['px'] = enc(reduit(np.clip(mur_, 0, 255), f, ppm_proche(f)))
    r_.update(T=Tv, v=VERSION, etat='bon' if r['vu'] > .72 else 'partiel', Ly=[tuple(v / ppm for v in t) for t in r['Ly']], Lx=[tuple(v / ppm for v in t) for t in r['Lx']], rd=d['rd'], bas=d['bas'])
    if rue and r['vu'] > .8 and len(r['Ly']) > 1 and len(r['Lx']) > 1 and a['res'] > 9: r_['don'] = 1
    return r_

def immeuble(b, dos, mon):
    t = f"{dos}{b['id']}.pkl"
    P = lis(b); F = []
    for f in b['facades']:
        try: r = facade(b, f, P)                             # les monuments aussi gardent leur image proche : elle sert quand leur modèle n'est pas chargé (petits appareils)
        except Exception as x:
            print('  !', b['id'], f['cl'], type(x).__name__, x, flush=True); r = dict(e=base(f, b), px=None, lo=None, T=None, etat='illisible', vu=0.)
        F.append(r)
    if P.pop('neuf', 0) and central(max(b['facades'], key=lambda f: f['L'], default=dict(o=(9e9, 0)))): garde(b, P)
    try: tt, T = toiture(b)
    except Exception as x: print('  ! toit', b['id'], type(x).__name__, x, flush=True); tt, T = [165, 95, 70], None
    try: ch = souches(b) if b['h'] > 7 else []
    except Exception as x: print('  ! souches', b['id'], type(x).__name__, x, flush=True); ch = []
    pickle.dump(dict(v=VERSION, sg=signature(b), F=F, tt=tt, T=T, ch=ch), open(t + '.tmp', 'wb'), protocol=4); os.replace(t + '.tmp', t)

if __name__ == '__main__':
    a = sys.argv[1:]; dur = float(a[a.index('--duree') + 1]) if '--duree' in a else 1e9; t0 = time.time(); n = 0; mon = {i for m in json.load(open(R + '/public/ville/monuments/emprises.json')) for i in m.get('ids_batiments', [])} if os.path.exists(R + '/public/ville/monuments/emprises.json') else set(); ids = set(a[a.index('--ids') + 1].split(',')) if '--ids' in a else None
    for s in [x for x in a if re.fullmatch(r'-?\d+,-?\d+', x)]:
        I, J = map(int, s.split(',')); dos = f'{F_}s_{I}_{J}/'; os.makedirs(dos, exist_ok=True); prepare(I, J)
        for T in secteur(I, J).values():
            for b in T:
                p = f"{dos}{b['id']}.pkl"
                if ids is not None and b['id'] not in ids or '--refaire' not in a and fait_a_jour(p, b): continue
                immeuble(b, dos, mon); n += 1
                if time.time() - t0 > dur: print('pause', s, n, flush=True); sys.exit(3)
        print(s, 'traité', n, round(time.time() - t0), 's', flush=True)
