"""Studio : petit lancer de rayons (embree) pour juger un véhicule en quelques secondes, sans Chrome ni verrou.
Même développement d'image que le jeu (AgX), rue de studio : façades des deux côtés, ciel, asphalte, soleil. Reflets, ombre portée, occlusion, vitres transparentes."""
import numpy as np
from PIL import Image
from embreex.rtcore_scene import EmbreeScene
from embreex.mesh_construction import TriangleMesh
SOLEIL = np.array([.52, .74, .43]); SOLEIL /= np.linalg.norm(SOLEIL)
def agx(c, expo=1.10, contraste=1.36, sat=1.12, blanc=1.065, bal=(1, 1, 1.05), ombres=(.93, .99, 1.10), hautes=(1.02, 1.0, .975)):
    """Copie numpy de src/rendu/developpe.js."""
    e = np.array([.856627153315983, .137318972929847, .11189821299995, .0951212405381588, .761241990602591, .0767994186031903, .0482516061458583, .101439036467562, .811302368396859]).reshape(3, 3).T
    r = np.array([.6274, .0691, .0164, .3293, .9195, .0880, .0433, .0113, .8956]).reshape(3, 3).T
    c = np.maximum(c*expo*np.array(bal)*1.12, 0) @ r.T @ e.T; c = np.clip((np.log2(np.maximum(c, 1e-10))+12.47393)/16.5, 0, 1); x2 = c*c; x4 = x2*x2
    c = np.maximum(15.5*x4*x2 - 40.14*x4*c + 31.96*x4 - 6.868*x2*c + .4298*x2 + .1191*c - .00232, 0)*blanc; lu = np.array([.2126, .7152, .0722]); l = np.maximum(c @ lu, 1e-4)[..., None]; P = .42
    k = np.where(l < P, P*(l/P)**contraste, 1-(1-P)*np.maximum((1-l)/(1-P), 0)**contraste); q = np.where(c < P, P*(c/P)**contraste, 1-(1-P)*np.maximum((1-c)/(1-P), 0)**contraste)
    c = (c*(k/l))*.65 + q*.35; l = (c @ lu)[..., None]; c = np.maximum(l+(c-l)*sat*1.06, 0); t = np.clip((l-.12)/.6, 0, 1); t = t*t*(3-2*t); c = np.clip(c*(np.array(ombres)*(1-t)+np.array(hautes)*t), 0, 1.2)
    s = np.array([1.1271005818144368, -.1413297634984383, -.14132976349843826, -.11060664309660323, 1.157823702216272, -.11060664309660294, -.016493938717834573, -.016493938717834257, 1.2519364065950405]).reshape(3, 3).T
    r2 = np.array([1.6605, -.1246, -.0182, -.5876, 1.1329, -.1006, -.0728, -.0083, 1.1187]).reshape(3, 3).T
    c = np.maximum(c @ s.T, 0)**2.2 @ r2.T; return np.clip(c, 0, 1)**(1/2.2)
def _h(a): a = np.sin(a*127.1+3.7)*43758.5453; return a-np.floor(a)
def env(p, d, net=1.0):
    """Lumière reçue de la rue dans la direction d depuis p (façades à ±9 m, hauteur 17 m, soleil exclu)."""
    n = len(d); u = np.clip(d[:, 1], 0, 1); t = (1-u)**2.2; ciel = np.array([.16, .30, .62])*(1-t)[:, None] + np.array([.74, .84, .95])*t[:, None]
    nu = np.sin(d[:, 0]*5.1+d[:, 2]*2.3+1.0)*np.sin(d[:, 2]*4.3-d[:, 0]*3.1)+np.sin(d[:, 0]*11+4*d[:, 2])*.35; ciel = ciel + (np.clip(nu-.35, 0, 1)*.45*(u > .05))[:, None]
    out = ciel; sx = np.where(d[:, 0] >= 0, 9.0, -9.0); tx = (sx-p[:, 0])/np.where(np.abs(d[:, 0]) < 1e-5, 1e-5, d[:, 0]); y = p[:, 1]+d[:, 1]*tx; z = p[:, 2]+d[:, 2]*tx; b = np.floor((z+300)/12.5); H = 15.5+4*_h(b+np.where(sx > 0, 0, 7)); mur = (y > 0) & (y < H) & (tx > 0) & (np.abs(z) < 120)
    e = (z+300)/12.5-b; f = (np.abs((e*4) % 1-.5) < .19) & (np.abs((y/3.3) % 1-.52) < .30) & (y > 3.6); rdc = (y < 3.4) & (np.abs((e*3) % 1-.5) < .36); soleil = np.where(sx < 0, 1.0, .30); alb = np.stack([.62-.12*_h(b+9), .55-.12*_h(b+9), .46-.15*_h(b+5)], 1); c = alb*soleil[:, None]*.78 + alb*.12; c[f] = np.array([.10, .12, .14]); c[rdc] = np.array([.09, .085, .08])
    out = np.where(mur[:, None], c, out); sol = d[:, 1] < 0; ts = -p[:, 1]/np.where(sol, d[:, 1], -1); xs = p[:, 0]+d[:, 0]*ts; g = np.where((np.abs(xs) < 5.5)[:, None], np.array([.105, .105, .108]), np.array([.26, .25, .235]))*(np.where(xs > 4.2, .30, 1.0)[:, None]*.85+.12); devant = sol & ((np.abs(xs) < 9) | (tx < 0)); return np.where(devant[:, None], g, out)
class Studio:
    """op : lot opaque ; vi : vitres (facultatif). Attributs du jeu : P, N, F, T (teinte, alpha = peinture), B (rugosité, métal, vernis, occlusion), C (canal)."""
    def __init__(s, op, vi=None, teinte=(.36, .009, .012), metal=0.0, livree=None):
        s.op, s.vi = op, vi if vi is not None and len(vi['F']) else None; s.teinte, s.metal = np.array(teinte, float), metal; s.livree = livree
        s.sc = EmbreeScene(); s.m1 = TriangleMesh(s.sc, op['P'][op['F']].astype('f4'))
        if s.vi is not None: s.sv = EmbreeScene(); s.m2 = TriangleMesh(s.sv, s.vi['P'][s.vi['F']].astype('f4'))
    def _tir(s, sc, o, d): r = sc.run(o.astype('f4'), d.astype('f4'), output=1); return r['primID'], r['tfar'].astype(float), r['u'].astype(float), r['v'].astype(float)
    def _cache(s, o, d, dmax=1e30): return s.sc.run(o.astype('f4'), d.astype('f4'), dists=np.full(len(o), dmax, 'f4'), query='OCCLUDED') >= 0
    def _it(s, L, k, i, u, v): F = L['F'][i]; return L[k][F[:, 0]]*(1-u-v)[:, None] + L[k][F[:, 1]]*u[:, None] + L[k][F[:, 2]]*v[:, None]
    def _matiere(s, L, i, u, v, p):
        T, B = s._it(L, 'T', i, u, v), s._it(L, 'B', i, u, v); base = T[:, :3]**2; pe = np.round(T[:, 3:4]); te = s.teinte if s.livree is None else s.livree(p, s.teinte); mx = np.max(te, -1, keepdims=True); sa = 1-np.min(te, -1, keepdims=True)/np.maximum(mx, 1e-4)
        return np.where(pe > .5, base*te, base), B, pe[:, 0]
    def _ombre(s, L, i, u, v, o, d, t, ao=10, reflet=True, rng=None):
        p = o + d*t[:, None]; n = s._it(L, 'N', i, u, v); n /= np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]; F = L['F'][i]; ng = np.cross(L['P'][F[:, 1]]-L['P'][F[:, 0]], L['P'][F[:, 2]]-L['P'][F[:, 0]]); ng /= np.maximum(np.linalg.norm(ng, axis=1), 1e-12)[:, None]
        dos = (ng*d).sum(1) > 0; ng[dos] *= -1; n[(n*ng).sum(1) < 0] *= -1; col, B, pe = s._matiere(L, i, u, v, p); col[dos & (pe > .5)] = .03; r_, m_, v_ = B[:, 0:1], B[:, 1:2], B[:, 2:3].copy(); v_[dos] = 0
        if s.metal: m_ = np.where(pe[:, None] > .5, s.metal*.62, m_); r_ = np.where(pe[:, None] > .5, .34, r_)
        q = p + ng*.004; nl = np.clip(n @ SOLEIL, 0, 1); jour = np.where((nl > 0) & (ng @ SOLEIL > 0), ~s._cache(q, np.tile(SOLEIL, (len(q), 1))), False)*1.0; vis = np.zeros(len(p)); rng = rng or np.random.RandomState(0)
        for k in range(ao): w = rng.normal(size=(len(p), 3)); w /= np.linalg.norm(w, axis=1)[:, None]; w = ng + w*.98; w /= np.linalg.norm(w, axis=1)[:, None]; vis += ~s._cache(q, w, 2.5)*np.where(w[:, 1] < 0, .55, 1.0)
        vis = vis/max(ao, 1) if ao else B[:, 3]; amb = (np.array([.13, .15, .185])*(.55+.45*n[:, 1:2]) + np.array([.085, .08, .07])*.6)*1.25; kd = col*(1-m_)
        out = kd*(jour[:, None]*nl[:, None]*.92 + amb*vis[:, None]); ndv = np.clip(-(n*d).sum(1), 0, 1)[:, None]; f5 = (1-ndv)**5
        # reflets : couche de base et vernis
        R = d-2*(d*n).sum(1)[:, None]*n; R = np.where((R*ng).sum(1)[:, None] < .01, R+ng*.03, R); R /= np.linalg.norm(R, axis=1)[:, None]; L0 = env(q, R)
        if reflet:
            a, tt, uu, vv = s._tir(s.sc, q, R); k = a >= 0
            if k.any(): c2, _, _ = s._matiere(L, a[k], uu[k], vv[k], q[k]+R[k]*tt[k, None]); L0[k] = c2*.30
        flou = env(q, np.where(R[:, 1:2] < .1, R*[1, .3, 1]+[0, .35, 0], R))*.0 + np.where(R[:, 1:2] > 0, np.array([.42, .47, .55]), np.array([.10, .10, .10])); g = np.clip(r_*2.2, 0, 1); Lb = (L0*(1-g)+flou*g)*np.minimum(1, vis[:, None]*1.5)
        F0 = .04*(1-m_)+col*m_; Fb = F0+(np.maximum(1-r_, F0)-F0)*f5; H = SOLEIL-d; H /= np.linalg.norm(H, axis=1)[:, None]; nh = np.clip((n*H).sum(1), 0, 1)[:, None]
        def ggx(a): a2 = np.maximum(a*a, 1e-4)**1; a2 = a2*a2 if False else a2; return a2/(np.pi*((nh*nh*(a2-1)+1)**2))*.25
        sp = ggx(np.maximum(r_, .06)**2)*jour[:, None]*nl[:, None]*3.0; out = out + Lb*Fb + sp*F0*3; Fc = (.05+.95*f5)*v_; out = out*(1-Fc) + L0*Fc*np.minimum(1, .15+vis[:, None]*1.3) + np.minimum(ggx(np.full_like(r_, .05))*jour[:, None]*nl[:, None]*.35, 9)*v_
        ca = np.round(L['C'][L['F'][i][:, 0]][:, 0]).astype(int); em = np.zeros((len(p), 3))
        for c, e in {2: (2.2, 2.3, 2.5), 1: (1.2, 1.2, 1.1), 3: (.55, .02, .01), 12: (1.5, 1.4, 1.0), 9: (1.6, .8, .1)}.items(): em[ca == c] = e
        return p, out+em*s.feux, n
    feux = 1.0
    def rend(s, oeil, cible, fov=30, W=960, H=540, ss=2, ao=10, graine=0):
        W2, H2 = int(W*ss), int(H*ss); o = np.array(oeil, float); z = np.array(cible, float)-o; z /= np.linalg.norm(z); x = np.cross(z, [0, 1, 0]); x /= np.linalg.norm(x); y = np.cross(x, z); f = np.tan(np.radians(fov/2))/(H2/2)
        X, Y = np.meshgrid(np.arange(W2)+.5-W2/2, H2/2-np.arange(H2)-.5); D = (z + (X*f)[..., None]*x + (Y*f)[..., None]*y).reshape(-1, 3); D /= np.linalg.norm(D, axis=1)[:, None]; I = np.empty((len(D), 3)); rng = np.random.RandomState(graine)
        for a in range(0, len(D), 400000):
            d = D[a:a+400000]; O = np.tile(o, (len(d), 1)); i, t, u, v = s._tir(s.sc, O, d); C = env(O, d); sol = d[:, 1] < -1e-4; ts = np.where(sol, -o[1]/np.where(sol, d[:, 1], -1), 1e9); k = i >= 0; tz = np.where(k, t, ts); so = sol & (ts < np.where(k, t, 1e8)) & (ts < 60)
            if so.any():  # sol : ombre portée et occlusion
                p = O[so]+d[so]*ts[so, None]; xs = p[:, 0]; b = np.where((np.abs(xs) < 5.5)[:, None], np.array([.105, .105, .108]), np.array([.26, .25, .235])); pr = np.hypot(p[:, 0], p[:, 2]) < 14; j = np.where(xs > 4.2, 0., 1.); vi = np.ones(len(p)); q = p+[0, .002, 0]
                if pr.any():
                    jj = ~s._cache(q[pr], np.tile(SOLEIL, (pr.sum(), 1))+rng.normal(size=(pr.sum(), 3))*.004); j[pr] *= jj; w0 = np.zeros(pr.sum())
                    for _ in range(ao): w = rng.normal(size=(pr.sum(), 3)); w /= np.linalg.norm(w, axis=1)[:, None]; w = w+[0, 1.001, 0]; w /= np.linalg.norm(w, axis=1)[:, None]; w0 += ~s._cache(q[pr], w, 4)
                    vi[pr] = w0/max(ao, 1)
                C[so] = b*(j[:, None]*.92*SOLEIL[1] + np.array([.16, .18, .215])*1.2*vi[:, None])*1.45; k &= ~so
            if k.any(): _, C[k], _ = s._ombre(s.op, i[k], u[k], v[k], O[k], d[k], t[k], ao, rng=rng)
            if s.vi is not None:  # vitres : deux couches au plus
                O2, dep = O.copy(), np.zeros(len(d)); pile = []
                for _ in range(3):
                    i2, t2, u2, v2 = s._tir(s.sv, O2, d); T2 = dep+t2; m = (i2 >= 0) & (T2 < tz-1e-4)
                    if not m.any(): break
                    pile.append((np.flatnonzero(m), i2[m], T2[m], u2[m], v2[m])); dep = np.where(m, T2+.002, 1e6); O2 = O+d*dep[:, None]
                for id_, i2, T2, u2, v2 in pile[::-1]:
                    L = s.vi; p = O[id_]+d[id_]*T2[:, None]; n = s._it(L, 'N', i2, u2, v2); n /= np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]; n[(n*d[id_]).sum(1) > 0] *= -1; Te = s._it(L, 'T', i2, u2, v2); al = Te[:, 3:4]; nv = np.clip(-(n*d[id_]).sum(1), 0, 1)[:, None]; fr = .04+.96*(1-nv)**5; R = d[id_]-2*(d[id_]*n).sum(1)[:, None]*n; R /= np.linalg.norm(R, axis=1)[:, None]; e = env(p, R); ca = np.round(L['C'][L['F'][i2][:, 0]][:, 0]).astype(int); H_ = SOLEIL-d[id_]; H_ /= np.linalg.norm(H_, axis=1)[:, None]; nh = np.clip((n*H_).sum(1), 0, 1)[:, None]; sp = np.minimum(1e-5/(np.pi*((nh*nh*(1e-5-1)+1)**2))*.25*.3, 6)
                    af = np.maximum(al, fr*.9); C[id_] = C[id_]*(1-af) + e*fr + sp + Te[:, :3]**2*af*.55 + (ca == 3)[:, None]*np.array([.28, .008, .004])*s.feux
            I[a:a+400000] = C
        I = agx(I.reshape(H2, W2, 3)); k = int(ss) if ss == int(ss) else 0; im = I.reshape(H, k, W, k, 3).mean((1, 3)) if k else I; return Image.fromarray((np.clip(im, 0, 1)*255).astype(np.uint8))
def vues(L=4.4, h=1.45, largeur=1.8):
    """Six vues : trois quarts avant, profil, trois quarts arrière, face, dos, poursuite."""
    k = max(L, 2.2); y = h*.42
    return dict(avant=((k*.80, h*.95, k*1.02), (0, y, 0), 34), profil=((k*1.55, h*.62, 0), (0, h*.46, 0), 34), arriere=((k*.80, h*.95, -k*1.02), (0, y, 0), 34), face=((.001, h*.6, k*1.45), (0, h*.45, 0), 30), dos=((.001, h*.7, -k*1.45), (0, h*.45, 0), 30), poursuite=((.001, 2.05, -k/2-3.6), (0, 1.0, 3), 55), dessus=((k*.55, k*1.05, k*.75), (0, .5, 0), 36), pres=((largeur*.5+1.1, h*.75, k*.5+.9), (largeur*.25, h*.42, k*.36), 36), pres_ar=((largeur*.5+1.1, h*.8, -k*.5-.9), (largeur*.25, h*.5, -k*.36), 36))
def planche(st, V, sortie, cols=2, W=800, H=500, ss=2, ao=8):
    I = [st.rend(*v, W=W, H=H, ss=ss, ao=ao) for v in V]; r = (len(I)+cols-1)//cols; O = Image.new('RGB', (W*cols, H*r))
    for i, k in enumerate(I): O.paste(k, (i % cols*W, i//cols*H))
    O.save(sortie, quality=90); return O
