// Fabrique de géométrie des rez-de-chaussée. Repère d'une façade : u vers la droite (vu de la rue), y vers le haut, w vers la rue.
// Sommet : position (3 f32), normale (4 i8), aUv (2 f32), aCol (4 u8 : teinte sRVB + occlusion), aInf (4 u8 : matière, hauteur au-dessus du sol / 2 cm, code, réglage).
export const T = { VERRE: 0, LETTRE: 1, RELIEF: 2, HALO: 3, NEON: 4, LUEUR: 5, DECAL: 6, OMBRE: 7 };             // genres du lot « transparent »
export const CODE = { LAMPE: 1, CROIX: 2, NUIT: 3, LETTRE: 4, FEUILLE: 5, ENSEIGNE: 6, AUNOIR: 7, TISSU: 8, REFEND: 9, PHOTO: 10, DEDANS: 11, ROBE: 12 };   // codes du lot « opaque » (aInf.z)
export const FILM = { CASSE: 8, OUVERT: 9 };                                                                       // carreau brisé, baie sans vitre (aInf.w du lot « vitrine »)
export const ETATS = { l: 32, h: 4096, banc: 2048, haut: 1024 };                                                   // texture d'état : une ligne par morceau dessiné (murs à partir de 0, lettres de `haut`, vitrines de `banc`), une colonne par boutique. Murs : R rideau relevé, V lampes, B bandeau photographié + 1, A devanture photographiée + 1 (colonne = numéro de la photo). Lettres : B nom à cacher, A lampes
export const DECO = 64;                                                                                          // aInf.x >= 64 : couche (x - 64) de nos images
export class Tas {
  constructor(n = 4096) { this.n = 0; this.ni = 0; this.cap = n; this.P = new Float32Array(n * 3); this.N = new Int8Array(n * 4); this.U = new Float32Array(n * 2); this.C = new Uint8Array(n * 4); this.F = new Uint8Array(n * 4); this.I = new Uint32Array(n * 2); }
  place(v, i) {
    if (this.n + v > this.cap) { while (this.n + v > this.cap) this.cap *= 2; for (const [k, c] of [['P', 3], ['N', 4], ['U', 2], ['C', 4], ['F', 4]]) { const a = new this[k].constructor(this.cap * c); a.set(this[k]); this[k] = a; } }
    if (this.ni + i > this.I.length) { let L = this.I.length; while (this.ni + i > L) L *= 2; const a = new Uint32Array(L); a.set(this.I); this.I = a; }
  }
  /** triangles des objets en avant de la façade (bannes, enseignes, terrasses) mis à la fin ; rend [premier indice, nombre d'indices] */
  range() { const { I, C } = this, A = [], n = this.ni; let k = 0; for (let i = 0; i < n; i += 3) if (C[I[i] * 4 + 3] & 1) A.push(I[i], I[i + 1], I[i + 2]); else { I[k] = I[i]; I[k + 1] = I[i + 1]; I[k + 2] = I[i + 2]; k += 3; } I.set(A, k); return [k, A.length]; }
  sort() { const n = this.n; return n ? { P: this.P.slice(0, n * 3), N: this.N.slice(0, n * 4), U: this.U.slice(0, n * 2), C: this.C.slice(0, n * 4), F: this.F.slice(0, n * 4), I: this.I.slice(0, this.ni) } : null; }
  vide() { this.n = this.ni = 0; }
}
const cl = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
export class Plume {
  /** t : tas visé ; (ox, oz) origine monde de u = 0 ; (dx, dz) direction de u ; sol(u) altitude du sol */
  constructor(t, cx, cy, cz) { this.t = t; this.c = [cx, cy, cz]; this.ox = 0; this.oz = 0; this.dx = 1; this.dz = 0; this.sol = () => 0; this.m = 0; this.col = [200, 200, 200]; this.ao = 1; this.code = 0; this.reg = 128; this.ech = 1; this.pile = []; this.av = 0; }
  repere(ox, oz, dx, dz, sol) { this.ox = ox; this.oz = oz; this.dx = dx; this.dz = dz; if (sol) this.sol = sol; return this; }
  /** repère local posé en (u, w) de la façade courante, tourné de a radians autour de la verticale */
  dans(u, w, a, f, y0 = 0) { const s = [this.ox, this.oz, this.dx, this.dz, this.sol, this.dy]; const nx = -this.dz, nz = this.dx, c = Math.cos(a), q = Math.sin(a); this.ox += this.dx * u + nx * w; this.oz += this.dz * u + nz * w; const dx = this.dx * c + nx * q, dz = this.dz * c + nz * q; this.dx = dx; this.dz = dz; this.dy = (this.dy || 0) + y0; const g = s[4]; this.sol = () => g(u); f(this); [this.ox, this.oz, this.dx, this.dz, this.sol, this.dy] = s; }
  /** f() dessine des choses en avant de la façade (enseignes, stores, terrasses) */
  avant(f) { const a = this.av; this.av = 1; f(this); this.av = a; }
  mat(m, col, o = {}) { this.m = m; if (col) this.col = col; this.code = o.code || 0; this.reg = o.reg ?? 128; this.ao = o.ao ?? 1; return this; }
  /** ajoute un sommet ; n = normale locale [u, y, w] */
  s(u, y, w, nu, ny, nw, tu, tv, ao = this.ao) {
    const t = this.t, i = t.n++, x = this.ox + this.dx * u - this.dz * w, z = this.oz + this.dz * u + this.dx * w, yy = y + (this.dy || 0);
    t.P[i * 3] = x - this.c[0]; t.P[i * 3 + 1] = yy - this.c[1]; t.P[i * 3 + 2] = z - this.c[2];
    t.N[i * 4] = Math.round((this.dx * nu - this.dz * nw) * 127); t.N[i * 4 + 1] = Math.round(ny * 127); t.N[i * 4 + 2] = Math.round((this.dz * nu + this.dx * nw) * 127);
    t.U[i * 2] = tu; t.U[i * 2 + 1] = tv; const c = this.col; t.C[i * 4] = cl(c[0]); t.C[i * 4 + 1] = cl(c[1]); t.C[i * 4 + 2] = cl(c[2]); t.C[i * 4 + 3] = (cl(ao * 255) & 254) | this.av; // bit bas : objet en avant de la façade, il s'efface quand la caméra le touche
    t.F[i * 4] = this.m; t.F[i * 4 + 1] = cl((yy - this.sol(u)) * 50); t.F[i * 4 + 2] = this.code; t.F[i * 4 + 3] = this.reg; return i;
  }
  tri(a, b, c) { const t = this.t; t.I[t.ni++] = a; t.I[t.ni++] = b; t.I[t.ni++] = c; }
  /** quadrilatère a b c d (sens direct vu de dehors), points [u, y, w] ; uv en mètres par projection, ou uv = [[..] x 4] */
  quad(a, b, c, d, uv = null, ao = null) {
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], g = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    let n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]], n2 = [g[1] * f[2] - g[2] * f[1], g[2] * f[0] - g[0] * f[2], g[0] * f[1] - g[1] * f[0]]; n = [n[0] + n2[0], n[1] + n2[1], n[2] + n2[2]]; const l = Math.hypot(...n) || 1; n = n.map((v) => v / l);
    this.t.place(4, 6); const A = Math.abs(n[0]), B = Math.abs(n[1]), C = Math.abs(n[2]), p = (q) => (C >= A && C >= B ? [q[0], q[1]] : A >= B ? [q[2], q[1]] : [q[0], q[2]]);
    const Q = [a, b, c, d], i0 = this.t.n; for (let k = 0; k < 4; k++) { const q = Q[k], t = uv ? uv[k] : p(q); this.s(q[0], q[1], q[2], n[0], n[1], n[2], t[0], t[1], ao ? ao[k] : this.ao); }
    this.tri(i0, i0 + 1, i0 + 2); this.tri(i0, i0 + 2, i0 + 3); return i0;
  }
  /** panneau vertical face à la rue */
  face(u0, u1, y0, y1, w, uv, ao) { return this.quad([u0, y0, w], [u1, y0, w], [u1, y1, w], [u0, y1, w], uv, ao); }
  /** boîte ; f = faces dessinées parmi f(ace) g(auche) d(roite) h(aut) b(as) a(rrière) */
  boite(u0, u1, y0, y1, w0, w1, f = 'fgdh', bas = null) {
    const y00 = bas ? bas(u0) : y0, y01 = bas ? bas(u1) : y0;
    if (f.includes('f')) this.quad([u0, y00, w1], [u1, y01, w1], [u1, y1, w1], [u0, y1, w1]);
    if (f.includes('g')) this.quad([u0, y00, w0], [u0, y00, w1], [u0, y1, w1], [u0, y1, w0]);
    if (f.includes('d')) this.quad([u1, y01, w1], [u1, y01, w0], [u1, y1, w0], [u1, y1, w1]);
    if (f.includes('h')) this.quad([u0, y1, w1], [u1, y1, w1], [u1, y1, w0], [u0, y1, w0]);
    if (f.includes('b')) this.quad([u0, y00, w0], [u1, y01, w0], [u1, y01, w1], [u0, y00, w1], null, [.45, .45, .6, .6]);
    if (f.includes('a')) this.quad([u1, y01, w0], [u0, y00, w0], [u0, y1, w0], [u1, y1, w0]);
  }
  /** moulure filante selon u : profil [[w, y]…] de haut en bas ; bouts fermés si cap */
  profil(u0, u1, pr, cap = true, wb = 0) {
    for (let i = 0; i + 1 < pr.length; i++) { const [w0, y0] = pr[i], [w1, y1] = pr[i + 1], a = y0 === y1 && w0 > w1 ? .5 : 1, b = i && pr[i][1] === pr[i - 1][1] && pr[i][0] < pr[i - 1][0] ? .55 : 1; this.quad([u0, y1, w1], [u1, y1, w1], [u1, y0, w0], [u0, y0, w0], null, [a, a, b, b].map((v) => v * this.ao)); }
    if (cap) for (let i = 0; i + 1 < pr.length; i++) { const [w0, y0] = pr[i], [w1, y1] = pr[i + 1]; if (y0 === y1) continue; this.quad([u0, y1, wb], [u0, y1, w1], [u0, y0, w0], [u0, y0, wb]); this.quad([u1, y1, w1], [u1, y1, wb], [u1, y0, wb], [u1, y0, w0]); }
  }
  /** cadre plat autour d'une ouverture (4 montants d'onglet), saillie w1, retour jusqu'à w0 vers l'intérieur (ouverture) et l'extérieur */
  cadre(u0, u1, y0, y1, l, w0, w1, dedans = true, dehors = false) {
    const a = [[u0, y0], [u1, y0], [u1, y1], [u0, y1]], b = [[u0 + l, y0 + l], [u1 - l, y0 + l], [u1 - l, y1 - l], [u0 + l, y1 - l]];
    for (let k = 0; k < 4; k++) { const n = (k + 1) & 3; this.quad([...a[k], w1], [...a[n], w1], [...b[n], w1], [...b[k], w1]); if (dedans) this.quad([...b[k], w1], [...b[n], w1], [...b[n], w0], [...b[k], w0], null, [1, 1, .6, .6]); if (dehors) this.quad([...a[n], w1], [...a[k], w1], [...a[k], w0], [...a[n], w0]); }
  }
  /** panneau mouluré : baguette en saillie puis table en creux */
  panneau(u0, u1, y0, y1, w, m = .05, creux = .018, relief = .012) {
    if (u1 - u0 < 2.6 * m || y1 - y0 < 2.6 * m) { this.face(u0, u1, y0, y1, w); return; } const f = (o, z) => [[u0 + o, y0 + o, z], [u1 - o, y0 + o, z], [u1 - o, y1 - o, z], [u0 + o, y1 - o, z]];
    const L = [f(0, w), f(m, w), f(m + .008, w + relief), f(m + .022, w + relief * .6), f(m + .034, w - creux)]; for (let k = 0; k + 1 < L.length; k++) for (let i = 0; i < 4; i++) { const n = (i + 1) & 3; this.quad(L[k][i], L[k][n], L[k + 1][n], L[k + 1][i], null, k === 3 ? [1, 1, .72, .72] : null); } const q = L[4]; this.quad(q[0], q[1], q[2], q[3], null, [.8, .8, .8, .8]);
  }
  /** cylindre ou cône entre deux points quelconques (tube), n côtés, normales lisses */
  tube(a, b, r0, r1 = r0, n = 6, bouts = false) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1; for (let k = 0; k < 3; k++) d[k] /= l; const h = Math.abs(d[1]) < .9 ? [0, 1, 0] : [1, 0, 0]; let e = [h[1] * d[2] - h[2] * d[1], h[2] * d[0] - h[0] * d[2], h[0] * d[1] - h[1] * d[0]]; const q = Math.hypot(...e); e = e.map((v) => v / q); const g = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]];
    this.t.place(2 * (n + 1) + 2 * n, n * 6 + 6 * n); const i0 = this.t.n, c = 6.2832 / n; for (let k = 0; k <= n; k++) { const x = Math.cos(k * c), y = Math.sin(k * c), N = [e[0] * x + g[0] * y, e[1] * x + g[1] * y, e[2] * x + g[2] * y]; for (const [p, r, v] of [[a, r0, 0], [b, r1, l]]) this.s(p[0] + N[0] * r, p[1] + N[1] * r, p[2] + N[2] * r, N[0], N[1], N[2], k * c * r0, v); }
    for (let k = 0; k < n; k++) { const i = i0 + 2 * k; this.tri(i, i + 2, i + 3); this.tri(i, i + 3, i + 1); }
    if (bouts) for (const [p, r, s] of [[b, r1, 1], [a, r0, -1]]) { const j = this.t.n; for (let k = 0; k < n; k++) { const x = Math.cos(k * c) * r, y = Math.sin(k * c) * r * s; this.s(p[0] + e[0] * x + g[0] * y, p[1] + e[1] * x + g[1] * y, p[2] + e[2] * x + g[2] * y, d[0] * s, d[1] * s, d[2] * s, x, y); } for (let k = 1; k + 1 < n; k++) this.tri(j, j + k, j + k + 1); }
  }
  /** suite de tubes le long d'une ligne brisée */
  fil(P, r, n = 5) { for (let i = 0; i + 1 < P.length; i++) this.tube(P[i], P[i + 1], r, r, n); }
  /** solide de révolution d'axe vertical en (u, w), profil [[r, y]…] de bas en haut ; vu de dehors */
  tour(u, w, pr, n = 12, ech = 1) {
    this.t.place(pr.length * (n + 1) * 2, pr.length * n * 6); const c = 6.2832 / n;
    for (let i = 0; i + 1 < pr.length; i++) { const [r0, y0] = pr[i], [r1, y1] = pr[i + 1]; let nr = y1 - y0, ny = r0 - r1; const l = Math.hypot(nr, ny) || 1; nr /= l; ny /= l; const i0 = this.t.n; for (let k = 0; k <= n; k++) { const x = Math.cos(k * c), z = Math.sin(k * c), v = Math.abs(nr) > .3 ? [k * c * r0 * ech, y0, k * c * r0 * ech, y1] : [x * r0, z * r0, x * r1, z * r1]; this.s(u + x * r0, y0, w + z * r0, x * nr, ny, z * nr, v[0], v[1]); this.s(u + x * r1, y1, w + z * r1, x * nr, ny, z * nr, v[2], v[3]); } for (let k = 0; k < n; k++) { const j = i0 + 2 * k; this.tri(j, j + 1, j + 3); this.tri(j, j + 3, j + 2); } }
  }
  /** carte dressée à deux faces */
  carte(a, b, c, d, uv) { this.quad(a, b, c, d, uv); this.quad(b, a, d, c, [uv[1], uv[0], uv[3], uv[2]]); }
}
/** générateur pseudo-aléatoire stable */
export function tirage(g) { let s = g >>> 0 || 1; const f = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.parmi = (L) => L[Math.floor(f() * L.length) % L.length]; f.entre = (a, b) => a + (b - a) * f(); f.oui = (p) => f() < p; return f; }
export function graine(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
export const hex = (h) => [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
