// Lecture d'une tuile de sol (format de tools/sol/maillage.py). Sans three : tourne dans un ouvrier.
import { TX0, TZ0, TUILE } from '../core/const.js';
export const NOMS = ['asphalte', 'asphalte_use', 'trottoir', 'dalle_granit', 'pave', 'pave_vieux', 'beton', 'gravier', 'gore_rouge', 'herbe', 'terre', 'bois', 'metal', 'bordure', 'quai', 'marbre', 'fonte', 'peinture', 'decalque', 'moellon', 'pierre_doree', 'sable'];
/** octets d'une tuile -> { base, grille, marques } (géométries prêtes). base : tout le sol dur et vert, une matière par sommet (aMat) */
export function decode(d, buf, i, j, indices, teintes) {
  const x0 = TX0 + i * TUILE, z0 = TZ0 + j * TUILE; let o = 0;
  // codage de maillage.py : différences successives en octets séparés (bas, haut)
  const oct = new Uint8Array(buf), pris = (n) => { const a = oct.subarray(o, o + n); o = (o + n + 3) & ~3; return a; };
  const plans = (n, c) => { const q = pris(n * c * 2), h = n * c, a = new Uint16Array(n * c); for (let k = 0; k < c; k++) { let v = 0; for (let i = 0, b = k * n, e = k; i < n; i++, b++, e += c) { const z = q[b] | (q[h + b] << 8); v = (v + ((z >>> 1) ^ -(z & 1))) & 65535; a[e] = v; } } return a; };
  const plansi = (n, nv) => { const q = pris(n * 3), a = new (nv < 65536 ? Uint16Array : Uint32Array)(n); let m = 0; for (let i = 0; i < n; i++) { const v = m - (q[i] | (q[n + i] << 8) | (q[2 * n + i] << 16)); a[i] = v; if (v >= m) m = v + 1; } return a; };
  const place = (q, n, pas, p, c) => { const k = (136 / 65535) * d.p; for (let a = 0, b = 0; a < n; a++, b += pas, c += 3) { p[c] = q[b] * k - 4; p[c + 1] = q[b + 1] * d.ys + d.y0; p[c + 2] = q[b + 2] * k - 4; } return p; }, sg = (v) => (v > 127 ? v - 256 : v) / 127;
  const ns = d.nv, nv = d.vv || 0, nt = ns + nv, P = new Float32Array(nt * 3), N = new Float32Array(nt * 3), C = new Float32Array(nt * 3), U = new Float32Array(nt * 2), M = new Float32Array(nt), out = { x0, z0 };
  const teint = (I, g, dec, garde) => { const L = []; for (const [m, s0, n] of g) { const nom = typeof m === 'number' ? NOMS[m] : m; if (nom === 'grille') { garde?.(s0, n); continue; } const id = indices[nom], t = teintes[nom]; for (let k = s0; k < s0 + n; k++) { const v = I[k] + dec; if (M[v] !== id + 1) { M[v] = id + 1; if (t) { C[v * 3] *= t[0]; C[v * 3 + 1] *= t[1]; C[v * 3 + 2] *= t[2]; } } } L.push([s0, n, dec, I]); } return L; };
  place(plans(ns, 3), ns, 3, P, 0);
  let A = pris(ns * 4); const I0 = plansi(d.ni, ns);
  for (let a = 0; a < ns; a++) { // nappe : uv = position en mètres, tournée selon la rue pour les pavages
    const nx = sg(A[a]), nz = sg(A[ns + a]), s = A[2 * ns + a] / 200, t = (A[3 * ns + a] / 240) * Math.PI, X = P[a * 3] + x0, Z = P[a * 3 + 2] + z0, c = Math.cos(t), q = Math.sin(t);
    N[a * 3] = nx; N[a * 3 + 1] = Math.sqrt(Math.max(0.01, 1 - nx * nx - nz * nz)); N[a * 3 + 2] = nz; C[a * 3] = C[a * 3 + 1] = C[a * 3 + 2] = s; U[a * 2] = X * c + Z * q; U[a * 2 + 1] = -X * q + Z * c;
  }
  const lots = teint(I0, d.g, 0); let gri = null;
  if (nv) {
    const q = plans(nv, 5); place(q, nv, 5, P, ns * 3); A = pris(nv * 4); const I = plansi(d.vi, nv);
    for (let a = 0, v = ns; a < nv; a++, v++) { N[v * 3] = sg(A[a]); N[v * 3 + 1] = sg(A[nv + a]); N[v * 3 + 2] = sg(A[2 * nv + a]); C[v * 3] = C[v * 3 + 1] = C[v * 3 + 2] = A[3 * nv + a] / 200; U[v * 2] = q[a * 5 + 3] / d.u; U[v * 2 + 1] = q[a * 5 + 4] / d.u; }
    lots.push(...teint(I, d.vg, ns, (s0, n) => { gri = [s0, n, I]; }));
  }
  for (let a = 0; a < nt; a++) M[a] = Math.max(0, M[a] - 1);
  let n = 0; for (const l of lots) n += l[1]; const Ix = new (nt < 65536 ? Uint16Array : Uint32Array)(n); n = 0; for (const [s0, c, dec, I] of lots) for (let k = 0; k < c; k++) Ix[n++] = I[s0 + k] + dec;
  const bornes = (Q) => { let a = 1e9, b = 1e9, c = 1e9, e = -1e9, f = -1e9, g = -1e9; for (let k = 0; k < Q.length; k += 3) { a = Math.min(a, Q[k]); b = Math.min(b, Q[k + 1]); c = Math.min(c, Q[k + 2]); e = Math.max(e, Q[k]); f = Math.max(f, Q[k + 1]); g = Math.max(g, Q[k + 2]); } return [a, b, c, e, f, g]; };
  out.base = { position: P, normal: N, uv: U, color: C, aMat: M, index: Ix, bornes: bornes(P) };
  if (gri) { // grille : ses propres sommets
    const [s0, c, I] = gri, vu = new Map(), J = new Uint16Array(c), q = { position: [], normal: [], uv: [] };
    for (let k = 0; k < c; k++) { const v = I[s0 + k] + ns; let w = vu.get(v); if (w === undefined) { vu.set(v, (w = vu.size)); q.position.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); q.normal.push(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]); q.uv.push(U[v * 2], U[v * 2 + 1]); } J[k] = w; }
    const p = new Float32Array(q.position); out.grille = { position: p, normal: new Float32Array(q.normal), uv: new Float32Array(q.uv), index: J, bornes: bornes(p) };
  }
  for (const [nom, n2, ni] of d.m || []) {
    const q = plans(n2, 6), Q = place(q, n2, 6, new Float32Array(n2 * 3), 0), V = new Float32Array(n2 * 2), K = new Float32Array(n2 * 3), W = new Float32Array(n2 * 3), I = plansi(ni, n2);
    for (let a = 0; a < n2; a++) { V[a * 2] = q[a * 6 + 3] / 4096; V[a * 2 + 1] = q[a * 6 + 4] / 4096; const c = q[a * 6 + 5]; K[a * 3] = ((c >> 11) & 31) / 31; K[a * 3 + 1] = ((c >> 5) & 63) / 63; K[a * 3 + 2] = (c & 31) / 31; W[a * 3 + 1] = 1; }
    (out.marques ||= []).push([nom, { position: Q, normal: W, uv: V, color: K, index: I, bornes: bornes(Q) }]);
  }
  return out;
}
export async function deplie(brut) { return new Response(new Blob([brut]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
