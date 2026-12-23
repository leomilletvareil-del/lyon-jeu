// Lecture d'une tuile de sol (format 2, tools/sol/tuiles.py). Sans three : tourne dans un ouvrier.
export const TUILE = 128, TX0 = -1280, TZ0 = -2176;
/** bordures : suites de points (x, chaussée, z, trottoir, trottoir à 24 cm), trottoir à gauche ; trois facettes : face, arête adoucie, dessus ; ajoutées aux autres éléments dressés de la tuile */
function bordures(d, q, k, id, te, autres) {
  let n = 0, seg = 0; for (const c of d.bo) { n += c; seg += c - 1; } const na = autres ? autres.position.length / 3 : 0, ia = autres ? autres.index.length : 0, nv = na + n * 6, P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), C = new Uint8Array(nv * 3), U = new Float32Array(nv * 2), M = new Float32Array(nv).fill(id), I = nv < 65536 ? new Uint16Array(ia + seg * 18) : new Uint32Array(ia + seg * 18);
  if (autres) { P.set(autres.position); N.set(autres.normal); C.set(autres.color); U.set(autres.uv); M.set(autres.aMat); I.set(autres.index); }
  const X = (i) => q[i * 5] * k - 4, Z = (i) => q[i * 5 + 2] * k - 4, Y = (v) => v * d.ys + d.y0, OM = [219, 219, 255, 255, 255, 255], VV = [0, 0.13, 0.13, 0.155, 0.155, 0.375]; let s = 0, v = na, w = ia;
  for (const c of d.bo) {
    const f = c > 2 && q[s * 5] === q[(s + c - 1) * 5] && q[s * 5 + 2] === q[(s + c - 1) * 5 + 2], t = new Float32Array((c - 1) * 2); let l = (X(s) * 7.3) % 1;
    for (let i = 0; i < c - 1; i++) { const a = X(s + i + 1) - X(s + i), b = Z(s + i + 1) - Z(s + i), h = Math.hypot(a, b) || 1; t[i * 2] = a / h; t[i * 2 + 1] = b / h; }
    for (let i = 0; i < c; i++) {
      const a = i ? i - 1 : f ? c - 2 : 0, b = i < c - 1 ? i : f ? 0 : c - 2; let mx = t[a * 2] + t[b * 2], mz = t[a * 2 + 1] + t[b * 2 + 1]; const h = Math.hypot(mx, mz); if (h > 0.3) { mx /= h; mz /= h; } else { mx = t[b * 2]; mz = t[b * 2 + 1]; }
      const e = 1 / Math.max(mz * t[b * 2 + 1] + mx * t[b * 2], 0.5), nx = mz * e, nz = -mx * e, g = s + i, x = X(g), z = Z(g), r = Y(q[g * 5 + 1]), y = Y(q[g * 5 + 3]), yi = Y(q[g * 5 + 4]), m = Math.max(y - 0.018, r), ux = mz, uz = -mx; if (i) l += Math.hypot(x - X(g - 1), z - Z(g - 1));
      const R = [x, r - 0.02, z, x, m, z, x, m, z, x + nx * 0.02, y + 0.004, z + nz * 0.02, x + nx * 0.02, y + 0.004, z + nz * 0.02, x + nx * 0.24, yi + 0.003, z + nz * 0.24];
      for (let j = 0; j < 6; j++) { const o = v + j; P[o * 3] = R[j * 3]; P[o * 3 + 1] = R[j * 3 + 1]; P[o * 3 + 2] = R[j * 3 + 2]; const p = j < 2 ? [-127 * ux, 0, -127 * uz] : j < 4 ? [-94 * ux, 85, -94 * uz] : [0, 127, 0]; N[o * 4] = p[0]; N[o * 4 + 1] = p[1]; N[o * 4 + 2] = p[2]; for (let h2 = 0; h2 < 3; h2++) C[o * 3 + h2] = OM[j] * te[h2]; U[o * 2] = l; U[o * 2 + 1] = VV[j]; }
      if (i < c - 1) for (let j = 0; j < 6; j += 2) { const A = v + j; I[w++] = A; I[w++] = A + 6; I[w++] = A + 7; I[w++] = A; I[w++] = A + 7; I[w++] = A + 1; }
      v += 6;
    }
    s += c;
  }
  let a = 1e9, b = 1e9, c = 1e9, e = -1e9, g = -1e9, h = -1e9; for (let i = 0; i < P.length; i += 3) { if (P[i] < a) a = P[i]; if (P[i] > e) e = P[i]; if (P[i + 1] < b) b = P[i + 1]; if (P[i + 1] > g) g = P[i + 1]; if (P[i + 2] < c) c = P[i + 2]; if (P[i + 2] > h) h = P[i + 2]; }
  return { position: P, normal: N, uv: U, color: C, aMat: M, index: I, bornes: [a, b, c, e, g, h] };
}
/** octets d'une tuile -> { nappe, murs, grille, marques } (tableaux prêts à poser). d : fiche de la tuile ; pal : teintes du secteur ; indices : numéros des matières dressées */
export function decode(d, buf, i, j, pal, indices, teintes) {
  const oct = new Uint8Array(buf); let o = 0; const pris = (n) => { const a = oct.subarray(o, o + n); o = (o + n + 3) & ~3; return a; };
  // différences successives, octets bas puis octets hauts
  const plans = (n, c) => { const q = pris(n * c * 2), h = n * c, a = new Uint16Array(n * c); for (let k = 0; k < c; k++) { let v = 0; for (let i = 0, b = k * n, e = k; i < n; i++, b++, e += c) { const z = q[b] | (q[h + b] << 8); v = (v + ((z >>> 1) ^ -(z & 1))) & 65535; a[e] = v; } } return a; };
  const plansi = (n, nv) => { const q = pris(n * 3), a = new (nv < 65536 ? Uint16Array : Uint32Array)(n); let m = 0; for (let i = 0; i < n; i++) { const v = m - (q[i] | (q[n + i] << 8) | (q[2 * n + i] << 16)); a[i] = v; if (v >= m) m = v + 1; } return a; };
  const k = (136 / 65535) * d.p, place = (q, n, pas) => { const p = new Float32Array(n * 3); for (let a = 0, b = 0, c = 0; a < n; a++, b += pas, c += 3) { p[c] = q[b] * k - 4; p[c + 1] = q[b + 1] * d.ys + d.y0; p[c + 2] = q[b + 2] * k - 4; } return p; };
  const bornes = (Q) => { let a = 1e9, b = 1e9, c = 1e9, e = -1e9, f = -1e9, g = -1e9; for (let k = 0; k < Q.length; k += 3) { if (Q[k] < a) a = Q[k]; if (Q[k] > e) e = Q[k]; if (Q[k + 1] < b) b = Q[k + 1]; if (Q[k + 1] > f) f = Q[k + 1]; if (Q[k + 2] < c) c = Q[k + 2]; if (Q[k + 2] > g) g = Q[k + 2]; } return [a, b, c, e, f, g]; };
  const out = {}, n = d.nv;
  { const P = place(plans(n, 3), n, 3), A = pris(n * 6), N = new Int8Array(n * 4), S = new Uint8Array(n * 4), T = new Uint8Array(n * 4), I = plansi(d.ni, n);
    for (let a = 0; a < n; a++) {
      const nx = (A[a] << 24) >> 24, nz = (A[n + a] << 24) >> 24; N[a * 4] = nx; N[a * 4 + 1] = Math.sqrt(Math.max(1, 15400 - nx * nx - nz * nz)); N[a * 4 + 2] = nz;
      S[a * 4] = A[4 * n + a]; S[a * 4 + 1] = A[3 * n + a]; const t = pal[A[5 * n + a]] || pal[0]; T[a * 4] = t[0]; T[a * 4 + 1] = t[1]; T[a * 4 + 2] = t[2]; T[a * 4 + 3] = Math.min(255, A[2 * n + a] * 2.55);
    }
    out.nappe = { position: P, normal: N, aSol: S, aTeinte: T, index: I, bornes: bornes(P) }; }
  if (d.vv) {
    const m = d.vv, q = plans(m, 5), P = place(q, m, 5), A = pris(m * 4), I = plansi(d.vi, m), N = new Int8Array(m * 4), C = new Uint8Array(m * 3), U = new Float32Array(m * 2), M = new Float32Array(m), gr = [], pl = []; let ng = 0, np = 0;
    for (let a = 0; a < m; a++) { N[a * 4] = A[a]; N[a * 4 + 1] = A[m + a]; N[a * 4 + 2] = A[2 * m + a]; const s = Math.min(255, A[3 * m + a] * 1.02); C[a * 3] = C[a * 3 + 1] = C[a * 3 + 2] = s; U[a * 2] = q[a * 5 + 3] / d.u; U[a * 2 + 1] = q[a * 5 + 4] / d.u; }
    for (const [nom, s0, c] of d.vg) { if (nom === 'grille') { gr.push([s0, c]); ng += c; continue; } const id = indices[nom] ?? 0, t = teintes[nom]; pl.push([s0, c]); np += c; for (let e = s0; e < s0 + c; e++) { const v = I[e]; if (M[v] !== id + 1) { M[v] = id + 1; if (t) { C[v * 3] *= t[0]; C[v * 3 + 1] *= t[1]; C[v * 3 + 2] *= t[2]; } } } }
    for (let a = 0; a < m; a++) if (M[a]) M[a]--;
    const suite = (L, c) => { const J = new I.constructor(c); let e = 0; for (const [s0, c1] of L) { J.set(I.subarray(s0, s0 + c1), e); e += c1; } return J; }, b = bornes(P);
    if (np) out.murs = { position: P, normal: N, uv: U, color: C, aMat: M, index: suite(pl, np), bornes: b };
    if (ng) { const J = suite(gr, ng), vu = new Map(), p = [], nn = [], u = [], K = new Uint16Array(ng); for (let a = 0; a < ng; a++) { let w = vu.get(J[a]); if (w === undefined) { w = vu.size; vu.set(J[a], w); const v = J[a]; p.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); nn.push(N[v * 4], N[v * 4 + 1], N[v * 4 + 2], 0); u.push(U[v * 2], U[v * 2 + 1]); } K[a] = w; } const q2 = new Float32Array(p); out.grille = { position: q2, normal: new Int8Array(nn), uv: new Float32Array(u), index: K, bornes: bornes(q2) }; }
  }
  if (d.bo) out.murs = bordures(d, plans(d.bo.reduce((a, b) => a + b, 0), 5), k, indices.bordure ?? 0, teintes.bordure || [1, 1, 1], out.murs);
  for (const [nom, m, ni] of d.m || []) {
    const q = plans(m, 6), P = place(q, m, 6), I = plansi(ni, m), N = new Int8Array(m * 4), C = new Uint8Array(m * 3), U = nom === 'peinture' ? null : new Float32Array(m * 2);
    for (let a = 0; a < m; a++) { const c = q[a * 6 + 5]; N[a * 4 + 1] = 127; C[a * 3] = (((c >> 11) & 31) * 255) / 31; C[a * 3 + 1] = (((c >> 5) & 63) * 255) / 63; C[a * 3 + 2] = ((c & 31) * 255) / 31; if (U) { U[a * 2] = q[a * 6 + 3] / 4096; U[a * 2 + 1] = q[a * 6 + 4] / 4096; } }
    (out.marques ||= []).push([nom, { position: P, normal: N, color: C, index: I, bornes: bornes(P), ...(U ? { uv: U } : {}) }]);
  }
  return out;
}
export async function deplie(brut) { return new Response(new Blob([brut]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
export const tampons = (o) => { const T = []; for (const g of [o.nappe, o.murs, o.grille, ...(o.marques || []).map((m) => m[1])]) if (g) for (const k in g) if (g[k]?.buffer) T.push(g[k].buffer); return [...new Set(T)]; };
