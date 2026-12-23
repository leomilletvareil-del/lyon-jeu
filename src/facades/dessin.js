import { triangule } from './maille.js';
// Dessin dans le repère d'une façade : u vers la droite, y vers le haut, e vers la rue. Les faces sont données dans le sens direct vues de dehors.
export class Dessin {
  constructor(m, q, ph = null, pu = null) { this.m = m; this.q = q; this.ph = ph; this.pu = pu; this.du = 0; this.sol = null; }
  /** repère tourné : bord gauche (regarde vers -u) ou droit (vers +u) d'une saillie qui va de e0 vers e1 */
  flanc(u, e0, e1, droite) {
    const q = this.q, X = q.ox + q.dx * u, Z = q.oz + q.dz * u, r = droite ? { ox: X + q.nx * e1, oz: Z + q.nz * e1, dx: -q.nx, dz: -q.nz, nx: q.dx, nz: q.dz } : { ox: X + q.nx * e0, oz: Z + q.nz * e0, dx: q.nx, dz: q.nz, nx: -q.dx, nz: -q.dz };
    const d = new Dessin(this.m, r, this.ph, () => u); return d;
  }
  p(u, y, e, a, b, c, s, t) {
    const q = this.q, m = this.m; let P = 0, V = 0; if (this.ph) { const h = this.ph(this.pu ? this.pu(u, e) : u, y); P = h[0]; V = h[1]; }
    return m.s(q.ox + q.dx * u + q.nx * e, y, q.oz + q.dz * u + q.nz * e, q.dx * a + q.nx * c, b, q.dz * a + q.nz * c, s, t, P, V);
  }
  /** quadrilatère A B C D ; ao = [a, b, c, d] facultatif */
  quad(A, B, C, D, ao = null, uv = null) {
    const ux = B[0] - A[0], uy = B[1] - A[1], ue = B[2] - A[2], vx = D[0] - A[0], vy = D[1] - A[1], ve = D[2] - A[2];
    let a = uy * ve - ue * vy, b = ue * vx - ux * ve, c = ux * vy - uy * vx; const l = Math.hypot(a, b, c); if (l < 1e-9) return; a /= l; b /= l; c /= l;
    const m = this.m, o = m.ao, P = [A, B, C, D], A1 = Math.abs(a), B1 = Math.abs(b), i = m.n;
    for (let k = 0; k < 4; k++) { const [u, y, e] = P[k]; if (ao) m.ao = o * ao[k]; const st = uv ? uv[k] : A1 > .7 ? [e + u, y] : B1 > .7 ? [u, e + y] : [u, y]; this.p(u, y, e, a, b, c, st[0] + this.du, st[1]); }
    m.ao = o; m.t(i, i + 1, i + 2); m.t(i, i + 2, i + 3);
  }
  /** boîte ; faces : a avant, g gauche, d droite, b bas, h haut, r arrière */
  boite(u0, u1, y0, y1, e0, e1, f = 'agdbh', bois = false) {
    const z = bois ? (p) => p.map(([u, y, e]) => [y, u + e]) : () => null; const Q = (A, B, C, D) => { const P = [A, B, C, D]; this.quad(A, B, C, D, null, bois ? z(P) : null); };
    for (const k of f) {
      if (k === 'a') Q([u0, y0, e1], [u1, y0, e1], [u1, y1, e1], [u0, y1, e1]);
      else if (k === 'g') Q([u0, y0, e0], [u0, y0, e1], [u0, y1, e1], [u0, y1, e0]);
      else if (k === 'd') Q([u1, y0, e1], [u1, y0, e0], [u1, y1, e0], [u1, y1, e1]);
      else if (k === 'b') Q([u0, y0, e0], [u1, y0, e0], [u1, y0, e1], [u0, y0, e1]);
      else if (k === 'h') Q([u0, y1, e1], [u1, y1, e1], [u1, y1, e0], [u0, y1, e0]);
      else Q([u1, y0, e0], [u0, y0, e0], [u0, y1, e0], [u1, y1, e0]);
    }
  }
  /** moulure filante : prof = [[e, dy]…] du bas contre le mur jusqu'en haut contre le mur, m0 / m1 = tangente du demi-angle aux bouts, c0 / c1 = bouts fermés */
  profil(prof, u0, u1, y, m0 = 0, m1 = 0, c0 = true, c1 = true, aoBas = 1) {
    const n = prof.length, N = []; for (let k = 0; k < n - 1; k++) { const de = prof[k + 1][0] - prof[k][0], dy = prof[k + 1][1] - prof[k][1], l = Math.hypot(de, dy) || 1; N.push([dy / l, -de / l]); }
    const lis = (a, b) => (a && b && a[0] * b[0] + a[1] * b[1] > .75 ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : null), m = this.m, o = m.ao; let s = 0;
    for (let k = 0; k < n - 1; k++) {
      const [e0, a] = prof[k], [e1, b] = prof[k + 1], P = N[k], A = lis(N[k - 1], P) || P, B = lis(P, N[k + 1]) || P, l = Math.hypot(e1 - e0, b - a), i = m.n; if (l < 1e-5) continue;
      const g = P[1] < -.5 ? aoBas : 1; m.ao = o * g; const nz = (V) => { const q = Math.hypot(V[0], V[1]) || 1; return [V[0] / q, V[1] / q]; }, a1 = nz(A), b1 = nz(B);
      this.p(u0 - m0 * e0, y + a, e0, 0, a1[1], a1[0], u0 + this.du, y + s); this.p(u1 + m1 * e0, y + a, e0, 0, a1[1], a1[0], u1 + this.du, y + s); this.p(u1 + m1 * e1, y + b, e1, 0, b1[1], b1[0], u1 + this.du, y + s + l); this.p(u0 - m0 * e1, y + b, e1, 0, b1[1], b1[0], u0 + this.du, y + s + l);
      m.t(i, i + 1, i + 2); m.t(i, i + 2, i + 3); s += l;
    }
    m.ao = o; const E = Math.min(...prof.map((q) => q[0]));
    for (const [c, u, mm, sg] of [[c0, u0, m0, -1], [c1, u1, m1, 1]]) if (c) {
      const i = m.n, yc = (prof[0][1] + prof[n - 1][1]) / 2; this.p(u, y + yc, E, sg, 0, 0, E, y); for (const [e, d] of prof) this.p(u + sg * mm * e, y + d, e, sg, 0, 0, e, y + d);
      let creux = false; for (let k = 0; k < n - 1 && !creux; k++) creux = (prof[k][0] - E) * (prof[k + 1][1] - yc) - (prof[k + 1][0] - E) * (prof[k][1] - yc) < -1e-7;
      if (creux) { const { tri } = triangule(prof); for (let k = 0; k < tri.length; k += 3) { const [a, b, q] = [tri[k], tri[k + 1], tri[k + 2]]; if (sg < 0) m.t(i + 1 + a, i + 1 + b, i + 1 + q); else m.t(i + 1 + a, i + 1 + q, i + 1 + b); } }          // console en S : l'éventail se retournerait
      else for (let k = 0; k < n - 1; k++) if (sg < 0) m.t(i, i + 1 + k, i + 2 + k); else m.t(i, i + 2 + k, i + 1 + k);
    }
  }
  /** moulure qui suit un chemin (u, y) ; prof = [[o, e]…] avec o = distance vers la gauche du chemin */
  suivi(ch, prof, ferme = false) {
    const n = ch.length, L = []; const D = (i, j) => { const a = ch[j][0] - ch[i][0], b = ch[j][1] - ch[i][1], l = Math.hypot(a, b) || 1; return [a / l, b / l]; };
    for (let i = 0; i < n; i++) { const p = i > 0 || ferme ? D((i + n - 1) % n, i) : null, q = i < n - 1 || ferme ? D(i, (i + 1) % n) : null, a = p || q, b = q || p, x = -(a[1] + b[1]), y = a[0] + b[0], l = x * x + y * y; L.push([x * 2 / l, y * 2 / l]); }
    const pt = (i, [o, e]) => [ch[i][0] + L[i][0] * o, ch[i][1] + L[i][1] * o, e];
    for (let i = 0; i < (ferme ? n : n - 1); i++) { const j = (i + 1) % n; for (let k = 0; k < prof.length - 1; k++) this.quad(pt(i, prof[k + 1]), pt(i, prof[k]), pt(j, prof[k]), pt(j, prof[k + 1])); }
    return pt;
  }
  /** plaque découpée déjà triangulée : pts [u, y], tri, à la distance e */
  plaque(pts, tri, u, y, su, sy, e, nx = 0, ny = 0, ne = 1) { const m = this.m, i = m.n; for (const [a, b] of pts) this.p(u + a * su, y + b * sy, e, nx, ny, ne, u + a * su, y + b * sy); for (let k = 0; k < tri.length; k += 3) m.t(i + tri[k], i + tri[k + 1], i + tri[k + 2]); }
  /** tuyau vertical ou horizontal à pans */
  tuyau(u, y0, y1, e, r, n = 6) { const m = this.m, i = m.n; for (let k = 0; k <= n; k++) { const a = Math.PI * 2 * k / n, c = Math.cos(a), s = Math.sin(a); this.p(u + c * r, y0, e + s * r, c, 0, s, a * r, y0); this.p(u + c * r, y1, e + s * r, c, 0, s, a * r, y1); } for (let k = 0; k < n; k++) { const a = i + 2 * k; m.t(a + 2, a, a + 1); m.t(a + 2, a + 1, a + 3); } }
}
