"""Simulation de fluide maison (numba) pour les planches d'images des effets : explosion, flamme, fumée, poussière d'impact.
Chaque scène est calculée dans une boîte, puis photographiée de face avec six éclairages (droite, gauche, haut, bas, face, dos), opacité et chaleur.
  python3 tools/armes/simule.py boule --n 160 --duree 1100     (reprend où il s'est arrêté ; sorties : /home/claude/raw/eq_armes/sim/<scène>/)
Axes des tableaux : [hauteur, profondeur, largeur]. Unités : la boîte fait 1 de large."""
import sys, os, time, argparse
import numpy as np, numba as nb
from scipy import fft as sfft
SOR = '/home/claude/raw/eq_armes/sim/'
f32 = np.float32

@nb.njit(parallel=True, fastmath=True, cache=True)
def advecte(q, U, V, W, dt, ox, oy, oz, out, mac):
    """Transport RK2 avec correction MacCormack bornée. ox, oy, oz : décalage de la grille de q (0,5 = centre, 0 = face)."""
    nz, ny, nx = q.shape; NZ, NY, NX = V.shape[0], U.shape[1], U.shape[0] and W.shape[2]
    for k in nb.prange(nz):
        for j in range(ny):
            for i in range(nx):
                x, y, z = i + ox, j + oy, k + oz
                u, v, w = vit(U, V, W, x, y, z)
                xm, ym, zm = x - .5 * dt * u, y - .5 * dt * v, z - .5 * dt * w
                u, v, w = vit(U, V, W, xm, ym, zm)
                xa, ya, za = x - dt * u, y - dt * v, z - dt * w
                a, lo, hi = tri(q, xa - ox, ya - oy, za - oz)
                if mac:
                    u, v, w = vit(U, V, W, xa, ya, za)
                    b, _, _ = tri(q, xa + dt * u - ox, ya + dt * v - oy, za + dt * w - oz)
                    c = a + .5 * (q[k, j, i] - b)
                    a = c if lo <= c <= hi else a
                out[k, j, i] = a

@nb.njit(fastmath=True, inline='always')
def tri(q, x, y, z):
    nz, ny, nx = q.shape
    x = min(max(x, 0.), nx - 1.001); y = min(max(y, 0.), ny - 1.001); z = min(max(z, 0.), nz - 1.001)
    i, j, k = int(x), int(y), int(z); a, b, c = x - i, y - j, z - k
    q0, q1, q2, q3 = q[k, j, i], q[k, j, i + 1], q[k, j + 1, i], q[k, j + 1, i + 1]; q4, q5, q6, q7 = q[k + 1, j, i], q[k + 1, j, i + 1], q[k + 1, j + 1, i], q[k + 1, j + 1, i + 1]
    v = ((q0 * (1 - a) + q1 * a) * (1 - b) + (q2 * (1 - a) + q3 * a) * b) * (1 - c) + ((q4 * (1 - a) + q5 * a) * (1 - b) + (q6 * (1 - a) + q7 * a) * b) * c
    return v, min(q0, q1, q2, q3, q4, q5, q6, q7), max(q0, q1, q2, q3, q4, q5, q6, q7)

@nb.njit(fastmath=True, inline='always')
def vit(U, V, W, x, y, z):   # U sur les faces en x, V sur les faces en y (profondeur), W sur les faces en z (hauteur)
    return tri(U, x, y - .5, z - .5)[0], tri(V, x - .5, y, z - .5)[0], tri(W, x - .5, y - .5, z)[0]

@nb.njit(parallel=True, fastmath=True, cache=True)
def divergence(U, V, W, D):
    nz, ny, nx = D.shape
    for k in nb.prange(nz):
        for j in range(ny):
            for i in range(nx): D[k, j, i] = U[k, j, i + 1] - U[k, j, i] + V[k, j + 1, i] - V[k, j, i] + W[k + 1, j, i] - W[k, j, i]

@nb.njit(parallel=True, fastmath=True, cache=True)
def gradient(U, V, W, P, ouvert):
    nz, ny, nx = P.shape
    for k in nb.prange(nz):
        for j in range(ny):
            for i in range(1, nx): U[k, j, i] -= P[k, j, i] - P[k, j, i - 1]
            U[k, j, 0] = 0; U[k, j, nx] = 0
        for i in range(nx):
            for j in range(1, ny): V[k, j, i] -= P[k, j, i] - P[k, j - 1, i]
            V[k, 0, i] = 0; V[k, ny, i] = 0
    for k in nb.prange(1, nz):
        for j in range(ny):
            for i in range(nx): W[k, j, i] -= P[k, j, i] - P[k - 1, j, i]
    W[0] = 0; W[nz] = 0

def presse(D, cache={}):
    """Résout la pression (bords fermés) par transformée en cosinus."""
    s = D.shape
    if s not in cache:
        l = [2 * np.cos(np.pi * np.arange(n) / n) - 2 for n in s]; L = (l[0][:, None, None] + l[1][None, :, None] + l[2][None, None, :]).astype(f32); L[0, 0, 0] = 1; cache[s] = L
    F = sfft.dctn(D, type=2, norm='ortho', workers=2, overwrite_x=True); F /= cache[s]; F[0, 0, 0] = 0
    return sfft.idctn(F, type=2, norm='ortho', workers=2, overwrite_x=True).astype(f32)

@nb.njit(parallel=True, fastmath=True, cache=True)
def forces(U, V, W, T, S, dt, pousse, poids, conf, frott):
    """Flottabilité, poids de la suie, confinement des tourbillons, frottement."""
    nz, ny, nx = T.shape; wx = np.zeros((nz, ny, nx), np.float32); wy = np.zeros_like(wx); wz = np.zeros_like(wx); m = np.zeros_like(wx)
    for k in nb.prange(1, nz - 1):
        for j in range(1, ny - 1):
            for i in range(1, nx - 1):
                uz = .25 * (U[k + 1, j, i] + U[k + 1, j, i + 1] - U[k - 1, j, i] - U[k - 1, j, i + 1]); uy = .25 * (U[k, j + 1, i] + U[k, j + 1, i + 1] - U[k, j - 1, i] - U[k, j - 1, i + 1])
                vx = .25 * (V[k, j, i + 1] + V[k, j + 1, i + 1] - V[k, j, i - 1] - V[k, j + 1, i - 1]); vz = .25 * (V[k + 1, j, i] + V[k + 1, j + 1, i] - V[k - 1, j, i] - V[k - 1, j + 1, i])
                ww = .25 * (W[k, j, i + 1] + W[k + 1, j, i + 1] - W[k, j, i - 1] - W[k + 1, j, i - 1]); wv = .25 * (W[k, j + 1, i] + W[k + 1, j + 1, i] - W[k, j - 1, i] - W[k + 1, j - 1, i])
                a, b, c = wv - vz, uz - ww, vx - uy; wx[k, j, i] = a; wy[k, j, i] = b; wz[k, j, i] = c; m[k, j, i] = (a * a + b * b + c * c) ** .5
    for k in nb.prange(1, nz - 1):
        for j in range(1, ny - 1):
            for i in range(1, nx - 1):
                W[k, j, i] += dt * (pousse * .5 * (T[k, j, i] + T[k - 1, j, i]) - poids * .5 * (S[k, j, i] + S[k - 1, j, i]))
                gx = .5 * (m[k, j, i + 1] - m[k, j, i - 1]); gy = .5 * (m[k, j + 1, i] - m[k, j - 1, i]); gz = .5 * (m[k + 1, j, i] - m[k - 1, j, i]); l = (gx * gx + gy * gy + gz * gz) ** .5 + 1e-5; gx /= l; gy /= l; gz /= l
                a, b, c = wx[k, j, i], wy[k, j, i], wz[k, j, i]; e = conf * dt * .5
                fx, fy, fz = e * (gy * c - gz * b), e * (gz * a - gx * c), e * (gx * b - gy * a)
                U[k, j, i] += fx; U[k, j, i + 1] += fx; V[k, j, i] += fy; V[k, j + 1, i] += fy; W[k, j, i] += fz; W[k + 1, j, i] += fz
    if frott > 0:
        q = np.float32(np.exp(-frott * dt)); U *= q; V *= q; W *= q

@nb.njit(parallel=True, fastmath=True, cache=True)
def brule(F, T, S, Q, dt, vit_b, chal, suie, exp, refr, dissip, bord):
    nz, ny, nx = T.shape; em = 1 - np.exp(-vit_b * dt); d = np.exp(-dissip * dt)
    for k in nb.prange(nz):
        for j in range(ny):
            for i in range(nx):
                f = F[k, j, i]; b = 0.
                if f > 1e-4 and T[k, j, i] > .12: b = f * em
                F[k, j, i] = f - b; t = T[k, j, i] + b * chal; S[k, j, i] = (S[k, j, i] + b * suie) * d
                c = refr * (1 + bord * np.exp(-5. * S[k, j, i])); T[k, j, i] = t / (1 + 3 * c * dt * t * t * t) ** (1 / 3.) if t > 0 else 0.   # rayonnement en T^4, plus vif sur les bords mêlés d'air
                Q[k, j, i] = b * exp / dt

def bruit3(n, oct, graine):
    """Bruit lissé périodique n^3 (0..1 environ)."""
    r = np.random.default_rng(graine); from scipy.ndimage import zoom; s = np.zeros((n, n, n), f32); a = 1.; t = 0
    for o in oct:
        c = r.random((o, o, o), dtype=f32); c = np.pad(c, 2, mode='wrap'); z = zoom(c, n / o, order=3); d = int(2 * n / o); s += a * z[d:d + n, d:d + n, d:d + n]; t += a; a *= .55
    return (s / t).astype(f32)

@nb.njit(parallel=True, fastmath=True, cache=True)
def agite(U, V, W, T, B, n, k, di, dj, dk):
    """Petits remous aléatoires là où c'est chaud : plis fins de la boule de feu."""
    nz, ny, nx = T.shape; m = B.shape[1]
    for z in nb.prange(nz):
        for y in range(ny):
            for x in range(nx):
                t = min(1., T[z, y, x])
                if t < .05: continue
                a, b, c = (z * 64 * 2 // n + dk) % m, (y * 64 * 2 // n + dj) % m, (x * 64 * 2 // n + di) % m; f = k * t; U[z, y, x] += f * B[0, a, b, c]; V[z, y, x] += f * B[1, a, b, c]; W[z, y, x] += f * B[2, a, b, c]

class Scene:
    def __init__(s, nom, n):
        s.nom = nom; s.n = n; r = SCENES[nom]; s.r = r; s.dim = (int(n * r['haut']), int(n * r.get('prof', 1)), n); K, J, I = s.dim
        s.U = np.zeros((K, J, I + 1), f32); s.V = np.zeros((K, J + 1, I), f32); s.W = np.zeros((K + 1, J, I), f32); s.T, s.S, s.F, s.Q = (np.zeros(s.dim, f32) for _ in range(4)); s.t = 0.; s.im = 0
        s.gr = np.random.default_rng(r.get('graine', 5)); g = [(np.arange(m, dtype=f32) + .5) / n for m in s.dim]; s.z, s.y, s.x = g[0][:, None, None], g[1][None, :, None] - .5 * J / n, g[2][None, None, :] - .5
        r['depart'](s)
    def pas(s, dt):
        r, n = s.r, s.n; r.get('source', lambda *a: None)(s, dt)
        forces(s.U, s.V, s.W, s.T, s.S, dt, r['pousse'] * n, r['poids'] * n, r['conf'], r['frott'])
        if r.get('turb') and s.t < r.get('turb_fin', 9):
            if not hasattr(s, 'B'): s.B = np.stack([bruit3(64, [8, 16, 32], 31 + q) - .5 for q in range(3)])
            d = int(s.t * 90); agite(s.U, s.V, s.W, s.T, s.B, n, np.float32(r['turb'] * n * dt), d % 64, d * 3 % 64, d * 5 % 64)
        brule(s.F, s.T, s.S, s.Q, dt, r['vb'], r['chal'], r['suie'], r['exp'], r['refr'], r['dissip'], r.get('bord', 0.))
        D = np.empty(s.dim, f32); divergence(s.U, s.V, s.W, D); D -= s.Q; P = presse(D); gradient(s.U, s.V, s.W, P, True)
        o = [np.empty_like(a) for a in (s.U, s.V, s.W)]; advecte(s.U, s.U, s.V, s.W, dt, 0., .5, .5, o[0], True); advecte(s.V, s.U, s.V, s.W, dt, .5, 0., .5, o[1], True); advecte(s.W, s.U, s.V, s.W, dt, .5, .5, 0., o[2], True)
        for c in ('T', 'S', 'F'):
            q = getattr(s, c)
            if q.max() <= 0: continue
            a = np.empty_like(q); advecte(q, s.U, s.V, s.W, dt, .5, .5, .5, a, True); setattr(s, c, np.maximum(a, 0))
        s.U, s.V, s.W = o; s.t += dt
    def vmax(s): return max(abs(s.U).max(), abs(s.V).max(), abs(s.W).max())
    def garde(s, d): np.savez(d + '/etat.tmp.npz', U=s.U, V=s.V, W=s.W, T=s.T, S=s.S, F=s.F, t=s.t, im=s.im); os.replace(d + '/etat.tmp.npz', d + '/etat.npz')
    def reprend(s, d):
        z = np.load(d + '/etat.npz')
        if z['T'].shape != s.dim: return False
        for k in 'UVWTSF': setattr(s, k, z[k])
        s.t = float(z['t']); s.im = int(z['im']); s.gr = np.random.default_rng(int(s.im) + 77); return True

@nb.njit(parallel=True, fastmath=True, cache=True)
def photo(S, T, dens, seuil, feu, corps):
    """Vue de face : [haut, largeur, 8] = droite, gauche, haut, bas, face, dos, opacité, chaleur. Lumière diffusée plusieurs fois approchée par trois exponentielles."""
    nz, ny, nx = S.shape; L = np.zeros((6, nz, ny, nx), np.float32); out = np.zeros((nz, nx, 8), np.float32)
    for k in nb.prange(nz):
        for j in range(ny):
            a = 0.
            for i in range(nx - 1, -1, -1): a += S[k, j, i] * dens; L[0, k, j, i] = a
            a = 0.
            for i in range(nx): a += S[k, j, i] * dens; L[1, k, j, i] = a
        for i in range(nx):
            a = 0.
            for j in range(ny): a += S[k, j, i] * dens; L[4, k, j, i] = a
            a = 0.
            for j in range(ny - 1, -1, -1): a += S[k, j, i] * dens; L[5, k, j, i] = a
    for j in nb.prange(ny):
        for i in range(nx):
            a = 0.
            for k in range(nz - 1, -1, -1): a += S[k, j, i] * dens; L[2, k, j, i] = a
            a = 0.
            for k in range(nz): a += S[k, j, i] * dens; L[3, k, j, i] = a
    for k in nb.prange(nz):
        for i in range(nx):
            tr = 1.; c0 = c1 = c2 = c3 = c4 = c5 = 0.; e = 0.
            for j in range(ny):
                d = S[k, j, i] * dens; t = T[k, j, i]; q = max(0., t - seuil)
                if d <= 1e-6 and q <= 0: continue
                al = 1 - np.exp(-d); p = tr * al
                c0 += p * dif(L[0, k, j, i]); c1 += p * dif(L[1, k, j, i]); c2 += p * dif(L[2, k, j, i]); c3 += p * dif(L[3, k, j, i]); c4 += p * dif(L[4, k, j, i]); c5 += p * dif(L[5, k, j, i])
                e += tr * (q * feu + al * (q * 1.25) ** 1.6 * corps); tr *= 1 - al
            o = out[k, i]; o[0] = c0; o[1] = c1; o[2] = c2; o[3] = c3; o[4] = c4; o[5] = c5; o[6] = 1 - tr; o[7] = e
    return out

@nb.njit(fastmath=True, inline='always')
def dif(t): return .52 * np.exp(-t) + .30 * np.exp(-t * .28) + .18 * np.exp(-t * .07)

def boules(s, liste, champs):
    B = bruit3(64, [4, 8, 16, 32], 3); K, J, I = s.dim; k, j, i = [(np.arange(m) * 64 // s.n) % 64 for m in s.dim]; b = B[np.ix_(k, j, i)]
    for (x, y, z, r, v) in liste:
        d = np.sqrt((s.x - x) ** 2 + (s.y - y) ** 2 + (s.z - z) ** 2) / r + (b - .5) * v; m = np.clip((1.15 - d) * 4, 0, 1)
        for c, q in champs.items(): a = getattr(s, c); np.maximum(a, m * q, out=a)

def souffle(s, x, y, z, r, force, bruite=.4):
    """Vitesse initiale radiale."""
    B = bruit3(64, [6, 12, 24], 9); K, J, I = s.dim; k, j, i = [(np.arange(m) * 64 // s.n) % 64 for m in s.dim]; b = 1 + (B[np.ix_(k, j, i)] - .5) * 2 * bruite; dx, dy, dz = s.x - x, s.y - y, s.z - z; d = np.sqrt(dx * dx + dy * dy + dz * dz) + 1e-4; f = force * s.n * np.exp(-(d / r) ** 2) * b / d
    s.U[:, :, :-1] += f * dx; s.V[:, :-1, :] += f * dy; s.W[:-1] += f * dz

def d_boule(s):
    g = np.random.default_rng(12); L = [(0, 0, .11, .066, 1.5)]
    for _ in range(26):
        a, b = g.random() * 6.283, g.random() ** .7 * 1.35 + .02; r = .06 + g.random() * .085; L.append((np.cos(a) * np.cos(b) * r, np.sin(a) * np.cos(b) * r, .10 + np.sin(b) * r, .012 + g.random() * .026, 1.4))
    boules(s, L, {'F': 1., 'T': 1.}); souffle(s, 0, 0, .09, .16, 1.9, 1.6)
    # poussière soulevée au ras du sol
    d = np.sqrt(s.x ** 2 + s.y ** 2); np.maximum(s.S, .5 * np.exp(-(d / .20) ** 4) * np.exp(-(s.z / .022) ** 2), out=s.S)
def d_fumee(s): boules(s, [(0, 0, .30, .115, 1.3), (-.05, .03, .26, .07, 1.2), (.055, -.02, .34, .065, 1.2)], {'S': .8, 'T': .32}); souffle(s, 0, 0, .26, .13, .22, 1.)
def d_poussiere(s): pass
def s_poussiere(s, dt):
    if s.t > .10: return
    p = 1 - s.t / .10; d = np.sqrt(s.x ** 2 + s.y ** 2); b = bruit3(32, [4, 8, 16], int(s.t * 1000) + 1)[0]; K, J, I = s.dim; n = b[np.ix_((np.arange(J) * 32 * 2 // s.n) % 32, (np.arange(I) * 32 * 2 // s.n) % 32)]; m = np.exp(-(d[0] / .028) ** 2); h = max(2, int(.03 * s.n))
    for k in range(h): s.S[k] = np.maximum(s.S[k], m * (.5 + n) * 1.2 * p); s.W[k] += (m * (.35 + 1.5 * n) * 2.6 * p * s.n - s.W[k] * m) * min(1, dt * 60); an = .85 * p * m * s.n * (.3 + 1.4 * n) / .028; s.U[k, :, :-1] += an * s.x[0] * dt * 40; s.V[k, :-1, :] += an * s.y[0] * dt * 40
def d_flamme(s): s_flamme(s, .02)
def s_flamme(s, dt):
    d = np.sqrt((s.x / 1.0) ** 2 + (s.y / .8) ** 2); B = s.r.setdefault('_b', bruit3(64, [4, 8, 16], 21)); K, J, I = s.dim; u = s.t * 9; k0 = int(u) % 64; f = u - int(u); q = B[k0] * (1 - f) + B[(k0 + 1) % 64] * f; n = q[np.ix_((np.arange(J) * 64 // s.n) % 64, (np.arange(I) * 64 // s.n) % 64)]
    m = np.clip((.17 - d[0]) / .05, 0, 1) * np.clip((n - .36) * 5, 0, 1); h = max(2, int(.035 * s.n))
    for k in range(h): s.F[k] = np.maximum(s.F[k], m * .9); s.T[k] = np.maximum(s.T[k], m * .75)

SCENES = {
    'boule': dict(haut=1.12, depart=d_boule, pousse=.70, poids=.02, conf=.62, frott=.8, vb=9., chal=1.75, suie=1.2, exp=4.3, refr=.80, bord=6., dissip=.20, turb=16., turb_fin=.9, images=64, temps=3.0, courbe=1.9, dens=95., seuil=.20, feu=4., corps=1.5),
    'fumee': dict(haut=1.0, depart=d_fumee, pousse=.34, poids=0., conf=.30, frott=.35, vb=0, chal=0, suie=0, exp=0, refr=.25, dissip=.42, images=64, temps=3.4, courbe=1.35, dens=16., seuil=9., feu=0.),
    'poussiere': dict(haut=1.0, depart=d_poussiere, source=s_poussiere, pousse=0., poids=.22, conf=.22, frott=2.1, vb=0, chal=0, suie=0, exp=0, refr=.3, dissip=1.15, images=64, temps=1.9, courbe=1.9, dens=26., seuil=9., feu=0.),
    'flamme': dict(haut=1.35, depart=d_flamme, source=s_flamme, pousse=3.1, poids=0., conf=.30, frott=.25, vb=7.5, chal=1.35, suie=.10, exp=1.2, refr=1.15, dissip=1.2, images=80, avant=1.3, temps=2.2, courbe=1., dens=9., seuil=.16, feu=17.),
}
def principal():
    p = argparse.ArgumentParser(); p.add_argument('scene'); p.add_argument('--n', type=int, default=96); p.add_argument('--duree', type=float, default=1100); p.add_argument('--neuf', action='store_true'); p.add_argument('--images', type=int); a = p.parse_args(); t0 = time.time()
    SCENES[a.scene]['images'] = a.images or SCENES[a.scene]['images']; s = Scene(a.scene, a.n); d = SOR + a.scene + ('' if a.n >= 120 else '_essai'); os.makedirs(d, exist_ok=True); r = s.r
    if not a.neuf and os.path.exists(d + '/etat.npz') and s.reprend(d): print('reprise à l’image', s.im, flush=True)
    N = r['images']; av = r.get('avant', 0); quand = [av + r['temps'] * (i / (N - 1)) ** r['courbe'] for i in range(N)]
    while s.im < N:
        cible = max(quand[s.im], 1e-6)
        while s.t < cible - 1e-7: v = s.vmax(); dt = min(1.9 / max(v, 1e-3), .022, cible - s.t); s.pas(max(dt, 1e-5))
        o = photo(s.S if r['suie'] == 0 or a.scene != 'flamme' else s.S, s.T, r['dens'] / s.n, r['seuil'], r['feu'] / s.n, r.get('corps', 0.)); np.save(d + f'/i{s.im:03d}.npy', o.astype(np.float16)); s.im += 1
        if s.im % 8 == 0: print(a.scene, s.im, f't={s.t:.2f}', f'{time.time() - t0:.0f} s', flush=True)
        if time.time() - t0 > a.duree: s.garde(d); print('pause', flush=True); return 3
    s.garde(d); os.remove(d + '/etat.npz'); print('fini', a.scene, f'{time.time() - t0:.0f} s', flush=True); return 0
if __name__ == '__main__': sys.exit(principal())
