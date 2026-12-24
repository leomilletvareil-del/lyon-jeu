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
const TUN = ['tun_sol', 'tun_trottoir', 'tun_mur', 'tun_voute', 'tun_lampe'];
/** surfaces où l'on marche (sol dessiné, marches, dessus de murets), rangées par cases de 2 m : { c (début de chaque case), l (numéros), t (x0, z0, x1, z1, x2, z2, pente x, pente z, hauteur en 0) } en repère de la tuile */
function marchable(L) {
  const T = []; for (const [P, I, seuil] of L) for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, x0 = P[a], y0 = P[a + 1], z0 = P[a + 2], ux = P[b] - x0, uy = P[b + 1] - y0, uz = P[b + 2] - z0, vx = P[c] - x0, vy = P[c + 1] - y0, vz = P[c + 2] - z0, ny = uz * vx - ux * vz; if (Math.abs(ny) < 1e-7) continue; const nx = uy * vz - uz * vy, nz = ux * vy - uy * vx; if (seuil && (ny <= 0 || ny < seuil * Math.hypot(nx, ny, nz))) continue; const p = -nx / ny, q = -nz / ny; T.push(x0, z0, P[b], P[b + 2], P[c], P[c + 2], p, q, y0 - p * x0 - q * z0); }
  const n = T.length / 9, t = new Float32Array(T), N = 68, c = new Uint32Array(N * N + 1), cases = (k, f) => { const o = k * 9, i0 = Math.max(0, Math.floor((Math.min(t[o], t[o + 2], t[o + 4]) + 4) / 2)), i1 = Math.min(N - 1, Math.floor((Math.max(t[o], t[o + 2], t[o + 4]) + 4) / 2)), j0 = Math.max(0, Math.floor((Math.min(t[o + 1], t[o + 3], t[o + 5]) + 4) / 2)), j1 = Math.min(N - 1, Math.floor((Math.max(t[o + 1], t[o + 3], t[o + 5]) + 4) / 2)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (dedans(t, o, i * 2 - 4, j * 2 - 4)) f(j * N + i); };
  for (let k = 0; k < n; k++) cases(k, (q) => c[q + 1]++); for (let q = 0; q < N * N; q++) c[q + 1] += c[q]; const w = c.slice(0, N * N), l = new Uint16Array(c[N * N]); for (let k = 0; k < n; k++) cases(k, (q) => { l[w[q]++] = k; }); return { c, l, t };
}
/** le triangle o touche-t-il la case de 2 m qui commence en (x, z) ? */
function dedans(t, o, x, z) { for (let e = 0; e < 3; e++) { const a = o + e * 2, b = o + ((e + 1) % 3) * 2, d = o + ((e + 2) % 3) * 2; let nx = t[b + 1] - t[a + 1], nz = t[a] - t[b], s = nx * (t[d] - t[a]) + nz * (t[d + 1] - t[a + 1]); if (s < 0) { nx = -nx; nz = -nz; } if (nx * ((nx > 0 ? x + 2.001 : x - 0.001) - t[a]) + nz * ((nz > 0 ? z + 2.001 : z - 0.001) - t[a + 1]) < 0) return false; } return true; }
/** hauteur du sol dessiné en (x, z), repère de la tuile : la plus haute surface sous ymax ; NaN s'il n'y en a pas */
export function hauteurTuile(m, x, z, ymax) {
  const i = Math.floor((x + 4) / 2), j = Math.floor((z + 4) / 2); if (i < 0 || j < 0 || i > 67 || j > 67) return NaN; const { c, l, t } = m, q = j * 68 + i; let h = NaN;
  for (let k = c[q]; k < c[q + 1]; k++) { const o = l[k] * 9, y = t[o + 6] * x + t[o + 7] * z + t[o + 8]; if (y > ymax || y <= h) continue; const a = (t[o + 2] - t[o]) * (z - t[o + 1]) - (t[o + 3] - t[o + 1]) * (x - t[o]), b = (t[o + 4] - t[o + 2]) * (z - t[o + 3]) - (t[o + 5] - t[o + 3]) * (x - t[o + 2]), d = (t[o] - t[o + 4]) * (z - t[o + 5]) - (t[o + 1] - t[o + 5]) * (x - t[o + 4]), e = 2e-3; if ((a >= -e && b >= -e && d >= -e) || (a <= e && b <= e && d <= e)) h = y; } return h;
}
/** octets d'une tuile -> { nappe, murs, grille, marques } (tableaux prêts à poser). d : fiche de la tuile ; pal : teintes du secteur ; indices : numéros des matières dressées */
export function decode(d, buf, i, j, pal, indices, teintes, pres = false) {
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
    const m = d.vv, q = plans(m, 5), P = place(q, m, 5), A = pris(m * 4), I = plansi(d.vi, m), N = new Int8Array(m * 4), C = new Uint8Array(m * 3), U = new Float32Array(m * 2), M = new Float32Array(m), gr = [], pl = [], tu = []; let ng = 0, np = 0;
    for (let a = 0; a < m; a++) { N[a * 4] = A[a]; N[a * 4 + 1] = A[m + a]; N[a * 4 + 2] = A[2 * m + a]; const s = Math.min(255, A[3 * m + a] * 1.02); C[a * 3] = C[a * 3 + 1] = C[a * 3 + 2] = s; U[a * 2] = q[a * 5 + 3] / d.u; U[a * 2 + 1] = q[a * 5 + 4] / d.u; }
    for (const [nom, s0, c] of d.vg) { if (nom === 'grille') { gr.push([s0, c]); ng += c; continue; } const ty = TUN.indexOf(nom); if (ty >= 0) { tu.push([s0, c, ty]); continue; } const id = indices[nom] ?? 0, t = teintes[nom]; pl.push([s0, c]); np += c; for (let e = s0; e < s0 + c; e++) { const v = I[e]; if (M[v] !== id + 1) { M[v] = id + 1; if (t) { C[v * 3] *= t[0]; C[v * 3 + 1] *= t[1]; C[v * 3 + 2] *= t[2]; } } } }
    for (let a = 0; a < m; a++) if (M[a]) M[a]--;
    const suite = (L, c) => { const J = new I.constructor(c); let e = 0; for (const [s0, c1] of L) { J.set(I.subarray(s0, s0 + c1), e); e += c1; } return J; }, b = bornes(P);
    if (tu.length) { // intérieur des tunnels : à part, avec sa propre matière (sorte de surface dans aMat, éclairage cuit dans la couleur)
      const n2 = tu.reduce((a, q) => a + q[1], 0), vu = new Map(), p = [], nn = [], u = [], cc = [], ty = [], K = new Uint32Array(n2); let w = 0, sol = 0; tu.sort((a, b) => a[2] - b[2]);
      for (const [s0, c, t] of tu) { for (let e = s0; e < s0 + c; e++) { const v = I[e], k = v * 8 + t; let z = vu.get(k); if (z === undefined) { z = vu.size; vu.set(k, z); p.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); nn.push(N[v * 4], N[v * 4 + 1], N[v * 4 + 2], 0); u.push(U[v * 2], U[v * 2 + 1]); cc.push(C[v * 3], C[v * 3], C[v * 3]); ty.push(t); } K[w++] = z; } if (t < 2) sol = w; }
      const q2 = new Float32Array(p); out.tunnel = { position: q2, normal: new Int8Array(nn), uv: new Float32Array(u), color: new Uint8Array(cc), aMat: new Float32Array(ty), index: K, bornes: bornes(q2) }; if (pres) { out.piedT = marchable([[q2, K.subarray(0, sol), 0.8]]); const mu = []; for (const [s0, c, t] of tu) if (t === 2) for (let e = s0; e < s0 + c; e += 6) { const a = I[e] * 3, b = I[e + 1] * 3, h = I[e + 2] * 3; mu.push(P[a], P[a + 2], P[b], P[b + 2], Math.min(P[a + 1], P[b + 1]), P[h + 1]); } out.murT = { l: new Float32Array(mu) }; }
    }
    if (np) out.murs = { position: P, normal: N, uv: U, color: C, aMat: M, index: suite(pl, np), bornes: b };
    if (ng) { const J = suite(gr, ng), vu = new Map(), p = [], nn = [], u = [], K = new Uint16Array(ng); for (let a = 0; a < ng; a++) { let w = vu.get(J[a]); if (w === undefined) { w = vu.size; vu.set(J[a], w); const v = J[a]; p.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); nn.push(N[v * 4], N[v * 4 + 1], N[v * 4 + 2], 0); u.push(U[v * 2], U[v * 2 + 1]); } K[a] = w; } const q2 = new Float32Array(p); out.grille = { position: q2, normal: new Int8Array(nn), uv: new Float32Array(u), index: K, bornes: bornes(q2) }; }
  }
  if (d.bo) out.murs = bordures(d, plans(d.bo.reduce((a, b) => a + b, 0), 5), k, indices.bordure ?? 0, teintes.bordure || [1, 1, 1], out.murs);
  if (pres) out.pied = marchable([[out.nappe.position, out.nappe.index, 0], ...(out.murs ? [[out.murs.position, out.murs.index, 0.8]] : [])]);
  for (const [nom, m, ni] of d.m || []) {
    const q = plans(m, 6), P = place(q, m, 6), I = plansi(ni, m), N = new Int8Array(m * 4), C = new Uint8Array(m * 3), U = nom === 'peinture' ? null : new Float32Array(m * 2);
    for (let a = 0; a < m; a++) { const c = q[a * 6 + 5]; N[a * 4 + 1] = 127; C[a * 3] = (((c >> 11) & 31) * 255) / 31; C[a * 3 + 1] = (((c >> 5) & 63) * 255) / 63; C[a * 3 + 2] = ((c & 31) * 255) / 31; if (U) { U[a * 2] = q[a * 6 + 3] / 4096; U[a * 2 + 1] = q[a * 6 + 4] / 4096; } }
    (out.marques ||= []).push([nom, { position: P, normal: N, color: C, index: I, bornes: bornes(P), ...(U ? { uv: U } : {}) }]);
  }
  return out;
}
export async function deplie(brut) { return new Response(new Blob([brut]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
export const tampons = (o) => { if (!o.nappe) return [...new Set(Object.values(o).filter((v) => v?.buffer).map((v) => v.buffer))]; const T = []; for (const g of [o.nappe, o.murs, o.grille, o.pied, o.piedT, o.murT, o.tunnel, ...(o.marques || []).map((m) => m[1])]) if (g) for (const k in g) if (g[k]?.buffer) T.push(g[k].buffer); return [...new Set(T)]; };
/** images de teinte, de creux et de feuilles mortes d'un secteur -> { rgba (écarts de couleur, creux), f } */
export async function teintes({ t, c, f }) {
  const lis = async (b) => { const im = await createImageBitmap(new Blob([b], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), k = typeof OffscreenCanvas === 'function' ? new OffscreenCanvas(512, 512) : Object.assign(document.createElement('canvas'), { width: 512, height: 512 }), g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); im.close?.(); return g.getImageData(0, 0, 512, 512).data; };
  const [a, b, e] = await Promise.all([lis(t), lis(c), f ? lis(f) : null]); for (let i = 0; i < a.length; i += 4) a[i + 3] = b[i]; let F = null; if (e) { F = new Uint8Array(512 * 512); for (let i = 0; i < F.length; i++) F[i] = e[i * 4]; } return { rgba: new Uint8Array(a.buffer), f: F };
}
/** maillage du fond lointain -> { P, U, N, ix } ; q : fiche ; p, i : octets */
export function maille({ q, p, i }) {
  const e = new Uint16Array(p), ix = q.n < 65536 ? new Uint16Array(i) : new Uint32Array(i), P = new Float32Array(q.n * 3), U = new Float32Array(q.n * 2), V = new Float32Array(q.n * 3), N = new Int8Array(q.n * 4);
  for (let k = 0; k < q.n; k++) { const u = e[k * 3] / 65535, v = e[k * 3 + 1] / 65535; P[k * 3] = u * q.cx; P[k * 3 + 1] = e[k * 3 + 2] * q.ys + q.y0; P[k * 3 + 2] = v * q.cz; U[k * 2] = u; U[k * 2 + 1] = v; }
  for (let k = 0; k < ix.length; k += 3) { const a = ix[k] * 3, b = ix[k + 1] * 3, c = ix[k + 2] * 3, x1 = P[c] - P[b], y1 = P[c + 1] - P[b + 1], z1 = P[c + 2] - P[b + 2], x2 = P[a] - P[b], y2 = P[a + 1] - P[b + 1], z2 = P[a + 2] - P[b + 2], x = y1 * z2 - z1 * y2, y = z1 * x2 - x1 * z2, z = x1 * y2 - y1 * x2; for (const o of [a, b, c]) { V[o] += x; V[o + 1] += y; V[o + 2] += z; } }
  let y0 = 1e9, y1 = -1e9; for (let k = 0; k < q.n; k++) { const x = V[k * 3], y = V[k * 3 + 1], z = V[k * 3 + 2], l = 127 / (Math.hypot(x, y, z) || 1); N[k * 4] = x * l; N[k * 4 + 1] = y * l; N[k * 4 + 2] = z * l; const h = P[k * 3 + 1]; if (h < y0) y0 = h; if (h > y1) y1 = h; } return { P, U, N, ix, y: [y0, y1] };
}
