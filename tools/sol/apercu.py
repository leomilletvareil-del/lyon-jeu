"""Aperçu du sol fabriqué, sans navigateur ni carte graphique : relit t_I_J.pk (et le mobilier, les arbres, les murs du bâti en volumes simples) et dessine une vue. Contrôle seulement : la vraie image vient de tools/photo.mjs.
usage : apercu.py sortie.jpg x z vers_x vers_z [hauteur 1.65] [fov 62] [--t 960x540] [--dessus m]      (plusieurs vues : apercu.py --liste fichier, une par ligne)"""
import sys, os, io, math, pickle, gzip, time, functools
import numpy as np, numba as nb, cv2
from PIL import Image
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); sys.path.insert(0, RAC + '/tools/ville'); import paquet, relief1m as R1
from plan import EQ, SRC, X0, Z0, C
D = (os.environ.get('SOL_SORTIE') or RAC + '/public/ville/sol').rstrip('/') + '/'; A = RAC + '/public/assets/rues/'; lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4).astype(np.float32)
MURC = {'bordure': (.33, .32, .30), 'quai': (.36, .33, .28), 'moellon': (.33, .29, .23), 'beton': (.34, .33, .31), 'fonte': (.03, .034, .036), 'pierre': (.42, .36, .27), 'bois': (.2, .15, .1), 'metal': (.3, .31, .32), 'tun_sol': (.12, .12, .125), 'tun_trottoir': (.3, .3, .29), 'tun_mur': (.62, .60, .55), 'tun_voute': (.33, .32, .3), 'tun_lampe': (1, .95, .8)}
class Lit:
    def __init__(s, b): s.b = np.frombuffer(b, np.uint8); s.o = 0
    def pris(s, n): a = s.b[s.o:s.o + n]; s.o = (s.o + n + 3) & ~3; return a
    def plans(s, n, c): q = s.pris(n * c * 2).reshape(2, c, n).astype(np.uint32); z = q[0] | q[1] << 8; d = (z >> 1).astype(np.int64) ^ -(z & 1).astype(np.int64); return (np.cumsum(d, 1) & 65535).T
    def plansi(s, n): q = s.pris(n * 3).reshape(3, n).astype(np.int64); return suite(q[0] | q[1] << 8 | q[2] << 16)
@nb.njit(cache=True)
def suite(v):
    a = np.empty(len(v), np.int64); m = 0
    for i in range(len(v)):
        x = m - v[i]; a[i] = x
        if x >= m: m = x + 1
    return a
def tuile(m, b, d, i, j):
    """une tuile -> dict(nappe, murs, marques) en repère du monde"""
    L = Lit(b); k = 136 / 65535 * d['p']; n = d['nv']; X, Z = X0 + i * 128, Z0 + j * 128; pose = lambda q: np.stack([q[:, 0] * k - 4 + X, q[:, 1] * d['ys'] + d['y0'], q[:, 2] * k - 4 + Z], 1); o = {}
    P = pose(L.plans(n, 3)); a = L.pris(n * 6).reshape(6, n); N = np.stack([a[0].view(np.int8), np.zeros(n), a[1].view(np.int8)], 1) / 124.; N[:, 1] = np.sqrt(np.maximum(1 - N[:, 0] ** 2 - N[:, 2] ** 2, .01)); o['nappe'] = dict(P=P, N=N, om=a[2] / 100., an=a[3] * math.pi / 240, mat=a[4], pal=np.asarray(m['pal'])[a[5]], I=L.plansi(d['ni']).reshape(-1, 3))
    if d.get('vv'):
        v = d['vv']; q = L.plans(v, 5); P = pose(q); a = L.pris(v * 4).reshape(4, v); I = L.plansi(d['vi']); o['murs'] = [(g, P, np.stack([a[0].view(np.int8), a[1].view(np.int8), a[2].view(np.int8)], 1) / 124., a[3] / 250., I[s:s + c].reshape(-1, 3), q[:, 3:5] / d['u']) for g, s, c in d['vg']]
    if d.get('bo'):
        q = L.plans(sum(d['bo']), 5); R, I, s0 = [], [], 0
        for c in d['bo']:
            p = pose(q[s0:s0 + c]); h, hi = q[s0:s0 + c, 3] * d['ys'] + d['y0'], q[s0:s0 + c, 4] * d['ys'] + d['y0']; s0 += c; t = np.gradient(p[:, [0, 2]], axis=0); t /= np.maximum(np.hypot(*t.T), 1e-9)[:, None]; nx, nz = t[:, 1], -t[:, 0]; b = sum(len(r) for r in R); m = np.maximum(h - .018, p[:, 1])
            R += [np.c_[p[:, 0], p[:, 1] - .02, p[:, 2]], np.c_[p[:, 0], m, p[:, 2]], np.c_[p[:, 0] + nx * .02, h + .004, p[:, 2] + nz * .02], np.c_[p[:, 0] + nx * .24, hi + .003, p[:, 2] + nz * .24]]; i = np.arange(c - 1); I += [np.concatenate([np.stack([b + r * c + i, b + r * c + i + 1, b + r * c + c + i + 1], 1), np.stack([b + r * c + i, b + r * c + c + i + 1, b + r * c + c + i], 1)]) for r in range(3)]
        P = np.concatenate(R); I = np.concatenate(I); N = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]; K_ = np.arange(len(I) * 3).reshape(-1, 3); o.setdefault('murs', []).append(('bordure', P[I].reshape(-1, 3), np.repeat(N, 3, 0), np.ones(len(I) * 3), K_, None))
    o['marques'] = []
    for nom, v, ni in d.get('m', []): q = L.plans(v, 6); c = q[:, 5]; o['marques'].append((nom, pose(q), np.stack([(c >> 11 & 31) / 31, (c >> 5 & 63) / 63, (c & 31) / 31], 1), q[:, 3:5] / 4096, L.plansi(ni).reshape(-1, 3)))
    return o
@nb.njit(cache=True)
def rase(V, I, zb, ib, wa, wb, base, W, H, f, biais):
    """triangles en repère caméra (x droite, y haut, z avant) ; garde le plus proche : numéro, poids"""
    for t in range(len(I)):
        q = np.empty((4, 6)); k = 0; a = V[I[t]]                              # coupe au plan proche, sommets avec leurs poids
        for e in range(3):
            p, r = a[e], a[(e + 1) % 3]; dp, dr = p[2] - .06, r[2] - .06
            if dp >= 0: q[k, :3] = p; q[k, 3:] = 0; q[k, 3 + e] = 1; k += 1
            if dp * dr < 0: s = dp / (dp - dr); q[k, :3] = p + (r - p) * s; q[k, 3:] = 0; q[k, 3 + e] = 1 - s; q[k, 3 + (e + 1) % 3] = s; k += 1
        for n in range(1, k - 1):
            x = np.empty(3); y = np.empty(3); iz = np.empty(3); ii = (0, n, n + 1)
            for e in range(3): z = q[ii[e], 2]; iz[e] = 1 / z; x[e] = W / 2 + f * q[ii[e], 0] / z; y[e] = H / 2 - f * q[ii[e], 1] / z
            ar = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0])
            if abs(ar) < 1e-9: continue
            i0, i1 = max(0, int(math.floor(x.min()))), min(W - 1, int(math.ceil(x.max()))); j0, j1 = max(0, int(math.floor(y.min()))), min(H - 1, int(math.ceil(y.max())))
            for j in range(j0, j1 + 1):
                for i in range(i0, i1 + 1):
                    px, py = i + .5, j + .5; b1 = ((px - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (py - y[0])) / ar; b2 = ((x[1] - x[0]) * (py - y[0]) - (px - x[0]) * (y[1] - y[0])) / ar; b0 = 1 - b1 - b2
                    if b0 < -1e-6 or b1 < -1e-6 or b2 < -1e-6: continue
                    w = b0 * iz[0] + b1 * iz[1] + b2 * iz[2]
                    if w * (1 + biais) > zb[j, i]: c0, c1, c2 = b0 * iz[0] / w, b1 * iz[1] / w, b2 * iz[2] / w; zb[j, i] = w; ib[j, i] = base + t; wa[j, i] = c0 * q[ii[0], 3] + c1 * q[ii[1], 3] + c2 * q[ii[2], 3]; wb[j, i] = c0 * q[ii[0], 4] + c1 * q[ii[1], 4] + c2 * q[ii[2], 4]
@functools.lru_cache(1)
def matieres():
    d = paquet.lit(A + 'sol_haute.pk'); m = d['meta']; o = []
    for n in m['noms']: c = lin(np.asarray(Image.open(io.BytesIO(bytes(d[n + '.c']))).convert('RGB')).astype(np.float32) / 255); t = m['table'][n]; M = [c / np.maximum(np.array(t[4:7], np.float32), 1e-3)]; [M.append(cv2.resize(M[-1], None, fx=.5, fy=.5, interpolation=cv2.INTER_AREA)) for _ in range(8)]; o.append((t[0], M))
    return m['noms'], o
@functools.lru_cache(8)
def secteur(I, J):
    f = f'{D}t_{I}_{J}.pk'
    if not os.path.exists(f): return None
    d = paquet.lit(f); im = lambda n: np.asarray(Image.open(io.BytesIO(bytes(d[n]))).convert('RGB')) if n in d else None; return d, d['meta'], im('teinte'), im('feuilles')
def boites(x, z, r):
    """bâti, mobilier et arbres en volumes simples : [(P, I, couleur)]"""
    o = []
    for I in range(int((x - r - X0) // C), int((x + r - X0) // C) + 1):
        for J in range(int((z - r - Z0) // C), int((z + r - Z0) // C) + 1):
            f = f'{SRC}bati_{I}_{J}.pkl'; P, T, k = [], [], 0
            if os.path.exists(f):
                for a, h, y in pickle.load(open(f, 'rb')):
                    c = np.asarray(a[0])[:, :2]
                    if np.abs(c - [x, z]).max(1).min() > r or h < 2.2: continue
                    n = len(c); P.append(np.concatenate([np.c_[c[:, 0], np.full(n, y - 1.5), c[:, 1]], np.c_[c[:, 0], np.full(n, y + h), c[:, 1]]])); i = np.arange(n - 1); T += [np.stack([i, i + 1, i + n + 1], 1) + k, np.stack([i, i + n + 1, i + n], 1) + k]; k += 2 * n
                if P: o.append((np.concatenate(P), np.concatenate(T), (.42, .36, .29)))
            f = f'{D}m_{I}_{J}.pk'
            if os.path.exists(f):
                d = paquet.lit(f); q = np.frombuffer(d['inst'], np.uint16).reshape(-1, 4); ty = d['meta']['types']; P, T, k = [], [], 0; TA = {'candelabre': (.09, 4.4, .09), 'candelabre_double': (.12, 5.6, .5), 'mat_crosse': (.09, 7, .3), 'mat_place': (.09, 4.6, .1), 'banc': (.95, .85, .3), 'banc_droit': (.9, .45, .25), 'banc_pierre': (.95, .45, .25), 'corbeille': (.2, 1.1, .2), 'abribus': (2, 2.5, .75), 'sucette': (.68, 2.55, .1), 'arceau': (.38, .82, .03), 'potelet': (.05, 1.07, .05), 'borne_pierre': (.2, .68, .2), 'velo_station': (.12, 1., .8), 'silo': (.68, 1.65, .55), 'armoire': (.57, 1.35, .2), 'mat_couronne': (.2, 15, .2)}
                for a, b, c, t in q:
                    n = ty[t & 255]; px, pz = X0 + I * C + a / 100, Z0 + J * C + b / 100
                    if abs(px - x) > r or abs(pz - z) > r or n == 'console': continue
                    w, h, e = TA.get(n, (.2, 1., .2)); y = float(R1.sol(px, pz)) + .1; s, u = math.sin(c / 65536 * 6.2832), math.cos(c / 65536 * 6.2832); v = np.array([[i * w, j * h, l * e] for j in (0, 1) for i, l in ((-1, -1), (1, -1), (1, 1), (-1, 1))]); P.append(np.stack([px + v[:, 0] * u + v[:, 2] * s, y + v[:, 1], pz - v[:, 0] * s + v[:, 2] * u], 1)); T.append(np.array([[0, 1, 5], [0, 5, 4], [1, 2, 6], [1, 6, 5], [2, 3, 7], [2, 7, 6], [3, 0, 4], [3, 4, 7], [4, 5, 6], [4, 6, 7]]) + k); k += 8
                if P: o.append((np.concatenate(P), np.concatenate(T), (.06, .065, .07)))
            f = f'{D}v_{I}_{J}.pk'
            if os.path.exists(f):
                q = np.frombuffer(paquet.lit(f)['inst'], np.uint8).reshape(-1, 10); xz = q[:, :4].copy().view(np.uint16).reshape(-1, 2) / 100. + [X0 + I * C, Z0 + J * C]; k = 0; P, T = [], []; Pt, Tt, kt = [], [], 0
                for (px, pz), (h, rr, hb) in zip(xz, q[:, [5, 6, 9]] * [.2, .1, .1]):
                    if abs(px - x) > r or abs(pz - z) > r: continue
                    y = float(R1.sol(px, pz)); a = np.arange(8) * math.pi / 4; e = np.concatenate([[[px + rr * s_ * math.cos(b), y + t_, pz + rr * s_ * math.sin(b)] for b in a] for s_, t_ in ((.5, hb), (1, hb + (h - hb) * .35), (.85, hb + (h - hb) * .7), (.2, h))]); P.append(e); i = np.arange(8); g = (i + 1) % 8
                    for l in range(3): T += [np.stack([i + 8 * l, g + 8 * l, g + 8 * l + 8], 1) + k, np.stack([i + 8 * l, g + 8 * l + 8, i + 8 * l + 8], 1) + k]
                    k += 32; rt = .02 * h; Pt.append(np.concatenate([[[px + rt * math.cos(b), y + t_, pz + rt * math.sin(b)] for b in a[::2]] for t_ in (0, hb + .5)])); i = np.arange(4); g = (i + 1) % 4; Tt += [np.stack([i, g, g + 4], 1) + kt, np.stack([i, g + 4, i + 4], 1) + kt]; kt += 8
                if P: o += [(np.concatenate(P), np.concatenate(T), (.05, .085, .025)), (np.concatenate(Pt), np.concatenate(Tt), (.16, .13, .10))]
    return o
def vue(f, x, z, vx, vz, h=1.65, fov=62., tang=None, W=960, H=540, dessus=0., portee=190., sol=np.array([.52, .62, .58])):
    t0 = time.time(); S = []; G = []; n = 0; y0 = float(R1.sol(x, z)); pt = R1.lit('p', x, z); y0 = float(pt) if np.isfinite(pt) and h < 90 else y0
    if dessus: E = np.array([x, y0 + dessus, z]); av = np.array([0, -1., 0]); dr = np.array([1., 0, 0]); ht = np.array([0, 0, -1.])
    else: E = np.array([x, y0 + h, z]); T = np.array([vx, float(R1.sol(vx, vz)) + 1.6 if tang is None else E[1] + math.hypot(vx - x, vz - z) * math.tan(math.radians(tang)), vz]); av = T - E; av /= np.linalg.norm(av); dr = np.cross(av, [0, 1, 0]); dr /= np.linalg.norm(dr); ht = np.cross(dr, av)
    K = np.stack([dr, ht, av]); fo = H / 2 / math.tan(math.radians(fov) / 2); zb = np.zeros((H, W)); ib = np.full((H, W), -1, np.int64); wa = np.zeros((H, W)); wb = np.zeros((H, W)); marq = []
    def met(P, I, **k):
        nonlocal n
        if not len(I): return
        rase((P - E) @ K.T, I.astype(np.int64), zb, ib, wa, wb, n, W, H, fo, 0.); S.append((n, P, I, k)); n += len(I)
    for i in range(int((x - portee - X0) // 128), int((x + portee - X0) // 128) + 1):
        for j in range(int((z - portee - Z0) // 128), int((z + portee - Z0) // 128) + 1):
            q = secteur(i // 4, j // 4)
            if q is None: continue
            d, m, te, fe = q; e = m['t'].get(f'{i}_{j}'); dd = max(X0 + i * 128 - x, x - X0 - i * 128 - 128, Z0 + j * 128 - z, z - Z0 - j * 128 - 128, 0); niv = 0 if dd < 60 else 1
            if not e or not (e[niv] or e[1]): continue
            niv = niv if e[niv] else 1; o = tuile(m, bytes(d[f'{i}_{j}_{niv}']), e[niv], i, j); a = o['nappe']; met(a['P'], a['I'], g='nappe', N=a['N'], om=a['om'], an=a['an'], mat=a['mat'], pal=a['pal'], q=q, IJ=(i // 4, j // 4))
            for g, P, N, om, I, uv in o.get('murs', []):
                if g != 'grille': met(P, I, g='mur', N=N, om=om, c=MURC.get(g, (.3, .3, .3)))
            marq += o['marques']
    for P, I, c in boites(x, z, portee if not dessus else dessus * 1.3): met(P, I, g='boite', c=c)
    im = np.zeros((H, W, 3), np.float32); im[:] = np.linspace(1, .55, H)[:, None, None] * np.array([.42, .60, .95]) * .9; dist = np.where(zb > 0, 1 / np.maximum(zb, 1e-9), 1e9); noms, M = matieres(); Pm = np.zeros((H, W, 3)); ombre = np.zeros((H, W), bool)
    for b, P, I, k in S:
        s = (ib >= b) & (ib < b + len(I))
        if not s.any(): continue
        t = I[ib[s] - b]; u, v = wa[s][:, None], wb[s][:, None]; w = 1 - u - v; p = P[t[:, 0]] * u + P[t[:, 1]] * v + P[t[:, 2]] * w; Pm[s] = p
        if k['g'] == 'boite': N = np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]]); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]; N *= np.sign(((E - p) * N).sum(1))[:, None]; al = np.tile(np.array(k['c']), (len(p), 1))
        else:
            N = k['N'][t[:, 0]] * u + k['N'][t[:, 1]] * v + k['N'][t[:, 2]] * w; om = (k['om'][t[:, 0]][:, None] * u + k['om'][t[:, 1]][:, None] * v + k['om'][t[:, 2]][:, None] * w)
            if k['g'] == 'mur': al = np.array(k['c']) * om
            else:
                ma, an = k['mat'][t[:, 0]], k['an'][t[:, 0]]; al = lin(k['pal'][t[:, 0]].astype(np.float32) / 255) * om; I_, J_ = k['IJ']; tx = np.clip(p[:, 0] - X0 - I_ * C, 0, 511).astype(int); tz = np.clip(p[:, 2] - Z0 - J_ * C, 0, 511).astype(int); al = al * np.exp2((k['q'][2][tz, tx].astype(np.float32) - 128) / 127); ds = dist[s]
                for q in np.unique(ma):
                    r = ma == q; T_, L = M[int(q)]; uu = (p[r, 0] * np.cos(an[r]) + p[r, 2] * np.sin(an[r])) / T_; vv = (-p[r, 0] * np.sin(an[r]) + p[r, 2] * np.cos(an[r])) / T_; pas = ds[r] / fo / T_ * 1024 * 1.6; lv = np.clip(np.log2(np.maximum(pas, 1)), 0, 8).round().astype(int); c = np.ones((r.sum(), 3), np.float32)
                    for l in np.unique(lv): z_ = lv == l; g = L[l]; h_ = g.shape[0]; c[z_] = g[(vv[z_] % 1 * h_).astype(int) % h_, (uu[z_] % 1 * h_).astype(int) % h_]
                    al[r] *= c
                if k['q'][3] is not None: fz = k['q'][3][tz, tx, 0] / 255. * .5; rr = np.random.default_rng(1).random(len(p)) < fz; al[rr] = np.array([.13, .075, .025])
        S_ = np.clip((N * (sol / np.linalg.norm(sol))).sum(1), 0, 1); im[s] = al * (S_[:, None] * np.array([2.6, 2.4, 2.1]) + (.45 + .35 * N[:, 1:2]) * np.array([.75, .9, 1.15]))
    # marquages et décalques, dans l'ordre
    AT = np.asarray(Image.open(A + 'decalques.webp').convert('RGBA')).astype(np.float32) / 255; bm = 0
    for nom in ('decalque', 'peinture'):
        for g, P, c, uv, I in marq:
            if g != nom or not len(I): continue
            z2 = zb.copy(); i2 = np.full((H, W), -1, np.int64); a2 = np.zeros((H, W)); b2 = np.zeros((H, W)); rase((P - E) @ K.T, I.astype(np.int64), z2, i2, a2, b2, 0, W, H, fo, .002); s = i2 >= 0
            if not s.any(): continue
            t = I[i2[s]]; u, v = a2[s][:, None], b2[s][:, None]; w = 1 - u - v
            if g == 'peinture': im[s] = c[t[:, 0]] * .62 * 2.2 * .92 + im[s] * .08
            else: q = uv[t[:, 0]] * u + uv[t[:, 1]] * v + uv[t[:, 2]] * w; e = AT[np.clip((q[:, 1] * 2048).astype(int), 0, 2047), np.clip((q[:, 0] * 2048).astype(int), 0, 2047)]; im[s] = im[s] * (1 - e[:, 3:]) + lin(e[:, :3]) * c[t[:, 0]] * 2.3 * e[:, 3:]
    r = np.clip(dist / 900, 0, 1)[..., None] ** 1.2 * (zb[..., None] > 0); im = im * (1 - r * .6) + np.array([.55, .66, .8]) * r * .6; im = im * .62; im = im * (2.51 * im + .03) / (im * (2.43 * im + .59) + .14); im = np.where(im <= .0031308, im * 12.92, 1.055 * np.maximum(im, 1e-6) ** (1 / 2.4) - .055)
    cv2.imwrite(f, (np.clip(im, 0, 1)[..., ::-1] * 255).astype(np.uint8), [1, 90]); print(f, n, 'triangles', round(time.time() - t0, 1), 's', flush=True)
if __name__ == '__main__':
    a = sys.argv[1:]; W, H = 960, 540
    L = [l.split() for l in open(a[1]) if l.strip()] if a[0] == '--liste' else [a]
    for q in L:
        if q[1] == 'cap':                                                    # sortie cap x z cap(degrés, 0 nord, 90 est) [tang -4] [h 1.65] [fov 60]
            x, z, c, *r = map(float, q[2:]); r += [-4, 1.65, 60][len(r):]; vue(q[0], x, z, x + 20 * math.sin(math.radians(c)), z - 20 * math.cos(math.radians(c)), r[1], r[2], r[0]); continue
        de = float(q[q.index('--dessus') + 1]) if '--dessus' in q else 0.; v = [float(k) for k in (q[1:q.index('--dessus')] if de else q[1:])]
        if de: vue(q[0], v[0], v[1], v[0], v[1] - 1, 0, 60., None, 900, 900, de)
        else: vue(q[0], *v)
