// Ce que les habitants ajoutent : jardinières, plantes, linge, climatiseurs, paraboles, guirlandes de décembre. Rare, jamais le même, toujours au même endroit.
import { C, DR, tirage } from './maille.js';
import { peint } from './pieces.js';
export const FEUILLAGE = 8;                                        // motif de ferronnerie.js
const VERTS = [[74, 98, 46], [58, 84, 44], [92, 108, 58], [66, 90, 62]], FLEURS = [[176, 44, 40], [196, 74, 110], [214, 170, 60], [222, 210, 214], [150, 60, 120]], TISSUS = [[222, 224, 226], [96, 122, 158], [176, 70, 62], [210, 196, 168], [84, 96, 90], [198, 154, 92], [60, 66, 82]];
/** cartes de feuillage croisées, posées en (u, y, e) */
function touffe(D, u, y, e, l, h, r, col) {
  const m = D.m, d = m.drap; m.drap = DR.GRILLE; m.photo = FEUILLAGE; m.pw = 0; m.couche = C.enduit; m.te = col; const k = Math.max(1, Math.round(l / .4)), s = Math.floor(r() * 4) / 4, q = [[s, 0], [s + k * .8, 0], [s + k * .8, 1], [s, 1]], q2 = [q[1], q[0], q[3], q[2]]; m.fin = false;
  for (const [a, b] of [[-.05, .05], [.05, -.05]]) { D.quad([u, y, e + a], [u + l, y, e + b], [u + l, y + h, e + b * 2.2], [u, y + h, e + a * 2.2], [.62, .62, 1, 1], q); D.quad([u + l, y, e + b], [u, y, e + a], [u, y + h, e + a * 2.2], [u + l, y + h, e + b * 2.2], [.5, .5, .82, .82], q2); } m.drap = d; m.photo = 255;
}
/** jardinière de longueur l accrochée à un garde-corps ou posée sur un appui */
export function jardiniere(D, u, y, e, l, r, niv) {
  const m = D.m, terre = r() < .6; peint(m, terre ? [158, 92, 66] : [54, 66, 58], C.enduit); m.drap = 0; D.boite(u, u + l, y, y + .15, e - .08, e + .08, niv === 1 ? 'agdbh' : 'agd'); touffe(D, u, y + .10, e, l, .26 + .16 * r(), r, VERTS[r() * 4 | 0]); if (r() < .7) touffe(D, u + .02, y + .16, e + .03, l - .04, .20 + .08 * r(), r, FLEURS[r() * 5 | 0]);
}
/** pot et arbuste sur un balcon */
export function pot(D, u, y, e, r) { const m = D.m, R = .13 + .06 * r(); peint(m, r() < .6 ? [150, 88, 62] : [90, 92, 94], C.enduit); m.drap = 0; D.boite(u - R, u + R, y, y + R * 2, e - R, e + R, 'agdh'); touffe(D, u - R * 1.8, y + R * 1.7, e, R * 3.6, .45 + .7 * r(), r, VERTS[r() * 4 | 0]); }
/** linge sur un fil, le long de u */
export function linge(D, u0, u1, y, e, r) { const m = D.m; m.drap = 0; m.fin = true; peint(m, [180, 180, 176], C.metal_peint); D.boite(u0, u1, y - .006, y + .006, e - .006, e + .006, 'abhr'); m.fin = false; let u = u0 + .08; while (u < u1 - .3) { const l = Math.min(u1 - u - .05, .32 + .55 * r()), h = .45 + .55 * r(); peint(m, TISSUS[r() * 7 | 0], C.bois_peint); const p = .03 * r(); D.quad([u, y - h, e + p], [u + l, y - h * (.94 + .06 * r()), e - p], [u + l, y, e], [u, y, e]); D.quad([u + l, y - h, e - p - .004], [u, y - h, e + p - .004], [u, y, e - .004], [u + l, y, e - .004]); u += l + .04 + .2 * r(); } }
/** climatiseur au mur */
export function clim(D, u, y, niv) { const m = D.m; peint(m, [206, 206, 200], C.metal_peint); m.drap = 0; D.boite(u, u + .82, y, y + .56, .08, .40, 'agdbh'); if (niv === 1) { m.te = [86, 88, 88]; D.boite(u + .08, u + .52, y + .07, y + .49, .40, .405, 'a'); for (const x of [.1, .68]) D.boite(u + x, u + x + .04, y - .05, y, 0, .40, 'agdb'); } }
/** parabole */
export function parabole(D, u, y, r) { const m = D.m, i = m.n, n = 9, R = .30, a = .5 + .5 * r(); peint(m, [196, 196, 190], C.metal_peint); m.drap = 0; D.boite(u - .015, u + .015, y - .02, y + .02, 0, .30, 'gdbh'); D.p(u, y, .30, 0, .35, .93, 0, 0); for (let k = 0; k <= n; k++) { const t = Math.PI * 2 * k / n; D.p(u + Math.cos(t) * R, y + Math.sin(t) * R * .95, .38 + a * .10 * Math.cos(t), 0, .35, .93, Math.cos(t) * R, Math.sin(t) * R); } for (let k = 0; k < n; k++) { m.t(i, i + 1 + k, i + 2 + k); m.t(i, i + 2 + k, i + 1 + k); } }
/** guirlande : petites ampoules, allumées la nuit */
export function guirlande(D, u0, u1, y, e, r, chute = .06) { const m = D.m, n = Math.max(2, Math.round((u1 - u0) / .19)), froid = r() < .25; m.couche = C.bois_peint; m.photo = 255; m.pw = 0; m.drap = DR.LUMIERE; m.te = froid ? [214, 226, 255] : [255, 206, 140]; m.fin = true; for (let i = 0; i <= n; i++) { const t = i / n, u = u0 + (u1 - u0) * t, k = Math.abs(((t * (u1 - u0)) / .95) % 1 - .5) * 2, Y = y - chute * (1 - k * k); D.quad([u - .013, Y - .02, e], [u + .013, Y - .02, e], [u + .013, Y + .013, e], [u - .013, Y + .013, e]); } m.fin = false; m.drap = 0; }
/** répartit tout cela sur une façade. O = ouvertures retenues, bal = balcons */
export function habite(D, b, f, O, bal, g, niv, noel, oc) {
  const m = D.m, r = tirage(g ^ 0x2f6b ^ Math.round(f.o[0] * 7)), logements = !f.mr && (b.us ? !/Tertiaire|Dépendance/.test(b.us) : b.st !== 'contemporain'); if (!logements) return; const fleuri = b.st === 'renaissance' ? .16 : b.an < 1946 ? .07 : .04;
  for (const B of bal) { const [y, u0, u1, sa] = B, w = u1 - u0, plein = B[7] === 'plein' || B[7] === 'verre'; m.ao = oc(y); for (let u = u0 + .3; u < u1 - .9; u += 2.6 + 1.5 * r()) { const t = r(); if (t < .26) jardiniere(D, u, y + (plein ? 1.03 : .80), sa + (plein ? -.05 : .05), Math.min(.9, u1 - u - .2), r, niv); else if (t < .42) pot(D, u + .3, y + .13, sa * .55, r); else if (t < .50 && b.an > 1945 && w > 2) linge(D, u, Math.min(u1 - .2, u + 1.9), y + 1.75, sa * .6, r); }
    if (noel && r() < .22) guirlande(D, u0 + .05, u1 - .05, y + 1.12, sa + .02, r); }
  for (const R of O) { const t = r(); m.ao = oc(R.y); if (R.type === 'l' || R.balconFil) continue; if (t < fleuri && R.type === 'f' && R.w > .7) jardiniere(D, R.u + .06, R.y + (R.garde && R.garde !== 7 ? .02 : .0), R.garde ? .12 : -.02, R.w - .12, r, niv); else if (f.c === 1 && t > .975 && R.y > 6) clim(D, R.u, R.y - .85, niv); else if (f.c === 1 && t > .955 && b.an > 1900) parabole(D, R.u + R.w + .35, R.y + .4, r); if (noel && f.c === 0 && r() < .06) guirlande(D, R.u + .03, R.u + R.w - .03, R.y + R.h - .10, -.02, r, .12); }
  m.drap = 0; m.photo = 255; m.pw = 0;
}
