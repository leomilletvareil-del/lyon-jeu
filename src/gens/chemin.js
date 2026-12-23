// Trouver son chemin à pied : grille de 0,5 m construite à la demande autour des gens (murs, poteaux, eau, ressauts, véhicules arrêtés),
// recherche A*, puis ligne tendue. Les longs trajets passent d'abord par le réseau des trottoirs.
//   const pts = chemins.cherche(x0, z0, x1, z1)   -> [[x, z], …] (sans le point de départ) ou null
//   chemins.libre(x, z)   chemins.voit(x0, z0, x1, z1)   chemins.pose(x, z) -> point libre le plus proche
import { Reseau, Gps } from '../jeu/reseau.js';
const PAS = 0.5, N = 16, COTE = PAS * N, FEN = 256, RAYON = 0.33;      // cellule, cellules par tuile, taille d'une tuile (8 m), fenêtre de recherche en cellules
const VIEUX = 14;                                                     // secondes avant de relire une tuile (poteaux tombés, tables rangées)

export class Chemins {
  constructor(jeu) {
    this.jeu = jeu; this.W = jeu.W; this.tuiles = new Map(); this.t = 0; const n = FEN * FEN;
    this.g = new Float32Array(n); this.de = new Int32Array(n); this.vu = new Uint32Array(n); this.ferme = new Uint32Array(n); this.tour = 0; this.tasF = new Float32Array(n * 2); this.tasI = new Int32Array(n * 2); this.nt = 0; this.stats = { n: 0, ms: 0, pire: 0 };
  }
  maj(dt) { this.t += dt; const s = this.W.salle || null; if (s !== this.salle) { this.salle = s; this.tuiles.clear(); this.neuf(); } } // on entre ou on sort d'un lieu : la grille change
  tuile(i, j) {
    const k = i * 65536 + j; let T = this.tuiles.get(k); if (T && this.t - T.t < VIEUX) return T;
    if (!T) { if (this.tuiles.size > 900) { let n = 300; for (const c of this.tuiles.keys()) { this.tuiles.delete(c); if (!--n) break; } } T = { t: 0, h: new Float32Array(N * N), c: new Uint8Array(N * N) }; this.tuiles.set(k, T); }
    T.t = this.t; const W = this.W, x0 = i * COTE, z0 = j * COTE, S = [], M = W.murs, hAt = W.h ? (x, z) => W.h(x, z) : (x, z) => W.hAt(x, z);
    if (M) M.autour(x0 + COTE / 2, z0 + COTE / 2, COTE * 0.75 + 1, (id) => S.push(M.s[id * 4], M.s[id * 4 + 1], M.s[id * 4 + 2], M.s[id * 4 + 3], 0));
    const O = W.obstacles; if (O) O.autour(x0 + COTE / 2, z0 + COTE / 2, COTE * 0.75 + 1, (id) => { const q = W.poteaux[O.meta[id]]; if (q && !q.tombe) S.push(O.s[id * 4], O.s[id * 4 + 1], O.s[id * 4 + 2], O.s[id * 4 + 3], q.r || 0.15); });
    const SA = this.salle, SM = SA?.murs, SI = [], ys = this.jeu.J?.y; if (SM) SM.autour(x0 + COTE / 2, z0 + COTE / 2, COTE * 0.75 + 1, (id) => SI.push(SM.s[id * 4], SM.s[id * 4 + 1], SM.s[id * 4 + 2], SM.s[id * 4 + 3], 0.08));
    for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) {
      const x = x0 + (a + 0.5) * PAS, z = z0 + (b + 0.5) * PAS, o = b * N + a, ici = SA && SA.dans(x, z, ys), S2 = ici ? SI : S; T.h[o] = (ici ? SA.h(x, z, ys) : hAt(x, z)) || 0; let d = 9;
      for (let q = 0; q < S2.length; q += 5) { const ax = S2[q], az = S2[q + 1], ex = S2[q + 2] - ax, ez = S2[q + 3] - az, u = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))), l = Math.hypot(x - ax - ex * u, z - az - ez * u) - S2[q + 4]; if (l < d) d = l; }
      const dedans = !ici && d < 6 && W.batimentA ? W.batimentA(x, z) : null, eau = W.surEau?.(x, z) && T.h[o] < (W.YEAU ?? -6) + 0.6;
      T.c[o] = dedans || (eau && !ici) || d < (ici ? 0.24 : RAYON) ? 255 : d < 0.55 ? 60 : d < 0.9 ? 14 : 0;                        // 255 : bouché ; sinon surcoût (on ne rase pas les murs)
    }
    return T;
  }
  cellule(a, b) { const i = Math.floor(a / N), j = Math.floor(b / N); if (i !== this.ti || j !== this.tj) { this.ti = i; this.tj = j; this.T = this.tuile(i, j); } return (b - j * N) * N + (a - i * N); }
  neuf() { this.ti = this.tj = 1e9; }
  libre(x, z) { this.neuf(); const o = this.cellule(Math.floor(x / PAS), Math.floor(z / PAS)); return this.T.c[o] < 255; }
  /** cellule libre la plus proche (en mètres : 6 au plus) */
  pose(x, z, R = 12) {
    this.neuf(); const a = Math.floor(x / PAS), b = Math.floor(z / PAS); if (this.T0(a, b) < 255) return { x, z };
    for (let r = 1; r <= R; r++) { let m = 1e9, p = null; for (let u = -r; u <= r; u++) for (let v = -r; v <= r; v++) { if (Math.max(Math.abs(u), Math.abs(v)) !== r) continue; if (this.T0(a + u, b + v) < 255) { const d = u * u + v * v; if (d < m) { m = d; p = { x: (a + u + 0.5) * PAS, z: (b + v + 0.5) * PAS }; } } } if (p) return p; } return null;
  }
  T0(a, b) { const o = this.cellule(a, b); return this.T.c[o]; }
  /** marche en ligne droite possible ? */
  voit(x0, z0, x1, z1) {
    this.neuf(); const L = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(L / (PAS * 0.6)); let h = null;
    for (let k = 0; k <= n; k++) { const u = n ? k / n : 0, o = this.cellule(Math.floor((x0 + (x1 - x0) * u) / PAS), Math.floor((z0 + (z1 - z0) * u) / PAS)); if (this.T.c[o] === 255 && k > 1 && k < n) return false; const y = this.T.h[o]; if (h !== null && Math.abs(y - h) > 0.45) return false; h = y; } return !this.voitures?.some((v) => coupe(v, x0, z0, x1, z1));
  }
  /** véhicules immobiles proches, à contourner */
  releve(x0, z0, x1, z1) { const V = this.jeu.vehicules, l = []; if (V?.pres) for (const v of V.pres((x0 + x1) / 2, (z0 + z1) / 2, Math.min(70, Math.hypot(x1 - x0, z1 - z0) / 2 + 14))) if (Math.abs(v.v || 0) < 0.6) l.push(v); this.voitures = l; return l; }
  cherche(x0, z0, x1, z1) {
    const t0 = performance.now(); let r = null; const d = Math.hypot(x1 - x0, z1 - z0);
    if (d > 95) r = this.loin(x0, z0, x1, z1); if (!r) { this.releve(x0, z0, x1, z1); r = this.voit(x0, z0, x1, z1) ? [[x1, z1]] : this.astar(x0, z0, x1, z1); }
    const ms = performance.now() - t0; this.stats.n++; this.stats.ms += ms; this.stats.pire = Math.max(this.stats.pire, ms); return r;
  }
  /** réseau des trottoirs ; les derniers mètres seront recalculés en approchant */
  loin(x0, z0, x1, z1) {
    if (this.gps === undefined) { const P = this.W.reseau?.pietons; try { this.gps = P ? new Gps(Reseau.dePietons(P)) : this.W.reseau ? new Gps(this.W.reseau) : null; } catch { this.gps = null; } } if (!this.gps) return null;
    if (!this.gps.vise(x1, z1, 'pied')) return null; const r = this.gps.route(x0, z0); if (!r) return null; const o = []; for (let i = 2; i < r.pts.length; i += 2) o.push([r.pts[i], r.pts[i + 1]]); o.long = true; return o;
  }
  astar(x0, z0, x1, z1) {
    const D = this.pose(x0, z0) || { x: x0, z: z0 }, F = this.pose(x1, z1); if (!F) return null;
    const cx = Math.floor((D.x + F.x) / 2 / PAS) - FEN / 2, cz = Math.floor((D.z + F.z) / 2 / PAS) - FEN / 2, a0 = Math.floor(D.x / PAS) - cx, b0 = Math.floor(D.z / PAS) - cz, a1 = Math.floor(F.x / PAS) - cx, b1 = Math.floor(F.z / PAS) - cz; if (a0 < 1 || b0 < 1 || a1 < 1 || b1 < 1 || a0 > FEN - 2 || b0 > FEN - 2 || a1 > FEN - 2 || b1 > FEN - 2) return null;
    const tour = ++this.tour, { g, de, vu, ferme } = this, but = b1 * FEN + a1, dep = b0 * FEN + a0; this.nt = 0; this.neuf();
    const bouche = new Set(); for (const v of this.voitures || []) { const s = Math.sin(v.cap), c = Math.cos(v.cap), hu = v.L / 2 + 0.36, hw = v.l / 2 + 0.36, r = Math.ceil((hu + hw) / PAS); const va = Math.floor(v.x / PAS), vb = Math.floor(v.z / PAS); for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const dx = (va + i + 0.5) * PAS - v.x, dz = (vb + j + 0.5) * PAS - v.z; if (Math.abs(dx * s + dz * c) < hu && Math.abs(dx * c - dz * s) < hw) bouche.add((vb + j - cz) * FEN + va + i - cx); } }
    const H = (a, b) => { const u = Math.abs(a - a1), v = Math.abs(b - b1); return (u > v ? u + v * 0.414 : v + u * 0.414) * 1.02; };
    g[dep] = 0; de[dep] = -1; vu[dep] = tour; this.mets(H(a0, b0), dep); let n = 0, ok = false;
    while (this.nt && n++ < 26000) {
      const i = this.prends(); if (ferme[i] === tour) continue; ferme[i] = tour; if (i === but) { ok = true; break; } const a = i % FEN, b = (i / FEN) | 0; if (a < 1 || b < 1 || a > FEN - 2 || b > FEN - 2) continue;
      let o = this.cellule(a + cx, b + cz); const h = this.T.h[o]; let droit = 0;                              // coins : une diagonale demande ses deux voisines libres
      for (let k = 0; k < 8; k++) {
        const da = DA[k], db = DB[k]; if (k > 3 && (!(droit & DG[k]) || !(droit & DD[k]))) continue; const j = (b + db) * FEN + a + da; o = this.cellule(a + da + cx, b + db + cz); const c = this.T.c[o]; if ((c === 255 && j !== but) || bouche.has(j)) continue; const dh = Math.abs(this.T.h[o] - h); if (dh > 0.42) continue; if (k < 4) droit |= 1 << k;
        if (ferme[j] === tour) continue; const q = g[i] + (k > 3 ? 1.414 : 1) * (1 + c / 40 + dh * 1.5); if (vu[j] !== tour || q < g[j] - 1e-4) { vu[j] = tour; g[j] = q; de[j] = i; this.mets(q + H(a + da, b + db), j); }
      }
    }
    if (!ok) return null; const P = []; for (let i = but; i >= 0; i = de[i]) P.push([((i % FEN) + cx + 0.5) * PAS, (((i / FEN) | 0) + cz + 0.5) * PAS]); P.reverse(); P[0] = [x0, z0]; P[P.length - 1] = this.libre(x1, z1) ? [x1, z1] : [F.x, F.z];
    const R = []; let i = 0; while (i < P.length - 1) { let j = Math.min(P.length - 1, i + 40); while (j > i + 1 && !this.voit(P[i][0], P[i][1], P[j][0], P[j][1])) j = j - i > 8 ? i + ((j - i) >> 1) + 1 : j - 1; R.push(P[j]); i = j; } return R; // ligne tendue
  }
  mets(f, i) { const F = this.tasF, I = this.tasI; let k = this.nt++; while (k > 0) { const p = (k - 1) >> 1; if (F[p] <= f) break; F[k] = F[p]; I[k] = I[p]; k = p; } F[k] = f; I[k] = i; }
  prends() { const F = this.tasF, I = this.tasI, r = I[0], n = --this.nt, f = F[n], i = I[n]; let k = 0; for (;;) { let c = k * 2 + 1; if (c >= n) break; if (c + 1 < n && F[c + 1] < F[c]) c++; if (F[c] >= f) break; F[k] = F[c]; I[k] = I[c]; k = c; } F[k] = f; I[k] = i; return r; }
}
const DA = [1, -1, 0, 0, 1, 1, -1, -1], DB = [0, 0, 1, -1, 1, -1, 1, -1], DG = [0, 0, 0, 0, 1, 1, 2, 2], DD = [0, 0, 0, 0, 4, 8, 4, 8];
/** un trajet droit coupe-t-il un véhicule (avec 0,33 m de marge) ? */
export function coupe(v, x0, z0, x1, z1, m = 0.33) {
  const s = Math.sin(v.cap), c = Math.cos(v.cap), hu = v.L / 2 + m, hw = v.l / 2 + m, ax = x0 - v.x, az = z0 - v.z, bx = x1 - v.x, bz = z1 - v.z, u0 = ax * s + az * c, w0 = ax * c - az * s, u1 = bx * s + bz * c, w1 = bx * c - bz * s; let a = 0, b = 1;
  for (const [p, d, h] of [[u0, u1 - u0, hu], [w0, w1 - w0, hw]]) { if (Math.abs(d) < 1e-9) { if (Math.abs(p) > h) return false; continue; } let t0 = (-h - p) / d, t1 = (h - p) / d; if (t0 > t1) [t0, t1] = [t1, t0]; a = Math.max(a, t0); b = Math.min(b, t1); if (a >= b) return false; } return true;
}
