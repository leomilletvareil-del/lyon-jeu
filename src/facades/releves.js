// Ce que le laser de 2023 a mesuré sur les toits et que la maquette de 2018 oublie : lucarnes (clé `lu`), édicules (clé `ed`) et, sur les immeubles récents, gaines (clé `ch`).
// Un relevé = [x, z, dx, dz, longueur, largeur, y bas, y haut]. niv 0 = lointain, 1 = de près, 2 = à moyenne distance.
import { C, DR, dedans, tirage } from './maille.js';
import { Dessin } from './dessin.js';
import { peint, croisee, vitre, pierreDe } from './pieces.js';
import { codeFenetre, aleaFenetre } from './styles.js';
const hauteur = (pl, x, z) => pl.c[1] - (pl.n[0] * (x - pl.c[0]) + pl.n[2] * (z - pl.c[2])) / pl.n[1];
/** le pan qui porte un point : le plus haut de ceux qui passent dessous */
function porteur(plans, x, z) { let best = null, h = -1e9; for (const P of plans) { if (P.pl.n[1] < .15) continue; const c = P.xz ||= P.t.p.map((q) => [q[0], q[2]]); if (!dedans(c, x, z)) continue; const y = hauteur(P.pl, x, z); if (y > h) { h = y; best = P; } } return best; }
const nu = (m, te, couche, ao = .96) => { m.photo = 255; m.pw = 0; m.drap = 0; m.couche = couche; m.te = te; m.ao = ao; };
/** lucarne : la fenêtre regarde vers le bas de la pente. Étroite et ancienne : petit toit à deux pans ; large ou récente : un seul pan presque plat (chien-assis) */
function lucarne(m, b, plans, c, k, g, niv) {
  const [x, z, dx, dz, lon, lar, , yh] = c, P = porteur(plans, x, z); if (!P) return; const pl = P.pl, nh = Math.hypot(pl.n[0], pl.n[2]); if (nh < .08) return edicule(m, b, c, k, g, niv);
  let ex = dx, ez = dz, prof = lon, w = lar, d0 = -9; for (const [a, q, p, l] of [[dx, dz, lon, lar], [-dx, -dz, lon, lar], [-dz, dx, lar, lon], [dz, -dx, lar, lon]]) { const d = a * pl.n[0] + q * pl.n[2]; if (d > d0) { d0 = d; ex = a; ez = q; prof = p; w = l; } }
  w = Math.max(.9, Math.min(9, w)); prof = Math.max(.8, Math.min(5, prof)); const D = new Dessin(m, { ox: x, oz: z, dx: ez, dz: -ex, nx: ex, nz: ez }), H = (e) => hauteur(pl, x + ex * e, z + ez * e), e1 = prof / 2, yf = H(e1), pente = (H(e1 - 1) - yf);
  if (pente < .05 || yh - yf < .75) return; const pointu = b.an < 1950 && w < 2.5, haut = Math.min(yh, yf + 3.2), ye = pointu ? haut - w * .30 : haut - .12, fond = (y) => Math.max(e1 - (y - yf) / pente - .15, -prof / 2 - 2.2), a = -w / 2, q = w / 2, r = tirage(g ^ Math.imul(k + 11, 961748927)), tuile = /tuile/.test(P.t.m); if (ye - yf < .55) return;
  const mur = b.an < 1950 ? b.te.map((v) => Math.min(226, v * .7 + 58)) : b.te; nu(m, mur, b.an < 1950 ? C.enduit_vieux : C.enduit);
  // joues, façade, toit
  D.boite(a, q, yf - .12, ye, fond(ye), e1, 'gd'); const nf = Math.max(1, Math.round((w - .3) / 1.55)), lf = Math.min(1.05, (w - .24) / nf - .16), y0 = yf + Math.max(.18, Math.min(.42, (ye - yf) * .22)), hf = ye - .12 - y0, F = [];
  if (lf > .38 && hf > .4) for (let i = 0; i < nf; i++) F.push({ u: a + w * (i + .5) / nf - lf / 2, y: y0, w: lf, h: hf, a: 0, f: 0, tab: -e1 + .12, van: lf > .7 ? 2 : 1, cols: 1, rangs: hf > .95 && b.an < 1945 ? 3 : 1, imposte: 0, cadre: [214, 210, 198], vf: 0, volet: 0, garde: 0, rideau: r() * 4 | 0, log: (g ^ Math.imul(k * 8 + i + 1, 2654435761)) >>> 0, type: 'f' });
  if (niv === 0 || !F.length) {
    D.quad([a, yf - .12, e1], [q, yf - .12, e1], [q, ye, e1], [a, ye, e1]);
    if (F.length) { m.fin = true; m.drap = DR.FENETRE | DR.PROCEDURAL; const al = m.alea; F.forEach((R, i) => { const [A, B] = codeFenetre(R); m.couche = A; m.photo = B; m.te = R.cadre; m.pw = 0; m.ao = .9; m.alea = aleaFenetre(R, i); const j = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([s, t]) => { const u = R.u + s * R.w; return m.s(x + ez * u + ex * e1, R.y + t * R.h, z - ex * u + ez * e1, ex, 0, ez, s * R.w, t * R.h, R.w / 16, R.h / 16); }); m.t(j[0], j[1], j[2]); m.t(j[0], j[2], j[3]); }); m.alea = al; m.fin = false; }
  } else {
    let u = a; const e0 = e1 - .16; for (const R of F) { D.boite(u, R.u, yf - .12, ye, e0, e1, 'ad'); D.quad([R.u + R.w, y0, e1], [R.u + R.w, y0, e0], [R.u + R.w, ye, e0], [R.u + R.w, ye, e1]); u = R.u + R.w; } D.boite(u, q, yf - .12, ye, e0, e1, 'ag');      // piédroits
    const l = F[0], v = F[F.length - 1]; D.boite(l.u, v.u + v.w, yf - .12, y0, e0, e1, 'ah'); D.boite(l.u, v.u + v.w, y0 + hf, ye, e0, e1, 'ab'); if (niv === 1) { nu(m, pierreDe(b.te), C.pierre); for (const R of F) D.boite(R.u - .06, R.u + R.w + .06, y0 - .06, y0, e1 - .02, e1 + .06, 'agdbh'); }
    F.forEach((R, i) => { R.n = i; if (niv === 1) croisee(D, R); if (plans.vit) vitre(plans.vit, D, R, codeFenetre(R), 24, niv !== 1); });
  }
  const so = .12, ea = e1 + .20;
  if (pointu) {
    nu(m, mur, C.enduit_vieux); D.quad([a, ye, e1], [q, ye, e1], [0, haut, e1], [0, haut, e1]);
    nu(m, tuile ? b.tt : [128, 134, 138], tuile ? C[P.t.m] ?? C.tuile_canal : C.zinc); m.drap = DR.TOIT; const yb = ye - so * .6, f0 = fond(haut), f1 = fond(yb); D.quad([a - so, yb, ea], [0, haut, ea], [0, haut, f0], [a - so, yb, f1]); D.quad([0, haut, ea], [q + so, yb, ea], [q + so, yb, f1], [0, haut, f0]);
    if (niv) { nu(m, [150, 138, 120], C.bois_peint, .75); D.quad([0, haut - .02, ea], [a - so, yb - .02, ea], [a, ye - .02, e1], [0, haut - .02, e1]); D.quad([q + so, yb - .02, ea], [0, haut - .02, ea], [0, haut - .02, e1], [q, ye - .02, e1]); m.ao = .96; D.quad([a - so, yb - .07, ea], [0, haut - .07, ea], [0, haut, ea], [a - so, yb, ea]); D.quad([0, haut - .07, ea], [q + so, yb - .07, ea], [q + so, yb, ea], [0, haut, ea]); }
  } else { nu(m, [140, 146, 149], C.zinc); const f = fond(haut + .06); D.quad([a - so, ye + .02, ea], [q + so, ye + .02, ea], [q + so, haut + .06, f], [a - so, haut + .06, f]); D.boite(a - so, q + so, ye - .10, ye + .02, e1, ea, niv ? 'agdb' : 'a'); }
}
/** édicule : cage d'ascenseur, machinerie, sortie de toit */
function edicule(m, b, [x, z, dx, dz, lon, lar, yb, yh], k, g, niv) {
  const h = Math.min(yh - yb, lon * lar > 45 ? 9 : 4.6); if (h < .6) return; const D = new Dessin(m, { ox: x, oz: z, dx, dz, nx: -dz, nz: dx }), a = lon / 2, c = lar / 2, y1 = yb + h; nu(m, b.te.map((v) => v * .93), b.an < 1950 ? C.enduit_vieux : C.beton); D.boite(-a, a, yb - .5, y1, -c, c, 'agdr'); nu(m, [132, 134, 134], C.toit_bitume); D.boite(-a, a, y1, y1, -c, c, 'h'); if (!niv) return;
  nu(m, [150, 154, 155], C.zinc); D.boite(-a - .05, a + .05, y1 - .02, y1 + .09, -c - .05, c + .05, 'agdrh'); if (niv !== 1 || h < 1.9) return;
  peint(m, [118, 121, 122], C.metal_peint); const s = k % 2 ? 1 : -1; if (lon > 1.3) { const u = Math.max(-a + .5, Math.min(a - .5, a * .4 * s)); D.boite(u - .42, u + .42, yb, yb + Math.min(1.95, h - .1), c, c + .03, 'agdh'); } if (lon > 2.4) { m.te = [92, 95, 96]; m.couche = C.lames; D.boite(-a * .4 * s - .35, -a * .4 * s + .35, y1 - .75, y1 - .25, c, c + .03, 'agdbh'); }
}
/** souche d'un immeuble récent : gaine de béton ou de tôle sous une dalle, sans mitrons */
export function gaine(m, x, z, dx, dz, L, l, y0, y1, r, niv, te) { const D = new Dessin(m, { ox: x, oz: z, dx, dz, nx: -dz, nz: dx }), a = L / 2, c = l / 2, tole = L < .8 && r() < .6; nu(m, tole ? [156, 160, 162] : te.map((v) => Math.min(224, v * .85 + 18)), tole ? C.zinc : C.beton); const y = Math.max(y0 + .4, y1 - .14); D.boite(-a, a, y0 - .3, y, -c, c, niv > 0 ? 'agdr' : 'agdrh'); if (niv <= 0) return; m.te = [38, 38, 38]; D.boite(-a + .05, a - .05, y, y + .07, -c + .05, c - .05, 'agdr'); nu(m, [150, 150, 146], C.beton); D.boite(-a - .06, a + .06, y + .07, y + .14, -c - .06, c + .06, 'agdrbh'); }
export function releves(m, b, plans, g, niv) {
  if (!b.lu && !b.ed) return; const d = m.drap, a = m.ao; (b.lu || []).forEach((c, k) => lucarne(m, b, plans, c, k, g, niv)); (b.ed || []).forEach((c, k) => edicule(m, b, c, k, g, niv)); m.drap = d; m.ao = a; m.photo = 255; m.pw = 0;
}
