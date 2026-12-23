// Façades d'église que les données ont prises pour des logements, dessinées en attendant leur vrai modèle (équipe MONUMENTS).
// Saint-Polycarpe : relevée sur le panorama de rue d'avril 2023 (Métropole de Lyon, Licence Ouverte), redressé dans le plan du mur : ordre géant de pilastres cannelés jumelés, socle, portail à fronton courbe, horloge, corniche.
// Écarts voulus : perron de 5 marches au lieu de 8 et nu du mur avancé de 1,3 m (le bord du toit sert de plan de façade dans les données) ; sculptures laissées de côté.
import { C, DR, triangule } from './maille.js';
import { Dessin } from './dessin.js';
import { contour, tableau, peint, cintre } from './pieces.js';
const LISTE = {
  '69381AP67': { f: 0, L: 20.63, axe: 10.35, pil: [3.85, 6.15, 14.5, 16.85], l: 1.62, corps: [2.75, 17.95], sol: 16.2, socle: 18.5, base: 19.25, fut: 33.1, chap: 35.0, cordon: 27.25, egout: 40.25, faite: 44.5, te: [224, 204, 172], vraie: [216, 206, 192], avance: .92 },   // 25 rue René-Leynaud
};
/** avance : le socle, que l'on ne traverse pas. À la lecture d'un secteur : ni fenêtres de logement ni boutiques sur ces façades */
export function prepare(b) { const E = LISTE[b.id], f = E && b.f[E.f]; if (f && Math.abs(f.L - E.L) < .3) { f.att = b.co ? { ...E, te: E.vraie } : E; f.ou = []; f.li = []; f.rd = null; } return b; }
const AV = .30;                                                    // nu dessiné devant le rez-de-chaussée des boutiques, qui le couvriraient sinon
const rond = (r, n) => { const P = []; for (let i = 0; i < n; i++) P.push([Math.cos(i / n * Math.PI * 2) * r, Math.sin(i / n * Math.PI * 2) * r]); return P; };
export function eglise(D0, f, oc, niv) {
  const E = f.att, m = D0.m, q = D0.q, D = new Dessin(m, { ...q, ox: q.ox + q.nx * AV, oz: q.oz + q.nz * AV }), L = f.L, pres = niv === 1, loin = niv === 3, y0 = E.sol - 1, A = E.axe, [g, d] = E.corps, te = E.te, ombre = te.map((v) => v * .94);
  const pierre = (y, k = 1, c = C.pierre, t = te) => { m.couche = c; m.te = t; m.photo = 255; m.pw = 0; m.drap = DR.SALE; m.ao = oc(y) * k; }, B = (a, b, c, e, z, s, F = 'agd') => D.boite(a, b, c, e, z, s, F);
  const porte = { u: A - 1.3, w: 2.6, y: E.sol + .85, h: 6.1, a: 0, tab: .20 }, haut = { u: A - .95, w: 1.9, y: 29.7, h: 3.9, a: 0, tab: .38 }, O = [porte, haut];
  // nu du mur percé, retours aux deux bouts, tympan du fronton
  pierre(24, 1, C.pierre_grise_assise, ombre); const T = triangule([[0, y0], [L, y0], [L, E.egout], [0, E.egout]], O.map((R) => contour(R, 2))); D.plaque(T.pts, T.tri, 0, 0, 1, 1, 0); B(0, L, y0, E.egout, -.5, 0, 'gd');
  const F = triangule([[.1, E.egout], [L - .1, E.egout], [A, E.faite]]); m.ao = .8; D.plaque(F.pts, F.tri, 0, 0, 1, 1, .1); for (const R of O) { pierre(R.y, .9); tableau(D, R, 2); }
  // socle à ressauts sous les pilastres jumelés, mouluré : tore, filet, cavet
  const MO = [[0, 0], [.10, .02], [.15, .09], [.15, .17], [.10, .24], [.06, .27], [.08, .34], [.08, .40], [.03, .50], [0, .56]], bloc = (a, b, e, y1 = E.socle) => {
    pierre(E.sol, 1, C.pierre_grise_assise); B(a, b, y0, y1, 0, e); pierre(y1, .97); const M = MO.map(([z, y]) => [z, y * (E.base - y1) / .56]), d = new Dessin(m, { ...D.q, ox: D.q.ox + D.q.nx * e, oz: D.q.oz + D.q.nz * e });       // la moulure tourne aux ressauts
    d.profil(M, a, b, y1, 1, 1, false, false); d.flanc(a, -e, 0, false).profil(M, 0, e, y1, 0, 1, false, false); d.flanc(b, -e, 0, true).profil(M, 0, e, y1, 1, 0, false, false); D.boite(a, b, E.base - .01, E.base, 0, e, 'h');
  };
  bloc(0, g - .5, .16); bloc(d + .5, L, .16); for (const [a, b] of [[g - .15, porte.u - 1.35], [porte.u + porte.w + 1.35, d + .15]]) { bloc(a, b, .34); } for (const u of E.pil) bloc(u - 1.05, u + 1.05, .62);
  // pilastres : fût, cannelures, chapiteau composite (corbeille, feuilles, volutes, tailloir)
  for (const u of E.pil) {
    const h = E.l / 2, e = .40; pierre(24); B(u - h, u + h, E.base, E.fut, 0, e); const n = 7, p = (E.l - .10) / n; m.ao = oc(24) * .80; B(u - h + .05, u + h - .05, E.base + .22, E.fut - .16, e, e + .004, 'a'); m.ao = oc(24); for (let i = 0; i <= n; i++) { const c = u - h + .05 + p * i, l = i === 0 || i === n ? .05 : .04; B(c - l, c + l, E.base + .22, E.fut - .16, e, e + .055, loin ? 'a' : 'agd'); }
    pierre(E.fut, .92); B(u - h - .05, u + h + .05, E.fut, E.fut + .12, 0, e + .07, 'agdbh'); const H = E.chap - E.fut; B(u - h, u + h, E.fut + .12, E.chap - .22, 0, e + .03); B(u - h - .24, u + h + .24, E.chap - .22, E.chap, 0, e + .30, 'agdb');
    if (!loin) {
      const N = pres ? 4 : 3, w = E.l / N; for (const [k, b0, hh, s] of [[0, .12, H * .34, .13], [1, .12 + H * .22, H * .36, .20]]) for (let i = 0; i < N - k; i++) { const c = u - h + w * (i + .5 + k * .5); D.profil([[e, 0], [e + s * .35, hh * .3], [e + s * .55, hh * .8], [e + s, hh * .95], [e + s * .8, hh], [e, hh * .9]], c - w * .42, c + w * .42, E.fut + b0); }
      const r = .30, P = rond(r, pres ? 14 : 8), V = triangule(P); for (const s of [-1, 1]) { const cu = u + s * (h + .02), cy = E.chap - .55; m.ao = oc(34) * .9; D.plaque(V.pts, V.tri, cu, cy, 1, 1, e + .26); D.suivi(P.map(([a, b]) => [cu + a, cy + b]).reverse(), [[0, e + .26], [0, e - .1]], true); m.ao = oc(34) * .5; D.plaque(V.pts, V.tri, cu, cy, .62, .62, e + .264); m.ao = oc(34) * .9; D.plaque(V.pts, V.tri, cu, cy, .34, .34, e + .268); }
    }
  }
  // cordon mouluré aux deux tiers : il couronne les ailes et passe derrière les pilastres ; panneau des ailes
  const CO = [[0, 0], [.05, 0], [.05, .24], [.09, .27], [.09, .52], [.16, .58], [.34, .70], [.36, .84], [.42, .96], [0, 1.02]], hp = E.l / 2, X = [0, ...E.pil.flatMap((u) => [u - hp, u + hp]), L]; pierre(E.cordon, .95); for (let i = 0; i < X.length; i += 2) if (i !== 4) D.profil(CO, X[i], X[i + 1], E.cordon, 0, 0); D.profil(CO, X[4], A - 1.75, E.cordon, 0, 0); D.profil(CO, A + 1.75, X[5], E.cordon, 0, 0);
  const cadre = (a, b, c, z, l, e) => D.suivi([[a, c], [a, z], [b, z], [b, c]], [[0, 0], [0, e], [l, e], [l, 0]], true); pierre(24); for (const [a, b] of [[.42, g - .72], [d + .72, L - .42]]) cadre(a, b, E.base + .5, E.cordon - .6, .07, .05);
  // portail : chambranle, consoles, fronton courbe ; au-dessus, table et baie de l'horloge
  const u0 = porte.u, u1 = porte.u + porte.w, yh = porte.y + porte.h; pierre(20); D.suivi([[u0, porte.y], [u0, yh], [u1, yh], [u1, porte.y]], [[0, 0], [0, .14], [.18, .14], [.20, .20], [.42, .20], [.46, .28], [.60, .28], [.64, .16], [.64, 0]]);
  for (const c of [u0 - .86, u1 + .86]) { B(c - .20, c + .20, porte.y, yh - .5, 0, .14); D.profil([[0, -1.7], [.12, -1.66], [.20, -1.45], [.16, -1.2], [.22, -.75], [.52, -.35], [.60, -.12], [.60, 0], [0, 0]], c - .19, c + .19, yh + .82); }
  const yf = yh + .82, FR = [[0, 0], [.30, .03], [.36, .12], [.78, .20], [.80, .32], [.88, .40], [0, .44]]; pierre(24, .95); D.profil(FR, A - 2.55, A + 2.55, yf, 0, 0, true, true, .5);
  { const arc = [], n = pres ? 16 : 8, r = 4.05, cy = yf + .42 + 1.02 - r, a0 = Math.asin(2.5 / r); for (let i = 0; i <= n; i++) { const a = -a0 + 2 * a0 * i / n; arc.push([A + Math.sin(a) * r, cy + Math.cos(a) * r]); } const t = triangule([[A - 2.5, yf + .42], [A + 2.5, yf + .42], ...arc.slice().reverse()]); m.ao *= .8; D.plaque(t.pts, t.tri, 0, 0, 1, 1, .20); pierre(24); D.suivi(arc, [[-.02, .20], [0, .34], [.06, .38], [.10, .82], [.20, .86], [.30, .94], [.34, 0]]); }
  pierre(26); cadre(A - 1.35, A + 1.35, yf + 1.75, E.cordon + .72, .10, .10); B(A - 1.75, A + 1.75, E.cordon + .72, E.cordon + 1.02, 0, .42, 'agdbh');
  cadre(haut.u, haut.u + haut.w, haut.y, haut.y + haut.h, .34, .16); D.profil([[0, 0], [.16, .04], [.22, .16], [.44, .24], [.46, .36], [0, .40]], haut.u - .6, haut.u + haut.w + .6, haut.y + haut.h + .36, 0, 0); D.profil([[0, 0], [.18, .06], [.22, .16], [.52, .22], [.54, .36], [0, .38]], haut.u - .75, haut.u + haut.w + .75, haut.y - .55, 0, 0);
  // horloge : cadran d'émail, chiffres et aiguilles ; petite baie dessous
  { const cy = haut.y + 2.35, V = triangule(rond(.86, pres ? 28 : 14)), e = -.02; peint(m, [60, 60, 62], C.metal_peint); m.ao = .9; D.plaque(V.pts, V.tri, A, cy, 1.06, 1.06, e - .01); peint(m, [232, 232, 228], C.peinture); D.plaque(V.pts, V.tri, A, cy, 1, 1, e); peint(m, [42, 58, 84], C.metal_peint); if (!loin) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), p = (r, w) => [A + s * r + c * w, cy + c * r - s * w, e + .012]; D.quad(p(.60, -.035), p(.60, .035), p(.80, .035), p(.80, -.035)); D.quad(p(.60, .035), p(.60, -.035), p(.80, -.035), p(.80, .035)); }
    for (const [a, l, w] of [[4.05, .42, .035], [.9, .66, .025]]) { const c = Math.cos(a), s = Math.sin(a), p = (r, k) => [A + s * r + c * k, cy + c * r - s * k, e + .02]; D.quad(p(-.1, w), p(-.1, -w), p(l, -w), p(l, w)); D.quad(p(-.1, -w), p(-.1, w), p(l, w), p(l, -w)); }
    peint(m, [50, 58, 68], C.metal_peint); m.ao = .7; D.quad([haut.u, haut.y, -haut.tab], [haut.u + haut.w, haut.y, -haut.tab], [haut.u + haut.w, haut.y + haut.h, -haut.tab], [haut.u, haut.y + haut.h, -haut.tab]); peint(m, [52, 50, 48], C.fonte); for (let i = 1; i < 4; i++) B(haut.u + haut.w * i / 4 - .025, haut.u + haut.w * i / 4 + .025, haut.y, haut.y + 1.4, -haut.tab, -haut.tab + .06); }
  // entablement : architrave à trois bandes, frise, grande corniche à modillons ; rampants
  pierre(36, .92); const e1 = .42, AR = [[0, 0], [e1, 0], [e1, .34], [e1 + .05, .36], [e1 + .05, .74], [e1 + .10, .76], [e1 + .10, 1.10], [e1 + .20, 1.22], [e1 + .20, 1.32], [e1, 1.36], [e1, 2.75]], yc = E.chap + 2.75, r = E.egout - yc; D.profil([...AR, [0, 2.75]], g - .1, d + .1, E.chap, 0, 0);
  pierre(yc, .9); D.profil([[e1 - .42, 0], [e1, 0], [e1 + .10, .10 * r], [e1 + .14, .30 * r], [e1 + .98, .40 * r], [e1 + 1.0, .66 * r], [e1 + 1.12, .74 * r], [e1 + 1.26, .98 * r], [-.3, r]], 0, L, yc, 0, 0, true, true, .5);
  if (!loin) { const n = Math.round((d - g) / (pres ? .78 : 1.56)), p = (d - g + .2) / n; for (let i = 0; i < n; i++) { const c = g - .1 + (i + .5) * p; B(c - .16, c + .16, yc + .14 * r, yc + .40 * r, e1, e1 + .80, pres ? 'agdb' : 'ab'); } }
  pierre(E.egout); D.suivi([[-.7, E.egout - .22], [A, E.faite - .30], [L + .7, E.egout - .22]], [[0, .1], [0, .34], [.12, .42], [.16, 1.30], [.34, 1.34], [.40, 1.46], [.52, 1.56], [.56, -.4]]);
  // perron, vantaux sculptés de noyer, dessus-de-porte
  pierre(E.sol, .95); for (let i = 0; i < 5; i++) { const e = 1.32 - i * .22, w = 2.35 + (4 - i) * .24; B(A - w, A + w, y0, E.sol + .17 * (i + 1), 0, e, 'agdh'); } B(u0, u1, porte.y - .02, porte.y, -porte.tab, 0, 'h');
  const e = -porte.tab, yi = porte.y + 3.75, bois = (k) => { peint(m, [104, 62, 42].map((v) => v * k), C.bois_peint); m.ao = .62; }; bois(1); B(u0, u1, porte.y, yh, e, e + .02, 'a'); bois(1.1); B(u0, u1, yi - .12, yi + .14, e, e + .16, 'abh'); B(A - .06, A + .06, porte.y, yi, e, e + .09); if (!loin) for (const s of [0, 1]) for (const [a, b] of [[.05, .30], [.35, .80], [.84, .95]]) { const x0 = u0 + s * porte.w / 2 + .17, x1 = u0 + (s + 1) * porte.w / 2 - .17, h = yi - porte.y; D.suivi([[x1, porte.y + h * a], [x1, porte.y + h * b], [x0, porte.y + h * b], [x0, porte.y + h * a]], [[0, e + .02], [.03, e + .075], [.08, e + .075], [.11, e + .035]], true); }
  if (!loin) { bois(.95); cadre(u0 + .3, u1 - .3, yi + .4, yh - .3, .10, e + .10); const V = triangule(rond(1, 16)); D.plaque(V.pts, V.tri, A, (yi + yh) / 2 + .05, .72, .56, e + .09); bois(1.15); D.plaque(V.pts, V.tri, A, (yi + yh) / 2 + .05, .52, .38, e + .13); }
}
