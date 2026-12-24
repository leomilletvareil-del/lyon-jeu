// Kit de pièces : tout ce qui s'accroche à une ouverture. Cotes en mètres, ajustées à chaque fenêtre. niv 1 = de près, 2 = à moyenne distance.
import { C, DR, triangule, tirage } from './maille.js';
import { MOTIFS, LAMBREQUINS, LAMBREQUIN } from './ferronnerie.js';
import { aleaFenetre } from './styles.js';
const FER = [38, 40, 41];
const peint = (m, c, couche = C.bois_peint) => { m.couche = couche; m.te = c; m.photo = 255; m.pw = 0; };
/** couleur de pierre taillée qui accompagne le mur */
export const pierreDe = (te) => { const l = (te[0] + te[1] + te[2]) / 3, k = Math.max(1, 120 / Math.max(l, 1)); return [Math.min(228, te[0] * .42 * k + 116), Math.min(222, te[1] * .44 * k + 110), Math.min(212, te[2] * .46 * k + 98)]; };
/** contour du haut d'une ouverture cintrée : points de gauche à droite */
export function cintre(R, n) { const { u, y, w, h, a } = R; if (a < .04) return [[u, y + h], [u + w, y + h]]; const f = a * w / 2, r = (w * w / 4 + f * f) / (2 * f), cy = y + h - r, A = Math.asin(Math.min(1, w / 2 / r)), o = []; for (let i = 0; i <= n; i++) { const t = -A + 2 * A * i / n; o.push([u + w / 2 + Math.sin(t) * r, cy + Math.cos(t) * r]); } return o; }
/** contour complet, sens direct */
export const contour = (R, n) => [[R.u, R.y], [R.u + R.w, R.y], ...cintre(R, n).reverse()];
/** segment d'arc plein au-dessus de la naissance du cintre */
function tympan(D, R, e) { if (!(R.f > .04)) return; const T = triangule(cintre(R, 8).reverse()); D.plaque(T.pts, T.tri, 0, 0, 1, 1, e); }
/** tableau : les quatre joues de l'ouverture */
export function tableau(D, R, n) { const c = contour(R, n), t = -R.tab - .02; for (let i = 0; i < c.length; i++) { const a = c[i], b = c[(i + 1) % c.length]; const bas = i === 0; D.quad([a[0], a[1], 0], [b[0], b[1], 0], [b[0], b[1], t], [a[0], a[1], t], bas ? [1, 1, .6, .6] : [1, 1, .5, .5]); } }
/** croisée en volume : dormant, vantaux, petits bois, imposte */
export function croisee(D, R) {
  const { u, y, w, h } = R, e0 = -R.tab, m = D.m; peint(m, R.cadre); const ao = m.ao; m.ao = ao * .82; m.fin = true;
  const B = (a, b, c, d, z0, z1, f) => D.boite(a, b, c, d, z0, z1, f, true), H = (a, b, c, d, z0, z1, f) => D.boite(a, b, c, d, z0, z1, f);
  const d = .045, z = e0 + .055, arc = R.f > .16, imp = R.imposte || arc, yi = arc ? y + h - R.f : R.imposte ? y + h * .77 : y + h;
  B(u, u + d, y, y + h, e0, z, 'ad'); B(u + w - d, u + w, y, y + h, e0, z, 'ag'); if (R.f > .04) D.suivi(cintre(R, 10).reverse(), [[0, z], [d, z], [d, e0]]); else H(u + d, u + w - d, y + h - d, y + h, e0, z, 'ab'); H(u + d, u + w - d, y, y + .06, e0, z + .01, 'ah');
  if (imp) { H(u + d, u + w - d, yi - .035, yi + .035, e0, z + .015, 'abh'); for (let i = 1; i < R.van; i++) { const x = u + d + (w - 2 * d) * i / R.van; B(x - .016, x + .016, yi + .035, y + h - d, e0, z - .012, 'agd'); } }
  const x0 = u + d, L = (w - 2 * d) / R.van, yb = y + .06, yh = yi - (imp ? .035 : d);
  for (let i = 0; i < R.van; i++) {
    const a = x0 + L * i, b = a + L, s = .042, z1 = z - .004, zi = z - .014, ouvre = 0;
    B(a + .002, a + s, yb, yh, e0, z1 + ouvre, 'agd'); B(b - s, b - .002, yb, yh, e0, z1, 'agd'); H(a + s, b - s, yb, yb + .075, e0, z1, 'ah'); H(a + s, b - s, yh - s, yh, e0, z1, 'ab');
    if (R.van > 1 && i === 0) { B(b - .018, b + .018, yb, yh, z1, z1 + .014, 'agd'); }
    const ga = a + s, gb = b - s, ya = yb + .075, yc = yh - s;
    for (let r = 1; r < R.rangs; r++) { const q = ya + (yc - ya) * r / R.rangs; H(ga, gb, q - .011, q + .011, e0 + .01, zi, 'abh'); }
    for (let k = 1; k < R.cols; k++) { const q = ga + (gb - ga) * k / R.cols; B(q - .011, q + .011, ya, yc, e0 + .01, zi, 'agd'); }
  }
  m.ao = ao; m.fin = false;
}
/** verre : m2 = maille du vitrage ; codes lus par le shader */
export function vitre(V, D, R, code, h16, proc) {
  const { u, y, w, h } = R, m = D.m, e = -R.tab + (proc ? .02 : .022); V.bat = m.bat; V.pal = m.pal; V.alea = aleaFenetre(R, R.n || 0); V.couche = code[0]; V.photo = code[1]; V.drap = proc ? DR.PROCEDURAL : 0; V.te = R.cadre; V.pw = R.vf; V.ao = Math.min(1, h16 / 32);
  const q = D.q, P = (a, c) => V.s(q.ox + q.dx * (u + a * w) + q.nx * e, y + c * h, q.oz + q.dz * (u + a * w) + q.nz * e, q.nx, 0, q.nz, a * w, c * h, w / 16, h / 16), a = P(0, 0), b = P(1, 0), c = P(1, 1), d = P(0, 1); V.t(a, b, c); V.t(a, c, d);
}
/** lambrequin : bois ou tôle découpée en haut de l'ouverture, devant la jalousie roulée. Un seul panneau, découpé par le shader (champ de distances). */
export function lambrequin(D, R, niv) {
  const { u, y, w, h } = R, m = D.m, i = R.log2 % LAMBREQUINS.length, H = Math.min(.34, (h - R.f) * .16), e = -.035, yt = y + h - R.f, n = Math.max(3, Math.round(w / LAMBREQUINS[i].w)), d = m.drap; peint(m, R.cv, C.metal_peint);
  m.fin = true; m.drap = DR.GRILLE; m.photo = LAMBREQUIN + i; const q = [[0, 0], [n, 0], [n, 1], [0, 1]]; D.quad([u, yt - H, e], [u + w, yt - H, e], [u + w, yt, e], [u, yt, e], null, q); if (niv === 1) D.quad([u, yt - H, e - .010], [u + w, yt - H, e - .010], [u + w, yt, e - .010], [u, yt, e - .010], [.6, .6, .6, .6], q); m.drap = d; m.photo = 255;
  if (niv === 1) D.boite(u, u + w, yt - .03, yt, e, e + .014, 'abh');                            // moulure de tête
  m.fin = false; return H;
}
/** volets, selon type et fermeture */
export function volets(D, R, niv) {
  const { u, y, w, vf } = R, h = R.h - R.f, m = D.m, ao = m.ao, haut = y + h; if (!R.volet) return; const col = R.cv;
  if (R.volet === 2 || R.volet === 3) {                                                           // jalousie, avec ou sans lambrequin
    const H = R.volet === 3 ? lambrequin(D, R, niv) : 0; if (R.volet === 3 && R.a < .55) { peint(m, R.cv, C.metal_peint); tympan(D, R, -.03); } const y1 = haut - H * .45, bas = y + (h - H * .5) * (1 - vf), e = -.085; peint(m, col.map((v) => v * .94)); m.ao = ao * .85;
    if (R.volet === 2 || niv === 1) { peint(m, col.map((v) => v * .9)); D.boite(u + .02, u + w - .02, haut - .17, haut - .01, e - .05, e + .045, 'ab'); }      // paquet de lames roulées
    if (vf > .10) {
      if (niv === 1) { peint(m, col.map((v) => v * .94)); const n = Math.min(60, Math.ceil((y1 - bas) / .052)), i0 = u + .025, i1 = u + w - .025, pas = (y1 - bas) / n; D.quad([i0, bas, e - .02], [i1, bas, e - .02], [i1, y1, e - .02], [i0, y1, e - .02]); m.fin = true; for (let k = 0; k < n; k++) { const b = bas + k * pas; D.quad([i0, b, e + .018], [i1, b, e + .018], [i1, b + pas * 1.12, e - .012], [i0, b + pas * 1.12, e - .012], [.72, .72, 1, 1]); } m.fin = false; D.boite(i0, i1, bas - .035, bas, e - .014, e + .02, 'abgd'); for (const s of [.18, .82]) D.boite(u + w * s - .006, u + w * s + .006, bas, y1, e + .02, e + .024, 'agd'); }
      else { peint(m, col, C.lames); D.quad([u + .02, bas, e], [u + w - .02, bas, e], [u + w - .02, y1, e], [u + .02, y1, e]); }
    }
  } else if (R.volet === 1) {                                                                     // persiennes : repliées en tableau, rabattues sur le mur ou fermées
    const lame = (d, a, b, c, dd, e, dos) => { const s = .05; peint(m, col); m.fin = true; if (niv === 1) { d.boite(a, a + s, c, dd, e - .03, e, dos ? 'agd' : 'agd', true); d.boite(b - s, b, c, dd, e - .03, e, 'agd', true); for (const q of [c, c + (dd - c) * .46, dd - .09]) d.boite(a + s, b - s, q, q + .09, e - .03, e, 'abh'); } m.fin = false; peint(m, col, C.lames); const z = niv === 1 ? e - .012 : e; d.quad([a + (niv === 1 ? s : 0), c, z], [b - (niv === 1 ? s : 0), c, z], [b - (niv === 1 ? s : 0), dd, z], [a + (niv === 1 ? s : 0), dd, z]);
      if (niv === 3) { peint(m, col.map((v) => Math.min(255, v * 1.10))); m.fin = true; const z1 = e + .005, F = (u0, u1, q0, q1, k) => d.quad([u0, q0, z1], [u1, q0, z1], [u1, q1, z1], [u0, q1, z1], k); F(a, a + s, c, dd); F(b - s, b, c, dd); for (const q of [c, c + (dd - c) * .46, dd - .08]) F(a + s, b - s, q, q + .08); m.fin = false; } };          // téléphone : montants et traverses peints, sans volume
    if (R.battant && vf < .6) { const l = Math.min(w / 2, .62); for (const k of [0, 1]) { const a = k ? u + w + .03 : u - l - .03; lame(D, a, a + l, y + .02, haut - .02, .05); peint(m, col.map((v) => v * .8)); if (niv === 3) { peint(m, col.map((v) => v * .62)); D.boite(a, a + l, y + .02, haut - .02, 0, .05, 'gdb'); } else D.boite(a, a + l, y + .02, haut - .02, .012, .02, 'gdh'); } }
    else if (vf > .55) { peint(m, col); tympan(D, R, -.08); const n = w > 1.25 ? 4 : 2, l = w / n; for (let i = 0; i < n; i++) lame(D, u + l * i + .004, u + l * (i + 1) - .004, y + .02, haut - .02, -.07 + (i % 2) * .012); }
    else { const p = Math.max(.12, R.tab - .07), ep = w > 1.1 ? .10 : .07; for (const k of [0, 1]) { const U = k ? u + w - ep : u + ep, d = D.flanc(U, -p, -.01, !k); lame(d, 0, p - .01, y + .02, haut - .02, 0); peint(m, col.map((v) => v * .85)); D.boite(k ? u + w - ep : u, k ? u + w : u + ep, y + .02, haut - .02, -.02, -.01, 'a', true); } }
  } else if (R.volet === 4) {
    const bas = y + h * (1 - vf), e = -R.tab + .10; peint(m, col, C.metal_peint); if (niv === 1) { D.boite(u, u + .035, y, haut, e - .02, e + .02, 'ad'); D.boite(u + w - .035, u + w, y, haut, e - .02, e + .02, 'ag'); } D.boite(u, u + w, haut - .16, haut, e - .05, e + .05, 'ab'); tympan(D, R, e + .03);
    if (vf > .08) { m.couche = C.lames; D.quad([u + .02, bas, e], [u + w - .02, bas, e], [u + w - .02, haut, e], [u + .02, haut, e]); peint(m, col.map((v) => v * .8), C.metal_peint); D.boite(u + .02, u + w - .02, bas - .04, bas, e - .01, e + .012, 'ab'); }
  }
  m.ao = ao;
}
/** grille de fer sur [u0, u1] x [y, y + H] à la distance e : motif découpé par le shader (champ de distances), deux épaisseurs de près, lisses en volume */
export function grille(D, u0, u1, y, H, e, k, niv, col = FER) {
  const m = D.m, M = MOTIFS[k]; if (!M || u1 - u0 < .08) return; const L = u1 - u0, d = m.drap, n = Math.max(1, Math.round(L / M.w)); peint(m, col, C.fonte);
  if (M.plein) { peint(m, k % 2 ? col : [150, 156, 158], C.metal_peint); D.boite(u0, u1, y + .06, y + H - .03, e - .01, e + .01, 'agdr'); peint(m, col, C.fonte); }
  else { m.drap = DR.GRILLE; m.photo = k; const q = [[0, 0], [n, 0], [n, 1], [0, 1]]; D.quad([u0, y, e], [u1, y, e], [u1, y + H, e], [u0, y + H, e], null, q); if (niv === 1) { m.fin = true; D.quad([u0, y, e - .008], [u1, y, e - .008], [u1, y + H, e - .008], [u0, y + H, e - .008], [.6, .6, .6, .6], q); D.quad([u0, y, e - .016], [u1, y, e - .016], [u1, y + H, e - .016], [u0, y + H, e - .016], [.4, .4, .4, .4], q); m.fin = false; } m.drap = d; m.photo = 255; }
  if (niv === 1) for (const [yy, ep] of M.lisses) D.boite(u0, u1, y + yy * H - ep / 2, y + yy * H + ep / 2, e - .018, e + .006, 'abh');
  D.boite(u0, u1, y + H - .022, y + H + .015, e - .030, e + .020, niv === 1 ? 'abhr' : 'ah');
}
/** encadrement, appui, linteau, fronton */
export function encadrement(D, R, niv, mur) {
  const { u, y, w, h } = R, m = D.m, l = R.larg, s = R.sail; let e = R.enc; const cin = R.a > .04; if (e === 'cintre' || (cin && e)) e = e === 'fronton' ? e : 'chambranle'; const n1 = niv === 1; mur();
  const cote = [[u, y], ...cintre(R, n1 ? 12 : 6)], ch = [...cote, [u + w, y]];
  if (e === 'chambranle' || e === 'fronton' || e === 'corniche') {
    m.fin = true; D.suivi(ch, n1 ? [[0, 0], [0, s * .6], [l * .36, s * .75], [l * .72, s * .85], [l * .80, s * 1.5], [l, s * 1.5], [l, 0]] : [[0, 0], [0, s], [l, s]]); m.fin = false;
    if (e !== 'chambranle' && !cin) {
      const y0 = y + h + l + .02, a = u - l - .06, b = u + w + l + .06, P = n1 ? [[0, 0], [.04, .02], [.05, .06], [.11, .10], [.15, .11], [.15, .15], [.17, .17], [0, .20]] : [[0, 0], [.15, .10], [.17, .17], [0, .20]];
      D.boite(a + .06, b - .06, y + h + l, y0 + .02, 0, s * .8, 'a'); D.profil(P, a, b, y0, 1, 1, true, true, .7);
      if (n1) for (const x of [u - l + .02, u + w + l - .16]) D.profil([[0, 0], [.03, .01], [.05, .10], [.09, .24], [.10, .30], [0, .30]], x, x + .14, y0 - .29);
      if (e === 'fronton') { const c = (a + b) / 2, H = (b - a) * .19, yb = y0 + .20, pr = n1 ? [[0, 0], [0, .10], [.03, .12], [.05, .17], [.09, .17], [.09, 0]] : [[0, 0], [0, .14], [.08, .14], [.08, 0]];
        const p = R.log % 3 ? [[a, yb], [c, yb + H], [b, yb]] : Array.from({ length: 9 }, (_, i) => { const t = -1 + i / 4; return [c + t * (b - a) / 2, yb + H * 1.1 * (1 - t * t)]; });
        D.suivi(p, pr); const T = triangule([...p].reverse()); D.plaque(T.pts, T.tri, 0, 0, 1, 1, .03); }
    } else if (cin && n1) { const x = u + w / 2; D.boite(x - .09, x + .09, y + h - .02, y + h + l + .05, 0, s * 2 + .03, 'agdbh'); }                       // clé
  } else if (e === 'plat' || e === 'meneau') { if (s > 0) D.suivi(ch, n1 ? [[0, 0], [0, s], [l, s], [l, 0]] : [[0, s], [l, s]]); }
  else if (e === 'linteau') D.boite(u - .14, u + w + .14, y + h, y + h + .24, 0, .03, 'agdbh');
  if (e === 'meneau' && w > .9) {                                                                  // croisée de pierre du Vieux Lyon
    const c = u + w / 2, z0 = -R.tab + .02, z1 = -.05, yt = y + h * .64, ao = m.ao; m.ao = ao * .85; D.boite(c - .065, c + .065, y, y + h, z0, z1, 'agd'); if (h > 1.5) for (const [a, b] of [[u, c - .065], [c + .065, u + w]]) D.boite(a, b, yt - .06, yt + .06, z0, z1, 'abh'); m.ao = ao;
  }
  if (R.type !== 'pf' || R.balconFil !== true) {                                                   // appui saillant
    m.fin = !n1; const o = R.enc ? l * .5 : .04; if (n1) D.profil([[0, 0], [.02, .0], [.05, .03], [.075, .03], [.08, .075], [0, .095]], u - o - .03, u + w + o + .03, y - .09, 0, 0, true, true, .5); else D.boite(u - o, u + w + o, y - .08, y, 0, .075, 'ab'); m.fin = false;
  }
}
/** traînée de pluie : voile sombre, effiloché, posé contre le mur entre y - h et y ; coordonnées propres dans aPh (0..1) */
export function trainee(D, u, l, y, h) {
  const m = D.m, ph = D.ph, c = m.couche, d = m.drap, o = m.photo, w = m.pw, f = m.fin; m.couche = C.enduit; m.drap = DR.COULURE; m.photo = 255; m.pw = 0; m.fin = true; D.ph = (a, b) => [(a - u) / l, (b - y + h) / h];
  D.quad([u, y - h, .006], [u + l, y - h, .006], [u + l, y, .006], [u, y, .006]); D.ph = ph; m.couche = c; m.drap = d; m.photo = o; m.pw = w; m.fin = f;
}
/** hauteur libre sous y : une traînée s'arrête avant l'encadrement de la fenêtre du dessous */
export const libre = (O, u0, u1, y, h) => { for (const q of O) if (q.u - .16 < u1 && q.u + q.w + .16 > u0 && q.y + q.h < y + .05) h = Math.min(h, y - q.y - q.h - .24); return h; };
/** sous un appui de fenêtre l'eau coule surtout aux deux bouts */
export function coulures(D, R, O) {
  const r = tirage(R.log ^ Math.imul(R.n + 7, 40503)), y = R.y - .085, a = R.u - .08, b = R.u + R.w + .08; if (r() < .12) return; const pose = (u, l, h) => { h = libre(O, u, u + l, y, h); if (h > .18) trainee(D, u, l, y, h); }; pose(a - .04, b - a + .08, .30 + .35 * r()); for (const u of [a - .06, b - .26]) if (r() < .75) pose(u, .30 + .10 * r(), .7 + 1.1 * r());
}
/** garde-corps dans l'embrasure */
export function gardeCorps(D, R, niv) {
  if (!R.garde) return; const pf = R.type === 'pf', H = pf ? 1.0 : R.balconnet ? .62 : Math.min(.60, R.h * .30); const e = -.035;
  if (R.garde === 6 && pf) {                                                                       // garde-corps vitré, pris entre les tableaux
    const m = D.m, q = [[0, 0], [R.w, 0], [R.w, 1], [0, 1]], d = m.drap; m.drap = DR.GRILLE; m.photo = 6; m.couche = C.metal_peint; m.te = [104, 122, 124]; m.pw = 0; D.quad([R.u, R.y + .06, e], [R.u + R.w, R.y + .06, e], [R.u + R.w, R.y + H, e], [R.u, R.y + H, e], null, q); m.drap = d; m.photo = 255; peint(m, [150, 154, 156], C.metal_peint); D.boite(R.u, R.u + R.w, R.y + H, R.y + H + .035, e - .02, e + .02, 'abh'); return;
  }
  if (R.garde === 7 || R.garde === 6) { peint(D.m, FER, C.fonte); if (niv === 1) { const n = pf ? 3 : 2; for (let i = 1; i <= n; i++) D.boite(R.u, R.u + R.w, R.y + H * i / n - .013, R.y + H * i / n + .013, e - .012, e + .012, 'abh'); } return; }
  if (niv === 1) grille(D, R.u + .005, R.u + R.w - .005, R.y + .02, H, e, R.garde, 1);
}
export { peint, FER, tirage };
