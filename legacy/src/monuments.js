import { U, lin, rng, pointAt, addBox } from './util.js';

// Boîte à outils de modélisation dans un repère local (z = grand axe, x = travers), posée sur le relief
class Kit {
  constructor(mb, ox, oy, oz, ezx, ezz) {
    this.mb = mb; this.ox = ox; this.oy = oy; this.oz = oz;
    this.ezx = ezx; this.ezz = ezz; this.exx = -ezz; this.exz = ezx;
  }
  v(p, col) { return this.mb.vert(this.ox + p[0] * this.exx + p[2] * this.ezx, this.oy + p[1], this.oz + p[0] * this.exz + p[2] * this.ezz, 0, 1, 0, col); }
  tri(a, b, c, col) { const m = this.mb; m.tri(this.v(a, col), this.v(b, col), this.v(c, col)); }
  quad(a, b, c, d, col) { const m = this.mb, i = this.v(a, col), j = this.v(b, col), k = this.v(c, col), l = this.v(d, col); m.tri(i, j, k); m.tri(i, k, l); }
  box(cx, cy, cz, sx, sy, sz, col) {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, y0 = cy - sy / 2, y1 = cy + sy / 2, z0 = cz - sz / 2, z1 = cz + sz / 2;
    this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], col);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], col);
    this.quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], col);
    this.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], col);
  }
  // prisme / tronc de cône à n côtés ; a0..a1 pour un secteur (abside)
  prism(cx, cz, y0, y1, r0, r1, n, col, a0 = 0, a1 = Math.PI * 2, cap = true) {
    const full = a1 - a0 > 6.2;
    for (let i = 0; i < n; i++) {
      const p = a0 + ((a1 - a0) * i) / n, q = a0 + ((a1 - a0) * (i + 1)) / n;
      const A = [cx + Math.cos(p) * r0, y0, cz + Math.sin(p) * r0], B = [cx + Math.cos(q) * r0, y0, cz + Math.sin(q) * r0];
      const C = [cx + Math.cos(q) * r1, y1, cz + Math.sin(q) * r1], D = [cx + Math.cos(p) * r1, y1, cz + Math.sin(p) * r1];
      if (r1 > 0.01) this.quad(A, B, C, D, col); else this.tri(A, B, [cx, y1, cz], col);
      if (cap && r1 > 0.01) this.tri(D, C, [cx, y1, cz], col);
    }
    if (!full && r1 > 0.01) {
      const p = a0, q = a1;
      this.quad([cx, y0, cz], [cx + Math.cos(p) * r0, y0, cz + Math.sin(p) * r0], [cx + Math.cos(p) * r1, y1, cz + Math.sin(p) * r1], [cx, y1, cz], col);
      this.quad([cx, y0, cz], [cx + Math.cos(q) * r0, y0, cz + Math.sin(q) * r0], [cx + Math.cos(q) * r1, y1, cz + Math.sin(q) * r1], [cx, y1, cz], col);
    }
  }
  dome(cx, cz, y0, r, h, n, m, col) {
    for (let j = 0; j < m; j++) {
      const t0 = (j / m) * Math.PI / 2, t1 = ((j + 1) / m) * Math.PI / 2;
      this.prism(cx, cz, y0 + Math.sin(t0) * h, y0 + Math.sin(t1) * h, Math.cos(t0) * r, Math.max(0, Math.cos(t1) * r), n, col, 0, Math.PI * 2, false);
    }
  }
  // toit à deux pans, faîtage le long de z
  gable(cx, cz, y0, wid, len, rise, col, ends = null) {
    const x0 = cx - wid / 2, x1 = cx + wid / 2, z0 = cz - len / 2, z1 = cz + len / 2, yr = y0 + rise;
    this.quad([x0, y0, z0], [x0, y0, z1], [cx, yr, z1], [cx, yr, z0], col);
    this.quad([x1, y0, z0], [x1, y0, z1], [cx, yr, z1], [cx, yr, z0], col);
    const e = ends || col;
    this.tri([x0, y0, z0], [x1, y0, z0], [cx, yr, z0], e);
    this.tri([x0, y0, z1], [x1, y0, z1], [cx, yr, z1], e);
  }
  // toit en appentis : bas côté x0, haut côté x1
  shed(x0, x1, z0, z1, y0, y1, col) { this.quad([x0, y0, z0], [x0, y0, z1], [x1, y1, z1], [x1, y1, z0], col); }
  pyramid(cx, cz, y0, sx, sz, h, col) {
    const x0 = cx - sx / 2, x1 = cx + sx / 2, z0 = cz - sz / 2, z1 = cz + sz / 2, t = [cx, y0 + h, cz];
    this.tri([x0, y0, z0], [x1, y0, z0], t, col); this.tri([x1, y0, z0], [x1, y0, z1], t, col);
    this.tri([x1, y0, z1], [x0, y0, z1], t, col); this.tri([x0, y0, z1], [x0, y0, z0], t, col);
  }
  // poutre fine : deux bandes croisées, visibles de tous les côtés
  beam(a, b, t, col) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
    const horiz = Math.hypot(dx, dz) > Math.abs(dy);
    const o1 = horiz ? [0, t, 0] : [t, 0, 0], l = Math.hypot(dx, dz) || 1, o2 = horiz ? [(-dz / l) * t, 0, (dx / l) * t] : [0, 0, t];
    for (const o of [o1, o2]) this.quad([a[0] - o[0], a[1] - o[1], a[2] - o[2]], [a[0] + o[0], a[1] + o[1], a[2] + o[2]], [b[0] + o[0], b[1] + o[1], b[2] + o[2]], [b[0] - o[0], b[1] - o[1], b[2] - o[2]], col);
  }
}

export function buildMonuments(CITY, W, Q, ctx) {
  const { chunk, PAL_STONE, ROOF, ROOF_S } = ctx;
  const hAt = W.hAt;
  const dark = lin('#20242a'), glassD = lin('#1e2a36'), gold = lin('#d9b13b'), white = lin('#ece7da'), lime = lin('#e6dfcf'), brick = lin('#c98d73');
  const lead = lin('#6f7a83'), bronze = lin('#3f5246'), stoneD = lin('#b8ae98'), iron = lin('#7f858a'), waterC = lin('#3f7f8c'), marble = lin('#f0ede6');
  const kitAt = (x, z, ezx, ezz, y = null) => {
    const ch = chunk(x, z);
    ch.sx += x; ch.sz += z; ch.n++;
    const gy = y === null ? hAt(x, z) : y;
    if (gy + 60 > ch.ymax) ch.ymax = gy + 60;
    return new Kit(ch.plain, x, gy, z, ezx, ezz);
  };
  const windows = (k, x, z0, z1, y0, y1, n, col = dark, w = 1.1) => {
    for (let i = 0; i < n; i++) {
      const z = z0 + ((z1 - z0) * (i + 0.5)) / n;
      k.quad([x, y0, z - w / 2], [x, y0, z + w / 2], [x, y1, z + w / 2], [x, y1, z - w / 2], col);
      k.tri([x, y1, z - w / 2], [x, y1, z + w / 2], [x, y1 + w * 0.6, z], col);
    }
  };

  for (const m of CITY.m) {
    const type = m[0], x = m[1] * U, z = -m[2] * U, ang = m[3], L = m[4] * U, Wd = m[5] * U, hh = m[6] * U;
    let ezx = Math.cos(ang), ezz = -Math.sin(ang);
    if (ezx < 0) { ezx = -ezx; ezz = -ezz; }       // +z local vers l'est (chevet), façade à l'ouest
    const r = rng(m[1] * 31 + m[2] * 17 + type);
    const stone = PAL_STONE[Math.floor(r() * 3)];

    if (type >= 1 && type <= 7) {
      // ----- églises, cathédrale, basilique -----
      const k = kitAt(x, z, ezx, ezz);
      const big = type === 3 ? 1 : type === 4 ? 2 : 0;
      const We = Math.min(Wd, L * (big ? 0.42 : 0.46)), Wn = We * 0.5, Wa = We * 0.25;
      const Hn = big === 1 ? 32 : big === 2 ? 27 : Math.min(26, Math.max(14, We * 0.72));
      const Ha = Hn * 0.58, Ln = L * 0.86, zf = -Ln / 2;
      const col = big === 2 ? white : big === 1 ? lime : stone;
      const roofC = type === 1 && r() < 0.5 || type === 3 ? ROOF[Math.floor(r() * ROOF.length)] : ROOF_S[Math.floor(r() * 3)];
      // nef, bas-côtés, toits
      k.box(0, Hn / 2, 0, Wn, Hn, Ln, col);
      k.gable(0, 0, Hn, Wn + 0.8, Ln + 0.6, Wn * (big === 2 ? 0.28 : 0.42), roofC, col);
      for (const s of [1, -1]) {
        k.box(s * (Wn / 2 + Wa / 2), Ha / 2, 0, Wa, Ha, Ln * 0.94, col);
        k.shed(s * (Wn / 2 + Wa + 0.3), s * (Wn / 2), -Ln * 0.47, Ln * 0.47, Ha, Ha + Wa * 0.42, roofC);
        const nw = Math.max(3, Math.floor((Ln * 0.9) / 5));
        windows(k, s * (Wn / 2 + Wa + 0.06), -Ln * 0.44, Ln * 0.44, Ha * 0.25, Ha * 0.72, nw, glassD, 1.2);
        windows(k, s * (Wn / 2 + 0.06), -Ln * 0.44, Ln * 0.44, Ha + Wa * 0.5, Hn * 0.9, nw, glassD, 1.3);
        for (let i = 0; i <= nw; i++) k.box(s * (Wn / 2 + Wa + 0.5), Ha * 0.45, -Ln * 0.44 + (Ln * 0.88 * i) / nw, 1.0, Ha * 0.9, 0.8, col);
      }
      // chevet
      k.prism(0, Ln / 2, 0, Hn * 0.9, Wn / 2, Wn / 2, 8, col, 0, Math.PI, false);
      k.prism(0, Ln / 2, Hn * 0.9, Hn * 0.9 + Wn * 0.35, Wn / 2 + 0.4, 0, 8, roofC, 0, Math.PI, false);
      k.prism(0, Ln / 2, 0, Ha, Wn / 2 + Wa * 0.7, Wn / 2 + Wa * 0.7, 10, col, 0, Math.PI, false);
      k.prism(0, Ln / 2, Ha, Ha + Wa * 0.4, Wn / 2 + Wa * 0.7 + 0.3, Wn / 2, 10, roofC, 0, Math.PI, false);
      // rosace et portail
      const rose = (zc, yc, rr) => { for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283, b = ((i + 1) / 10) * 6.283; k.tri([0, yc, zc], [Math.cos(a) * rr, yc + Math.sin(a) * rr, zc], [Math.cos(b) * rr, yc + Math.sin(b) * rr, zc], glassD); } };
      const portal = (xc, zc, w, h) => { k.quad([xc - w / 2, 0, zc], [xc + w / 2, 0, zc], [xc + w / 2, h, zc], [xc - w / 2, h, zc], dark); k.tri([xc - w / 2, h, zc], [xc + w / 2, h, zc], [xc, h + w * 0.7, zc], dark); };
      const tower = (tx, tz, s, Ht, spire, tcol, scol, flatTop) => {
        k.box(tx, Ht / 2, tz, s, Ht, s, tcol);
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const px = tx + dx * (s / 2 + 0.05), pz = tz + dz * (s / 2 + 0.05), wv = s * 0.22;
          const a = dx ? [px, Ht * 0.78, pz - wv] : [px - wv, Ht * 0.78, pz], b = dx ? [px, Ht * 0.78, pz + wv] : [px + wv, Ht * 0.78, pz];
          k.quad(a, b, [b[0], Ht * 0.93, b[2]], [a[0], Ht * 0.93, a[2]], dark);
        }
        if (flatTop) { for (const [dx, dz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) k.pyramid(tx + dx * s * 0.42, tz + dz * s * 0.42, Ht, 1.2, 1.2, 4, tcol); k.box(tx, Ht + 0.5, tz, s + 0.5, 1, s + 0.5, tcol); }
        else k.pyramid(tx, tz, Ht, s + 0.5, s + 0.5, spire, scol);
      };
      if (type === 3) {
        // cathédrale Saint-Jean : deux tours de façade, deux tours de transept, grande rosace
        const s = 9;
        tower(Wn / 2 + 1, zf + s / 2, s, 44, 0, col, roofC, true); tower(-Wn / 2 - 1, zf + s / 2, s, 44, 0, col, roofC, true);
        tower(Wn / 2 + Wa + 1, Ln * 0.2, 8, 40, 0, col, roofC, true); tower(-Wn / 2 - Wa - 1, Ln * 0.2, 8, 40, 0, col, roofC, true);
        k.box(0, Hn * 0.55, zf + 1, Wn + 2, Hn * 1.1, 2, col);
        k.tri([-Wn / 2 - 1, Hn * 1.1, zf], [Wn / 2 + 1, Hn * 1.1, zf], [0, Hn * 1.1 + Wn * 0.45, zf], col);
        rose(zf - 0.06, Hn * 0.72, 4.6);
        portal(0, zf - 0.06, 5, 8); portal(Wn / 2 + 1, zf - 0.06, 3.4, 6); portal(-Wn / 2 - 1, zf - 0.06, 3.4, 6);
      } else if (type === 4) {
        // basilique de Fourvière : quatre tours octogonales, porche à colonnes, chapelle à la Vierge dorée
        for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
          const tx = sx * (We * 0.5 + 1), tz = sz * Ln * 0.44;
          k.prism(tx, tz, 0, 42, 4.3, 4.0, 8, col); k.prism(tx, tz, 42, 46, 4.9, 4.9, 8, col); k.prism(tx, tz, 46, 50, 3.6, 0, 8, lead, 0, 6.2832, false);
          for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + 0.39; k.box(tx + Math.cos(a) * 4.9, 46.6, tz + Math.sin(a) * 4.9, 0.9, 1.2, 0.9, col); }
        }
        const zp = zf - 5;
        for (let i = 0; i < 4; i++) k.prism(-6 + i * 4, zp, 2, 13, 0.75, 0.7, 8, col);
        k.box(0, 1, zp + 2, 18, 2, 8, col); k.box(0, 14, zp + 2.5, 17, 2, 7, col);
        k.gable(0, zp + 2.5, 15, 17, 7, 4, lead, col);
        rose(zf - 0.06, Hn * 0.7, 3.4); portal(0, zf - 0.06, 4, 7);
        const sgn = k.exz >= 0 ? 1 : -1;         // côté sud
        k.box(sgn * (We / 2 + 14), 9, Ln * 0.25, 13, 18, 24, col); k.gable(sgn * (We / 2 + 14), Ln * 0.25, 18, 13.6, 24.6, 4, ROOF[0], col);
        k.box(sgn * (We / 2 + 14), 17, Ln * 0.25 - 15, 6.5, 34, 6.5, col);
        k.dome(sgn * (We / 2 + 14), Ln * 0.25 - 15, 34, 3.4, 3.4, 8, 3, lead);
        k.prism(sgn * (We / 2 + 14), Ln * 0.25 - 15, 37.4, 43, 0.95, 0.5, 6, gold);
      } else if (type === 2 || type === 7) {
        // deux clochers de façade (Saint-Nizier : un en brique, un en pierre)
        const s = Math.min(8, Wn * 0.6), north = k.exz < 0 ? 1 : -1;
        const hT = type === 7 ? Hn * 1.25 : Hn * 1.5;
        tower(north * (Wn / 2 + 0.5), zf + s / 2, s, hT, type === 7 ? 0 : s * 2.3, col, type === 7 ? lead : brick, false);
        tower(-north * (Wn / 2 + 0.5), zf + s / 2, s, hT * 1.04, type === 7 ? 0 : s * 2.8, col, type === 7 ? lead : col, false);
        if (type === 7) for (const sg of [1, -1]) k.dome(sg * (Wn / 2 + 0.5), zf + s / 2, hT, s * 0.55, s * 0.6, 8, 3, lead);
        rose(zf - 0.06, Hn * 0.7, 3); portal(0, zf - 0.06, 4, 7);
      } else {
        const s = Math.min(9, Math.max(5, We * 0.3)), Ht = Hn * 1.55;
        tower(0, zf + s / 2 - 0.5, s, Ht, type === 5 ? s * 1.2 : s * 2.4, col, roofC, false);
        portal(0, zf - 0.56, s * 0.42, s * 0.75);
        rose(zf - 0.56, Ht * 0.55, s * 0.24);
        if (type === 5) {
          // Saint-Bruno : dôme baroque à la croisée
          const rd = Wn * 0.62;
          k.prism(0, Ln * 0.12, Hn, Hn + 7, rd, rd, 8, col); k.dome(0, Ln * 0.12, Hn + 7, rd + 0.4, rd * 1.05, 12, 5, lead);
          k.prism(0, Ln * 0.12, Hn + 7 + rd * 1.05, Hn + 11 + rd * 1.05, 1.4, 1.2, 6, col); k.prism(0, Ln * 0.12, Hn + 11 + rd * 1.05, Hn + 14 + rd * 1.05, 1.5, 0, 6, lead, 0, 6.2832, false);
        }
      }
    } else if (type === 10) {
      // Hôtel-Dieu : grand dôme de Soufflot côté Rhône, petit dôme des Quatre-Rangs
      const east = -ezz >= 0 ? 1 : -1;                 // côté x local tourné vers l'est
      const k = kitAt(x, z, ezx, ezz), h = hh || 22, xd = east * (Wd / 2 - 24);
      k.box(xd, h + 2.5, 0, 24, 3, 28, stone);
      k.prism(xd, 0, h + 4, h + 13, 11.5, 11.5, 8, stone);
      for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + 0.39; k.quad([xd + Math.cos(a - 0.14) * 11.6, h + 6, Math.sin(a - 0.14) * 11.6], [xd + Math.cos(a + 0.14) * 11.6, h + 6, Math.sin(a + 0.14) * 11.6], [xd + Math.cos(a + 0.14) * 11.6, h + 11.5, Math.sin(a + 0.14) * 11.6], [xd + Math.cos(a - 0.14) * 11.6, h + 11.5, Math.sin(a - 0.14) * 11.6], glassD); }
      k.dome(xd, 0, h + 13, 12, 15, 16, 6, lead);
      k.prism(xd, 0, h + 28, h + 33, 2.2, 2.0, 8, stone); k.dome(xd, 0, h + 33, 2.4, 2.6, 8, 3, lead); k.prism(xd, 0, h + 35.6, h + 39, 0.3, 0.1, 4, gold);
      const xs = -east * Wd * 0.14, zs = L * 0.2;
      k.prism(xs, zs, h, h + 6, 7, 7, 8, stone); k.dome(xs, zs, h + 6, 7.4, 8, 12, 5, lead); k.prism(xs, zs, h + 14, h + 17, 1.2, 1.0, 6, stone);
    } else if (type === 11) {
      // Palais de Justice : les 24 colonnes face à la Saône
      const k = kitAt(x, z, ezx, ezz), h = Math.max(16, hh || 20);
      const alongZ = Math.abs(ezx) < 0.707;            // grand axe nord-sud ?
      const east = -ezz >= 0 ? 1 : -1;
      const len = (alongZ ? L : Wd) * 0.92, face = alongZ ? east * (Wd / 2 + 3.2) : L / 2 + 3.2;
      const P = (t, d, y) => (alongZ ? [face + east * d, y, t] : [t, y, face + d]);
      for (let i = 0; i < 24; i++) {
        const t = -len / 2 + (len * (i + 0.5)) / 24, c = P(t, 0, 0);
        k.prism(c[0], c[2], 2.2, 14.5, 0.85, 0.75, 10, lime); k.box(c[0], 14.9, c[2], 2.1, 0.8, 2.1, lime);
      }
      const mid = P(0, -1.5, 0);
      const bx = alongZ ? 6.5 : len + 3, bz = alongZ ? len + 3 : 6.5;
      k.box(mid[0], 1.1, mid[2], bx + 2, 2.2, bz + 2, lime);
      k.box(mid[0], 17, mid[2], bx, 3.4, bz, lime);
      k.box(mid[0], 19.4, mid[2], bx + 0.8, 0.9, bz + 0.8, lime);
    } else if (type === 20) {
      // tour métallique de Fourvière (86 m)
      const k = kitAt(x, z, 1, 0);
      const lv = [[0, 9.5], [22, 5.2], [48, 2.7], [72, 1.4], [80, 1.0]];
      for (let i = 0; i < lv.length - 1; i++) {
        const [y0, w0] = lv[i], [y1, w1] = lv[i + 1];
        for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) k.beam([sx * w0, y0, sz * w0], [sx * w1, y1, sz * w1], 0.38, iron);
        const c0 = [[w0, w0], [w0, -w0], [-w0, -w0], [-w0, w0]], c1 = [[w1, w1], [w1, -w1], [-w1, -w1], [-w1, w1]];
        for (let j = 0; j < 4; j++) {
          const a = c0[j], b = c0[(j + 1) % 4], c = c1[j], d = c1[(j + 1) % 4];
          k.beam([a[0], y0, a[1]], [d[0], y1, d[1]], 0.16, iron); k.beam([b[0], y0, b[1]], [c[0], y1, c[1]], 0.16, iron);
          k.beam([c[0], y1, c[1]], [d[0], y1, d[1]], 0.26, iron);
          const ym = (y0 + y1) / 2, wm = (w0 + w1) / 2, cm = [[wm, wm], [wm, -wm], [-wm, -wm], [-wm, wm]];
          k.beam([cm[j][0], ym, cm[j][1]], [cm[(j + 1) % 4][0], ym, cm[(j + 1) % 4][1]], 0.16, iron);
        }
      }
      k.box(0, 22.4, 0, 11.4, 0.8, 11.4, iron); k.box(0, 80.5, 0, 3.2, 1, 3.2, iron);
      k.beam([0, 81, 0], [0, 101, 0], 0.3, iron);
      for (const y of [86, 91, 96]) { k.beam([-1.6, y, 0], [1.6, y, 0], 0.12, lin('#c9302c')); k.beam([0, y, -1.6], [0, y, 1.6], 0.12, lin('#c9302c')); }
    } else if (type === 21 || type === 22) {
      // fontaines : Bartholdi (Terreaux) et Jacobins
      const k = kitAt(x, z, 1, 0);
      const R = type === 21 ? 8.5 : 9;
      k.prism(0, 0, 0, 0.9, R, R, 16, stoneD); k.prism(0, 0, 0.75, 0.76, R - 0.6, R - 0.6, 16, waterC);
      if (type === 21) {
        const pb = lead;
        k.prism(0, 0, 0.7, 2.6, 4.2, 2.6, 9, stoneD);
        k.box(0, 3.6, -0.6, 1.5, 2.2, 2.4, pb); k.prism(0, -0.2, 4.6, 6.6, 0.55, 0.3, 6, pb);
        for (const [hx, hz, a] of [[-2.6, 2.2, -0.35], [-0.9, 2.9, -0.1], [0.9, 2.9, 0.1], [2.6, 2.2, 0.35]]) {
          k.box(hx, 2.6, hz, 0.8, 1.2, 2.6, pb); k.box(hx + a, 3.6, hz + 1.4, 0.55, 1.5, 0.9, pb); k.box(hx + a * 1.4, 4.3, hz + 2.0, 0.45, 0.5, 1.0, pb);
          k.box(hx - 0.25, 1.5, hz + 1.2, 0.2, 1.4, 0.2, pb); k.box(hx + 0.25, 1.9, hz + 1.6, 0.2, 1.2, 0.2, pb);
        }
      } else {
        k.prism(0, 0, 0.7, 3.2, 2.4, 2.0, 8, marble); k.prism(0, 0, 3.2, 3.7, 3.6, 3.9, 12, marble); k.prism(0, 0, 3.69, 3.7, 3.4, 3.4, 12, waterC);
        k.prism(0, 0, 3.7, 7.4, 1.1, 0.9, 8, marble); k.prism(0, 0, 7.4, 7.9, 1.8, 1.9, 10, marble); k.dome(0, 0, 7.9, 1.2, 1.3, 8, 3, marble);
        for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.283 + 0.785; k.box(Math.cos(a) * 2.6, 2.3, Math.sin(a) * 2.6, 0.7, 2.0, 0.7, marble); k.prism(Math.cos(a) * 2.6, Math.sin(a) * 2.6, 3.3, 3.75, 0.3, 0.26, 6, marble); }
      }
    } else if (type === 23) {
      // le Gros Caillou
      const k = kitAt(x, z, 0.94, 0.34), c = lin('#cfcac0');
      k.prism(0, 0, 0, 0.5, 2.6, 2.5, 8, stoneD);
      k.prism(0.1, 0, 0.5, 1.7, 1.9, 2.3, 7, c); k.prism(0, 0.1, 1.7, 2.7, 2.3, 1.5, 7, c, 0.4, 6.683); k.prism(-0.1, 0, 2.7, 3.0, 1.5, 0.6, 7, c, 0.8, 7.083);
    } else if (type === 24 || type === 25) {
      // théâtres romains : gradins en demi-cercle adossés à la colline
      const facingX = -ezz, facingZ = ezx;             // perpendiculaire au grand axe
      let fx = facingX, fz = facingZ;
      if (fx < 0) { fx = -fx; fz = -fz; }              // ouverture vers l'est, vers la ville
      const R = (L / 2) * 0.94, cx = x + fx * R * 0.18, cz = z + fz * R * 0.18;
      if ((CITY.p || []).some((q) => Math.hypot(q[3][0][0] * U - x, -q[3][0][1] * U - z) < R)) continue;
      const k = kitAt(cx, cz, -fz, fx);                // z local = le long de la scène, x local = vers les gradins
      const base = k.oy, N = type === 24 ? 12 : 9, r0 = R * 0.26;
      const back = hAt(cx - fx * R, cz - fz * R);
      const step = Math.min(2.2, Math.max(0.7, (back - base) / N));
      k.prism(0, 0, 0.05, 0.3, r0, r0, 20, lin('#cfc6b0'), 0, Math.PI * 2, true);
      for (let i = 0; i < N; i++) {
        const ra = r0 + ((R - r0) * i) / N, rb = r0 + ((R - r0) * (i + 1)) / N, y = (i + 1) * step;
        const seg = 18;
        for (let j = 0; j < seg; j++) {
          const a = -Math.PI / 2 + (Math.PI * j) / seg, b = -Math.PI / 2 + (Math.PI * (j + 1)) / seg;
          const col = (i + j) % 2 ? stoneD : lin('#c4b9a2');
          const A = [Math.cos(a) * ra, y, Math.sin(a) * ra], B = [Math.cos(b) * ra, y, Math.sin(b) * ra], C = [Math.cos(b) * rb, y, Math.sin(b) * rb], D = [Math.cos(a) * rb, y, Math.sin(a) * rb];
          k.quad(A, B, C, D, col);
          k.quad([A[0], y - step, A[2]], [B[0], y - step, B[2]], B, A, lin('#a89e88'));
        }
      }
      k.box(-R * 0.34, 0.9, 0, 5, 1.8, R * 1.7, stoneD);
    } else if (type === 26) {
      // clocher de la Charité
      const k = kitAt(x, z, ezx, ezz), s = Math.max(6.5, Math.min(L, Wd) || 7.5), H1 = (hh || 45) * 0.66;
      k.box(0, H1 / 2, 0, s, H1, s, stone); k.box(0, H1 + 0.4, 0, s + 0.9, 0.8, s + 0.9, stone);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const px = dx * (s / 2 + 0.05), pz = dz * (s / 2 + 0.05); const a = dx ? [px, H1 * 0.7, -1.1] : [-1.1, H1 * 0.7, pz], b = dx ? [px, H1 * 0.7, 1.1] : [1.1, H1 * 0.7, pz]; k.quad(a, b, [b[0], H1 * 0.9, b[2]], [a[0], H1 * 0.9, a[2]], dark); }
      k.prism(0, 0, H1 + 0.8, H1 + 8, s * 0.42, s * 0.42, 8, stone); k.dome(0, 0, H1 + 8, s * 0.46, 5, 8, 4, lead);
      k.prism(0, 0, H1 + 13, H1 + 15.5, 0.9, 0.8, 6, stone); k.prism(0, 0, H1 + 15.5, H1 + 17.5, 1.0, 0, 6, lead, 0, 6.2832, false);
    }
  }

  // statue équestre de Louis XIV, place Bellecour
  {
    const mb = chunk(11, -4.4).plain, stone = lin('#d8d2c2');
    const sx = 11, sz = -4.4;
    addBox(mb, sx, 0.3, sz, 9, 0.6, 12, stone);
    addBox(mb, sx, 2.6, sz, 3.6, 4.2, 6.6, stone);
    addBox(mb, sx, 6.2, sz, 1.3, 1.5, 3.6, bronze);
    for (const [dx, dz] of [[-0.4, 1.3], [0.4, 1.3], [-0.4, -1.3], [0.4, -1.3]]) addBox(mb, sx + dx, 5.1, sz + dz, 0.32, 1.4, 0.32, bronze);
    addBox(mb, sx, 7.3, sz + 1.9, 0.6, 1.6, 0.8, bronze);
    addBox(mb, sx, 8.1, sz + 2.5, 0.5, 0.6, 1.1, bronze);
    addBox(mb, sx, 7.7, sz - 0.1, 0.8, 1.7, 0.7, bronze);
    addBox(mb, sx, 8.85, sz - 0.1, 0.5, 0.55, 0.5, bronze);
  }

  // passerelles suspendues : pylônes et câbles
  const tmp = [0, 0, 0, 0];
  for (const e of W.bridges) {
    if (e.t !== 9 || e.len < 70) continue;
    const red = /Georges/.test(e.name || '') ? lin('#b03a2e') : lin('#d9d6cf');
    pointAt(e.pts, e.cum, e.len / 2, tmp);
    const k = kitAt(tmp[0], tmp[1], tmp[2], tmp[3], 0);
    const half = e.len / 2, zp = half * 0.78, hp = 13, w = e.width / 2 + 0.6;
    for (const s of [1, -1]) {
      for (const sd of [1, -1]) k.box(sd * w, hp / 2 - 1, s * zp, 0.7, hp + 2, 0.9, red);
      k.box(0, hp, s * zp, w * 2 + 0.7, 0.7, 0.9, red);
      for (const sd of [1, -1]) k.beam([sd * w, hp, s * zp], [sd * w, 0.6, s * (half + 3)], 0.12, red);
    }
    const n = 12;
    for (const sd of [1, -1]) {
      let prev = null;
      for (let i = 0; i <= n; i++) {
        const t = -1 + (2 * i) / n, zc = t * zp, yc = 1.6 + (hp - 1.6) * t * t;
        const p = [sd * w, yc, zc];
        if (prev) k.beam(prev, p, 0.11, red);
        if (i > 0 && i < n) k.beam(p, [sd * w, 0.9, zc], 0.05, red);
        prev = p;
      }
    }
  }
}
