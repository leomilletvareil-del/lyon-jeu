// Constructeur de géométrie, commun au lointain et au proche. Un sommet = 32 octets :
//   position (i16 x 4), normal (i8 x 4), aUv en mètres (i16 x 2, 1/200 m), aPh coordonnées photo (u16 x 2),
//   aMat [couche de détail, couche photo (255 = aucune), drapeaux, occlusion], aTe [r, g, b sRGB, poids de la photo], aBat [immeuble, palier << 14 | hasard]
import earcut from 'three/src/extras/lib/earcut.js';
export const COUCHES = ['enduit', 'enduit_vieux', 'pierre', 'pierre_doree_assise', 'pierre_grise_assise', 'moellon', 'beton', 'brique', 'tuile_canal', 'tuile_plate', 'ardoise', 'zinc', 'toit_bitume', 'bois_peint', 'metal_peint', 'fonte', 'bois', 'lames', 'peinture'];
export const C = Object.fromEntries(COUCHES.map((n, i) => [n, i]));
export const DR = { FENETRE: 1, SALE: 2, PROCEDURAL: 4, COULURE: 4, GRILLE: 8, RDC: 16, TOIT: 32, FLOU: 64, RIDEAU: 128, CASSE: 128, LUMIERE: 16, PERCE: 64 };   // drapeaux (128 : mur-rideau pour les murs, vitre cassée pour les vitres ; 16 : ampoule pour les murs, vitrine pour les vitres ; 64 : vitre retirée)
export class Maille {
  constructor(n = 8192) {
    this.n = 0; this.k = 0; this.j = 0; this.fin = false; this.cap = n; this.ci = n * 2; this.cj = n;
    this.P = new Float32Array(n * 3); this.N = new Int8Array(n * 4); this.U = new Int16Array(n * 2); this.F = new Uint16Array(n * 2); this.M = new Uint8Array(n * 4); this.T = new Uint8Array(n * 4); this.B = new Uint16Array(n * 2);
    this.I = new Uint32Array(this.ci); this.J = new Uint32Array(this.cj);   // J : pièces fines, sans ombre portée
    this.couche = 0; this.photo = 255; this.drap = 0; this.ao = 1; this.te = [200, 190, 170]; this.pw = 0; this.bat = 0; this.pal = 0; this.alea = 0;
    this.dim = null;                         // fenêtres : [largeur, hauteur] à la place des coordonnées photo
    this.mat2 = null; this.tout = false;     // tout : même les grosses pièces vont dans J
  }
  grandit() {
    const c = this.cap * 2, f = (a, T, k) => { const b = new T(c * k); b.set(a); return b; };
    this.P = f(this.P, Float32Array, 3); this.N = f(this.N, Int8Array, 4); this.U = f(this.U, Int16Array, 2); this.F = f(this.F, Uint16Array, 2); this.M = f(this.M, Uint8Array, 4); this.T = f(this.T, Uint8Array, 4); this.B = f(this.B, Uint16Array, 2); this.cap = c;
  }
  /** ajoute un sommet : position, normale, uv en mètres, photo 0..1 */
  s(x, y, z, nx, ny, nz, u, v, pu = 0, pv = 0) {
    if (this.n === this.cap) this.grandit();
    const i = this.n++, a = i * 4, b = i * 2, c = i * 3;
    this.P[c] = x; this.P[c + 1] = y; this.P[c + 2] = z; this.N[a] = nx * 127; this.N[a + 1] = ny * 127; this.N[a + 2] = nz * 127;
    this.U[b] = u * 200; this.U[b + 1] = v * 200; this.F[b] = pu < 0 ? 0 : pu > 1 ? 65535 : pu * 65535; this.F[b + 1] = pv < 0 ? 0 : pv > 1 ? 65535 : pv * 65535;
    this.M[a] = this.couche; this.M[a + 1] = this.photo; this.M[a + 2] = this.drap; this.M[a + 3] = this.ao < 0 ? 0 : this.ao > 1 ? 255 : this.ao * 255;
    const t = this.te; this.T[a] = t[0]; this.T[a + 1] = t[1]; this.T[a + 2] = t[2]; this.T[a + 3] = this.pw * 255;
    this.B[b] = this.bat; this.B[b + 1] = this.pal << 14 | this.alea & 16383;
    return i;
  }
  t(a, b, c) {
    if (this.fin || this.tout) { if (this.j + 3 > this.cj) { this.cj *= 2; const n = new Uint32Array(this.cj); n.set(this.J); this.J = n; } const J = this.J; J[this.j++] = a; J[this.j++] = b; J[this.j++] = c; return; }
    if (this.k + 3 > this.ci) { this.ci *= 2; const n = new Uint32Array(this.ci); n.set(this.I); this.I = n; } const I = this.I; I[this.k++] = a; I[this.k++] = b; I[this.k++] = c; }
  /** géométrie prête à transférer : positions entières autour du centre, échelle uniforme */
  emballe() {
    const n = this.n, kt = this.k + this.j; if (!n || !kt) return null; const P = this.P, a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9];
    for (let i = 0; i < n * 3; i++) { const c = i % 3, v = P[i]; if (v < a[c]) a[c] = v; if (v > b[c]) b[c] = v; }
    const o = a.map((v, i) => (v + b[i]) / 2), e = Math.max(b[0] - o[0], b[1] - o[1], b[2] - o[2], 1) / 32700, Q = new Int16Array(n * 4);
    for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) Q[i * 4 + c] = Math.round((P[i * 3 + c] - o[c]) / e);
    const I = new (n < 65535 ? Uint16Array : Uint32Array)(kt); I.set(this.I.subarray(0, this.k)); I.set(this.J.subarray(0, this.j), this.k);
    return { o, e, gros: this.k, demi: b.map((v, i) => v - o[i]), P: Q, N: this.N.slice(0, n * 4), U: this.U.slice(0, n * 2), F: this.F.slice(0, n * 2), M: this.M.slice(0, n * 4), T: this.T.slice(0, n * 4), B: this.B.slice(0, n * 2), I };
  }
}
export const tampons = (g) => (g ? [g.P.buffer, g.N.buffer, g.U.buffer, g.F.buffer, g.M.buffer, g.T.buffer, g.B.buffer, g.I.buffer] : []);
export const aire2 = (p) => { let s = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) s += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return s / 2; };
/** triangule un polygone à trous (points [a, b]) ; triangles toujours dans le sens direct. Renvoie {pts, tri} */
export function triangule(p, trous = []) {
  const pts = p.slice(), h = [], plat = []; for (const t of trous) if (t.length > 2) { h.push(pts.length); pts.push(...t); }
  for (const q of pts) plat.push(q[0], q[1]);
  const tri = earcut(plat, h, 2);
  for (let i = 0; i < tri.length; i += 3) { const a = pts[tri[i]], b = pts[tri[i + 1]], c = pts[tri[i + 2]]; if ((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]) < 0) { const t = tri[i + 1]; tri[i + 1] = tri[i + 2]; tri[i + 2] = t; } }
  return { pts, tri };
}
/** le point (x, y) est-il dans le contour ? */
export const dedans = (p, x, y) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], q = p[j]; if ((a[1] > y) !== (q[1] > y) && x < (q[0] - a[0]) * (y - a[1]) / (q[1] - a[1]) + a[0]) c = !c; } return c; };
/** un bord du contour traverse-t-il le rectangle ? */
export const croise = (p, u0, y0, u1, y1) => { for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; let t0 = 0, t1 = 1; const dx = b[0] - a[0], dy = b[1] - a[1]; let ok = true; for (const [d, q0, q1] of [[dx, u0 - a[0], u1 - a[0]], [dy, y0 - a[1], y1 - a[1]]]) { if (Math.abs(d) < 1e-9) { if (q0 > 0 || q1 < 0) { ok = false; break; } } else { let s = q0 / d, e = q1 / d; if (s > e) { const t = s; s = e; e = t; } t0 = Math.max(t0, s); t1 = Math.min(t1, e); } } if (ok && t0 < t1) return true; } return false; };
/** enlève les points presque alignés (tolérance en m), contour fermé */
export function simplifie(p, tol) {
  if (p.length < 5) return p;
  const n = p.length, g = new Uint8Array(n); let a = 0, b = 0, m = -1;
  for (let i = 1; i < n; i++) { const d = Math.hypot(...p[i].map((v, k) => v - p[0][k])); if (d > m) { m = d; b = i; } }
  g[a] = g[b] = 1;
  const f = (i, j) => { const A = p[i], B = p[j % n], D = B.map((v, k) => v - A[k]), l = Math.hypot(...D) || 1e-9; let M = tol, K = -1;
    for (let k = i + 1; k < j; k++) { const v = p[k].map((q, c) => q - A[c]), t = v.reduce((s, q, c) => s + q * D[c], 0) / l, d = Math.sqrt(Math.max(0, v.reduce((s, q) => s + q * q, 0) - t * t)); if (d > M) { M = d; K = k; } }
    if (K > 0) { g[K] = 1; f(i, K); f(K, j); } };
  f(a, b); f(b, n);
  const o = p.filter((_, i) => g[i]); return o.length < 3 ? p : o;
}
/** hasard déterministe à partir d'un texte ou d'un nombre */
export const graine = (s) => { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
export const tirage = (g) => () => { g = g + 0x6d2b79f5 | 0; let t = Math.imul(g ^ g >>> 15, 1 | g); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
/** plan d'un pan de toit : centre, normale vers le haut, h = horizontale (le long de l'égout), s = vers le faîtage */
export function plan(p) {
  let x = 0, y = 0, z = 0; const c = [0, 0, 0];
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[j], b = p[i]; x += (a[1] - b[1]) * (a[2] + b[2]); y += (a[2] - b[2]) * (a[0] + b[0]); z += (a[0] - b[0]) * (a[1] + b[1]); c[0] += b[0] / p.length; c[1] += b[1] / p.length; c[2] += b[2] / p.length; }
  const l = Math.hypot(x, y, z); if (l < 1e-6) return null; let n = [x / l, y / l, z / l]; if (n[1] < 0) n = n.map((v) => -v);
  const m = Math.hypot(n[0], n[2]); const h = m < .02 ? [1, 0, 0] : [n[2] / m, 0, -n[0] / m];                           // vue d'en face : h va vers la droite
  const s = [n[1] * h[2] - n[2] * h[1], n[2] * h[0] - n[0] * h[2], n[0] * h[1] - n[1] * h[0]];
  return { c, n, h, s, aire: l / 2, pente: Math.acos(Math.min(1, n[1])), en: (q) => [(q[0] - c[0]) * h[0] + (q[1] - c[1]) * h[1] + (q[2] - c[2]) * h[2], (q[0] - c[0]) * s[0] + (q[1] - c[1]) * s[1] + (q[2] - c[2]) * s[2]] };
}
/** transformation affine (a, b) -> (px, py) par moindres carrés */
export function affine(src, dst) {
  let a = 0, b = 0, c = 0, d = 0, e = 0, n = src.length, S = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < n; i++) { const [x, y] = src[i], [p, q] = dst[i]; a += x * x; b += x * y; c += x; d += y * y; e += y; S[0] += x * p; S[1] += y * p; S[2] += p; S[3] += x * q; S[4] += y * q; S[5] += q; }
  const D = a * (d * n - e * e) - b * (b * n - e * c) + c * (b * e - d * c); if (Math.abs(D) < 1e-9) return null;
  const inv = [[d * n - e * e, c * e - b * n, b * e - c * d], [c * e - b * n, a * n - c * c, b * c - a * e], [b * e - c * d, b * c - a * e, a * d - b * b]].map((r) => r.map((v) => v / D));
  const f = (k) => inv.map((r) => r[0] * S[k] + r[1] * S[k + 1] + r[2] * S[k + 2]); const X = f(0), Y = f(3);
  return (x, y) => [X[0] * x + X[1] * y + X[2], Y[0] * x + Y[1] * y + Y[2]];
}
