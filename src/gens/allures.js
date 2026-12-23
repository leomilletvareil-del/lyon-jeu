// Déplacements par correspondance de poses. La base (mouvements.pk, tools/gens/mvt/base.py) contient onze minutes de marches, courses,
// virages, départs et arrêts capturés. Dix fois par seconde, et à chaque changement de commande, on cherche l'instant de la base qui ressemble
// le plus à la fois à la pose actuelle (pieds, bassin) et au trajet voulu dans les 0,8 s à venir ; le raccord est inertiel (anim.js).
// Ensembles : N normal, V arme en joue, A accroupi, B boiteux. Chaque image existe aussi en miroir (calculé à la lecture).
import { NBCORPS, OS } from './anim.js';
export const NF = 27, HORIZON = [6, 13, 24];                          // caractéristiques ; instants futurs, en images de la base (0,2 s, 0,43 s, 0,8 s)
const POIDS = { pied: 0.75, vpied: 1.0, vbassin: 1.0, pos: 1.7, dir: 1.6 }, PB = 16, GB = 64;   // tailles des blocs de recherche
const MIROIR = [0, 1, 2, 3, 4, 5, 14, 15, 16, 17, 18, 19, 20, 21, 6, 7, 8, 9, 10, 11, 12, 13];
const mulq = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]], inv = (q) => [-q[0], -q[1], -q[2], q[3]], mir = (q) => [q[0], -q[1], -q[2], q[3]];
const rot = (q, v) => { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };
const entre = (a, b) => { const q = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0], 1 + a[0] * b[0] + a[1] * b[1] + a[2] * b[2]], l = Math.hypot(...q) || 1; return q.map((v) => v / l); }, un = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };

/** Passage des rotations locales du squelette homme (repos) vers un autre squelette : pour chaque os, L' = avant · L · après. */
export function passage(anims, vers, nb = NBCORPS) {
  const A = anims.sq.h, B = anims.sq[vers], P = anims.parents, at = (t, i, n) => Array.from(t.slice(i * n, i * n + n)), K = []; const suite = { 7: 8, 8: 9, 15: 16, 16: 17, 10: 11, 11: 12, 18: 19, 19: 20 };
  for (let b = 0; b < nb; b++) { let al = [0, 0, 0, 1]; const c = suite[b]; if (c !== undefined && vers !== 'h') { const u = (s) => un([0, 1, 2].map((k) => s.rp[c * 3 + k] - s.rp[b * 3 + k])); al = entre(u(B), u(A)); } if (b === 9 || b === 17) al = K[b - 1].al; K.push({ al, k: mulq(inv(at(A.rq, b, 4)), mulq(al, at(B.rq, b, 4))) }); } // même posture : le membre de B est d'abord mis dans l'axe de celui de A
  if (nb > 22) for (let b = 22; b < nb; b++) { const m = b < 37 ? 9 : 17, al = K[m].al; K[b] = { al, k: mulq(inv(at(A.rq, b, 4)), mulq(al, at(B.rq, b, 4))) }; }
  return K.slice(0, nb).map((o, b) => ({ avant: P[b] >= 0 ? inv(K[P[b]].k) : [0, 0, 0, 1], apres: o.k }));
}

export class BaseMvt {
  constructor(J, bin, anims) {
    this.J = J; this.ips = J.ips; const n = (this.n = J.n), NB = (this.nb = J.os); this.anims = anims; this.R = new Int16Array(n * NB * 3); this.B = new Float32Array(n * 3); this.X = new Float32Array(n * 3); this.A = new Uint8Array(n); this.clipDe = new Uint16Array(n); this.clips = J.clips; this.ens = J.ens; const brut = new Int16Array(bin); let o = 0;
    J.clips.forEach((c, k) => {
      const m = c.n, lit = (N, met) => { for (let j = 0; j < N; j++) { let v = 0; for (let i = 0; i < m; i++) { v = ((v + brut[o++]) << 16) >> 16; met(i, j, v); } } }; this.clipDe.fill(k, c.d, c.d + m);
      lit(NB * 3, (i, j, v) => { this.R[(c.d + i) * NB * 3 + j] = v; }); lit(3, (i, j, v) => { this.B[(c.d + i) * 3 + j] = v / 5000; }); lit(2, (i, j, v) => { this.X[(c.d + i) * 3 + (j ? 1 : 0)] = v / 1000; }); lit(1, (i, j, v) => { this.X[(c.d + i) * 3 + 2] = v / 4000; }); lit(1, (i, j, v) => { this.A[c.d + i] = v; });
    });
    this.tables = {}; for (const s of Object.keys(anims.sq)) { const K = passage(anims, s); this.tables[s] = [this.table(K, false), this.table(K, true)]; } this.calcule();
  }
  /** facteurs avant et après de chaque os pour un squelette, avec ou sans miroir ; source : os de la base à lire */
  table(K, m) {
    const nb = this.nb, av = new Float32Array(nb * 4), ap = new Float32Array(nb * 4), de = new Uint8Array(nb), A = this.anims.sq.h, P = this.anims.parents, g = (b) => Array.from(A.rq.slice(b * 4, b * 4 + 4));
    for (let b = 0; b < nb; b++) { const s = m ? MIROIR[b] : b; de[b] = s; let u = [0, 0, 0, 1], v = [0, 0, 0, 1]; if (m) { const p = P[b], ps = P[s]; u = p >= 0 ? mulq(inv(g(p)), mir(g(ps))) : u; v = mulq(mir(inv(g(s))), g(b)); } const x = mulq(K[b].avant, u), y = mulq(v, K[b].apres); av.set(x, b * 4); ap.set(y, b * 4); } return { av, ap, de, m };
  }
  /** Rotations locales à l'image i (réelle) d'un squelette : écrit nb os dans Q, bassin dans T. */
  lit(i, tab, Q, T, nb, haut) {
    let a = Math.floor(i), f = i - a; const c = this.clips[this.clipDe[Math.min(this.n - 1, Math.max(0, a))]]; let b = a + 1; if (b >= c.d + c.n) b = c.b ? c.d : c.d + c.n - 1; if (a < c.d) a = c.d; const NB = this.nb, R = this.R, u0 = a * NB * 3, v0 = b * NB * 3, { av, ap, de, m } = tab, N = Math.min(nb, NB), E = 1 / 32767;
    for (let k = 0; k < N; k++) {
      const s = de[k] * 3, u = u0 + s, v = v0 + s; let x0 = R[u] * E, y0 = R[u + 1] * E, z0 = R[u + 2] * E, w0 = Math.sqrt(Math.max(0, 1 - x0 * x0 - y0 * y0 - z0 * z0)), x1 = R[v] * E, y1 = R[v + 1] * E, z1 = R[v + 2] * E, w1 = Math.sqrt(Math.max(0, 1 - x1 * x1 - y1 * y1 - z1 * z1));
      const g = x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1 < 0 ? -f : f, r = 1 - f; let x = x0 * r + x1 * g, y = y0 * r + y1 * g, z = z0 * r + z1 * g, w = w0 * r + w1 * g; if (m) { y = -y; z = -z; }
      const j = k * 4, a0 = av[j], a1 = av[j + 1], a2 = av[j + 2], a3 = av[j + 3], X = a3 * x + a0 * w + a1 * z - a2 * y, Y = a3 * y - a0 * z + a1 * w + a2 * x, Z = a3 * z + a0 * y - a1 * x + a2 * w, W = a3 * w - a0 * x - a1 * y - a2 * z, p0 = ap[j], p1 = ap[j + 1], p2 = ap[j + 2], p3 = ap[j + 3];
      x = W * p0 + X * p3 + Y * p2 - Z * p1; y = W * p1 - X * p2 + Y * p3 + Z * p0; z = W * p2 + X * p1 - Y * p0 + Z * p3; w = W * p3 - X * p0 - Y * p1 - Z * p2; const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w); Q[j] = x * l; Q[j + 1] = y * l; Q[j + 2] = z * l; Q[j + 3] = w * l;
    }
    const B = this.B, p = a * 3, q = b * 3, r = 1 - f; T[0] = (B[p] * r + B[q] * f) * (m ? -1 : 1); T[1] = (B[p + 1] * r + B[q + 1] * f) * haut; T[2] = B[p + 2] * r + B[q + 2] * f; for (let k = N * 4; k < nb * 4; k += 4) { const d = this.doigts, j = k - 88; Q[k] = d[j]; Q[k + 1] = d[j + 1]; Q[k + 2] = d[j + 2]; Q[k + 3] = d[j + 3]; }
  }
  /** racine à l'image i : position dans le repère de l'image 0 du clip ; prolongée au-delà des bords (boucle ou vitesse constante) */
  racine(c, i, o) {
    const X = this.X; if (c.b) { const t = Math.floor(i / c.n), k = (c.d + (i - t * c.n)) * 3, v = (c.v * c.n) / this.ips, cap = X[c.d * 3 + 2]; void cap; o[0] = X[k] + Math.sin(this.capB(c)) * v * t; o[1] = X[k + 1] + Math.cos(this.capB(c)) * v * t; o[2] = X[k + 2]; return o; }
    const m = c.n - 1; if (i <= m && i >= 0) { const k = (c.d + i) * 3; o[0] = X[k]; o[1] = X[k + 1]; o[2] = X[k + 2]; return o; } const e = i > m ? m : 0, s = i > m ? 1 : -1, g = Math.min(5, m), k = (c.d + e) * 3, j = (c.d + e - s * g) * 3, d = (i - e) / (s * g), w = (X[k + 2] - X[j + 2]) / g; let x = X[k], z = X[k + 1], vx = (X[k] - X[j]) / g, vz = (X[k + 1] - X[j + 1]) / g; void d; // au-delà du bord : on continue au même pas et au même virage
    const N = Math.abs(i - e), cw = Math.cos(w), sw = Math.sin(w); for (let q = 0; q < N; q++) { const a = vx * cw + vz * sw, b = vz * cw - vx * sw; vx = a; vz = b; x += vx; z += vz; } o[0] = x; o[1] = z; o[2] = X[k + 2] + w * N; return o;
  }
  capB(c) { if (c.dirB === undefined) { const k = c.d * 3, j = (c.d + c.n - 1) * 3; c.dirB = Math.atan2(this.X[j] - this.X[k], this.X[j + 1] - this.X[k + 1]); } return c.dirB; }
  /** Caractéristiques de toutes les images (et de leurs miroirs), normalisées par ensemble. */
  calcule() {
    const n = this.n, F = new Float32Array(n * NF), Q = new Float32Array(NBCORPS * 4), T = new Float32Array(3), sq = this.anims.sq.h, tab = this.tables.h[0], pt = new Float32Array(n * 6), l = sq.l, r = [0, 0, 0], s = [0, 0, 0]; this.doigts ||= new Float32Array(120);
    this.orteils = pt; const CH = [[10, 11, 12, 13], [18, 19, 20, 21]]; for (let i = 0; i < n; i++) { this.lit(i, tab, Q, T, NBCORPS, 1); for (let j = 0; j < 2; j++) { let q = [Q[0], Q[1], Q[2], Q[3]], p = [T[0], T[1], T[2]]; for (const b of CH[j]) { const v = rot(q, [l[b * 3], l[b * 3 + 1], l[b * 3 + 2]]); p = [p[0] + v[0], p[1] + v[1], p[2] + v[2]]; q = mulq(q, [Q[b * 4], Q[b * 4 + 1], Q[b * 4 + 2], Q[b * 4 + 3]]); } pt.set(p, i * 6 + j * 3); } }
    for (const c of this.clips) for (let i = 0; i < c.n; i++) {
      const g = c.d + i, o = g * NF, a = i > 0 ? i - 1 : c.b ? c.n - 1 : 0, b = i < c.n - 1 ? i + 1 : c.b ? 0 : i, dt = ((c.b ? 2 : (b - a)) || 1) / this.ips; this.racine(c, i, r); const cap = r[2], sn = Math.sin(cap), cs = Math.cos(cap); for (let k = 0; k < 6; k++) F[o + k] = pt[g * 6 + k];
      // vitesses dans le monde, ramenées au repère de la racine
      const mondeP = (im, tr, k) => { this.racine(c, im + tr * c.n, s); const S = Math.sin(s[2]), C = Math.cos(s[2]), q = (c.d + im) * (k < 0 ? 3 : 6) + (k < 0 ? 0 : k * 3), A = k < 0 ? this.B : pt, x = A[q], z = A[q + 2]; return [s[0] + x * C + z * S, A[q + 1], s[1] + z * C - x * S]; };
      const ta = c.b && i === 0 ? -1 : 0, tb = c.b && i === c.n - 1 ? 1 : 0; for (let k = 0; k < 3; k++) { const p = mondeP(a, ta, k - 1 < 0 ? -1 : k - 1), q = mondeP(b, tb, k - 1 < 0 ? -1 : k - 1), vx = (q[0] - p[0]) / dt, vy = (q[1] - p[1]) / dt, vz = (q[2] - p[2]) / dt, d = o + (k === 0 ? 12 : 6 + (k - 1) * 3); F[d] = vx * cs - vz * sn; F[d + 1] = vy; F[d + 2] = vx * sn + vz * cs; }
      HORIZON.forEach((h, k) => { this.racine(c, i + h, s); const x = s[0] - r[0], z = s[1] - r[1], w = s[2] - cap; F[o + 15 + k * 2] = x * cs - z * sn; F[o + 16 + k * 2] = x * sn + z * cs; F[o + 21 + k * 2] = Math.sin(w); F[o + 22 + k * 2] = Math.cos(w); });
    }
    this.F = F; this.M = {}; const GR = [[0, 6, POIDS.pied], [6, 12, POIDS.vpied], [12, 15, POIDS.vbassin], [15, 17, POIDS.pos * 0.8], [17, 19, POIDS.pos], [19, 21, POIDS.pos], [21, 23, POIDS.dir * 0.8], [23, 25, POIDS.dir], [25, 27, POIDS.dir]];
    for (const [e, [a, b]] of Object.entries(this.ens)) { // normalisation commune à l'ensemble : un groupe = un même écart type moyen
      const moy = new Float32Array(NF), ech = new Float32Array(NF); for (let i = a; i < b; i++) for (let k = 0; k < NF; k++) moy[k] += F[i * NF + k]; for (let k = 0; k < NF; k++) moy[k] /= b - a; const et = new Float32Array(NF); for (let i = a; i < b; i++) for (let k = 0; k < NF; k++) et[k] += (F[i * NF + k] - moy[k]) ** 2; for (const [u, v, w] of GR) { let s2 = 0; for (let k = u; k < v; k++) s2 += Math.sqrt(et[k] / (b - a)); s2 /= v - u; for (let k = u; k < v; k++) ech[k] = w / Math.max(s2, 0.02); } this.M[e] = { moy, ech };
      for (let k = 0; k < NF; k++) if (SIGNE[k] !== k || NEG[k]) moy[k] = SIGNE[k] === k ? 0 : (moy[k] + (NEG[k] ? -1 : 1) * moy[SIGNE[k]]) / 2; // moyenne symétrique : le miroir a la même normalisation
    }
    // tables normalisées, images puis miroirs, avec blocs englobants
    const FN = (this.FN = [new Float32Array(n * NF), new Float32Array(n * NF)]), arret = (this.arret = new Uint8Array(n)); for (const [e, [a, b]] of Object.entries(this.ens)) { const { moy, ech } = this.M[e]; for (let i = a; i < b; i++) { const c = this.clips[this.clipDe[i]]; arret[i] = !c.b && i > c.d + c.n - 9 ? 1 : 0; for (let k = 0; k < NF; k++) { FN[0][i * NF + k] = (F[i * NF + k] - moy[k]) * ech[k]; FN[1][i * NF + k] = ((NEG[k] ? -1 : 1) * F[i * NF + SIGNE[k]] - moy[k]) * ech[k]; } } }
    const bornes = (F2, T) => { const N = Math.ceil(n / T), lo = new Float32Array(N * NF).fill(1e9), hi = new Float32Array(N * NF).fill(-1e9); for (let i = 0; i < n; i++) { const g = Math.floor(i / T) * NF; for (let k = 0; k < NF; k++) { const v = F2[i * NF + k]; if (v < lo[g + k]) lo[g + k] = v; if (v > hi[g + k]) hi[g + k] = v; } } return { lo, hi }; }; this.BL = FN.map((f) => ({ p: bornes(f, PB), g: bornes(f, GB) }));
    this.vit = new Float32Array(n); for (let i = 0; i < n; i++) this.vit[i] = Math.hypot(F[i * NF + 15], F[i * NF + 16]) / (HORIZON[0] / this.ips);
  }
  normalise(q, e, o) { const { moy, ech } = this.M[e]; for (let k = 0; k < NF; k++) o[k] = (q[k] - moy[k]) * ech[k]; return o; }
  cout(q, i, m) { const F = this.FN[m], o = i * NF; let c = 0; for (let k = 0; k < NF; k++) { const d = q[k] - F[o + k]; c += d * d; } return c; }
  /** Meilleure image pour la requête normalisée q. best : coût à battre. */
  cherche(q, e, best, res) {
    const [a, b] = this.ens[e]; for (let m = 0; m < 2; m++) {
      const F = this.FN[m], { p, g } = this.BL[m]; let i = a; while (i < b) {
        const G = Math.floor(i / GB), fg = Math.min(b, (G + 1) * GB); if (this.loin(q, g, G * NF, best)) { i = fg; continue; }
        while (i < fg) { const S = Math.floor(i / PB), fp = Math.min(fg, (S + 1) * PB); if (this.loin(q, p, S * NF, best)) { i = fp; continue; } for (; i < fp; i++) { if (this.arret[i]) continue; const o = i * NF; let c = 0; for (let k = 15; k < NF; k++) { const d = q[k] - F[o + k]; c += d * d; } if (c >= best) continue; for (let k = 0; k < 15; k++) { const d = q[k] - F[o + k]; c += d * d; } if (c < best) { best = c; res.i = i; res.m = m; } } }
      }
    } res.c = best; return res;
  }
  loin(q, { lo, hi }, o, best) { let c = 0; for (let k = NF - 1; k >= 0; k--) { const v = q[k], l = lo[o + k], h = hi[o + k]; if (v < l) c += (l - v) * (l - v); else if (v > h) c += (v - h) * (v - h); if (c >= best) return true; } return false; }
}
// miroir des caractéristiques : numéro de la composante à lire, et signe
const SIGNE = [3, 4, 5, 0, 1, 2, 9, 10, 11, 6, 7, 8, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26], NEG = new Uint8Array(NF); for (const k of [0, 3, 6, 9, 12, 15, 17, 19, 21, 23, 25]) NEG[k] = 1;

const RES = { i: 0, m: 0, c: 0 }, QN = new Float32Array(NF), QB = new Float32Array(NF), RA = [0, 0, 0], RB = [0, 0, 0];
/** Lecture de la base pour une personne. */
export class Allures {
  constructor(base, sq) { this.b = base; this.sq = sq; this.tabs = base.tables[sq.nom]; this.haut = sq.haut / base.anims.sq.h.haut; this.nom = 'allures'; this.e = 'N'; this.i = base.ens.N[0]; this.m = 0; this.t = 0; this.taux = 1; this.v = 0; this.force = true; this.coutT = 0; this.sauts = 0; this.fini = false; this.ax = this.az = this.aw = 0; }
  /** pose à l'instant courant (décalé de d secondes) : appelé par Etat.base */
  lit(Q, T, nb, d = 0) { const b = this.b, c = b.clips[b.clipDe[Math.floor(this.i)]]; let i = this.i + d * b.ips * this.taux; if (c.b) { if (i < c.d) i += c.n; else if (i >= c.d + c.n) i -= c.n; } else i = Math.max(c.d, Math.min(c.d + c.n - 1.001, i)); b.lit(i, this.tabs[this.m], Q, T, nb, this.haut); }
  appui(j) { const a = this.b.A[Math.floor(this.i)]; return (a >> (this.m ? 1 - j : j)) & 1; }
  /** hauteur de la pointe du pied au-dessus du sol dans la base, et sa vitesse au sol */
  get clip() { return this.b.clips[this.b.clipDe[Math.floor(this.i)]]; }
  /** Avance de dt ; q : trajet voulu { v (m/s au sol), px[3], pz[3], dx[3], dz[3] } dans le repère de la personne. Renvoie true si on a changé d'endroit dans la base. */
  avance(dt, traj, etat) {
    const b = this.b; this.t += dt; let c = this.clip; const va = this.vitesse(), r = traj.v > 0.35 && va > 0.35 ? Math.max(0.82, Math.min(1.22, traj.v / va)) : 1; this.taux += (r - this.taux) * Math.min(1, dt * 8); const i0 = this.i; this.i += dt * b.ips * this.taux; let bout = false; if (this.i >= c.d + c.n - (c.b ? 0 : 1.01)) { if (c.b) this.i -= c.n; else { this.i = c.d + c.n - 1.01; bout = true; } }
    this.deplace(c, i0, this.i); let saute = false;
    if (this.force || bout || this.t >= 0.1) { saute = this.recherche(traj, bout, etat); this.t = 0; this.force = false; } void c; return saute;
  }
  /** vitesse de la racine à l'endroit courant de la base */
  vitesse() { return this.b.vit[Math.floor(this.i)]; }
  /** déplacement de la racine capturée entre deux images : ax, az (repère de la personne), aw */
  deplace(c, i, j) { if (c.b && j < i) j += c.n; this.b.racine(c, Math.min(i, c.n * 2 + c.d) - c.d | 0, RA); this.b.racine(c, (i - c.d | 0) + 1, RB); const s = Math.sin(RA[2]), k = Math.cos(RA[2]), dx = RB[0] - RA[0], dz = RB[1] - RA[1], f = j - i, g = this.m ? -1 : 1; this.ax = (dx * k - dz * s) * f * g; this.az = (dx * s + dz * k) * f; this.aw = (RB[2] - RA[2]) * f * g; }
  requete(traj, etat) { // pieds et bassin : ceux de l'image courante (ou de la pose affichée si l'on vient d'un geste)
    const b = this.b, F = b.F, o = Math.floor(this.i) * NF; if (etat?.pieds) { for (let k = 0; k < 15; k++) QB[k] = etat.pieds[k]; } else if (this.m) for (let k = 0; k < 15; k++) QB[k] = (NEG[k] ? -1 : 1) * F[o + SIGNE[k]]; else for (let k = 0; k < 15; k++) QB[k] = F[o + k]; for (let k = 0; k < 3; k++) { QB[15 + k * 2] = traj.px[k]; QB[16 + k * 2] = traj.pz[k]; QB[21 + k * 2] = traj.dx[k]; QB[22 + k * 2] = traj.dz[k]; } return b.normalise(QB, this.e, QN);
  }
  recherche(traj, bout, etat) {
    const b = this.b, q = this.requete(traj, etat), i = Math.floor(this.i), [d, f] = b.ens[this.e], dedans = i >= d && i < f && !etat?.pieds; let best = 1e9; if (dedans && !bout) best = b.cout(q, i, this.m) * 0.94 - 0.15; const c0 = best; RES.i = -1; b.cherche(q, this.e, best, RES); this.coutT = RES.i >= 0 ? RES.c : c0; if (RES.i < 0) return false; if (dedans && !bout && RES.m === this.m && Math.abs(RES.i - this.i) < 5) return false; this.i = RES.i + (this.i % 1); this.m = RES.m; this.sauts++; return true;
  }
  /** change d'ensemble (N, V, A, B) */
  ensemble(e) { if (e === this.e || !this.b.ens[e]) return false; this.e = e; this.force = true; return true; }
}
const GA = [0, 0], GB_ = [0, 0];
/** Lecture d'une action capturée (ensemble G, tools/gens/mvt/actions.py) : pose, appuis, déplacement de la racine (ax, az : repère de la personne, mètres). */
export class Geste {
  constructor(base, sq) { this.b = base; this.tabs = base.tables[sq.nom]; this.haut = sq.haut / base.anims.sq.h.haut; this.nom = 'geste'; this.c = null; this.i = 0; this.m = 0; this.vit = 1; this.taux = 1; this.fin = 0; this.arc = null; this.fini = false; this.ax = this.az = 0; if (!base.actions) { base.actions = {}; for (const c of base.clips) if (c.e === 'G') base.actions[c.nom] = c; } }
  a(nom) { return !!this.b.actions[nom]; }
  duree(nom) { return this.b.actions[nom].n / this.b.ips; }
  /** de, a : secondes dans le clip ; vol : retire de la hauteur le bond contenu dans la capture (le jeu ajoute le sien) */
  pose(nom, { de = 0, a = null, vit = 1, miroir = 0, vol = false } = {}) { const c = this.b.actions[nom], n = this.b.ips; if (!c) return null; this.c = c; this.quoi = nom; this.i = de * n; this.fin = a === null ? c.n - 1.01 : Math.min(a * n, c.n - 1.01); this.vit = vit; this.m = miroir ? 1 : 0; this.arc = vol ? this.bond(c) : null; this.fini = false; return this; }
  /** plus long intervalle sans appui : [départ, réception] en images */
  bond(c = this.c) { if (c.bond === undefined) { let d = -1, r = null; for (let i = 0; i <= c.n; i++) { if (i < c.n && !this.b.A[c.d + i]) { if (d < 0) d = i; } else if (d >= 0) { if (!r || i - d > r[1] - r[0]) r = [d - 0.5, i - 0.5]; d = -1; } } c.bond = r || [0, 1]; } return c.bond; }
  get t() { return this.i / this.b.ips; }
  image(d) { const c = this.c; let i = this.i + d * this.b.ips * this.vit; if (c.b) { i %= c.n; if (i < 0) i += c.n; } else i = Math.max(0, Math.min(c.n - 1.01, i)); return i; }
  lit(Q, T, nb, d = 0) { const i = this.image(d), a = this.arc; this.b.lit(this.c.d + i, this.tabs[this.m], Q, T, nb, this.haut); if (a && i > a[0] && i < a[1]) T[1] -= (4.905 * (i - a[0]) * (a[1] - i) * this.haut) / (this.b.ips * this.b.ips); }
  appui(j) { return (this.b.A[this.c.d + Math.floor(this.image(0))] >> (this.m ? 1 - j : j)) & 1; }
  /** hauteur de la pointe la plus basse à l'instant courant */
  bas(d = 0) { const o = (this.c.d + Math.floor(this.image(d))) * 6, p = this.b.orteils; return Math.min(p[o + 1], p[o + 4]) * this.haut; }
  vitesse() { return 0; }
  ou(i, o) { const k = Math.floor(i), f = i - k, a = (this.c.d + k) * 3, b = Math.min(this.c.d + this.c.n - 1, this.c.d + k + 1) * 3, X = this.b.X; o[0] = X[a] + (X[b] - X[a]) * f; o[1] = X[a + 1] + (X[b + 1] - X[a + 1]) * f; return o; }
  /** avance de dt ; true quand le clip (ou la partie demandée) est fini */
  avance(dt) { const c = this.c, i = this.i; this.i += dt * this.b.ips * this.vit; if (c.b) { while (this.i >= c.n) this.i -= c.n; this.ax = this.az = 0; return false; } if (this.i >= this.fin) { this.i = Math.max(i, this.fin); this.fini = true; } this.ou(i, GA); this.ou(this.i, GB_); this.ax = (GB_[0] - GA[0]) * (this.m ? -1 : 1) * this.haut; this.az = (GB_[1] - GA[1]) * this.haut; return this.fini; }
}
void OS;
