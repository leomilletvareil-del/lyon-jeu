// Palier proche (dans l'ouvrier) : un immeuble en volume. niv 1 = de près, 2 = à moyenne distance, 3 = appareil modeste.
import { Maille, C, DR, triangule, plan, affine, graine, tirage, aire2, dedans, croise } from './maille.js';
import { Dessin } from './dessin.js';
import { repere, bornes, photoMur, oclMur, pieds, allonge, retours, COUCHE_TOIT } from './lointain.js';
import { style, coucheMur, coucheBas, reglagesOuverture, codeFenetre, aleaFenetre } from './styles.js';
import { contour, tableau, croisee, vitre, volets, encadrement, gardeCorps, grille, pierreDe, peint, FER, coulures, trainee, libre } from './pieces.js';
import { souches, habilleToits } from './toits.js';
import { releves } from './releves.js';
import { habite } from './decor.js';
import { coupe, tranches, modeRideau, phRideau, relief, balcon, terrasse } from './modernes.js';
import { eglise } from './eglise.js';
/** onglets : façades sur rue voisines qui partagent une arête */
export function onglets(b, f) {
  const o = [0, 0], fin = (g) => [[g.o[0], g.o[1]], [g.o[0] + g.d[0] * g.L, g.o[1] + g.d[1] * g.L]], A = fin(f);
  for (const g of b.f) { if (g === f || g.c === 2 || g.L < .8) continue; const B = fin(g); const s = f.d[0] * g.d[1] - f.d[1] * g.d[0], c = f.d[0] * g.d[0] + f.d[1] * g.d[1], a = Math.atan2(s, c);
    if (Math.abs((g._b || bornes(g.p)).v1 - (f._b || bornes(f.p)).v1) > 2.5) continue;
    if (Math.hypot(A[1][0] - B[0][0], A[1][1] - B[0][1]) < .25) o[1] = [a, g]; if (Math.hypot(A[0][0] - B[1][0], A[0][1] - B[1][1]) < .25) o[0] = [a, g]; }
  // le long de u la rue est du côté n : un angle saillant tourne vers -n, donc a > 0 dans ce repère (z vers le sud)
  return o.map((v, i) => (v ? { m: Math.max(-1.5, Math.min(1.5, (i ? -1 : 1) * Math.tan(v[0] / 2))), g: v[1], a: v[0] } : { m: 0, g: null, a: 0 }));
}
const CORNICHE = {
  corniche: [[0, 0], [.10, .02], [.14, .10], [.16, .14], [.30, .24], [.46, .34], [.62, .40], [.86, .44], [.90, .50], [.90, .72], [.96, .78], [1, .92], [1, 1], [0, 1]],
  modillons: [[0, 0], [.12, .03], [.14, .10], [.18, .12], [.18, .52], [.86, .54], [.90, .60], [.90, .78], [.96, .84], [1, .95], [1, 1], [0, 1]],
  plate: [[0, 0], [1, 0], [1, 1], [0, 1]], simple: [[0, 0], [.4, .3], [1, .7], [1, 1], [0, 1]],
};
/** au-delà (m), une façade ou une fenêtre d'un immeuble proche passe au détail moyen, puis à l'essentiel ; vue de dos depuis plus de DOS m, elle est à l'essentiel */
const PRES = 46, LOIN = 130, DOS = 12;
/** place de l'œil devant une façade : d = distance au rectangle, n = distance au plan (négative derrière le mur), u = position le long du mur */
function ecart(f, o, u0, u1, y0, y1) { const x = o[0] - f.o[0], z = o[2] - f.o[1], u = x * f.d[0] + z * f.d[1], n = z * f.d[0] - x * f.d[1]; return { u, n, d: Math.hypot(Math.max(u0 - u, 0, u - u1), Math.max(y0 - o[1], 0, o[1] - y1) * .8, n) }; }
export function niveauDe(f, niv, o) { if (!o || niv > 3) return niv; if (niv === 3) { const b = f._b || (f._b = bornes(f.p)), e = ecart(f, o, 0, f.L, b.v0, b.v1); return e.n < -DOS || e.d > 62 ? 4 : 3; }                // téléphone : le relief (3) seulement là où l'on peut le voir ; 4 = murs, vitres et volets
  const b = f._b || (f._b = bornes(f.p)), e = ecart(f, o, 0, f.L, b.v0, b.v1); if (e.n < -DOS) return 3; return niv === 1 && e.d <= PRES ? 1 : e.d <= LOIN ? 2 : 3; }
/** niveaux de toutes les façades pour cette place de l'œil : tant que cette signature ne change pas, inutile de remonter l'immeuble */
export function signature(b, niv, o) { let s = ''; for (const f of b.f) { if (!f.p || f.p.length < 3) continue; const k = niveauDe(f, niv, o); s += k; if (k === 1 && f.L > 50) s += '(' + Math.round(ecart(f, o, 0, f.L, 0, 0).u / 18) + ')'; } return s + (o && o[1] > (b.y0 || 0) + (b.h || 0) ? '^' : ''); }
export function immeuble(b, idx, niv, opt) {
  const VI = [], m = new Maille(niv === 1 ? 1 << 16 : 1 << 14), V = new Maille(1024), g = graine(b.id), st = style(b), cote = opt.cote, pierre = pierreDe(b.te);
  b.gs = g; m.bat = idx; m.pal = niv === 1 ? 1 : 2; m.alea = g & 16383; V.bat = idx;
  for (const f of b.f) { f._x = f._x || [0, 0]; if (f.p && f.p.length > 2) f._b = bornes(f.p); }
  // détail choisi façade par façade, puis fenêtre par fenêtre, selon la place de l'œil : un îlot de 900 fenêtres ne coûte que ce qu'on en voit de près
  const oeil = opt.oeil || null, recul = (f, u0, u1, y0, y1) => (oeil ? ecart(f, oeil, u0, u1, y0, y1).d : 0);
  const facade = (f, kf, niv) => {
    const n1 = niv === 1, q = repere(f), bo = f._b, oc = oclMur(f, bo), rue = f.c === 0, H = bo.v1 - bo.v0;
    const lay = rue && f.px && opt.px[f.px[0]] !== undefined ? opt.px[f.px[0]] : f.lo ? opt.lo[f.lo[0]] ?? 255 : 255, ph = lay === 255 ? null : photoMur(f, rue && f.px && opt.px[f.px[0]] !== undefined ? f.px : f.lo, cote);
    const flou = f.q !== undefined && f.q < .45 && !f.syn ? DR.FLOU : 0, cm = coucheMur(b, f, g), D = new Dessin(m, q, ph); D.du = (g % 97) * .13;
    const mur = (c = cm, k = 1) => { m.couche = c; m.te = b.te; m.photo = lay; m.pw = ph ? k : 0; m.drap = DR.SALE | flou; }, taille = () => { m.couche = C.pierre; m.te = pierre; m.photo = lay; m.pw = ph ? .7 : 0; m.drap = DR.SALE | flou; };
    const pan = (p, trous) => { const { pts, tri } = triangule(p, trous), i0 = m.n; for (const [u, y] of pts) { m.ao = oc(y); D.p(allonge(f, u), y, 0, 0, 0, 1, u + D.du, y); } for (let i = 0; i < tri.length; i += 3) m.t(i0 + tri[i], i0 + tri[i + 1], i0 + tri[i + 2]); };
    let cp = f.p; if (aire2(cp) < 0) cp = cp.slice().reverse();
    // muret sous le sol
    mur(); for (const [A, B] of pieds(f)) { const s = f.s, L = f.L || 1, ya = Math.min(A[1], s[0] + (s[1] - s[0]) * A[0] / L) - 2.5, yb = Math.min(B[1], s[0] + (s[1] - s[0]) * B[0] / L) - 2.5; m.ao = oc(A[1]); const ua = allonge(f, A[0]), ub = allonge(f, B[0]); D.quad([ua, ya, 0], [ub, yb, 0], [ub, B[1], 0], [ua, A[1], 0]); }
    if (f._x[2]) { mur(); m.photo = 255; m.pw = 0; m.ao = .9; retours(new Dessin(m, q), f); }
    if (f.att) { eglise(D, f, oc, niv); m.photo = 255; m.pw = 0; m.ao = 1; return; }                 // église sans modèle : façade d'attente
    if (f.mp) { mur(); m.drap = 0; pan(cp, []); return; }                                          // fresque : rien par-dessus
    const rd = rue && f.rd && !(opt.boutiques && !b.gen && f.s && f.rd.y - Math.max(f.s[0], f.s[1]) < .3) ? f.rd : null, yr = rd ? rd.y : -1e9,   // terrain plus haut que le rez-de-chaussée (pentes, rochers) : les boutiques n'y dessinent rien, le mur va jusqu'en bas
      haut = rd ? coupe(cp, yr, true) : cp;
    // ouvertures retenues : entières dans le contour et sans chevauchement
    const re = reglagesOuverture(b, f, g), O = []; let n = 0;
    for (const o of f.ou) { const R = re(o, n++); R.n = n - 1; if (R.w < .25 || R.h < .3) continue; R.u = Math.max(.06, R.u); if (R.u + R.w > f.L - .06) R.w = f.L - .06 - R.u; if (R.w < .25) continue; R.log2 = g >>> 5; R.f = R.a > .04 ? R.a * R.w / 2 : 0; if (R.w > 2.3 && (R.volet === 2 || R.volet === 3)) R.volet = 0; R.battant = (g >>> 8) % 3 === 0;
      if (rd && R.y < yr + .06) { const d = yr + .06 - R.y; R.y += d; R.h -= d; if (R.h < .4) continue; } const e = .03;
      if (!dedans(haut, R.u + R.w / 2, R.y + R.h / 2) || croise(haut, R.u - e, R.y - e, R.u + R.w + e, R.y + R.h + e)) continue; if (O.some((p) => p.u < R.u + R.w + e && p.u + p.w > R.u - e && p.y < R.y + R.h + e && p.y + p.h > R.y - e)) continue; O.push(R); }
    if (R0(O)) for (const R of O) { let l = 9; for (const p of O) if (p !== R && Math.abs(p.y - R.y) < 1) l = Math.min(l, p.u > R.u ? p.u - R.u - R.w : R.u - p.u - p.w); if (l < 1.36) R.battant = false; l = Math.min(l * .42, .30); R.larg = Math.min(R.larg, Math.max(.05, l)); }
    const plate = !f.mr && (niv === 4 || (niv === 3 && !(opt.leger && rue)));                         // façade lointaine ou vue de dos : fenêtres dessinées par le shader sur un mur plein, comme au lointain (2 triangles au lieu de 16)
    const nc = n1 ? 12 : 6, det = rue ? niv : Math.max(2, niv); if (!rue) for (const R of O) { R.enc = 0; R.tab = .16; R.garde = R.garde && 7; }
    mur(); if (f.mr) for (const [p, y0] of tranches(haut, f.mr)) { if (y0 === null) { mur(); pan(p, []); continue; }
      modeRideau(m, f.mr); m.te = b.te; const { pts, tri } = triangule(p), i0 = m.n, sauve = D.ph; D.ph = phRideau(f.mr); for (const [u, y] of pts) { m.ao = oc(y); D.p(allonge(f, u), y, 0, 0, 0, 1, u, y - y0); } D.ph = sauve; for (let i = 0; i < tri.length; i += 3) m.t(i0 + tri[i], i0 + tri[i + 1], i0 + tri[i + 2]); }
    else if (haut.length > 2) pan(haut, plate ? [] : O.map((R) => contour(R, nc)));
    if (f.mr && niv < 3) relief(D, f, f.mr, det, b);
    // filants
    const on = rue ? onglets(b, f) : [{ m: 0 }, { m: 0 }], ferme0 = !on[0].g, ferme1 = !on[1].g; const li = f.li || []; const plat = haut.filter((p) => p[1] > bo.v1 - .12), larg = plat.length > 1 ? Math.max(...plat.map((p) => p[0])) - Math.min(...plat.map((p) => p[0])) : 0;
    const filant = larg > f.L * .8;
    const bal = [];
    const tel = !!opt.leger && rue && niv === 3 && opt.relief !== false;                              // téléphone : filants, encadrements, appuis et volets en relief, ombres de contact peintes
    // ombre de contact : le mur lui-même, assombri juste sous ce qui dépasse (deux triangles ; sur téléphone les petites ombres portées n'existent pas)
    const jupe = (u0, u1, y, h, a, k = 1) => { h = libre(O, u0, u1, y, h); if (h < .10) return; mur(); const e = m.fin; m.fin = true; m.ao = oc(y - h * .5); D.quad([u0 + h * .12, y - h, .004], [u1 - h * .12, y - h, .004], [u1, y, .004], [u0, y, .004], [k, k, a, a]); m.fin = e; };
    if (((rue || b.gen) && niv < 3) || tel) for (const [type, y, ug, ud, sa, hh, genre] of li) {
      if (tel && type === 'soubassement' && rd) continue;
      const u0 = ug < .12 ? -f._x[0] : ug, u1 = ud > f.L - .12 ? f.L + f._x[1] : ud; if (tel && type !== 'soubassement' && u1 - u0 > .3) jupe(u0, u1, type === 'balcon' ? y - Math.max(0, hh - .16) : y, type === 'balcon' ? .95 : type === 'corniche' ? .80 : .24, type === 'bandeau' ? .62 : .42);
      const a = u0 < .12 && on[0].g ? on[0].m : 0, z = u1 > f.L - .12 && on[1].g ? on[1].m : 0, c0 = !a, c1 = !z; m.ao = oc(y); taille();
      if (opt.sale && niv < 3 && !f.mr && (type === 'corniche' || type === 'bandeau') && u1 - u0 > 1.2) { m.te = b.te; const a2 = m.ao; m.ao = 1; for (let u = u0, k = 0; u < u1 - .2; k++) { const l = Math.min(u1 - u, 2.1 + 1.3 * ((g >>> (k % 11)) & 3) / 3); const h = libre(O, u - .3, u + l + .3, y, (type === 'corniche' ? .8 : .45) + .5 * ((g >>> (k % 13 + 3)) & 3) / 3); if (h > .16) trainee(D, u - .3, l + .6, y + .01, h); u += l; } m.ao = a2; taille(); }
      if (type === 'corniche' && hh > .05) {
        const k = n1 ? (st.cor === 'genoise' ? 'corniche' : st.cor) : st.cor === 'plate' ? 'plate' : 'simple', P = (CORNICHE[k] || CORNICHE.corniche).map(([e, d]) => [e * sa, d * hh]); if (st.cor === 'genoise' && !filant) continue; D.profil(P, u0, u1, y, a, z, c0, c1, .55);
        if (st.cor === 'modillons' && !tel) { const nb = Math.max(2, Math.round((u1 - u0) / .52)), pas = (u1 - u0) / nb; for (let i = 0; i < nb; i++) { const c = u0 + (i + .5) * pas; if (n1) D.profil([[.18 * sa, .16 * hh], [.30 * sa, .16 * hh], [.40 * sa, .24 * hh], [.74 * sa, .34 * hh], [.78 * sa, .52 * hh], [.18 * sa, .52 * hh]], c - .065, c + .065, y); else D.boite(c - .065, c + .065, y + .2 * hh, y + .52 * hh, .18 * sa, .7 * sa, 'agdb'); } }
        if (n1 && b.st === 'haussmann') D.profil([[0, 0], [.03, .01], [.04, .05], [0, .07]], u0, u1, y - .34, a, z, c0, c1);
      } else if (type === 'bandeau') D.profil(n1 ? [[0, 0], [sa * .45, .1 * hh], [sa * .6, .38 * hh], [sa, .5 * hh], [sa, .82 * hh], [sa * .75, hh], [0, hh * 1.04]] : [[0, 0], [sa, .4 * hh], [sa, hh], [0, hh]], u0, u1, y, a, z, c0, c1, .6);
      else if (type === 'soubassement' && !rd) D.profil([[0, 0], [sa, 0], [sa, hh * .94], [0, hh]], u0, u1, y, a, z, c0, c1);
      else if (type === 'balcon') bal.push([y, u0, u1, sa, hh, a, z, genre || (b.an > 1945 ? ['barreaux', 'plein', 'verre', 'barreaux'][(g >>> 7) % (b.an > 1990 ? 4 : 2)] : null)]);
    }
    for (const B of bal) {
      const [y, u0, u1, sa, hh, a, z] = B, db = det === 1 && recul(f, u0, u1, y, y + 1) > PRES ? 2 : det; if (B[7]) { balcon(D, b, B, db, oc); for (const R of O) if (R.y > y - .4 && R.y < y + .7 && R.u > u0 - .2 && R.u + R.w < u1 + .2) { R.garde = 0; R.balconFil = true; } continue; }
      m.ao = oc(y); taille(); const y0 = y - Math.max(0, hh - .16), h2 = Math.min(hh, .18), M = [a, z];
      const P = n1 ? [[0, 0], [sa - .10, 0], [sa - .08, h2 * .3], [sa - .03, h2 * .42], [sa, h2 * .5], [sa, h2 * .9], [sa - .02, h2], [0, h2]] : [[0, 0], [sa, 0], [sa, h2], [0, h2]]; D.profil(P, u0, u1, y - h2 + .12, a, z, !a, !z, .5);
      const pos = []; for (const R of O) if (Math.abs(R.y - y) < 1.2) pos.push(R.u - .26, R.u + R.w + .26); const pc = [...new Set(pos.concat([u0 + .14, u1 - .14]).filter((u) => u > u0 + .1 && u < u1 - .1).map((u) => Math.round(u * 4) / 4))].sort((p, r) => p - r).filter((u, i, L) => !i || u - L[i - 1] > .75), yb = y - h2 + .12;
      if (b.an < 1945 && !tel) for (const c of pc) { if (n1) D.profil([[0, -.62], [.05, -.60], [.07, -.50], [.05, -.40], [.10, -.28], [sa * .45, -.17], [sa * .68, -.15], [sa * .76, -.09], [sa * .72, 0], [0, 0]], c - .08, c + .08, yb); else D.profil([[0, -.5], [sa * .7, -.12], [sa * .7, 0], [0, 0]], c - .08, c + .08, yb); }
      const e1 = sa - .06, yg = y + .12, k = b.an > 1945 ? (g % 3 === 0 ? 6 : 1) : (st.garde.length ? st.garde[(g >>> 9) % st.garde.length] : 1), kk = k === 7 || !k ? 1 : k; m.drap = 0;
      grille(D, u0 + .04 - (a ? a * e1 + .04 : 0), u1 - .04 + (z ? z * e1 + .04 : 0), yg, .98, e1, kk, db); if (!a) grille(D.flanc(u0 + .04, 0, e1, false), 0, e1, yg, .98, 0, kk, db); if (!z) grille(D.flanc(u1 - .04, 0, e1, true), 0, e1, yg, .98, 0, kk, db);
      for (const R of O) if (R.y > y - .4 && R.y < y + .7 && R.u > u0 - .2 && R.u + R.w < u1 + .2) { R.garde = 0; R.balconFil = true; }
    }
    // ouvertures
    if (plate) { m.fin = true; m.drap = DR.FENETRE | DR.PROCEDURAL; for (const R of O) { [m.couche, m.photo] = codeFenetre(R); m.te = R.cadre; m.pw = R.vf; m.ao = oc(R.y) * .9; m.alea = aleaFenetre(R, R.n); const j = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, c]) => m.s(q.ox + q.dx * (R.u + a * R.w), R.y + c * R.h, q.oz + q.dz * (R.u + a * R.w), q.nx, 0, q.nz, a * R.w, c * R.h, R.w / 16, R.h / 16)); m.t(j[0], j[1], j[2]); m.t(j[0], j[2], j[3]); } m.alea = g & 16383; m.fin = false; m.drap = 0; m.photo = 255; m.pw = 0; }
    else for (const R of O) {
      m.ao = oc(R.y); mur(); m.pw *= .8; m.drap = flou; tableau(D, R, nc); const code = codeFenetre(R), h16 = Math.max(0, (R.y - (f.s ? f.s[0] : 0)));
      const dr = det === 1 && recul(f, R.u, R.u + R.w, R.y, R.y + R.h) > PRES ? 2 : det;
      if (dr === 1) { croisee(D, R); m.ao = oc(R.y); if (R.volet) volets(D, R, 1); m.ao = oc(R.y); gardeCorps(D, R, 1); } else if ((niv < 3 || (opt.leger && rue)) && R.volet) {
        if (tel && R.volet === 1 && R.battant && R.vf < .6) { const l = Math.min(R.w / 2, .62), y1 = R.y + R.h - R.f; mur(); m.fin = true; m.ao = oc(R.y) * .46; for (const a of [R.u - l - .03, R.u + R.w + .03]) D.quad([a - .05, R.y - .05, .003], [a + l + .05, R.y - .05, .003], [a + l + .05, y1, .003], [a - .05, y1, .003]); m.fin = false; m.ao = oc(R.y); }   // ombre des volets rabattus sur le mur
        volets(D, R, tel ? 3 : 2); }
      VI.push(kf, R.n, V.n); vitre(V, D, R, code, h16, dr !== 1); m.ao = oc(R.y); if (rue && niv < 3) { encadrement(D, R, dr, taille); if (opt.sale && !R.balconFil && !f.mr) { m.te = b.te; m.ao = 1; coulures(D, R, O); } }
      else if (tel) { encadrement(D, R, 3, taille); if (!R.balconFil) jupe(R.u - .09, R.u + R.w + .09, R.y - .08, .36, .50); }
    }
    if (niv < 3 && f.c < 2) habite(D, b, f, O, bal, g, det, opt.noel && rue, oc);
    // chaînes d'angle
    if (rue && (niv < 3 || tel) && b.an < 1920 && b.st !== 'canut' && (g >>> 11) % 3 !== 2) for (const s of [0, 1]) { const w = on[s]; if (!(w.g && w.g.c === 0 && w.m > .3)) continue; const y0 = rd ? yr + .1 : bo.v0, y1 = bo.v1 - .7; let i = 0; for (let y = y0; y + .3 < y1; y += .36, i++) { const l = (i + s) % 2 ? .62 : .38; taille(); m.ao = oc(y); if (tel) { m.fin = true; if (s) D.quad([f.L - l, y + .01, .012], [f.L + .012, y + .01, .012], [f.L + .012, y + .35, .012], [f.L - l, y + .35, .012], [.8, .8, 1, 1]); else D.quad([-.012, y + .01, .012], [l, y + .01, .012], [l, y + .35, .012], [-.012, y + .35, .012], [.8, .8, 1, 1]); m.fin = false; } else if (s) D.profil([[0, 0], [.035, .015], [.035, .325], [0, .34]], f.L - l, f.L + f._x[1], y, 0, w.m, true, false); else D.profil([[0, 0], [.035, .015], [.035, .325], [0, .34]], -f._x[0], l, y, w.m, 0, false, true); } }
    // descente d'eau pluviale
    if (rue && (niv < 3 || tel) && f.L > 5 && filant && !b.mo) { const u = ferme0 && (g >>> 4) % 2 ? .16 : ferme1 ? f.L - .16 : ferme0 ? .16 : -1; if (u > 0 && !O.some((R) => R.u < u + .12 && R.u + R.w > u - .12) && !bal.some((q) => q[1] < u + .1 && q[2] > u - .1)) { const bas = Math.max(f.s ? Math.min(...f.s) : bo.v0, bo.v0), e = .11, k = n1 ? 8 : 4; if (opt.sale && b.an < 1975) { const r = tirage(g ^ 0x51), H = bo.v1 - bas; m.te = b.te; m.ao = 1; trainee(D, u - .24, .48, bo.v1 - .5, Math.min(H * .35, 1.8 + 3 * r())); if (H > 9) trainee(D, u - .20, .40, Math.max(rd ? yr : bas, bas) + 2.6 + 3 * r(), 2.2); }          // le long d'une descente l'enduit est un peu sali
      peint(m, b.an > 1950 ? [176, 176, 170] : [132, 136, 134], C.zinc); m.ao = .85; D.tuyau(u, bas + (rd ? 1.7 : 0), bo.v1 - .35, e, .05, k); if (rd) { peint(m, [58, 62, 60], C.fonte); D.tuyau(u, bas, bas + 1.75, e, .058, k); } if (n1) for (let y = bas + 2.2; y < bo.v1 - .5; y += 1.9) { peint(m, [120, 122, 120], C.zinc); D.boite(u - .062, u + .062, y, y + .035, 0, e + .062, 'agdbh'); } } }
    // câble discret au-dessus du rez-de-chaussée
    if (n1 && rd && b.an < 1960 && g % 3) { peint(m, [62, 60, 58], C.metal_peint); m.ao = .8; const y = yr + .34, k = Math.max(1, Math.round(f.L / 2.4)); for (let i = 0; i < k; i++) { const a = f.L * i / k, z = f.L * (i + 1) / k; if (O.some((R) => R.y < y && R.u < z && R.u + R.w > a)) continue; D.quad([a, y - .01, .10], [z, y - .012, .10], [z, y + .008, .10], [a, y + .01, .10]); D.quad([a, y + .01, .10], [z, y + .008, .10], [z, y + .008, .08], [a, y + .01, .08]); } }
    // rez-de-chaussée
    if (rd) rez(D, V, b, f, cp, yr, niv, { mur, taille, oc, g, opt, pan, n1 });
  };
  for (let kf = 0; kf < b.f.length; kf++) {
    const f = b.f[kf]; if (f.p && f.p.length > 2) facade(f, kf, niveauDe(f, niv, oeil));
  }
  // toits
  m.ao = 1; const plans = []; plans.vit = niv < 3 ? V : null;
  for (const t of b.t) {
    if (t.p.length < 3) continue; const pl = plan(t.p); if (!pl || pl.aire < .15) continue; m.couche = COUCHE_TOIT[t.m] ?? C.tuile_canal; m.te = b.tt; m.drap = DR.TOIT;
    const e2 = t.p.map(pl.en); let ph = null; if (t.lo && t.lo[1].length === t.p.length) { const A = affine(e2, t.lo[1]); if (A) ph = (x, y) => { const h = A(x, y); return [h[0] / cote, h[1] / cote]; }; } m.photo = ph ? opt.lo[t.lo[0]] ?? 255 : 255; m.pw = ph ? 1 : 0;
    const { pts, tri } = triangule(e2, (t.tr || []).map((q) => q.map(pl.en))), src = [...t.p, ...(t.tr || []).filter((q) => q.length > 2).flat()], i0 = m.n;
    pts.forEach((q, i) => { const p = src[i], h = ph ? ph(q[0], q[1]) : [0, 0]; m.s(p[0], p[1], p[2], pl.n[0], pl.n[1], pl.n[2], q[0], q[1], h[0], h[1]); }); for (let i = 0; i < tri.length; i += 3) m.t(i0 + tri[i], i0 + tri[i + 1], i0 + tri[i + 2]);
    plans.push({ t, pl, ph, lay: m.photo }); if (niv < 3 && b.gen) terrasse(m, b, t, pl, g, niv);
  }
  m.drap = 0; m.photo = 255; m.pw = 0;
  if (niv < 3) habilleToits(m, b, plans, g, niv, oeil); m.photo = 255; m.pw = 0; m.ao = 1; souches(m, b, plans, g, niv === 3 ? 0 : niv); releves(m, b, plans, g, niv === 3 ? 0 : niv);
  return { mur: m.emballe(), vitre: V.emballe(), tri: (m.k + m.j + V.k) / 3, vitres: new Uint32Array(VI) };
}
/** niche derrière une devanture : [profondeur, retrait des joues à gauche, à droite], la plus profonde (1,20 m au plus) qui reste dans l'immeuble */
export function niche(b, f) {
  const on = onglets(b, f), V = b.f.filter((g) => g !== f && g.c !== 2); let r = null;
  for (const P of [1.2, .8, .5, .3, .12]) { const [i0, i1] = on.map((q) => Math.min(f.L * .48, P * (q.g ? Math.max(.01, q.m) : 1))), n = Math.max(1, Math.ceil((f.L - i0 - i1) / 1.5)); r = [P, i0, i1]; let ok = true;
    for (let k = 0; k <= n && ok; k++) { const u = i0 + (f.L - i0 - i1) * k / n, x = f.o[0] + f.d[0] * u + f.d[1] * P, z = f.o[1] + f.d[1] * u - f.d[0] * P; for (const g of V) { const X = x - g.o[0], Z = z - g.o[1], v = X * g.d[0] + Z * g.d[1], w = Z * g.d[0] - X * g.d[1]; if (v > 0 && v < g.L && w > .005 && w < P + .05) { ok = false; break; } } } if (ok) break; }
  return r;
}
const R0 = (O) => O.length > 0;
/** rez-de-chaussée : laissé à l'équipe boutiques si elle est là ; sinon devantures simples mais crédibles */
function rez(D, V, b, f, cp, yr, niv, { mur, taille, oc, g, opt, pan, n1 }) {
  const m = D.m, s = f.s || [f._b.v0, f._b.v0], sol = (u) => s[0] + (s[1] - s[0]) * u / f.L, bas = coupe(cp, yr, false); if (bas.length < 3) return;
  if (opt.boutiques && !b.gen && !b.mo) {
    // la devanture est aux boutiques ; derrière elle, une niche de la couleur du mur, dans l'ombre : jamais de trou, et jamais rien qui traverse une façade voisine (c'était la bande noire à 1,20 m des angles)
    const y0 = Math.min(...s) - .5, [P, i0, i1] = niche(b, f), F = (a, b, ao) => { m.ao = ao; D.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], yr, b[1]], [a[0], yr, a[1]]); };
    mur(coucheBas(b, g)); m.pw = 0; F([i0, -P], [f.L - i1, -P], .20); F([0, 0], [i0, -P], .32); F([f.L - i1, -P], [f.L, 0], .32); m.ao = .20; D.quad([i0, yr, -P], [f.L - i1, yr, -P], [f.L, yr, 0], [0, yr, 0]);
    peint(m, [92, 89, 84], C.beton); m.ao = .45; D.quad([0, s[0] - .07, .07], [f.L, s[1] - .07, .07], [f.L - i1, s[1] - .07, -P], [i0, s[0] - .07, -P]); mur(coucheBas(b, g)); m.pw = 0;     // le sol de la niche : entre le trottoir et le bas d'une devanture on voyait le ciel (filet blanc ou bleu au pied des vitrines)
    const a = oc(yr) * .92; F([-Math.min(.3, f._x[0]), -.025], [.10, -.025], a); F([f.L - .10, -.025], [f.L + Math.min(.3, f._x[1]), -.025], a); return;   // les deux bouts, où les lots ne vont jamais
  }
  const r = tirage(g ^ 0x33), DEV = [[44, 58, 52], [58, 40, 36], [36, 44, 58], [66, 62, 56], [30, 30, 32], [96, 88, 74], [70, 26, 30], [112, 108, 98]], O = [];
  for (const l of f.rd.lots) {
    const u0 = Math.max(.15, l.u0), u1 = Math.min(f.L - .15, l.u1), w = u1 - u0, y = Math.max(sol(u0), sol(u1)) + .02, H = yr - y; if (w < .9 || H < 2) continue; let R = null; const c = (u0 + u1) / 2;
    if (l.t === 'boutique' && w > 1.6) R = { u: u0 + .22, w: w - .44, y, h: Math.min(H - .75, 3.1), k: 'b', a: 0 }; else if (l.t === 'porte') { const L = Math.min(1.35, w - .3); R = { u: c - L / 2, w: L, y, h: Math.min(H - .55, 2.9), k: 'p', a: g % 3 ? 0 : .9 }; }
    else if (l.t === 'cochere') { const L = Math.min(2.9, w - .3); R = { u: c - L / 2, w: L, y, h: Math.min(H - .4, 3.5), k: 'p', a: .9 }; } else if (l.t === 'garage') { const L = Math.min(2.7, w - .3); R = { u: c - L / 2, w: L, y, h: Math.min(H - .6, 2.3), k: 'g', a: 0 }; }
    else if (l.t === 'fenetre') { const L = Math.min(1.15, w - .4); R = { u: c - L / 2, w: L, y: y + 1.05, h: Math.min(H - 1.6, 1.8), k: 'f', a: 0 }; }
    if (!R || R.w < .5 || R.h < .5 || croise(bas, R.u - .02, R.y + .01, R.u + R.w + .02, R.y + R.h)) continue; if (R.k === 'f' || !croise(bas, R.u, R.y, R.u + R.w, R.y + R.h)) O.push({ ...R, l });
  }
  mur(coucheBas(b, g)); pan(bas, O.map((R) => contour(R, n1 ? 8 : 5)));
  for (const R of O) {
    R.tab = R.k === 'b' ? .32 : .30; m.ao = oc(R.y) * .9; mur(); m.pw *= .5; tableau(D, R, n1 ? 8 : 5); const col = R.l.te || DEV[(g ^ Math.imul(Math.round(R.u * 10), 2654435761)) >>> 7 & 7], e = -R.tab; const X = { ...R, f: 0, cadre: col, vf: 0, log: g ^ Math.round(R.u * 50), van: 1, cols: 1, rangs: 1, imposte: 0 };
    if (R.k === 'b') {
      const n = Math.max(1, Math.round(R.w / 1.5)), p = r() * n | 0, H = R.h; m.ao = .75; peint(m, col); for (let i = 0; i <= n; i++) { const u = R.u + (R.w - .07) * i / n; D.boite(u, u + .07, R.y, R.y + H, e, e + .10, 'agd', true); } D.boite(R.u, R.u + R.w, R.y + H - .10, R.y + H, e, e + .10, 'ab'); D.boite(R.u, R.u + R.w, R.y + H - .62, R.y + H - .56, e, e + .08, 'abh');
      for (let i = 0; i < n; i++) if (i !== p) { const a = R.u + (R.w - .07) * i / n + .07, z = R.u + (R.w - .07) * (i + 1) / n; D.boite(a, z, R.y, R.y + .45, e, e + .07, 'ah'); }
      peint(m, col); m.ao = .9; const y0 = R.y + R.h + .04, y1 = Math.min(yr - .12, y0 + .58); D.boite(R.u - .14, R.u + R.w + .14, y0, y1, 0, .09, 'agdbh'); D.profil([[0, 0], [.10, .02], [.16, .07], [.16, .10], [0, .11]], R.u - .16, R.u + R.w + .16, y1, 0, 0);
      V.pal = m.pal; vitre(V, D, X, [0, 0], 0, false); for (let i = V.n - 4; i < V.n; i++) V.M[i * 4 + 2] |= DR.RDC;
    } else if (R.k === 'f') { X.cadre = [205, 200, 188]; X.rangs = 3; X.van = 2; if (n1) croisee(D, X); vitre(V, D, X, codeFenetre({ ...X, volet: 0, garde: 0, rideau: 1 }), 1, !n1); m.ao = .7; if (niv < 3 && (b.an < 1950 || (R.l.u0 * 7 + g) % 3 < 1)) { peint(m, FER, C.fonte); const k = Math.round(R.w / .13); for (let i = 1; i < k; i++) D.boite(R.u + R.w * i / k - .009, R.u + R.w * i / k + .009, R.y, R.y + R.h, -.06, -.042, 'agd'); taille(); D.boite(R.u - .08, R.u + R.w + .08, R.y - .1, R.y, 0, .06, 'agdbh'); } }
    else if (R.k === 'p' && b.an > 1950) {                                                          // entrée d'immeuble récent : aluminium et verre, auvent
      const c = g % 3 ? [58, 61, 64] : [168, 172, 174]; peint(m, c, C.metal_peint); m.ao = .8; const n = R.w > 1.1 ? 2 : 1; for (let i = 0; i <= n; i++) { const u = R.u + (R.w - .07) * i / n; D.boite(u, u + .07, R.y, R.y + R.h, e, e + .07, 'agd', true); } for (const y of [R.y, R.y + R.h * .8, R.y + R.h - .07]) D.boite(R.u, R.u + R.w, y, y + .07, e, e + .07, 'abh'); if (niv < 3) { D.boite(R.u + R.w * .5 + .08, R.u + R.w * .5 + .11, R.y + .75, R.y + 1.35, e + .07, e + .12, 'agdbh'); D.boite(R.u - .5, R.u + R.w + .5, R.y + R.h + .06, R.y + R.h + .18, 0, 1.0, 'agdbh'); }
      vitre(V, D, X, [0, 0], 0, false); for (let i = V.n - 4; i < V.n; i++) V.M[i * 4 + 2] |= DR.RDC;
    }
    else { const porte = R.k === 'p'; peint(m, porte ? DEV[(g >>> 9) & 7] : [150, 150, 146], porte ? C.bois_peint : C.lames); m.ao = .6; const hp = porte ? R.h * .80 : R.h; D.quad([R.u, R.y, e], [R.u + R.w, R.y, e], [R.u + R.w, R.y + hp, e], [R.u, R.y + hp, e]);
      if (porte && niv < 3) { const n = R.w > 1.1 ? 2 : 1; for (let i = 0; i < n; i++) { const a = R.u + R.w * i / n, z = R.u + R.w * (i + 1) / n; for (const [c, d] of [[.08, .30], [.35, .62], [.67, .95]]) D.suivi([[z - .11, R.y + hp * c], [z - .11, R.y + hp * d], [a + .11, R.y + hp * d], [a + .11, R.y + hp * c]], [[0, e], [.02, e + .02], [.05, e + .02], [.06, e]], true); } D.boite(R.u, R.u + R.w, R.y + hp, R.y + hp + .08, e, e + .08, 'abh'); X.y = R.y + hp + .08; X.h = R.h - hp - .08; X.rangs = 1; X.van = 2; vitre(V, D, X, codeFenetre({ ...X, volet: 0, garde: 1, rideau: 0 }), 1, true); }
      if (niv < 3) { taille(); D.suivi([[R.u, R.y], ...contour(R, n1 ? 8 : 5).slice(2).reverse(), [R.u + R.w, R.y]], [[0, 0], [0, .04], [.20, .04], [.20, 0]]); } }
  }
}
