"""Toits : image propre (ombres portées atténuées, exposition égalisée), matière, teinte."""
from lumiere import *
PT = 6                                       # pixels par mètre de travail
_om = {}
@nb.njit(cache=True)
def _ombre(H, i0, j0, n, m, sx, sz, sy, out):
    nz, nx = H.shape
    for j in range(m):
        for i in range(n):
            a, b = i0 + i, j0 + j
            if a < 0 or b < 0 or a >= nx or b >= nz or H[b, a] < -900: continue
            y = H[b, a] + .5; x = a + .5; z = b + .5
            for k in range(160):
                x += sx; z += sz; y += sy; p, q = int(x), int(z)
                if p < 0 or q < 0 or p >= nx or q >= nz or k > 2 and y > 175: break
                if H[q, p] > y + .15: out[j, i] = 1; break
def ombre_toits(b):
    """carte (pas 0,5 m) des ombres portées sur les toits autour de l'immeuble"""
    H, _, x0, z0, pas = masques(); H = np.asarray(H); X0, Z0, X1, Z1 = b['emprise'].bounds; i0, j0 = int((X0 - x0) / pas) - 2, int((Z0 - z0) / pas) - 2; n, m = int((X1 - X0) / pas) + 5, int((Z1 - Z0) / pas) + 5
    S = vers(soleil(None, b['c'][0]), 50); k = 1 / math.hypot(S[0], S[2]); out = np.zeros((m, n), np.uint8); _ombre(H, i0, j0, n, m, S[0] * k, S[2] * k, S[1] * k * pas, out)
    return out, x0 + i0 * pas, z0 + j0 * pas, pas
def plan3(r): A = np.c_[r[:, 0], r[:, 2], np.ones(len(r))]; return np.linalg.lstsq(A, r[:, 1], rcond=None)[0]
def fiche(b):
    t = b['toit'] or ''; return 'ardoise' if t.startswith('ARDOISES') and 'TUILES' not in t else 'zinc' if 'ZINC' in t and 'TUILES' not in t else 'toit_bitume' if t.startswith('BETON') else 'tuile_canal' if 'TUILES' in t else None
def toiture(b, ppl=3.3):
    """-> (teinte moyenne [r,g,b], [{m, lo: octets ou None, uv: [[px,py]…]}] dans l'ordre de b['toits'])"""
    out = []; cols = []
    if not b['toits']: return [165, 95, 70], out
    om = ombre_toits(b) if not b['emprise'].is_empty else None; pieces = []
    for t in b['toits']:
        e = dict(m=None, lo=None, uv=None, pente=0.); out.append(e); r = t['r']
        if len(r) < 3: continue
        n = np.zeros(3)
        for k in range(1, len(r) - 1): n += np.cross(r[k] - r[0], r[k + 1] - r[0])
        a3 = np.linalg.norm(n) / 2; e['aire'] = a3; e['pente'] = math.degrees(math.acos(min(1, abs(n[1]) / max(2 * a3, 1e-6))))
        if t['tex'] is None or a3 < .2: continue
        g = image(t['tex'])
        if g is None: continue
        Hh, Ww = g.shape[:2]; q = np.c_[t['uv'][0][:, 0] * Ww, (1 - t['uv'][0][:, 1]) * Hh]; a2 = cv2.contourArea(q.astype(np.float32))
        if a2 < 6: continue
        k = min(1, PT * math.sqrt(a3 / a2)); x0, y0 = np.maximum(np.floor(q.min(0)).astype(int) - 2, 0); x1, y1 = np.minimum(np.ceil(q.max(0)).astype(int) + 2, [Ww, Hh]); c = g[y0:y1, x0:x1]
        if min(c.shape[:2]) < 2: continue
        w, h = max(2, round(c.shape[1] * k)), max(2, round(c.shape[0] * k)); z = cv2.resize(c, (w, h), interpolation=cv2.INTER_AREA); q2 = (q - [x0, y0]) * [w / c.shape[1], h / c.shape[0]]
        m = np.zeros((h, w), np.uint8); cv2.fillPoly(m, [np.round(q2).astype(np.int32)], 1); m = m > 0
        if m.sum() < 4: m[:] = True
        # position au sol de chaque pixel -> ombre portée prévue
        o = np.zeros((h, w), bool)
        if om is not None and len(q2) >= 3 and a3 > 4:
            A, *_ = np.linalg.lstsq(np.c_[q2, np.ones(len(q2))], r[:, [0, 2]], rcond=None); yy, xx = np.mgrid[0:h, 0:w]; X = np.c_[xx.ravel(), yy.ravel(), np.ones(w * h)] @ A; i = np.clip(((X[:, 0] - om[1]) / om[3]).astype(int), 0, om[0].shape[1] - 1); j = np.clip(((X[:, 1] - om[2]) / om[3]).astype(int), 0, om[0].shape[0] - 1); o = om[0][j, i].reshape(h, w) > 0
        pieces.append((e, z, m, o, q2, a3))
    # éclairage : gain ombre -> lumière commun à l'immeuble, puis pans ramenés à la même clarté
    LUM = []; 
    for e, z, m, o, q2, a3 in pieces:
        L = mil(z.astype(np.float32)); y = np.log(L.max(2) + .003); ref = np.percentile(y[m], 72); s = (y < ref - .62) & m
        if o.any(): s |= cv2.dilate(o.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool) & (y < ref - .38)
        s = cv2.morphologyEx(s.astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)) > 0
        lum = m & ~s
        if s.sum() > 6 and lum.sum() > 12:
            rr = np.clip(mdn0(L[lum & (y >= np.median(y[lum]))]) / np.maximum(mdn0(L[s]), 2e-3), 1, 7); f_ = cv2.GaussianBlur(s.astype(np.float32), (0, 0), .7)[..., None]; L = L * (1 + (rr - 1) * f_ * .92)
        elif o[m].mean() > .8 and np.exp(ref) < .2: L = L * 3.0
        med = mdn0(L[m]); LUM.append((e, L, m, q2, a3, med))
    if not LUM: return [165, 95, 70], [dict(m=e['m'] or fiche(b) or 'tuile_canal', lo=None, uv=None) for e in out]
    fi = fiche(b); rouge = lambda c: (c[2] - c[0]) / max(1e-4, c[2] + c[0])
    LUM = [t for t in LUM if np.isfinite(t[5]).all()]
    if not LUM: return [165, 95, 70], [dict(m=e['m'] or fi or 'tuile_canal', lo=None, uv=None) for e in out]
    CIB = dict(tuile_canal=np.array([.062, .115, .30]), tuile_plate=np.array([.062, .11, .28]), zinc=np.array([.30, .29, .27]), ardoise=np.array([.105, .095, .088]), toit_bitume=np.array([.20, .20, .20]))
    for e, L, m, q2, a3, med in LUM:
        ro = rouge(med); p = e['pente']; cl = med.max()
        e['m'] = 'tuile_canal' if ro > .30 or (ro > .2 and p > 8 and (fi or '').startswith('tuile')) else 'toit_bitume' if p < 5 else 'ardoise' if (fi == 'ardoise' or (p > 45 and cl < .22)) else 'zinc'
        if e['m'] == 'tuile_canal' and p > 45: e['m'] = 'tuile_plate'
        c = CIB[e['m']]; g = (c.max() / max(cl, 2e-3)) ** .62; te = med * g; q_ = .28 if e['m'].startswith('tuile') else .8; te = te * (1 - q_) + (c / c.max() * te.max()) * q_; G = te / np.maximum(med, 1e-4); G = np.clip(G, .2, 6)
        z = L * G
        if not e['m'].startswith('tuile'): y = z.max(2, keepdims=True); z = z * .35 + y * (te / te.max()) * .65      # gris : le bleu du ciel s'en va
        k = z.max(2, keepdims=True); z = np.where(k > .8, z * (.8 + .2 * (1 - np.exp(-(k - .8) / .2))) / np.maximum(k, 1e-3), z); z = mil(z, True); cols.append((te, a3))
        f = min(1, ppl / PT); w, h = max(2, round(z.shape[1] * f)), max(2, round(z.shape[0] * f)); me = cv2.erode(m.astype(np.uint8), np.ones((3, 3), np.uint8)) if m.sum() > 60 else m.astype(np.uint8)
        from refait import bouche
        z = bouche(z, me if me.any() else m); z = cv2.resize(np.clip(z, 0, 255).astype(np.uint8), (w, h), interpolation=cv2.INTER_AREA)
        e['lo'] = cv2.imencode('.jpg', z, [cv2.IMWRITE_JPEG_QUALITY, 94])[1].tobytes(); e['uv'] = [[round(float(a_ * w / m.shape[1]), 1), round(float(b_ * h / m.shape[0]), 1)] for a_, b_ in q2]
    T = np.average([c for c, _ in cols], axis=0, weights=[a for _, a in cols]); dom = max(('tuile_canal', 'zinc', 'ardoise', 'toit_bitume', 'tuile_plate'), key=lambda m: sum(e.get('aire', 0) for e in out if e['m'] == m))
    for e in out: e['m'] = e['m'] or fi or dom
    return [int(v) for v in mil(T, True)[::-1]], out

def souches(b):
    """souches de cheminées repérées sur la photo : bloc qui n'a pas la couleur du toit et qui porte une ombre du côté opposé au soleil
    -> [[x, z, dx, dz, longueur, largeur, y bas, y haut], …]"""
    H, _, x0, z0, pas = masques(); S = vers(soleil(None, b['c'][0]), 50); an = -np.array([S[0], S[2]]) / math.hypot(S[0], S[2]); out = []; K = 8
    if b['emprise'].is_empty: return out
    om = ombre_toits(b); fr = max((f for f in b['facades'] if f['cl'] == 'rue'), key=lambda f: f['L'], default=None) or max(b['facades'], key=lambda f: f['L'], default=None); d0 = np.array(fr['d']) if fr else np.array([1., 0.]); axes = [d0, np.array([-d0[1], d0[0]])]
    for t in b['toits']:
        r = t['r']
        if t['tex'] is None or len(r) < 3: continue
        g = image(t['tex'])
        if g is None: continue
        P = plan3(r); pente = math.degrees(math.atan(math.hypot(P[0], P[1]))); aire = abs(cv2.contourArea(r[:, [0, 2]].astype(np.float32)))
        if aire < 6 or pente > 50: continue
        # vue du dessus : K px par mètre, x vers la droite, z vers le bas
        X0, Z0 = r[:, 0].min() - .3, r[:, 2].min() - .3; w, h = int((np.ptp(r[:, 0]) + .6) * K), int((np.ptp(r[:, 2]) + .6) * K)
        if w * h > 1.2e6: continue
        Hh, Ww = g.shape[:2]; uv = np.c_[t['uv'][0][:, 0] * Ww - .5, (1 - t['uv'][0][:, 1]) * Hh - .5]; A, *_ = np.linalg.lstsq(np.c_[(r[:, 0] - X0) * K, (r[:, 2] - Z0) * K, np.ones(len(r))], uv, rcond=None)
        q0, q1 = np.maximum(uv.min(0).astype(int) - 30, 0), np.minimum(uv.max(0).astype(int) + 30, [Ww, Hh]); z = cv2.GaussianBlur(g[q0[1]:q1[1], q0[0]:q1[0]], (0, 0), 1.0); M = A.T.copy(); M[:, 2] -= q0
        im = cv2.warpAffine(z, M, (w, h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE); m = np.zeros((h, w), np.uint8)
        for q in t['trous']: pass
        cv2.fillPoly(m, [np.round((r[:, [0, 2]] - [X0, Z0]) * K).astype(np.int32)], 1)
        for q in t['trous']: cv2.fillPoly(m, [np.round((np.asarray(q)[:, [0, 2]] - [X0, Z0]) * K).astype(np.int32)], 0)
        m = m > 0
        if m.sum() < 200: continue
        L = cv2.cvtColor(im, cv2.COLOR_BGR2LAB).astype(np.float32); y = im.max(2).astype(np.float32); med = mdn0(L[m]); ec = np.hypot(L[..., 1] - med[1], L[..., 2] - med[2]); ref = mdn(y[m]); som = y < .55 * ref
        # une souche se trahit par son ombre : tache sombre non prévue par les volumes, dont le bout côté soleil touche un bloc qui n'est pas du toit
        X, Z = np.meshgrid(X0 + (np.arange(w) + .5) / K, Z0 + (np.arange(h) + .5) / K); i = np.clip(((X - om[1]) / om[3]).astype(int), 0, om[0].shape[1] - 1); j = np.clip(((Z - om[2]) / om[3]).astype(int), 0, om[0].shape[0] - 1); prevu = cv2.dilate(om[0][j, i], np.ones((5, 5), np.uint8)) > 0
        s_ = cv2.morphologyEx((som & m & ~prevu).astype(np.uint8), cv2.MORPH_OPEN, np.ones((3, 3), np.uint8)); n, lab = cv2.connectedComponents(s_); autre = ((ec > 9) | (y > 1.3 * ref)) & (im.max(2) > 6); so, pe = -an, np.array([an[1], -an[0]])
        for k in range(1, n):
            pts = np.argwhere(lab == k)[:, ::-1] / K; aire_ = len(pts) / K / K
            if not .5 < aire_ < 16: continue
            u, v = pts @ so, pts @ pe; v0, v1 = np.percentile(v, [6, 94]); lg = v1 - v0; tr = np.floor((v - v0) / .25).astype(int); bouts = [(u[tr == q].max(), u[tr == q].min()) for q in range(int(lg / .25) + 1) if (tr == q).sum() > 2]
            if not bouts or lg < .35 or lg > 7: continue
            u1, u0 = mdn([q[0] for q in bouts]), mdn([q[1] for q in bouts]); lon = u1 - u0
            if lon < .7 or aire_ < .4 * lg * lon: continue
            te = [];                                               # bloc au bout de l'ombre, côté soleil
            for q in np.linspace(v0, v1, 9):
                for e_ in (.25, .45, .65): c = (so * (u1 + e_) + pe * q) * K; ix, iy = int(c[0]), int(c[1]); te.append(0 <= ix < w and 0 <= iy < h and autre[iy, ix])
            if np.mean(te) < .5: continue
            c = so * (u1 + .35) + pe * (v0 + v1) / 2; x, zz = X0 + c[0], Z0 + c[1]
            # étendue du bloc le long des deux axes de l'immeuble (la plus grande = longueur)
            et = []
            for d in axes:
                q = [0., 0.]
                for sg in (0, 1):
                    trou = 0
                    for e_ in np.arange(.125, 5, .125):
                        c2 = (c + d * (e_ if sg else -e_) + so * .1) * K; ix, iy = int(c2[0]), int(c2[1])
                        if 0 <= ix < w and 0 <= iy < h and autre[iy, ix] and not som[iy, ix]: q[sg] = e_; trou = 0
                        else: trou += 1
                        if trou > 2: break
                et.append((q[0] + q[1], (q[1] - q[0]) / 2))
            g_ = 0 if et[0][0] >= et[1][0] else 1; d = axes[g_]; la, dec_ = et[g_]; la = max(la, lg * abs(d @ pe)); lb = float(np.clip(et[1 - g_][0], .5, 1.1)); x, zz = x + d[0] * dec_, zz + d[1] * dec_
            la = float(np.clip(la, .7, 5.5)); ht = float(np.clip(lon * 1.12, .9, 3.4)); yb = P[0] * x + P[1] * zz + P[2]
            if any(math.hypot(x - q[0], zz - q[1]) < 1.1 for q in out): continue
            out.append([r2(x), r2(zz), round(float(d[0]), 3), round(float(d[1]), 3), r2(la), r2(lb), r2(yb - .3), r2(yb + ht)])
    return out
if __name__ == '__main__':
    import sys, random
    S = secteur(*map(int, sys.argv[1].split(','))); B = [b for T in S.values() for b in T if b['h'] > 12 and b['toits']]; ims = []
    for b in random.Random(int(sys.argv[2])).sample(B, 14):
        t = max(b['toits'], key=lambda t: abs(cv2.contourArea(t['r'][:, [0, 2]].astype(np.float32)))); r = t['r']; K = 14; X0, Z0 = r[:, 0].min() - 1, r[:, 2].min() - 1; w, h = int((np.ptp(r[:, 0]) + 2) * K), int((np.ptp(r[:, 2]) + 2) * K); g = image(t['tex'])
        if g is None or len(r) < 3: continue
        uv = np.c_[t['uv'][0][:, 0] * g.shape[1], (1 - t['uv'][0][:, 1]) * g.shape[0]]; A, *_ = np.linalg.lstsq(np.c_[(r[:, 0] - X0) * K, (r[:, 2] - Z0) * K, np.ones(len(r))], uv, rcond=None); im = cv2.warpAffine(g, A.T, (w, h), flags=cv2.INTER_AREA | cv2.WARP_INVERSE_MAP); d = im.copy(); cv2.polylines(d, [np.round((r[:, [0, 2]] - [X0, Z0]) * K).astype(np.int32)], True, (255, 0, 255), 1)
        for c in souches(b):
            u, v = np.array(c[2:4]) * c[4] / 2, np.array([-c[3], c[2]]) * c[5] / 2; o = np.array(c[:2]); q = np.array([o + u + v, o + u - v, o - u - v, o - u + v]); cv2.polylines(d, [np.round((q - [X0, Z0]) * K).astype(np.int32)], True, (0, 255, 0), 2); cv2.putText(d, f'{c[7] - c[6] - .3:.1f}', tuple(int(v) for v in (o - [X0, Z0]) * K), 0, .5, (255, 255, 0), 1)
        ims.append((b['id'], [im, d]))
    planche(ims, EQ + 'pl/toits.jpg', W=2000, H=330)
