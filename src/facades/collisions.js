// Murs, fenêtres et toits comme obstacles : rayons (tirs, caméra), prises pour grimper, immeuble ou toit sous un point.
// L'ouvrier range chaque morceau de secteur dans des tableaux (`Solides`) ; la page les interroge (`Collisions`). Grille de 16 m.
const P = 16;
/** ce que l'on touche, d'après la couche de matière du mur (maille.js, COUCHES) */
export const MATIERE = ['enduit', 'enduit', 'pierre', 'pierre', 'pierre', 'pierre', 'beton', 'brique', 'tuile', 'tuile', 'ardoise', 'zinc', 'beton', 'bois', 'metal', 'metal', 'bois', 'metal', 'enduit', 'verre'];
export const GENRE = ['appui', 'balcon', 'corniche', 'bandeau', 'toit'];
const NF = 12, NO = 6, NR = 6;                                     // nombres par façade, par ouverture, par rebord
export class Solides {
  constructor() { this.f = []; this.rang = []; this.c = []; this.o = []; this.r = []; this.p = []; this.t = []; }
  /** rang = numéro de la façade dans l'immeuble ; q = repère de la façade ; ou = ouvertures [u, y, w, h, porte-fenêtre] ; li = rebords [genre, y, u0, u1, saillie] ; sol = touche le sol */
  facade(bat, rang, q, L, b, contour, matiere, sol, ou, li) {
    const i = this.f.length / NF; this.rang.push(rang); this.f.push(q.ox, q.oz, q.dx, q.dz, L, b.v0, b.v1, this.c.length / 2, contour.length, matiere | (sol ? 64 : 0), this.o.length / NO, bat); for (const [u, y] of contour) this.c.push(u, y);
    ou.forEach((o, k) => this.o.push(o[0], o[1], o[2], o[3], i, k)); for (const r of li) this.r.push(...r, i);
  }
  toit(bat, pts, matiere) { this.t.push(this.p.length / 3, pts.length, matiere, bat); for (const p of pts) this.p.push(p[0], p[1], p[2]); }
  /** tableaux transférables et grille */
  emballe() {
    const { f, t, p } = this, nf = f.length / NF, nt = t.length / 4, B = []; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    const boite = (a, b, c, d) => { B.push(a, b, c, d); if (a < x0) x0 = a; if (b < z0) z0 = b; if (c > x1) x1 = c; if (d > z1) z1 = d; };
    for (let i = 0; i < nf; i++) { const k = i * NF, X = f[k] + f[k + 2] * f[k + 4], Z = f[k + 1] + f[k + 3] * f[k + 4]; boite(Math.min(f[k], X), Math.min(f[k + 1], Z), Math.max(f[k], X), Math.max(f[k + 1], Z)); }
    for (let i = 0; i < nt; i++) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let j = t[i * 4]; j < t[i * 4] + t[i * 4 + 1]; j++) { const x = p[j * 3], z = p[j * 3 + 2]; if (x < a) a = x; if (x > c) c = x; if (z < b) b = z; if (z > d) d = z; } boite(a, b, c, d); }
    if (!B.length) return null; const gx = Math.floor(x0 / P), gz = Math.floor(z0 / P), nx = Math.floor(x1 / P) - gx + 1, nz = Math.floor(z1 / P) - gz + 1, tete = new Uint32Array(nx * nz + 1), n = B.length / 4;
    const cases = (i, fn) => { for (let a = Math.floor(B[i * 4] / P) - gx; a <= Math.floor(B[i * 4 + 2] / P) - gx; a++) for (let b = Math.floor(B[i * 4 + 1] / P) - gz; b <= Math.floor(B[i * 4 + 3] / P) - gz; b++) fn(b * nx + a); };
    for (let i = 0; i < n; i++) cases(i, (k) => tete[k + 1]++); for (let k = 0; k < nx * nz; k++) tete[k + 1] += tete[k]; const liste = new Uint32Array(tete[nx * nz]), suite = tete.slice(); for (let i = 0; i < n; i++) cases(i, (k) => { liste[suite[k]++] = i; });
    return { x0, z0, x1, z1, gx, gz, nx, nz, nf, tete, liste, rang: new Uint16Array(this.rang), f: new Float32Array(f), c: new Float32Array(this.c), o: new Float32Array(this.o), r: new Float32Array(this.r), t: new Uint32Array(t), p: new Float32Array(p) };
  }
}
export const tamponsSolides = (s) => (s ? [s.rang.buffer, s.tete.buffer, s.liste.buffer, s.f.buffer, s.c.buffer, s.o.buffer, s.r.buffer, s.t.buffer, s.p.buffer] : []);
const dansPoly = (c, a, n, u, y) => { let r = false; for (let i = a, j = a + n - 1; i < a + n; j = i++) { const yi = c[i * 2 + 1], yj = c[j * 2 + 1]; if ((yi > y) !== (yj > y) && u < ((c[j * 2] - c[i * 2]) * (y - yi)) / (yj - yi) + c[i * 2]) r = !r; } return r; };
const dansPan = (p, a, n, x, z) => { let r = false; for (let i = a, j = a + n - 1; i < a + n; j = i++) { const zi = p[i * 3 + 2], zj = p[j * 3 + 2]; if ((zi > z) !== (zj > z) && x < ((p[j * 3] - p[i * 3]) * (z - zi)) / (zj - zi) + p[i * 3]) r = !r; } return r; };
/** plan y = a x + b z + c d'un pan */
function plan(s, i) {
  if (!s.pl) s.pl = new Float32Array(s.t.length); const k = i * 4, q = s.pl; if (q[k + 3]) return k; const a0 = s.t[k], n = s.t[k + 1], p = s.p; let a = 0, b = 0, c = 0, mx = 0, my = 0, mz = 0; const ox = p[a0 * 3], oy = p[a0 * 3 + 1], oz = p[a0 * 3 + 2];
  for (let i = a0, j = a0 + n - 1; i < a0 + n; j = i++) { const x0 = p[j * 3] - ox, y0 = p[j * 3 + 1] - oy, z0 = p[j * 3 + 2] - oz, x1 = p[i * 3] - ox, y1 = p[i * 3 + 1] - oy, z1 = p[i * 3 + 2] - oz; a += (y0 - y1) * (z0 + z1); b += (z0 - z1) * (x0 + x1); c += (x0 - x1) * (y0 + y1); mx += x1 / n; my += y1 / n; mz += z1 / n; }
  const u = Math.abs(b) < 1e-4 ? 0 : -a / b, v = Math.abs(b) < 1e-4 ? 0 : -c / b; q[k] = u; q[k + 1] = v; q[k + 2] = my - u * mx - v * mz; q[k + 3] = 1; return k;                  // autour du premier point, pour garder la précision
}
const hPan = (s, i, x, z) => { const k = plan(s, i), a = s.t[k] * 3; return s.pl[k] * (x - s.p[a]) + s.pl[k + 1] * (z - s.p[a + 2]) + s.pl[k + 2] + s.p[a + 1]; };
export class Collisions {
  constructor() { this.S = new Set(); this.vus = new Set(); }
  ajoute(s, bats) { if (!s) return null; s.bats = bats; this.S.add(s); this.tour = (this.tour || 0) + 1; return s; }                 // bats : numéro local -> immeuble
  retire(s) { if (s) { this.S.delete(s); this.tour = (this.tour || 0) + 1; } }
  /** murs au sol à moins de r mètres, pour le voile : 6 nombres chacun (x, z, direction, longueur, hauteur la plus basse du haut du mur) */
  ecrans(x, z, r) {
    const O = []; for (const s of this._pres(x, z, r)) { s.hm ||= new Float32Array(s.nf).fill(NaN); this._cases(s, x, z, r, (i) => {
      if (i >= s.nf) return; const k = i * NF, f = s.f, L = f[k + 4]; if (!(f[k + 9] & 64) || L < 1.2 || s.bats[f[k + 11]]?.cache) return;
      if (Number.isNaN(s.hm[i])) { let m = 1e9; const a = f[k + 7], n = f[k + 8]; for (let q = 0; q <= 8; q++) { const u = L * (.004 + .992 * q / 8); let h = -1e9; for (let p = a, j = a + n - 1; p < a + n; j = p++) { const u0 = s.c[j * 2], u1 = s.c[p * 2]; if ((u0 > u) === (u1 > u)) continue; const y = s.c[j * 2 + 1] + (s.c[p * 2 + 1] - s.c[j * 2 + 1]) * (u - u0) / (u1 - u0); if (y > h) h = y; } if (h < m) m = h; } s.hm[i] = m; }
      if (s.hm[i] - f[k + 5] > 2.5) O.push(f[k], f[k + 1], f[k + 2], f[k + 3], L, s.hm[i]); }); } return { W: new Float32Array(O), n: O.length / 6 };
  }
  /** pour chaque morceau dont la boîte touche le carré ; fn(s, i) sur les objets des cases */
  *_pres(x, z, r) { for (const s of this.S) if (x + r > s.x0 && x - r < s.x1 && z + r > s.z0 && z - r < s.z1) yield s; }
  _cases(s, x, z, r, fn) { const v = this.vus; v.clear(); for (let a = Math.max(0, Math.floor((x - r) / P) - s.gx); a <= Math.min(s.nx - 1, Math.floor((x + r) / P) - s.gx); a++) for (let b = Math.max(0, Math.floor((z - r) / P) - s.gz); b <= Math.min(s.nz - 1, Math.floor((z + r) / P) - s.gz); b++) { const k = b * s.nx + a; for (let q = s.tete[k]; q < s.tete[k + 1]; q++) { const i = s.liste[q]; if (!v.has(i)) { v.add(i); fn(i); } } } }
  /** segments [x0, z0, x1, z1, bas, haut] des murs au sol à moins de `r` du point */
  murs(x, z, r = 5) {
    const o = []; for (const s of this._pres(x, z, r)) this._cases(s, x, z, r, (i) => { if (i >= s.nf) return; const k = i * NF, f = s.f; if (!(f[k + 9] & 64)) return; const dx = f[k + 2], dz = f[k + 3], L = f[k + 4], t = Math.max(0, Math.min(L, (x - f[k]) * dx + (z - f[k + 1]) * dz)); if (Math.hypot(f[k] + dx * t - x, f[k + 1] + dz * t - z) <= r) o.push([f[k], f[k + 1], f[k] + dx * L, f[k + 1] + dz * L, f[k + 5], f[k + 6]]); }); return o;
  }
  _toit(x, z) { let h = -1e9, b = null, S = null, I = 0; for (const s of this._pres(x, z, .01)) { const a = Math.floor(x / P) - s.gx, c = Math.floor(z / P) - s.gz; if (a < 0 || c < 0 || a >= s.nx || c >= s.nz) continue; const k = c * s.nx + a; for (let q = s.tete[k]; q < s.tete[k + 1]; q++) { const i = s.liste[q] - s.nf; if (i < 0 || !dansPan(s.p, s.t[i * 4], s.t[i * 4 + 1], x, z)) continue; const y = hPan(s, i, x, z); if (y > h) { h = y; S = s; I = i; b = s.bats[s.t[i * 4 + 3]]; } } } return b ? { h, b, s: S, i: I } : null; }
  batimentA(x, z) { return this._toit(x, z)?.b || null; }
  toitA(x, z) { const r = this._toit(x, z); return r ? r.h : null; }
  /**
   * Premier mur ou toit touché. o, d : {x, y, z}, d de longueur 1.
   * -> { t, x, y, z, nx, ny, nz, matiere, quoi: 'mur' | 'toit', objet: { immeuble, facade, u, h, fenetre: null | { u, y, L, H, n, x, y0, z } } } ou null. `out` évite de créer un objet.
   */
  rayon(o, d, portee = 200, out = {}) {
    let tm = portee, S = null, I = -1; const lh = Math.hypot(d.x, d.z);
    for (const s of this.S) {
      // entrée et sortie de la boîte du morceau, en plan
      let a = 0, b = tm; if (d.x > 1e-9 || d.x < -1e-9) { const q = (s.x0 - .1 - o.x) / d.x, r = (s.x1 + .1 - o.x) / d.x; if (q < r) { if (q > a) a = q; if (r < b) b = r; } else { if (r > a) a = r; if (q < b) b = q; } } else if (o.x < s.x0 || o.x > s.x1) continue;
      if (d.z > 1e-9 || d.z < -1e-9) { const q = (s.z0 - .1 - o.z) / d.z, r = (s.z1 + .1 - o.z) / d.z; if (q < r) { if (q > a) a = q; if (r < b) b = r; } else { if (r > a) a = r; if (q < b) b = q; } } else if (o.z < s.z0 || o.z > s.z1) continue; if (a > b) continue;
      let x = o.x + d.x * a, z = o.z + d.z * a, i = Math.floor(x / P), j = Math.floor(z / P); const si = d.x > 0 ? 1 : -1, sj = d.z > 0 ? 1 : -1, ex = lh < 1e-6 || Math.abs(d.x) < 1e-9 ? 1e9 : P / Math.abs(d.x), ez = lh < 1e-6 || Math.abs(d.z) < 1e-9 ? 1e9 : P / Math.abs(d.z);
      let tx = Math.abs(d.x) < 1e-9 ? 1e9 : a + ((d.x > 0 ? (i + 1) * P - x : i * P - x) / d.x), tz = Math.abs(d.z) < 1e-9 ? 1e9 : a + ((d.z > 0 ? (j + 1) * P - z : j * P - z) / d.z);
      for (let pas = 0, t0 = a; pas < 4000 && t0 <= b && t0 <= tm; pas++) {
        const ci = i - s.gx, cj = j - s.gz;
        if (ci >= 0 && cj >= 0 && ci < s.nx && cj < s.nz) { const k = cj * s.nx + ci; for (let q = s.tete[k]; q < s.tete[k + 1]; q++) { const n = s.liste[q], t = n < s.nf ? this._mur(s, n, o, d, tm) : this._pan(s, n - s.nf, o, d, tm); if (t < tm) { tm = t; S = s; I = n; } } }
        if (tx < tz) { t0 = tx; tx += ex; i += si; } else { t0 = tz; tz += ez; j += sj; }
      }
    }
    if (!S) return null; const { f } = S; out.t = tm; out.x = o.x + d.x * tm; out.y = o.y + d.y * tm; out.z = o.z + d.z * tm;
    if (I < S.nf) {
      const k = I * NF, sg = d.x * -f[k + 3] + d.z * f[k + 2] > 0 ? -1 : 1, u = (out.x - f[k]) * f[k + 2] + (out.z - f[k + 1]) * f[k + 3]; out.nx = -f[k + 3] * sg; out.ny = 0; out.nz = f[k + 2] * sg; out.quoi = 'mur'; const fe = this._fenetre(S, I, u, out.y);
      out.matiere = fe ? 'verre' : MATIERE[f[k + 9] & 63] || 'enduit'; out.objet = { immeuble: S.bats[f[k + 11]], facade: S.rang[I], u, h: out.y - f[k + 5], fenetre: fe };
    } else { const i = I - S.nf, k = plan(S, i), l = Math.hypot(S.pl[k], 1, S.pl[k + 1]); let q = 1 / l; if (d.x * -S.pl[k] + d.y + d.z * -S.pl[k + 1] > 0) q = -q; out.nx = -S.pl[k] * q; out.ny = q; out.nz = -S.pl[k + 1] * q; out.quoi = 'toit'; out.matiere = MATIERE[S.t[i * 4 + 2]] || 'tuile'; out.objet = { immeuble: S.bats[S.t[i * 4 + 3]], facade: -1, u: 0, h: 0, fenetre: null }; }
    return out;
  }
  _mur(s, i, o, d, tm) { const k = i * NF, f = s.f, nx = -f[k + 3], nz = f[k + 2], v = d.x * nx + d.z * nz; if (Math.abs(v) < 1e-7) return tm; const t = ((f[k] - o.x) * nx + (f[k + 1] - o.z) * nz) / v; if (t < 1e-4 || t >= tm) return tm; const y = o.y + d.y * t; if (y > f[k + 6] || y < f[k + 5] - (f[k + 9] & 64 ? 2.5 : 0)) return tm; const u = (o.x + d.x * t - f[k]) * f[k + 2] + (o.z + d.z * t - f[k + 1]) * f[k + 3]; if (u < -.02 || u > f[k + 4] + .02) return tm; return y < f[k + 5] || dansPoly(s.c, f[k + 7], f[k + 8], u, y) ? t : tm; }
  _pan(s, i, o, d, tm) { const k = plan(s, i), a = s.pl[k], b = s.pl[k + 1], v = d.y - a * d.x - b * d.z; if (Math.abs(v) < 1e-7) return tm; const j = s.t[k] * 3, t = (a * (o.x - s.p[j]) + b * (o.z - s.p[j + 2]) + s.pl[k + 2] + s.p[j + 1] - o.y) / v; return t > 1e-4 && t < tm && dansPan(s.p, s.t[k], s.t[k + 1], o.x + d.x * t, o.z + d.z * t) ? t : tm; }
  /** l'ouverture sous le point (u, y) de la façade i : les ouvertures d'une façade se suivent dans le tableau */
  _fenetre(s, i, u, y) { const k = i * NF, f = s.f; for (let n = f[k + 10]; n * NO < s.o.length && s.o[n * NO + 4] === i; n++) { const q = n * NO, w = s.o[q + 2], h = s.o[q + 3]; if (u < s.o[q] || u > s.o[q] + w || y < s.o[q + 1] || y > s.o[q + 1] + h) continue; const c = s.o[q] + w / 2; return { n: s.o[q + 5], u: s.o[q], y: s.o[q + 1], L: w, H: h, x: f[k] + f[k + 2] * c, yc: s.o[q + 1] + h / 2, z: f[k + 1] + f[k + 3] * c, nx: -f[k + 3], nz: f[k + 2] }; } return null; }
  /** façade la plus proche du point (à moins de `d` m de son plan) : { immeuble, facade: { rang }, matiere, fenetre } ou null */
  surface(x, y, z, d = .45) {
    let m = d, S = null, I = -1, U = 0; for (const s of this._pres(x, z, d)) this._cases(s, x, z, d, (i) => { if (i >= s.nf) return; const k = i * NF, f = s.f, e = Math.abs((x - f[k]) * -f[k + 3] + (z - f[k + 1]) * f[k + 2]); if (e >= m || y < f[k + 5] - (f[k + 9] & 64 ? 2 : .2) || y > f[k + 6] + .2) return; const u = (x - f[k]) * f[k + 2] + (z - f[k + 1]) * f[k + 3]; if (u < -.1 || u > f[k + 4] + .1) return; m = e; S = s; I = i; U = u; });
    if (!S) return null; const k = I * NF, w = this._fenetre(S, I, U, y); return { immeuble: S.bats[S.f[k + 11]], facade: { rang: S.rang[I] }, matiere: w ? 'verre' : MATIERE[S.f[k + 9] & 63] || 'enduit', fenetre: w };
  }
  /** fenêtres dont le centre est à moins de `d` m, de la plus proche à la plus éloignée : [{ x, y, z, L, H, nx, nz, d }] */
  fenetres(x, y, z, d = 6) {
    const o = []; for (const s of this._pres(x, z, d)) this._cases(s, x, z, d, (i) => { if (i >= s.nf) return; const k = i * NF, f = s.f; if (y < f[k + 5] - d || y > f[k + 6] + d) return; for (let n = f[k + 10]; n * NO < s.o.length && s.o[n * NO + 4] === i; n++) { const q = n * NO, c = s.o[q] + s.o[q + 2] / 2, X = f[k] + f[k + 2] * c, Z = f[k + 1] + f[k + 3] * c, Y = s.o[q + 1] + s.o[q + 3] / 2, e = Math.hypot(X - x, Y - y, Z - z); if (e < d) o.push({ x: X, y: Y, z: Z, L: s.o[q + 2], H: s.o[q + 3], nx: -f[k + 3], nz: f[k + 2], d: e }); } }); return o.sort((a, b) => a.d - b.d);
  }
  /** prises pour grimper à moins de `r` : [{ x0, z0, x1, z1, y, nx, nz, saillie, genre: 'appui' | 'balcon' | 'corniche' | 'bandeau' | 'toit' }], de bas en haut */
  rebords(x, z, r = 1.5, y0 = -1e9, y1 = 1e9) {
    const out = [], met = (s, i, u0, u1, y, sa, g) => { if (y < y0 || y > y1) return; const k = i * NF, f = s.f, dx = f[k + 2], dz = f[k + 3], t = Math.max(u0, Math.min(u1, (x - f[k]) * dx + (z - f[k + 1]) * dz)); if (Math.hypot(f[k] + dx * t - x, f[k + 1] + dz * t - z) > r) return; out.push({ x0: f[k] + dx * u0, z0: f[k + 1] + dz * u0, x1: f[k] + dx * u1, z1: f[k + 1] + dz * u1, y, y0: y, y1: y, nx: -dz, nz: dx, saillie: sa, genre: g }); };
    for (const s of this._pres(x, z, r)) { const F = new Set(); this._cases(s, x, z, r, (i) => { if (i < s.nf) F.add(i); }); for (const i of F) { const k = i * NF; for (let n = s.f[k + 10]; n * NO < s.o.length && s.o[n * NO + 4] === i; n++) { const q = n * NO; met(s, i, s.o[q], s.o[q] + s.o[q + 2], s.o[q + 1], .06, 'appui'); } } for (let q = 0; q < s.r.length; q += NR) if (F.has(s.r[q + 5])) met(s, s.r[q + 5], s.r[q + 2], s.r[q + 3], s.r[q + 1], s.r[q + 4], GENRE[s.r[q]]); }
    return out.sort((a, b) => a.y - b.y);
  }
}
