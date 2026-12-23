// Toits : souches de cheminées et mitrons, avant-toits, gouttières, faîtages, rives, lucarnes, châssis, antennes.
import { C, DR, tirage, plan, dedans } from './maille.js';
import { Dessin } from './dessin.js';
import { peint, croisee, vitre, pierreDe } from './pieces.js';
import { style, codeFenetre } from './styles.js';
import { gaine } from './releves.js';
const TERRE = [[150, 112, 92], [134, 98, 82], [160, 128, 108], [120, 92, 78]];
/** teinte des tuiles isolées, tirée de la couleur du toit et un peu passée */
const cuite = (b, k = 1) => { const t = b.tt, l = (t[0] + t[1] + t[2]) / 3; return t.map((v) => Math.min(235, (v * .68 + l * .32) * k)); };
const rep = (x, z, dx, dz) => ({ ox: x, oz: z, dx, dz, nx: -dz, nz: dx });
/** souche : massif allongé dans la direction (dx, dz), sommet à y1. niv -1 lointain des téléphones, 0 lointain, 1 près, 2 moyen */
export function souche(m, x, z, dx, dz, L, l, y0, y1, r, niv, te) {
  const D = new Dessin(m, rep(x, z, dx, dz)), a = -L / 2, b = L / 2, e = l / 2; m.photo = 255; m.pw = 0; m.ao = .95; const brique = r() < .3;
  m.couche = brique ? C.brique : C.enduit_vieux; const cl = .80 + .22 * r(), gris = (te[0] + te[1] + te[2]) / 3; m.te = brique ? [148, 108, 90] : te.map((v) => Math.min(220, v * .40 + gris * .12 + 84) * cl);
  D.boite(a, b, y0, y1, -e, e, 'agdr'); const T = TERRE[r() * 4 | 0], n = Math.max(1, Math.min(7, Math.round((L - .2) / .42))), pas = L / n, H = .38 + r() * .3;
  if (niv <= 0) { D.boite(a, b, y1, y1, -e, e, 'h'); if (niv < 0) return; m.couche = C.enduit; m.te = T.map((v) => v * .82); D.boite(a + .16, b - .16, y1, y1 + H * .6, -.07, .07, 'agdrh'); return; }
  m.couche = C.pierre; m.te = [190, 180, 160]; D.boite(a - .06, b + .06, y1, y1 + .09, -e - .06, e + .06, 'agdrbh');
  if (niv === 1) { D.boite(a - .03, b + .03, y1 - .22, y1 - .15, -e - .03, e + .03, 'agdrbh'); m.te = [126, 120, 108]; for (let i = 0; i < n; i++) D.boite(a + pas * (i + .5) - .15, a + pas * (i + .5) + .15, y1 + .09, y1 + .13, -.15, .15, 'agdrh'); }
  for (let i = 0; i < n; i++) {
    const c = a + pas * (i + .5), t = r(), y = y1 + .09, h = H * (.85 + .3 * r()), cl2 = .8 + .3 * r(); m.couche = C.enduit; m.te = T.map((v) => v * cl2);
    if (t < .82) { const R = .10, k = niv === 1 ? 8 : 4; tronc(D, c, y, y + h, R * 1.12, R * .82, k); if (niv === 1) { tronc(D, c, y + h - .07, y + h, R * .98, R * 1.02, k); m.te = [30, 26, 24]; disque(D, c, y + h, R * 1.02, k); } else { m.te = [40, 34, 30]; disque(D, c, y + h, R * .82, k); } }
    else { m.couche = C.zinc; m.te = [130, 134, 136]; const k = niv === 1 ? 8 : 4; tronc(D, c, y, y + h + .3, .075, .075, k); if (niv === 1) { tronc(D, c, y + h + .38, y + h + .48, .16, .03, k); for (const s of [-.07, .07]) D.boite(c + s - .006, c + s + .006, y + h + .3, y + h + .39, -.006, .006, 'agdr'); } }
  }
  if (niv === 1 && r() < .35) antenne(D, a + .2, y1 + .05, r);
}
function tronc(D, c, y0, y1, r0, r1, n) { const m = D.m, i = m.n; for (let k = 0; k <= n; k++) { const A = Math.PI * 2 * (k + .5) / n, x = Math.cos(A), z = Math.sin(A); D.p(c + x * r0, y0, z * r0, x, 0, z, A * r0, y0); D.p(c + x * r1, y1, z * r1, x, 0, z, A * r0, y1); } for (let k = 0; k < n; k++) { const a = i + 2 * k; m.t(a + 2, a, a + 1); m.t(a + 2, a + 1, a + 3); } }
function disque(D, c, y, r, n) { const m = D.m, i = m.n; for (let k = 0; k < n; k++) { const A = -Math.PI * 2 * (k + .5) / n; D.p(c + Math.cos(A) * r, y, Math.sin(A) * r, 0, 1, 0, 0, 0); } for (let k = 1; k < n - 1; k++) m.t(i, i + k, i + k + 1); }
export function antenne(D, u, y, r) { const m = D.m; peint(m, [150, 152, 154], C.metal); m.couche = C.metal_peint; const h = 1.6 + r() * 1.4; D.tuyau(u, y, y + h, 0, .016, 4); for (let k = 0; k < 2; k++) { const Y = y + h - .1 - k * .55, l = .9 + r() * .4; D.boite(u - l / 2, u + l / 2, Y - .008, Y + .008, -.008, .008, 'agdrbh'); for (let i = 0; i < 7; i++) { const x = u - l / 2 + l * i / 6, q = .16 + i * .02; D.boite(x - .004, x + .004, Y - .004, Y + .004, -q, q, 'agdrbh'); } } }
/** faîtes horizontaux : [[A, B, pente]…] déduits des pans */
function faites(plans) {
  const F = []; for (const { t, pl } of plans) {
    if (pl.aire < 12 || pl.pente < .15 || pl.pente > 1.0 || t.m === 'toit_bitume') continue; const p = t.p; let H = -1e9; for (const q of p) H = Math.max(H, q[1]); let best = null, l = 1.8;
    for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; if (a[1] < H - .25 || b[1] < H - .25 || Math.abs(a[1] - b[1]) > .2) continue; const d = Math.hypot(a[0] - b[0], a[2] - b[2]); if (d > l) { l = d; best = [a, b, pl, l]; } }
    if (best) F.push(best);
  }
  return F;
}
/** souches : clé `ch` des données si elle existe ([x, z, dx, dz, longueur, largeur, y bas, y haut]), sinon plausibles et toujours les mêmes */
export function souches(m, b, plans, g, niv) {
  const r = tirage(g ^ 0x51ed); const d = m.drap; m.drap = 0;
  if (b.ch || b.lz) {                                                               // mesurées : le haut relevé comprend les mitrons
    for (const [x, z, dx, dz, L, l, y0, y1] of b.ch || []) { if (y1 - y0 < .35) continue; if (b.an > 1955) gaine(m, x, z, dx, dz, L, l, y0, y1, r, niv, b.te); else souche(m, x, z, dx, dz, L, Math.min(l, 1.2), y0 - .3, Math.max(y0 + .4, y1 - .45), r, niv, b.te); }
    m.drap = d; return;
  }
  if (b.an > 1965) { m.drap = d; return; }
  const F = faites(plans).sort((p, q) => q[3] - p[3]), pris = []; const max = Math.min(6, 1 + Math.floor((b.niv || 4) * F.length / 4) + (b.bbL > 25 ? 1 : 0));
  for (const [A, B, pl, L] of F) for (const t of [0, 1]) {
    if (pris.length >= max) break; if (r() < .22) continue; const k = (t ? L - .35 : .35) / L, x = A[0] + (B[0] - A[0]) * k, z = A[2] + (B[2] - A[2]) * k; if (pris.some((p) => Math.hypot(p[0] - x, p[1] - z) < 3.4)) continue; pris.push([x, z]);
    const n = Math.hypot(pl.n[0], pl.n[2]) || 1, dx = pl.n[0] / n, dz = pl.n[2] / n, lon = 1.1 + r() * 1.7, dec = (r() - .2) * lon * .5; souche(m, x + dx * dec, z + dz * dec, dx, dz, lon, .42 + r() * .12, A[1] - Math.tan(pl.pente) * (lon * .5 + Math.abs(dec)) - .3, A[1] + .7 + r() * .75, r, niv, b.te);
  }
  m.drap = d;
}
const seg = (a, b, c, d) => { // le segment ab est-il couvert par cd ? (3D, tolérance 12 cm)
  const L = Math.hypot(d[0] - c[0], d[1] - c[1], d[2] - c[2]) || 1e-6, u = [(d[0] - c[0]) / L, (d[1] - c[1]) / L, (d[2] - c[2]) / L], f = (p) => { const v = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], t = v[0] * u[0] + v[1] * u[1] + v[2] * u[2]; return [t, Math.hypot(v[0] - u[0] * t, v[1] - u[1] * t, v[2] - u[2] * t)]; };
  const [t0, d0] = f(a), [t1, d1] = f(b); if (d0 > .15 || d1 > .15) return 0; return Math.max(0, Math.min(Math.max(t0, t1), L) - Math.max(Math.min(t0, t1), 0)) / (Math.abs(t1 - t0) || 1);
};
/** arêtes des toits classées : egout (bas, libre), faite (partagée, convexe), noue (partagée, creuse), rive (libre, en pente), tete (haute, libre) */
export function aretes(plans) {
  const E = []; plans.forEach((P, k) => { const p = P.t.p; const c2 = P.t.p.map(P.pl.en); let a = 0; for (let i = 0, j = c2.length - 1; i < c2.length; j = i++) a += c2[j][0] * c2[i][1] - c2[i][0] * c2[j][1]; const n = p.length; for (let i = 0; i < n; i++) { let q = i, s = (i + 1) % n; if (a < 0) { q = s; s = i; } const l = Math.hypot(p[q][0] - p[s][0], p[q][1] - p[s][1], p[q][2] - p[s][2]); if (l > .12) E.push({ k, a: p[q], b: p[s], a2: c2[q], b2: c2[s], l, i, sens: a < 0 ? -1 : 1 }); } });
  for (const e of E) { let best = null, m = .5; for (const f of E) { if (f.k === e.k) continue; if (Math.min(Math.abs(e.a[0] - f.a[0]), Math.abs(e.a[0] - f.b[0])) > 40) continue; const c = seg(e.a, e.b, f.a, f.b); if (c > m) { m = c; best = f; } } e.voisin = best; }
  for (const e of E) {
    const P = plans[e.k].pl, d = [(e.b2[0] - e.a2[0]) / e.l, (e.b2[1] - e.a2[1]) / e.l];                                  // sens direct : l'intérieur est à gauche
    if (e.voisin) { const Q = plans[e.voisin.k].pl, v = (Q.c[0] - e.a[0]) * P.n[0] + (Q.c[1] - e.a[1]) * P.n[1] + (Q.c[2] - e.a[2]) * P.n[2]; e.type = v < -.05 ? 'faite' : v > .05 ? 'noue' : 'plat'; }
    else e.type = P.pente < .08 ? 'bord' : Math.abs(d[1]) < .12 ? (d[0] > 0 ? 'egout' : 'tete') : 'rive';
  }
  return E;
}
/** vu de loin, un faîtage est un trait clair (tuiles scellées au mortier) et une noue un trait sombre : deux triangles chacun */
export function traitsLoin(m, b, plans) {
  if (plans.length < 2 || plans.length > 60) return; m.photo = 255; m.pw = 0; m.ao = 1; m.drap = 0;
  for (const e of aretes(plans)) {
    if (!e.voisin || e.k > e.voisin.k || e.l < 1.4 || (e.type !== 'faite' && e.type !== 'noue')) continue; const t = plans[e.k].t, tuile = /tuile/.test(t.m); if (t.m === 'toit_bitume') continue; const f = e.type === 'faite', w = f ? .15 : .11, dx = (e.b[0] - e.a[0]) / e.l, dz = (e.b[2] - e.a[2]) / e.l, h = Math.hypot(dx, dz) || 1, sx = -dz / h * w, sz = dx / h * w, up = f ? .07 : .03;
    m.couche = tuile && f ? C.enduit : C.zinc; m.te = f ? (tuile ? cuite(b, 1.16) : [150, 155, 158]) : [104, 106, 106]; const V = [[e.a, -1], [e.a, 1], [e.b, 1], [e.b, -1]], i = m.n; for (const [q, k] of V) m.s(q[0] + sx * k, q[1] + up, q[2] + sz * k, 0, 1, 0, q[0] + sx * k, q[2] + sz * k); const n = (V[1][0] === e.a) && ((sx * 2) * dz - (sz * 2) * dx) > 0; if (n) { m.t(i, i + 2, i + 1); m.t(i, i + 3, i + 2); } else { m.t(i, i + 1, i + 2); m.t(i, i + 2, i + 3); }
  }
}
/** habillage des toits d'un immeuble proche */
export function habilleToits(m, b, plans, g, niv0, oeil = null) {
  const r = tirage(g ^ 0x7a31), st = style(b), E = aretes(plans), ov = b.an > 1955 ? .18 : st.cor === 'genoise' ? .50 : .42; let faitL = 0;
  // un avant-toit loin de l'œil, ou de l'autre côté du bâtiment quand on est dans la rue, est réduit à l'essentiel
  const dessous = oeil && oeil[1] < b.y0 + b.h, nivDe = (e) => { if (!oeil) return niv0; const n = plans[e.k].pl.n, h = Math.hypot(n[0], n[2]) || 1, a = ((oeil[0] - e.a[0]) * n[0] + (oeil[2] - e.a[2]) * n[2]) / h; if (dessous && a < -3 && e.type === 'egout') return 3; const L = e.l * e.l || 1, t = Math.max(0, Math.min(1, ((oeil[0] - e.a[0]) * (e.b[0] - e.a[0]) + (oeil[1] - e.a[1]) * (e.b[1] - e.a[1]) + (oeil[2] - e.a[2]) * (e.b[2] - e.a[2])) / L)); return niv0 === 1 && Math.hypot(e.a[0] + (e.b[0] - e.a[0]) * t - oeil[0], e.a[1] + (e.b[1] - e.a[1]) * t - oeil[1], e.a[2] + (e.b[2] - e.a[2]) * t - oeil[2]) > 40 ? 2 : niv0; };
  for (const e of E) {
    const niv = nivDe(e), { t, pl } = plans[e.k], couche = C[t.m] ?? C.tuile_canal, tuile = /tuile/.test(t.m), dx = (e.b[0] - e.a[0]), dz = (e.b[2] - e.a[2]), h = Math.hypot(dx, dz);
    if (e.type === 'egout' && h > .5) {
      // la pente continue au-delà du mur ; aux arêtiers les deux pans se rejoignent
      const n = Math.hypot(pl.n[0], pl.n[2]), D = new Dessin(m, rep(e.a[0], e.a[2], dx / h, dz / h)), tp = Math.tan(pl.pente), y = e.a[1], c2 = plans[e.k].t.p.map(pl.en), N = c2.length;
      const vois = (sg) => { const i = sg < 0 ? (e.sens > 0 ? e.i : (e.i + 1) % N) : (e.sens > 0 ? (e.i + 1) % N : e.i), j = (i + (sg < 0 ? -1 : 1) * e.sens + N) % N, a = c2[i], q = c2[j], du = q[0] - a[0], ds = q[1] - a[1]; return ds > .15 ? Math.max(-1.2, Math.min(1.2, -du / ds)) : 0; };
      const k = Math.cos(pl.pente), ka = vois(-1) * ov / k, kb = vois(1) * ov / k, yb = y - ov * tp, ep = tuile ? .07 : .04, L = h;
      m.couche = couche; m.te = b.tt; m.photo = 255; m.pw = 0; m.drap = DR.TOIT; m.ao = 1; const s0 = e.a2[1], u0 = e.a2[0], ph = plans[e.k].ph; if (ph) { m.photo = plans[e.k].lay; m.pw = 1; }
      { // bande débordante, avec les coordonnées de tuile du pan
        const i = m.n, P = (u, e2, U, S) => { const q = ph ? ph(U, Math.max(S, s0)) : [0, 0], X = D.q.ox + D.q.dx * u + D.q.nx * e2, Z = D.q.oz + D.q.dz * u + D.q.nz * e2; m.s(X, y + (e2 > 0 ? -ov * tp : 0) + .012, Z, pl.n[0], pl.n[1], pl.n[2], U, S, q[0], q[1]); };
        P(0, 0, u0, s0); P(ka, ov, u0 + ka, s0 - ov / k); P(L + kb, ov, u0 + L + kb, s0 - ov / k); P(L, 0, u0 + L, s0); m.t(i, i + 1, i + 2); m.t(i, i + 2, i + 3);
      }
      m.drap = 0; m.photo = 255; m.pw = 0; const a = ka, z = L + kb;
      if (st.cor === 'genoise' && b.an < 1955 && niv < 3) {                                        // génoise : rangs de tuiles canal en encorbellement
        m.couche = C.enduit; const pas = .19, nb = Math.max(1, Math.round(L / pas)), q = L / nb;
        for (let k2 = 0; k2 < 3; k2++) { const e1 = ov * (k2 + 1) / 3.3, y0 = yb - .10 - (2 - k2) * .115 + .02; m.te = [205, 190, 165]; D.boite(0, L, y0 + .06, y0 + .115, 0, e1, 'ab'); m.te = cuite(b, 1.08);
          m.fin = true; if (niv === 1) for (let i = 0; i < nb; i++) { const c = (i + .5) * q, w = q * .5; let pu = -w, pv = .0; for (let s = 1; s <= 4; s++) { const A = Math.PI * s / 4, qu = -Math.cos(A) * w, qv = Math.sin(A) * .075; D.quad([c + pu, y0 + pv, 0], [c + qu, y0 + qv, 0], [c + qu, y0 + qv, e1 + .01], [c + pu, y0 + pv, e1 + .01]); pu = qu; pv = qv; } }
          m.fin = false; if (niv !== 1) D.boite(0, L, y0, y0 + .06, 0, e1 * .9, 'ab'); }
      } else { m.couche = C.bois_peint; m.te = b.an < 1955 ? [150, 138, 120] : [205, 200, 190]; m.ao = .7; D.quad([0, y - .03, 0], [L, y - .03, 0], [z, yb - .03, ov], [a, yb - .03, ov]); m.ao = 1;
        if (niv === 1 && b.an < 1955 && !st.modillons) for (let u = .25; u < L; u += .55) D.boite(u - .035, u + .035, yb - .11, yb + .0, 0, ov - .03, 'agdb'); }
      m.ao = 1; if (tuile && niv === 1) { // bouts des tuiles
        m.couche = C.enduit; m.fin = true; const q = .21, nb = Math.round((z - a) / q), w = (z - a) / nb; for (let i = 0; i < nb; i++) { const c = a + (i + .5) * w; m.te = cuite(b, .85 + r() * .3); let pu = -w * .46, pv = 0; for (let s = 1; s <= 4; s++) { const A = Math.PI * s / 4, qu = -Math.cos(A) * w * .46, qv = Math.sin(A) * .075; D.quad([c + pu, yb + pv + .012, ov + .045], [c + qu, yb + qv + .012, ov + .045], [c + qu, yb + qv + .30 * tp + .012, ov - .30], [c + pu, yb + pv + .30 * tp + .012, ov - .30]); if (s > 1) D.quad([c - w * .46, yb + .012, ov + .045], [c + qu, yb + qv + .012, ov + .045], [c + pu, yb + pv + .012, ov + .045], [c - w * .46, yb + .012, ov + .045]); pu = qu; pv = qv; } } m.fin = false; D.quad([a, yb - .03, ov], [z, yb - .03, ov], [z, yb + .012, ov], [a, yb + .012, ov]);
      } else D.quad([a, yb - .03, ov], [z, yb - .03, ov], [z, yb + ep, ov], [a, yb + ep, ov]);
      m.fin = true; peint(m, [142, 146, 146], C.zinc); const gy = yb - .045, ge = ov + .085, G = niv === 1 ? [[.0, .075], [-.075, .03], [-.05, -.045], [0, -.065], [.05, -.045], [.075, .03], [.075, .045]] : [[-.075, .03], [0, -.06], [.075, .03]];   // gouttière demi-ronde
      for (let i = 0; i < G.length - 1; i++) { const A = G[i], B = G[i + 1]; if (niv === 1 && !i) continue; D.quad([a, gy + A[1], ge + A[0]], [z, gy + A[1], ge + A[0]], [z, gy + B[1], ge + B[0]], [a, gy + B[1], ge + B[0]]); D.quad([z, gy + A[1], ge + A[0]], [a, gy + A[1], ge + A[0]], [a, gy + B[1], ge + B[0]], [z, gy + B[1], ge + B[0]], [.6, .6, .6, .6]); }
      m.fin = false; m.te = b.tt;
    } else if (e.type === 'faite' && e.k < e.voisin.k && e.l > .5) {                               // tuiles faîtières / arêtiers
      faitL += e.l; const ax = e.a, bx = e.b, D3 = [(bx[0] - ax[0]) / e.l, (bx[1] - ax[1]) / e.l, (bx[2] - ax[2]) / e.l], hz = Math.hypot(D3[0], D3[2]) || 1, sx = -D3[2] / hz, sz = D3[0] / hz, up = [-D3[1] * D3[0] / hz, hz, -D3[1] * D3[2] / hz]; m.photo = 255; m.pw = 0; m.ao = 1; m.drap = 0; m.fin = true;
      const T = tuile ? cuite(b, 1.05) : t.m === 'ardoise' ? [128, 134, 138] : [140, 145, 146]; m.couche = tuile ? C.enduit : C.zinc; const R0 = tuile ? .125 : .07, nS = niv === 1 ? 5 : 3, nb = niv === 1 && tuile ? Math.max(1, Math.round(e.l / .42)) : 1;
      for (let i = 0; i < nb; i++) { const cl = .82 + .3 * r(); m.te = tuile ? T.map((v) => v * cl) : T; const t0 = e.l * i / nb, t1 = e.l * (i + 1) / nb + (nb > 1 ? .03 : 0), i0 = m.n; for (let s = 0; s <= nS; s++) { const A = Math.PI * (-.08 + 1.16 * s / nS), c = Math.cos(A), z = Math.sin(A), nx = sx * c + up[0] * z, ny = up[1] * z, nz = sz * c + up[2] * z; for (const [tt, k] of [[t0, 1], [t1, 1.1]]) m.s(ax[0] + D3[0] * tt + nx * R0 * k, ax[1] + D3[1] * tt + ny * R0 * k - .03, ax[2] + D3[2] * tt + nz * R0 * k, nx, ny, nz, tt, A * .1); }
        for (let s = 0; s < nS; s++) { const k = i0 + 2 * s; m.t(k, k + 1, k + 2); m.t(k + 1, k + 3, k + 2); } } m.fin = false;
    } else if ((e.type === 'rive' || e.type === 'tete' || e.type === 'bord') && e.l > .4) {         // bord libre : épaisseur du toit
      m.photo = 255; m.pw = 0; m.drap = 0; m.ao = .95; const D = new Dessin(m, rep(e.a[0], e.a[2], dx / (h || 1), dz / (h || 1))), H = e.type === 'bord' ? .16 : .11, o = e.type === 'bord' ? .05 : .06; if (h < .1) continue;
      if (e.type === 'bord') { m.couche = C.zinc; m.te = [150, 154, 155]; } else { m.couche = tuile ? C.enduit : C.zinc; m.te = tuile ? cuite(b, .95) : [140, 145, 146]; }
      const y0 = e.a[1], y1 = e.b[1]; D.quad([0, y0 - H, o], [h, y1 - H, o], [h, y1 + .05, o], [0, y0 + .05, o]); D.quad([0, y0 + .05, o], [h, y1 + .05, o], [h, y1 + .05, -.12], [0, y0 + .05, -.12]); D.quad([0, y0 - H, -.02], [h, y1 - H, -.02], [h, y1 - H, o], [0, y0 - H, o]); D.quad([h, y1 + .05, -.12], [0, y0 + .05, -.12], [0, y0 - .02, -.12], [h, y1 - .02, -.12].map((v) => v), [.7, .7, .7, .7]);
    }
  }
  m.drap = 0; m.ao = 1; m.photo = 255; m.pw = 0;
  const niv = niv0;
  // lucarnes des combles à la Mansart : une par travée, au bas des pans raides
  if (b.an < 1950) for (const e of E) {
    const { t, pl } = plans[e.k]; if (pl.pente < .87 || pl.pente > 1.5 || Math.abs(e.b2[1] - e.a2[1]) > .15 * e.l || e.b2[0] < e.a2[0]) continue; const p2 = t.p.map(pl.en), H = (Math.max(...p2.map((q) => q[1])) - e.a2[1]) * Math.sin(pl.pente), h = Math.hypot(e.b[0] - e.a[0], e.b[2] - e.a[2]); if (H < 1.75 || h < 1.9) continue;
    const D = new Dessin(m, rep(e.a[0], e.a[2], (e.b[0] - e.a[0]) / h, (e.b[2] - e.a[2]) / h)), n = Math.max(1, Math.round(h / 2.75)), y0 = e.a[1] + .32, tp = Math.tan(pl.pente), ef = -.32 / tp + .10, w = Math.min(.98, h / n - .7), hh = Math.min(1.6, H - .75); if (w < .6) continue;
    for (let i = 0; i < n; i++) {
      const u = h * (i + .5) / n - w / 2, k = .13, y1 = y0 + hh, prof = (hh + .12) / tp + .1, ard = t.m === 'ardoise' || t.m === 'zinc'; { const U = e.a2[0] + u, S = e.a2[1] + .15, T1 = e.a2[1] + (hh + .5) / Math.sin(pl.pente); if (![[U - k, S], [U + w + k, S], [U - k, T1], [U + w + k, T1]].every(([x, q]) => dedans(p2, x, q))) continue; } m.couche = ard ? C.zinc : C.enduit; m.te = ard ? [132, 138, 142] : pierreDe(b.te);
      for (const s of [0, 1]) { const x = s ? u + w + k : u - k, A = [x, y0 - .15, ef], B = [x, y1 + .1, ef], Z = [x, y1 + .1, ef - prof]; if (s) D.quad(A, Z, [x, y1 + .1, ef - prof * .5], B); else D.quad(Z, A, B, [x, y1 + .1, ef - prof * .5]); }
      m.couche = C.pierre; m.te = pierreDe(b.te); D.boite(u - k, u, y0 - .15, y1, ef - .16, ef, 'ad'); D.boite(u + w, u + w + k, y0 - .15, y1, ef - .16, ef, 'ag'); D.boite(u - k, u + w + k, y1, y1 + .14, ef - .16, ef, 'ab'); D.boite(u - k - .03, u + w + k + .03, y0 - .15, y0, ef - .16, ef + .05, 'ahgd');
      D.profil([[0, 0], [.03, .01], [.10, .08], [.10, .12], [0, .13]].map(([a, q]) => [a + ef, q]), u - k - .04, u + w + k + .04, y1 + .12, 0, 0);
      m.couche = C.zinc; m.te = [140, 145, 148]; const c = u + w / 2, L = w / 2 + k + .06, N = niv === 1 ? 6 : 3; for (let q = 0; q < N; q++) { const a0 = -1 + 2 * q / N, a1 = -1 + 2 * (q + 1) / N, f = (a) => y1 + .25 + .26 * (1 - a * a); D.quad([c + a0 * L, f(a0), ef + .08], [c + a1 * L, f(a1), ef + .08], [c + a1 * L, f(a1), ef - prof - .4], [c + a0 * L, f(a0), ef - prof - .4]); D.quad([c + a0 * L, y1 + .25, ef + .04], [c + a1 * L, y1 + .25, ef + .04], [c + a1 * L, f(a1), ef + .04], [c + a0 * L, f(a0), ef + .04]); }
      const R = { u, y: y0, w, h: hh, a: 0, f: 0, tab: -ef + .15, van: 2, cols: 1, rangs: 3, imposte: 0, cadre: [214, 210, 198], vf: 0, volet: 0, garde: 0, rideau: r() * 4 | 0, log: g ^ i * 911, type: 'f' }; if (niv === 1) croisee(D, R); if (plans.vit) vitre(plans.vit, D, R, codeFenetre(R), 24, niv !== 1);
    }
  }
  // châssis de toit et verrières d'atelier
  plans.forEach(({ t, pl }, i) => {
    const L = plans.vit, N = pl.n, W = (u, s, e) => [pl.c[0] + pl.h[0] * u + pl.s[0] * s + pl.n[0] * e, pl.c[1] + pl.h[1] * u + pl.s[1] * s + pl.n[1] * e, pl.c[2] + pl.h[2] * u + pl.s[2] * s + pl.n[2] * e];
    const q4 = (A, B, C2, D2, no) => { const i0 = m.n; for (const v of [A, B, C2, D2]) { const P = W(...v); m.s(P[0], P[1], P[2], no[0], no[1], no[2], v[0], v[1]); } m.t(i0, i0 + 1, i0 + 2); m.t(i0, i0 + 2, i0 + 3); };
    for (const { x, y, w, h, grand } of chassis(b, t, pl, g, i)) {
      const f = grand ? .06 : .09, e1 = grand ? .16 : .08, u0 = x - w / 2, u1 = x + w / 2, s0 = y - h / 2, s1 = y + h / 2; peint(m, grand ? [70, 74, 78] : [88, 90, 92], C.zinc);
      q4([u0, s0, e1], [u1, s0, e1], [u1, s0 + f, e1], [u0, s0 + f, e1], N); q4([u0, s1 - f, e1], [u1, s1 - f, e1], [u1, s1, e1], [u0, s1, e1], N); q4([u0, s0 + f, e1], [u0 + f, s0 + f, e1], [u0 + f, s1 - f, e1], [u0, s1 - f, e1], N); q4([u1 - f, s0 + f, e1], [u1, s0 + f, e1], [u1, s1 - f, e1], [u1 - f, s1 - f, e1], N);
      q4([u0, s0, -.02], [u1, s0, -.02], [u1, s0, e1], [u0, s0, e1], pl.s.map((v) => -v)); q4([u1, s0, -.02], [u1, s1, -.02], [u1, s1, e1], [u1, s0, e1], pl.h); q4([u0, s1, -.02], [u0, s0, -.02], [u0, s0, e1], [u0, s1, e1], pl.h.map((v) => -v));
      if (grand) for (let k = 1; k < grand; k++) { const u = u0 + (w * k) / grand; q4([u - .02, s0, e1 + .015], [u + .02, s0, e1 + .015], [u + .02, s1, e1 + .015], [u - .02, s1, e1 + .015], N); }
      if (L) { L.bat = m.bat; L.pal = m.pal; L.alea = r() * 16383; L.couche = 0; L.photo = 0; L.drap = 0; L.te = [90, 92, 94]; L.pw = 0; L.ao = .8; const i0 = L.n; for (const [u, s] of [[u0 + f, s0 + f], [u1 - f, s0 + f], [u1 - f, s1 - f], [u0 + f, s1 - f]]) { const P = W(u, s, e1 - .012); L.s(P[0], P[1], P[2], N[0], N[1], N[2], u - u0, s - s0, w / 16, h / 16); } L.t(i0, i0 + 1, i0 + 2); L.t(i0, i0 + 2, i0 + 3); }
    }
  });
}
/** fenêtres de toit d'un pan, toujours les mêmes : petits châssis, et grandes verrières des ateliers de canuts */
function chassis(b, t, pl, g, i) {
  if (pl.aire < 22 || pl.pente < .2 || pl.pente > 1.25 || t.m === 'toit_bitume') return []; const r = tirage(g ^ Math.imul(i + 3, 2246822519)), o = [], canut = b.st === 'canut' && r() < .3, n = canut ? 1 + (r() < .4) : Math.min(3, Math.floor(pl.aire / 45 + r() * 1.2)), p2 = t.p.map(pl.en); let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const [x, y] of p2) { a0 = Math.min(a0, x); a1 = Math.max(a1, x); b0 = Math.min(b0, y); b1 = Math.max(b1, y); }
  for (let k = 0; k < n; k++) for (let essai = 0; essai < 6; essai++) { const grand = canut ? 3 + Math.floor(r() * 3) : 0, w = grand ? grand * .72 : .78, h = grand ? 1.3 + .5 * r() : 1.0, x = a0 + (a1 - a0) * r(), y = b0 + (b1 - b0) * (.25 + .5 * r()); if (![[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([q, s]) => dedans(p2, x + q * (w / 2 + .4), y + s * (h / 2 + .35))) || o.some((q) => Math.abs(q.x - x) < (q.w + w) / 2 + .2 && Math.abs(q.y - y) < (q.h + h) / 2 + .2)) continue; o.push({ x, y, w, h, grand }); break; }
  return o;
}
/** les mêmes, de loin, sur les toits sans photo */
export function chassisLoin(m, b, plans, g) {
  m.photo = 255; m.pw = 0; m.drap = 0; m.ao = 1; m.couche = C.zinc; m.te = [66, 76, 90];
  plans.forEach(({ t, pl }, i) => { for (const { x, y, w, h } of chassis(b, t, pl, g, i)) { const k = m.n; for (const [u, s] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const U = x + (u * w) / 2, S = y + (s * h) / 2; m.s(pl.c[0] + pl.h[0] * U + pl.s[0] * S + pl.n[0] * .09, pl.c[1] + pl.h[1] * U + pl.s[1] * S + pl.n[1] * .09, pl.c[2] + pl.h[2] * U + pl.s[2] * S + pl.n[2] * .09, pl.n[0], pl.n[1], pl.n[2], U, S); } m.t(k, k + 1, k + 2); m.t(k, k + 2, k + 3); } });
}
export { plan };
