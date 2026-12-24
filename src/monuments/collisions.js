// Volumes simples des monuments pour les tirs, la marche, l'escalade et les cascades. Aucune dépendance à three : marche aussi sous Node.
//   const V = new Volume(cle, tampon)      tampon : <cle>.c (tools/monuments/rangement.py)
//   V.rayon(o, d, portee, sens) -> { t, i } | null     V.sol(x, z, y) -> { y, nx, ny, nz, i } | null
//   V.coupe(y, x, z, r, out) -> segments [x0, z0, x1, z1] du volume coupé à la hauteur y     V.rebords(x, z, r, out)
export const MATIERES = ['pierre', 'tuile', 'ardoise', 'metal', 'verre', 'metal', 'metal', 'metal', 'bois', 'eau', 'vegetal', 'verre', 'pierre', 'verre', 'enduit', 'pierre', 'verre'];
const F = 4; // triangles par feuille
export class Volume {
  constructor(cle, buf) {
    const dv = new DataView(buf), nv = dv.getUint32(0, true), nt = dv.getUint32(4, true), c = [dv.getFloat32(8, true), dv.getFloat32(12, true), dv.getFloat32(16, true)], q = new Int16Array(buf, 20, nv * 3), o1 = 20 + ((nv * 6 + 3) & ~3), I = nv < 65536 ? new Uint16Array(buf, o1, nt * 3) : new Uint32Array(buf, o1, nt * 3), o2 = o1 + ((I.byteLength + 3) & ~3);
    this.cle = cle; this.n = nt; this.I = I; this.M = new Uint8Array(buf, o2, nt); const P = (this.P = new Float32Array(nv * 3)); for (let i = 0; i < nv; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = q[i * 3 + k] / 50 + c[k];
    const N = (this.N = new Float32Array(nt * 3)); for (let t = 0; t < nt; t++) { const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, e = I[t * 3 + 2] * 3, x1 = P[b] - P[a], y1 = P[b + 1] - P[a + 1], z1 = P[b + 2] - P[a + 2], x2 = P[e] - P[a], y2 = P[e + 1] - P[a + 1], z2 = P[e + 2] - P[a + 2], x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2, l = Math.hypot(x, y, z) || 1; N[t * 3] = x / l; N[t * 3 + 1] = y / l; N[t * 3 + 2] = z / l; }
    this.arbre();
  }
  arbre() { // boîtes englobantes emboîtées, coupe au milieu
    const { P, I, n } = this, T = (this.T = new Uint32Array(n)), C = new Float32Array(n * 3), B = [], D = []; for (let t = 0; t < n; t++) { T[t] = t; for (let k = 0; k < 3; k++) C[t * 3 + k] = (P[I[t * 3] * 3 + k] + P[I[t * 3 + 1] * 3 + k] + P[I[t * 3 + 2] * 3 + k]) / 3; }
    const fais = (a, b) => {
      const id = D.length / 2; const bo = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = a; i < b; i++) for (let s = 0; s < 3; s++) { const v = I[T[i] * 3 + s] * 3; for (let k = 0; k < 3; k++) { const x = P[v + k]; if (x < bo[k]) bo[k] = x; if (x > bo[k + 3]) bo[k + 3] = x; } }
      B.push(...bo); D.push(a, b - a); if (b - a <= F) return id; const e = [bo[3] - bo[0], bo[4] - bo[1], bo[5] - bo[2]], ax = e[0] > e[1] && e[0] > e[2] ? 0 : e[1] > e[2] ? 1 : 2, s = T.slice(a, b).sort((u, v) => C[u * 3 + ax] - C[v * 3 + ax]); T.set(s, a); const m = (a + b) >> 1; fais(a, m); const d = fais(m, b); D[id * 2] = -d; D[id * 2 + 1] = 0; return id; };
    if (n) fais(0, n); this.B = new Float32Array(B); this.D = new Int32Array(D); this.min = B.slice(0, 3); this.max = B.slice(3, 6); // fils gauche : id + 1 ; fils droit : -D[2 id]
  }
  rayon(ox, oy, oz, dx, dy, dz, tm, filtre = 0) { // filtre 1 : seulement les surfaces où l'on tient debout
    const { B, D, P, I, T, N } = this; if (!this.n) return null; const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9), S = PILE; let sp = 1, bt = tm, bi = -1; S[0] = 0;
    while (sp) {
      const k = S[--sp], b = k * 6, a0 = (B[b] - ox) * ix, a1 = (B[b + 3] - ox) * ix, b0 = (B[b + 1] - oy) * iy, b1 = (B[b + 4] - oy) * iy, c0 = (B[b + 2] - oz) * iz, c1 = (B[b + 5] - oz) * iz, tn = Math.max(Math.min(a0, a1), Math.min(b0, b1), Math.min(c0, c1)), tf = Math.min(Math.max(a0, a1), Math.max(b0, b1), Math.max(c0, c1)); if (tf < 0 || tn > tf || tn > bt) continue;
      if (!D[k * 2 + 1]) { S[sp++] = k + 1; S[sp++] = -D[k * 2]; continue; }
      for (let i = D[k * 2], f = i + D[k * 2 + 1]; i < f; i++) {
        const t = T[i]; if (filtre && N[t * 3 + 1] < 0.55) continue; const a = I[t * 3] * 3, e = I[t * 3 + 1] * 3, g = I[t * 3 + 2] * 3, x1 = P[e] - P[a], y1 = P[e + 1] - P[a + 1], z1 = P[e + 2] - P[a + 2], x2 = P[g] - P[a], y2 = P[g + 1] - P[a + 1], z2 = P[g + 2] - P[a + 2], px = dy * z2 - dz * y2, py = dz * x2 - dx * z2, pz = dx * y2 - dy * x2, det = x1 * px + y1 * py + z1 * pz; if (Math.abs(det) < 1e-9) continue;
        const qx = ox - P[a], qy = oy - P[a + 1], qz = oz - P[a + 2], u = (qx * px + qy * py + qz * pz) / det; if (u < -1e-5 || u > 1.00001) continue; const rx = qy * z1 - qz * y1, ry = qz * x1 - qx * z1, rz = qx * y1 - qy * x1, v = (dx * rx + dy * ry + dz * rz) / det; if (v < -1e-5 || u + v > 1.00001) continue; const s = (x2 * rx + y2 * ry + z2 * rz) / det; if (s >= 0 && s < bt) { bt = s; bi = t; }
      }
    }
    return bi < 0 ? null : { t: bt, i: bi };
  }
  /** surface où l'on tient debout, la plus haute sous y + marche */
  sol(x, z, y, marche = 0.55, fond = 60) { if (x < this.min[0] || x > this.max[0] || z < this.min[2] || z > this.max[2]) return null; const h = y + marche, r = this.rayon(x, h, z, 0, -1, 0, fond, 1); if (!r) return null; const k = r.i * 3; return { y: h - r.t, nx: this.N[k], ny: this.N[k + 1], nz: this.N[k + 2], i: r.i }; }
  /** triangles dont la boîte touche [x ± r, y0..y1, z ± r] */
  autour(x, z, r, y0, y1, f) { const { B, D, T } = this; if (!this.n) return; const S = []; S.push(0); while (S.length) { const k = S.pop(), b = k * 6; if (B[b] > x + r || B[b + 3] < x - r || B[b + 2] > z + r || B[b + 5] < z - r || B[b + 1] > y1 || B[b + 4] < y0) continue; if (!D[k * 2 + 1]) { S.push(k + 1, -D[k * 2]); continue; } for (let i = D[k * 2], e = i + D[k * 2 + 1]; i < e; i++) f(T[i]); } }
  coupe(y, x, z, r, out = []) {
    const { P, I, N } = this, q = [0, 0, 0, 0];
    this.autour(x, z, r, y, y, (t) => { if (Math.abs(N[t * 3 + 1]) > 0.8) return; let n = 0; for (let s = 0; s < 3 && n < 2; s++) { const a = I[t * 3 + s] * 3, b = I[t * 3 + ((s + 1) % 3)] * 3, ya = P[a + 1] - y, yb = P[b + 1] - y; if (ya > 0 === yb > 0) continue; const k = ya / (ya - yb); q[n * 2] = P[a] + (P[b] - P[a]) * k; q[n * 2 + 1] = P[a + 2] + (P[b + 2] - P[a + 2]) * k; n++; } if (n === 2 && Math.hypot(q[2] - q[0], q[3] - q[1]) > 0.02) out.push([q[0], q[1], q[2], q[3]]); });
    return out;
  }
  /** arêtes auxquelles on peut s'accrocher : bord d'une surface praticable au-dessus d'un mur. Calculées à la première demande. */
  rebords(x, z, r, out = []) { this.R ??= this.aretes(); for (const e of this.R) { const dx = e.x1 - e.x0, dz = e.z1 - e.z0, l = dx * dx + dz * dz || 1, k = Math.max(0, Math.min(1, ((x - e.x0) * dx + (z - e.z0) * dz) / l)); if (Math.hypot(x - e.x0 - dx * k, z - e.z0 - dz * k) < r) out.push(e); } return out; }
  aretes() {
    const { P, I, N, n, cle } = this, A = new Map(), O = []; for (let t = 0; t < n; t++) for (let s = 0; s < 3; s++) { const a = I[t * 3 + s], b = I[t * 3 + ((s + 1) % 3)], k = Math.min(a, b) * 1e6 + Math.max(a, b); let l = A.get(k); if (!l) A.set(k, (l = [])); l.push(t); }
    for (const [k, l] of A) {
      const a = Math.floor(k / 1e6) * 3, b = (k % 1e6) * 3; if (Math.abs(P[a + 1] - P[b + 1]) > 0.5) continue; const dx = P[b] - P[a], dz = P[b + 2] - P[a + 2], L = Math.hypot(dx, dz); if (L < 0.35) continue;
      const f = l.find((t) => N[t * 3 + 1] > 0.6); if (f === undefined) continue; const w = l.find((t) => Math.abs(N[t * 3 + 1]) < 0.35); let nx, nz, h = 0;
      if (w !== undefined) { let bas = 1e9; for (let s = 0; s < 3; s++) bas = Math.min(bas, P[I[w * 3 + s] * 3 + 1]); h = Math.min(P[a + 1], P[b + 1]) - bas; nx = N[w * 3]; nz = N[w * 3 + 2]; } else if (l.length === 1) { nx = dz / L; nz = -dx / L; let cx = 0, cz = 0; for (let s = 0; s < 3; s++) { cx += P[I[f * 3 + s] * 3] / 3; cz += P[I[f * 3 + s] * 3 + 2] / 3; } if ((cx - P[a]) * nx + (cz - P[a + 2]) * nz > 0) { nx = -nx; nz = -nz; } h = 1; }
      if (h < 0.6) continue; const g = Math.hypot(nx, nz) || 1; O.push({ x0: P[a], y0: P[a + 1], z0: P[a + 2], x1: P[b], y1: P[b + 1], z1: P[b + 2], nx: nx / g, nz: nz / g, h, cle });
    } return O;
  }
}
const PILE = new Int32Array(128);

/** tous les volumes chargés, interrogés ensemble */
export class Volumes {
  constructor() { this.m = new Map(); }
  ajoute(cle, buf) { const v = new Volume(cle, buf); this.m.set(cle, v); return v; }
  /** volume déjà monté dans l'ouvrier (travaux.js) : rien à calculer ici */
  pose(v) { this.m.set(v.cle, Object.assign(Object.create(Volume.prototype), v)); }
  retire(cle) { this.m.delete(cle); }
  /** o, d : {x, y, z} (d de longueur 1) -> { t, x, y, z, nx, ny, nz, matiere, quoi: 'monument', cle } | null */
  rayon(o, d, portee = 200) {
    let b = null, bv = null, tm = portee; for (const v of this.m.values()) { const r = v.rayon(o.x, o.y, o.z, d.x, d.y, d.z, tm); if (r) { b = r; bv = v; tm = r.t; } } if (!b) return null; const k = b.i * 3; let nx = bv.N[k], ny = bv.N[k + 1], nz = bv.N[k + 2]; if (nx * d.x + ny * d.y + nz * d.z > 0) { nx = -nx; ny = -ny; nz = -nz; }
    return { t: tm, x: o.x + d.x * tm, y: o.y + d.y * tm, z: o.z + d.z * tm, nx, ny, nz, matiere: MATIERES[bv.M[b.i]] || 'pierre', quoi: 'monument', cle: bv.cle };
  }
  sol(x, z, y, marche) { let b = null; for (const v of this.m.values()) { const s = v.sol(x, z, y, marche); if (s && (!b || s.y > b.y)) b = { y: s.y, nx: s.nx, ny: s.ny, nz: s.nz, matiere: MATIERES[v.M[s.i]], cle: v.cle }; } return b; }
  coupe(x, z, r, y) { const o = []; for (const v of this.m.values()) if (x + r > v.min[0] && x - r < v.max[0] && z + r > v.min[2] && z - r < v.max[2] && y > v.min[1] && y < v.max[1]) v.coupe(y, x, z, r, o); return o; }
  rebords(x, z, r) { const o = []; for (const v of this.m.values()) if (x + r > v.min[0] && x - r < v.max[0] && z + r > v.min[2] && z - r < v.max[2]) v.rebords(x, z, r, o); return o; }
}
