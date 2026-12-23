// Lettres (champs de distance), enseignes drapeau, croix de pharmacie, carotte de tabac, stores bannes.
import { T, CODE, DECO, hex } from './maille.js';
import { casse, court } from './metiers.js';
export class Lettres {
  constructor(meta) { this.m = meta; }
  glyphes(txt, po) { const f = this.m.polices[po], g = []; let x = 0, av = ''; for (let c of txt) { if (c === ' ' || c === '\u00a0') { x += f.esp; av = ''; continue; } let q = f.g[c]; if (!q) { c = c.normalize('NFD')[0]; q = f.g[c]; if (!q) continue; } if (av) x += f.k[av + c] || 0; g.push([x, q]); x += q[6]; av = c; } return [g, x]; }
  large(txt, po, esp = 0) { const [g, x] = this.glyphes(txt, po); return x + esp * Math.max(0, g.length - 1); }
  /** écrit centré en u (al = 0), aligné à gauche (-1) ou à droite (1) ; y = pied des capitales ; cap = hauteur des capitales (m) ; renvoie la largeur */
  ecrit(X, txt, po, u, y, w, cap, o = {}) {
    const [g, x] = this.glyphes(txt, po), esp = o.esp || 0, L = (x + esp * Math.max(0, g.length - 1)) * cap, u0 = u - (o.al === -1 ? 0 : o.al === 1 ? L : L / 2), W = this.m.w, H = this.m.h, C = this.m.cap, pe = o.pente || 0, wp = o.wp || 0;
    X.mat(o.genre ?? T.LETTRE, o.col || [240, 236, 224], { code: o.nuit ?? 0, reg: o.reg ?? 128, ao: o.a ?? 1 });
    g.forEach(([gx, q], i) => { const a = u0 + (gx + q[4] + esp * i) * cap, b = a + q[2] / C * cap, c = y + q[5] * cap, d = c + q[3] / C * cap, z = (v) => w + (v - y) * wp, s = (v) => (v - u) * pe; X.quad([a, c + s(a), z(c)], [b, c + s(b), z(c)], [b, d + s(b), z(d)], [a, d + s(a), z(d)], [[q[0] / W, (q[1] + q[3]) / H], [(q[0] + q[2]) / W, (q[1] + q[3]) / H], [(q[0] + q[2]) / W, q[1] / H], [q[0] / W, q[1] / H]]); });
    return L;
  }
  /** nom ajusté à une place (larg x haut) : une ligne, sinon deux ; renvoie la hauteur de capitale retenue */
  ajuste(X, nom, po, u, y0, y1, w, larg, capMax, o = {}) {
    const esp = o.esp ?? ([2, 4, 12, 3, 19].includes(po) ? .16 : [5, 6].includes(po) ? .06 : 0); let t = casse(court(nom, o.max || 34), po), H = y1 - y0, c = Math.min(capMax, H * .62, larg / Math.max(.5, this.large(t, po, esp)));
    if (c < H * .27 && t.includes(' ')) { const m = t.split(' '); let best = 1, d = 1e9; for (let k = 1; k < m.length; k++) { const e = Math.abs(this.large(m.slice(0, k).join(' '), po) - this.large(m.slice(k).join(' '), po)); if (e < d) { d = e; best = k; } } const A = m.slice(0, best).join(' '), B = m.slice(best).join(' '), c2 = Math.min(capMax, H * .33, larg / Math.max(this.large(A, po, esp), this.large(B, po, esp))); if (c2 > c * 1.05) { const j = c2 * .42, b = (H - 2 * c2 - j) / 2; this.ecrit(X, A, po, u, y0 + b + c2 + j, w, c2, { ...o, esp }); this.ecrit(X, B, po, u, y0 + b, w, c2, { ...o, esp }); return c2; } }
    this.ecrit(X, t, po, u, y0 + (H - c) / 2, w, c, { ...o, esp }); return c;
  }
}
const FER = [24, 25, 27];
/** enseigne drapeau, perpendiculaire à la façade : potence en fer, plaque ovale, ronde ou carrée, nom sur les deux faces */
export function drapeau(B, u, y, nom, a, forme = 0) {
  const { O, X, det, mt } = B, l = forme === 1 ? .62 : .74, h = forme === 1 ? .62 : .50, w0 = .16, w1 = w0 + l; O.mat(mt.metal_peint, FER); O.boite(u - .012, u + .012, y + h / 2 + .06, y + h / 2 + .085, 0, w1 + .04, 'fgdhb');
  if (det > 1) { O.boite(u - .04, u + .04, y + h / 2 - .04, y + h / 2 + .19, 0, .014); O.fil([[u, y + h / 2 + .30, .01], [u, y + h / 2 + .24, .18], [u, y + h / 2 + .14, .34], [u, y + h / 2 + .085, .52]], .007, 4); for (const w of [w0 + l * .22, w0 + l * .78]) O.tube([u, y + h / 2 - .02, w], [u, y + h / 2 + .065, w], .005, .005, 4); }
  const n = forme === 2 ? 0 : det > 1 ? 20 : 10, ep = .018, c = (w0 + w1) / 2; O.mat(mt.metal_peint, a.col, { code: a.ouvertSoir ? CODE.ENSEIGNE : 0, reg: 90 });
  O.dans(u, c, Math.PI / 2, (o) => { // dans ce repère : u local vers le mur, w local vers la gauche
    const pts = n ? Array.from({ length: n }, (_, k) => [Math.cos(k / n * 6.2832) * l / 2, y + Math.sin(k / n * 6.2832) * h / 2]) : [[-l / 2, y - h / 2], [l / 2, y - h / 2], [l / 2, y + h / 2], [-l / 2, y + h / 2]], N = pts.length;
    for (const s of [1, -1]) { O.t.place(N, N * 3); const i0 = O.t.n; for (const [p, q] of pts) O.s(p, q, ep * s, 0, 0, s, p * s, q); for (let k = 1; k + 1 < N; k++) s > 0 ? O.tri(i0, i0 + k, i0 + k + 1) : O.tri(i0, i0 + k + 1, i0 + k); }
    if (det > 1) { O.mat(mt.metal_peint, a.or ? [190, 150, 78] : a.let_); for (let k = 0; k < N; k++) { const p = pts[k], q = pts[(k + 1) % N]; O.quad([p[0], p[1], ep], [p[0], p[1], -ep], [q[0], q[1], -ep], [q[0], q[1], ep]); } for (const s of [1, -1]) for (let k = 0; k < N; k++) { const p = pts[k], q = pts[(k + 1) % N], f = .94, g = (v) => [v[0] * f, y + (v[1] - y) * f]; const A = [...p, ep * 1.05 * s], C = [...q, ep * 1.05 * s], D = [...g(q), ep * 1.05 * s], E = [...g(p), ep * 1.05 * s]; s > 0 ? O.quad(A, C, D, E) : O.quad(C, A, E, D); } }
  });
  X.dans(u, c, Math.PI / 2, () => B.L.ajuste(X, nom, a.po, 0, y - h * .36, y + h * .36, ep + .004, l * .8, .15, { col: a.let_, max: 22, nuit: a.ouvertSoir ? 110 : 0, genre: T.LETTRE })); X.dans(u, c, -Math.PI / 2, () => B.L.ajuste(X, nom, a.po, 0, y - h * .36, y + h * .36, ep + .004, l * .8, .15, { col: a.let_, max: 22, nuit: a.ouvertSoir ? 110 : 0, genre: T.LETTRE }));
}
/** croix de pharmacie : caisson en croix, points lumineux animés (dans le nuanceur) */
export function croix(B, u, y) {
  const { O, det, mt } = B, c = .48, e = .16, ep = .07, w = .16 + c; O.mat(mt.metal_peint, FER); O.boite(u - .02, u + .02, y - .02, y + .02, 0, .2, 'fgdhb');
  O.dans(u, w, Math.PI / 2, () => {
    const P = [[-e, -c], [e, -c], [e, -e], [c, -e], [c, e], [e, e], [e, c], [-e, c], [-e, e], [-c, e], [-c, -e], [-e, -e]]; O.mat(mt.metal_peint, [30, 36, 34]); for (let k = 0; k < 12; k++) { const p = P[k], q = P[(k + 1) % 12]; O.quad([p[0], y + p[1], ep], [p[0], y + p[1], -ep], [q[0], y + q[1], -ep], [q[0], y + q[1], ep]); }
    O.mat(mt.plastique, [12, 40, 26], { code: CODE.CROIX }); for (const s of [1, -1]) for (const [a, b, d, f] of [[-e, e, -c, c], [-c, -e, -e, e], [e, c, -e, e]]) { const uv = [[a / c, d / c], [b / c, d / c], [b / c, f / c], [a / c, f / c]]; s > 0 ? O.quad([a, y + d, ep + .002], [b, y + d, ep + .002], [b, y + f, ep + .002], [a, y + f, ep + .002], uv) : O.quad([b, y + d, -ep - .002], [a, y + d, -ep - .002], [a, y + f, -ep - .002], [b, y + f, -ep - .002], uv); }
  }); B.lampes.push([u, y - .1, w, [60, 255, 150], .10, 7, 1]);
}
/** carotte rouge des bureaux de tabac */
export function carotte(B, u, y) {
  const { O, X, mt } = B, h = .62, l = .19, ep = .07, w = .2 + l; O.mat(mt.metal_peint, FER); O.boite(u - .015, u + .015, y - .015, y + .015, 0, .22, 'fgdhb');
  O.dans(u, w, Math.PI / 2, () => { const P = [[0, -h], [l, -h * .38], [l, h * .38], [0, h], [-l, h * .38], [-l, -h * .38]]; O.mat(mt.plastique, [196, 28, 26], { code: CODE.ENSEIGNE, reg: 200 }); for (const s of [1, -1]) { O.t.place(6, 12); const i0 = O.t.n; for (const [a, b] of P) O.s(a, y + b, ep * s, 0, 0, s, a, b); for (let k = 1; k < 5; k++) s > 0 ? O.tri(i0, i0 + k, i0 + k + 1) : O.tri(i0, i0 + k + 1, i0 + k); } for (let k = 0; k < 6; k++) { const p = P[k], q = P[(k + 1) % 6]; O.quad([p[0], y + p[1], ep], [p[0], y + p[1], -ep], [q[0], y + q[1], -ep], [q[0], y + q[1], ep]); } });
  for (const s of [1, -1]) X.dans(u, w, s * Math.PI / 2, () => 'TABAC'.split('').forEach((c, k) => B.L.ecrit(X, c, 5, 0, y + .27 - k * .155, ep + .004, .10, { col: [255, 250, 240], nuit: 200 })));
}
/** store banne : toile (unie ou rayée), bras, lambrequin portant le nom ; ouvre de `av` mètres */
export function store(B, u0, u1, y, w0, av, c1, c2, o = {}) {
  const { O, X, det, mt } = B, L = u1 - u0, ch = av * (o.pente || .30), f = det > 1 ? 4 : 2, n = c2 ? Math.max(4, Math.round(L / .17)) : det > 1 ? Math.max(2, Math.round(L / .5)) : 1, h = .24, tis = mt.tissu;
  const z = (t) => [y - ch * t - (det > 1 ? .035 * Math.sin(Math.PI * t) : 0), w0 + av * t], ond = (k) => (det > 1 ? .012 * Math.sin(k * 2.4 + u0 * 3) : 0); O.mat(tis, c1, { code: CODE.TISSU });
  for (let k = 0; k < n; k++) {
    const a = u0 + L * k / n, b = u0 + L * (k + 1) / n; O.col = c2 && k % 2 ? c2 : c1; O.code = CODE.TISSU;
    for (let j = 0; j < f; j++) { const [y0, p0] = z(j / f), [y1, p1] = z((j + 1) / f); O.quad([a, y1, p1], [b, y1, p1], [b, y0, p0], [a, y0, p0]); O.quad([b, y1 - .004, p1], [a, y1 - .004, p1], [a, y0 - .004, p0], [b, y0 - .004, p0], null, [.62, .62, .45, .45]); }
    const [yb, pb] = z(1), d = c2 || det < 2 ? 1 : 2; for (let q = 0; q < d; q++) { const a1 = a + (b - a) * q / d, b1 = a + (b - a) * (q + 1) / d, i = k * d + q, fa = o.feston && det > 1 ? .03 : 0; const A = [a1, yb - h + fa * (i % 2), pb + .01 + ond(i)], C = [b1, yb - h + fa * ((i + 1) % 2), pb + .01 + ond(i + 1)], D = [b1, yb, pb], E = [a1, yb, pb]; O.quad(A, C, D, E); O.quad(C, A, E, D, null, [.6, .6, .5, .5]); }
  }
  const [yb, pb] = z(1); O.mat(mt.metal_peint, [225, 225, 222]); O.boite(u0, u1, yb - .02, yb + .025, pb - .03, pb + .005, 'fgdhb'); O.boite(u0 - .03, u1 + .03, y - .02, y + .12, 0, w0 + .05, 'fgdhb');
  if (det > 1) for (const u of [u0 + .12, u1 - .12]) { const m = (u + (u0 + u1) / 2) / 2; O.tube([u, y - .05, w0 - .02], [m * .35 + u * .65, y - ch * .5 - .12, w0 + av * .52], .016, .014, 5); O.tube([m * .35 + u * .65, y - ch * .5 - .12, w0 + av * .52], [u, yb - .01, pb - .02], .014, .014, 5); }
  if (o.nom) B.L.ajuste(X, o.nom, o.po, (u0 + u1) / 2, yb - h + .045, yb - .015, pb + .026, L * .8, .115, { col: o.enc || [245, 240, 228], max: 34, nuit: o.nuit || 0 });
  return pb;
}
export const teinteStore = (a) => { const r = a.r, P = [['1F3A30', 'E8E0CC'], ['6A1D22', 'EDE6D6'], ['1C2B42', 'E8E4DA'], ['B4462E', 'F0E6D2'], ['C08A34', 'F2EAD8'], ['2F5E50', 'F0EBDD'], ['26282B', 'D8D4CA'], ['E2D8C2', '8A6A4A']]; const p = r.oui(.5) ? P.find((q) => q[0] === { vert: '1F3A30', bordeaux: '6A1D22', bleu: '1C2B42', noir: '26282B', rouge: '6A1D22', bois: 'E2D8C2' }[a.peint]) || r.parmi(P) : r.parmi(P); const ray = r.oui(.38); return [hex(p[0]), ray ? hex(p[1]) : null, p[0] === 'E2D8C2' ? [90, 58, 36] : [244, 238, 224]]; };
