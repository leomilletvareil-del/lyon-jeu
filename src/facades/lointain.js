// Palier lointain (dans l'ouvrier) : un morceau de secteur (2 x 2 tuiles) fusionné = un seul appel. Murs et toits réels, fenêtres posées à fleur, avant-toits et souches simples.
// Les fenêtres sont rangées en fin d'index (`gros` = le reste) : au-delà de quelques centaines de mètres la photo suffit de jour, et les ombres s'en passent toujours.
import { Maille, C, DR, aire2, triangule, simplifie, plan, affine, graine, tirage } from './maille.js';
import { style, coucheMur, reglagesOuverture, codeFenetre, aleaFenetre } from './styles.js';
import { souches, traitsLoin, chassisLoin } from './toits.js';
import { releves } from './releves.js';
import { Solides } from './collisions.js';
import { Dessin } from './dessin.js';
import { tranches, modeRideau, phRideau, balconLoin, terrasse } from './modernes.js';
export const COUCHE_TOIT = { tuile_canal: C.tuile_canal, tuile_plate: C.tuile_plate, ardoise: C.ardoise, zinc: C.zinc, toit_bitume: C.toit_bitume };
/** repère d'une façade : point (u, y, e) -> monde, e = distance vers l'extérieur */
export const repere = (f) => ({ ox: f.o[0], oz: f.o[1], dx: f.d[0], dz: f.d[1], nx: -f.d[1], nz: f.d[0] });
export function bornes(p) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [u, y] of p) { if (u < a) a = u; if (u > b) b = u; if (y < c) c = y; if (y > d) d = y; } return { u0: a, u1: b, v0: c, v1: d }; }
/** (u, y) -> coordonnées 0..1 dans la page ; L = pages [largeur, hauteur rangée] */
export function photoMur(f, r, cote) { if (!r) return null; const b = f._b || (f._b = bornes(f.p)), [, x, y, w, h] = r, H = Math.max(.01, b.v1 - b.v0), L = Math.max(.01, f.L); return (u, v) => [(x + Math.min(Math.max(u / L, 0), 1) * (w - 1) + .5) / cote, (y + Math.min(Math.max((b.v1 - v) / H, 0), 1) * (h - 1) + .5) / cote]; }
/** occlusion de grande échelle : le bas d'une rue ou d'une cour voit moins de ciel */
export const oclMur = (f, b) => { const s = Math.max(...(f.s || [b.v0, b.v0])), bas = f.c === 0 ? .85 : f.c === 1 ? .72 : .85, H = f.c === 0 ? 17 : 14; return (y) => { const t = Math.min(1, Math.max(0, (y - s) / H)); return bas + (1 - bas) * t; }; };
/** arêtes basses d'un contour (sens direct : elles vont vers +u) proches du sol */
export function pieds(f) {
  const s = f.s || [0, 0], L = f.L || 1, sol = (u) => s[0] + (s[1] - s[0]) * u / L, o = []; let p = f.p, a = 0;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1];
  if (a < 0) p = p.slice().reverse();
  for (let i = 0; i < p.length; i++) { const A = p[i], B = p[(i + 1) % p.length]; if (B[0] - A[0] > .05 && A[1] - sol(A[0]) < 1.8 && B[1] - sol(B[0]) < 1.8) o.push([A, B]); }
  return o;
}
/** sans = identifiants des immeubles remplacés par un monument : on garde leurs collisions, on ne les dessine pas */
/** Les bouts des façades voisines ne tombent pas exactement au même point (jusqu'à 10 cm) : on prolonge chaque mur jusqu'à l'intersection. Pose f._x = [allongement à gauche, à droite, retours]. Les petits murs de retour (avant-corps, façades décalées de moins de 2 m) manquent dans les données : retours = [[bout 0 ou 1, x, z de l'autre bout, bas, haut]…] */
export function raccords(immeubles) {
  const facades = [], de = new Map(); for (const b of immeubles) for (const f of b.f) { facades.push(f); de.set(f, b); }
  const H = new Map(), cl = (x, z) => Math.round(x * 2) * 100003 + Math.round(z * 2), E = [];
  for (const f of facades) { f._x = [.006, .006]; if (!f.p || f.p.length < 3) continue; const b = f._b || (f._b = bornes(f.p)); for (const k of [0, 1]) { const e = { f, k, x: f.o[0] + f.d[0] * f.L * k, z: f.o[1] + f.d[1] * f.L * k, v0: b.v0, v1: b.v1 }; E.push(e); for (const i of [-.5, 0, .5]) for (const j of [-.5, 0, .5]) { const c = cl(e.x + i, e.z + j); let l = H.get(c); if (!l) H.set(c, l = []); l.push(e); } } }
  const seuls = [], decales = []; for (const e of E) {
    let best = null, m = .32; for (const q of H.get(cl(e.x, e.z)) || []) { if (q.f === e.f || Math.min(q.v1, e.v1) - Math.max(q.v0, e.v0) < .6) continue; const d = Math.hypot(q.x - e.x, q.z - e.z) + (q.k === e.k ? .1 : 0); if (d < m) { m = d; best = q; } }
    if (!best) { e.f._x[e.k] = .02; seuls.push(e); continue; }
    const a = e.f.d, b = best.f.d, c = a[0] * b[1] - a[1] * b[0], dx = best.x - e.x, dz = best.z - e.z, sg = e.k ? 1 : -1; let s = Math.abs(c) > .2 ? (dx * b[1] - dz * b[0]) / c : (dx * a[0] + dz * a[1]) * .5; s *= sg;
    e.f._x[e.k] = Math.max(-.04, Math.min(.35, s)) + (Math.abs(c) > .2 ? .001 : .006); if (Math.abs(c) <= .2 && Math.abs(dx * a[1] - dz * a[0]) > .03) decales.push([e, best]);
  }
  // deux murs qui se suivent sans être tout à fait dans le même plan (3 à 30 cm) : la petite marche entre eux
  E.forEach((e, i) => { e.i = i; }); const faits = new Set(); for (const [e, q] of decales) { const cle = Math.min(e.i, q.i) + '/' + Math.max(e.i, q.i); if (faits.has(cle)) continue; faits.add(cle); const [a0, a1] = bout(e.f, e.k), [b0, b1] = bout(q.f, q.k), y0 = Math.max(a0, b0), y1 = Math.min(a1, b1), l = q.f._x[q.k] * (q.k ? 1 : -1); if (y1 - y0 > .5) (e.f._x[2] ||= []).push([e.k, q.x + q.f.d[0] * l, q.z + q.f.d[1] * l, y0, y1]); }
  // bouts qui ne touchent rien : l'autre bout le plus proche, à hauteur commune
  if (!seuls.length) return; const G = new Map(), gr = (x, z) => Math.floor(x / 2) * 100003 + Math.floor(z / 2); E.forEach((e) => { const [a, b] = bout(e.f, e.k); e.b0 = a; e.b1 = b; const c = gr(e.x, e.z); let l = G.get(c); if (!l) G.set(c, (l = [])); l.push(e); });
  for (const e of seuls) {
    if (e.b1 - e.b0 < 1.2) continue; let best = null, m = 2; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of G.get(gr(e.x + i * 2, e.z + j * 2)) || []) { if (q.f === e.f || Math.min(q.b1, e.b1) - Math.max(q.b0, e.b0) < 1.2) continue; const d = Math.hypot(q.x - e.x, q.z - e.z); if (d < m && d > .05 && (d < .8 || de.get(q.f) === de.get(e.f))) { m = d; best = q; } }
    if (!best) continue; const cle = Math.min(e.i, best.i) + '/' + Math.max(e.i, best.i); if (faits.has(cle)) continue; faits.add(cle); (e.f._x[2] ||= []).push([e.k, best.x, best.z, Math.max(e.b0, best.b0), Math.min(e.b1, best.b1)]);
  }
}
/** bas et haut d'un bout de façade */
function bout(f, k) { let a = 1e9, b = -1e9; for (const [u, y] of f.p) if (k ? u > f.L - .15 : u < .15) { if (y < a) a = y; if (y > b) b = y; } return [a, b]; }
/** murs de retour, vus des deux côtés */
export function retours(D, f) { for (const [k, x, z, y0, y1] of f._x[2] || []) { const q = D.q, dx = x - q.ox, dz = z - q.oz, u = dx * q.dx + dz * q.dz, e = dx * q.nx + dz * q.nz, a = k ? f.L + f._x[1] : -f._x[0]; D.quad([a, y0, 0], [u, y0, e], [u, y1, e], [a, y1, 0]); D.quad([u, y0, e], [a, y0, 0], [a, y1, 0], [u, y1, e]); } }
/** u d'un point du contour, bouts prolongés */
export const allonge = (f, u) => (u < .03 ? u - f._x[0] : u > f.L - .03 ? u + f._x[1] : u);
/** tuiles : [[nom, immeubles, rang du premier], …] ; idx0 : premier numéro du secteur ; lo : couche de chaque image lointaine */
/** immeuble à toit-terrasse : pas d'avant-toit */
const plat = (b) => (b._plat ??= b.t.filter((t) => t.m === 'toit_bitume').length * 2 > b.t.length);
/** leger : téléphones ; ni mitrons, ni faîtages, ni châssis, avant-toits en une seule bande, pas de fenêtres dessinées sur cour (la photo les montre) */
export function lointain(tuiles, idx0, lo, cote, sans = { ids: new Set(), cles: new Set() }, leger = false) {
  const m = new Maille(1 << 16), bats = [], so = new Solides();
  const dehors = { fac: 0, fen: 0 };
  // paquets d'immeubles voisins (cases de 64 m), triés à part au moment de dessiner ; dans chacun : le volume (murs, toits), les fenêtres, puis les détails de toit
  const amas = [], DE = []; let AM = null; const details = () => { if (!DE.length) return; m.tout = true; for (const [b, plans, g, id] of DE) { m.bat = id; m.pal = 0; m.alea = g & 16383; m.drap = 0; m.photo = 255; m.pw = 0; m.ao = 1; if (!leger) { traitsLoin(m, b, plans); if (b.gen) chassisLoin(m, b, plans, g); } souches(m, b, plans, g, leger ? -1 : 0); releves(m, b, plans, g, 0); } m.tout = false; DE.length = 0; if (AM) AM.f = m.j; };
  const place = (b) => { let x = 0, z = 0, n = 0; for (const f of b.f) if (f.p && f.p.length > 2) { x += f.o[0]; z += f.o[1]; n++; } return n ? Math.floor(x / n / 64) * 4096 + Math.floor(z / n / 64) : 0; };
  for (const [cle, im, rang] of tuiles) { const cases = im.map(place), ordre = im.map((_, i) => i).sort((p, q) => cases[p] - cases[q] || p - q); for (const ib of ordre) {
    if (AM && AM.c !== cle + cases[ib]) details(); const b = im[ib], id = idx0 + rang + ib, cache = sans.ids.has(b.id) || !!(b.mo && sans.cles.has(b.mo)), n0 = m.n, k0 = m.k, j0 = m.j, g = graine(b.id), r = tirage(g); m.bat = id; m.pal = 0; m.alea = g & 16383;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; const pages = new Set();
    for (const f of b.f) {
      if (!f.p || f.p.length < 3) continue; const q = repere(f), bo = f._b = bornes(f.p), oc = oclMur(f, bo); dehors.fac++;
      if (f.px) pages.add(f.px[0]);
      m.couche = coucheMur(b, f, g); m.drap = 0; m.te = b.te; m.photo = f.lo ? lo[f.lo[0]] ?? 255 : 255; m.pw = m.photo < 255 ? 1 : 0; const ph = photoMur(f, f.lo, cote);
      const pose = (u, y, e = 0) => { const X = q.ox + q.dx * u + q.nx * e, Z = q.oz + q.dz * u + q.nz * e, h = ph ? ph(u, y) : [0, 0]; m.ao = oc(y); if (X < x0) x0 = X; if (X > x1) x1 = X; if (Z < z0) z0 = Z; if (Z > z1) z1 = Z; if (y < y0) y0 = y; if (y > y1) y1 = y; return m.s(X, y, Z, q.nx, 0, q.nz, u, y, h[0], h[1]); };
      for (const [p, y0] of tranches(simplifie(f.p, f.c ? .14 : .05), f.mr)) {
        const { pts, tri } = triangule(p, f.mr ? [] : f.tr || []), i0 = m.n; if (y0 !== null) { modeRideau(m, f.mr); const D = new Dessin(m, q, phRideau(f.mr)); for (const [u, y] of pts) { m.ao = oc(y); D.p(allonge(f, u), y, 0, 0, 0, 1, u, y - y0); } m.drap = 0; m.couche = coucheMur(b, f, g); }
        else for (const [u, y] of pts) pose(allonge(f, u), y);
        for (let i = 0; i < tri.length; i += 3) m.t(i0 + tri[i], i0 + tri[i + 1], i0 + tri[i + 2]);
      }
      if (b.gen && f.li) { const D = new Dessin(m, q); for (const l of f.li) if (l[0] === 'balcon') balconLoin(D, b, l, oc); m.te = b.te; m.couche = coucheMur(b, f, g); }
      const P = pieds(f); so.facade(bats.length, b.f.indexOf(f), f.att ? { ...q, ox: q.ox + q.nx * f.att.avance, oz: q.oz + q.nz * f.att.avance } : q, f.L, bo, f.p, f.mr ? 19 : m.couche, P.length > 0, (f.ou || []).map((o) => [o[1], o[2], o[3], o[4]]), (f.li || []).flatMap(([t, y, a, z, sa, h]) => (t === 'balcon' ? [[1, y + .12, a, z, sa]] : t === 'corniche' ? [[2, y + h, a, z, sa]] : t === 'bandeau' ? [[3, y + h, a, z, sa]] : [])));
      for (const [A, B] of P) {                          // muret sous le sol + collision
        const s = f.s, L = f.L || 1, ya = Math.min(A[1], s[0] + (s[1] - s[0]) * A[0] / L) - 2.5, yb = Math.min(B[1], s[0] + (s[1] - s[0]) * B[0] / L) - 2.5;
        const ua = allonge(f, A[0]), ub = allonge(f, B[0]), a = pose(ua, ya), c = pose(ub, yb), d = pose(ub, B[1]), e = pose(ua, A[1]); m.t(a, c, d); m.t(a, d, e);
      }
      if (f._x[2] && (!leger || f.c === 0)) { m.photo = 255; m.pw = 0; m.ao = .9; retours(new Dessin(m, q), f); }
      if (f.c === 0 && !(b.an > 1955 && plat(b))) {      // avant-toit : la ligne d'ombre en haut des façades se voit de très loin
        m.photo = 255; m.pw = 0; m.ao = .95; const T = f.p, S = aire2(T) < 0 ? -1 : 1, sm = m.te, cm = m.couche;
        for (let i = 0; i < T.length; i++) { let A = T[i], B = T[(i + 1) % T.length]; if (S < 0) { const t = A; A = B; B = t; } const l = A[0] - B[0]; if (l < 1.6 || A[1] < bo.v1 - .4 || B[1] < bo.v1 - .4 || Math.abs(A[1] - B[1]) > .12 * l) continue;
          const ub = allonge(f, B[0]), ua = allonge(f, A[0]), V = (u, y, e, nx, ny, nz) => m.s(q.ox + q.dx * u + q.nx * e, y, q.oz + q.dz * u + q.nz * e, q.nx * nz, ny, q.nz * nz, u, y + e), Q = (P, ny, nz) => { const j = P.map(([u, y, e]) => V(u, y, e, 0, ny, nz)); m.t(j[0], j[1], j[2]); m.t(j[0], j[2], j[3]); }, e = .42, a = A[1], z = B[1];
          m.couche = C.enduit; m.te = b.tt; Q([[ub, z - .15, e], [ua, a - .15, e], [ua, a + .03, 0], [ub, z + .03, 0]], .92, .39); if (leger) { m.te = [118, 112, 102]; m.ao = .8; Q([[ub, z - .27, 0], [ua, a - .27, 0], [ua, a - .15, e], [ub, z - .15, e]], -.6, .6); m.ao = .95; continue; } m.te = [130, 134, 134]; Q([[ub, z - .27, e], [ua, a - .27, e], [ua, a - .15, e], [ub, z - .15, e]], 0, 1); m.te = [140, 130, 114]; m.ao = .7; Q([[ub, z - .27, 0], [ua, a - .27, 0], [ua, a - .27, e], [ub, z - .27, e]], -1, 0); m.ao = .95; }
        m.te = sm; m.couche = cm;
      }
      if (f.ou && f.ou.length && !f.mp && !(leger && f.c)) {                         // fenêtres à fleur : dessinées par le shader, éclairées la nuit
        m.fin = true; m.drap = DR.FENETRE | DR.PROCEDURAL; const re = reglagesOuverture(b, f, g);
        for (let io = 0; io < f.ou.length; io++) {
          const o = f.ou[io]; if (o[0] === 'l' && o[3] < .4) continue; const R = re(o, io); m.alea = aleaFenetre(R, io); const [, u, y, w, h] = o, [A, B] = codeFenetre(R);
          m.couche = A; m.photo = B; m.te = R.cadre; m.pw = R.vf; m.ao = oc(y) * .9;
          // encadrement de pierre et appui, dessinés autour de l'ouverture par le même rectangle, si les voisines laissent la place
          let l = 9; for (const v of [f.ou[io - 1], f.ou[io + 1]]) if (v && Math.abs(v[2] - y) < 1) l = Math.min(l, v[1] > u ? v[1] - u - w : u - v[1] - v[3]); const E = f.c === 0 && R.enc && R.enc !== 'meneau' && l > .42 && u > .2 && u + w < f.L - .2 && y + h + .2 < bo.v1 ? .16 : 0, EB = E ? .10 : 0; m.drap = DR.FENETRE | DR.PROCEDURAL | (E ? DR.SALE : 0);
          const F = (a, c) => { const U = u + a * w, Y = y + c * h; return m.s(q.ox + q.dx * U, Y, q.oz + q.dz * U, q.nx, 0, q.nz, a * w, c * h, w / 16, h / 16); };
          const a = F(-E / w, -EB / h), c = F(1 + E / w, -EB / h), d = F(1 + E / w, 1 + E / h), e = F(-E / w, 1 + E / h); m.t(a, c, d); m.t(a, d, e); dehors.fen++;
        }
        m.alea = g & 16383; m.drap = 0; m.fin = false;
      }
      if (b.gen && f.rd?.lots) {                         // rez-de-chaussée composé : devantures, portes et garages en aplats
        m.fin = true; m.drap = DR.FENETRE | DR.PROCEDURAL; const so = f.s || [bo.v0, bo.v0], H = f.rd.y - Math.max(...so);
        for (const l of f.rd.lots) {
          const w = l.t === 'boutique' ? l.u1 - l.u0 - .5 : l.t === 'cochere' ? 2.8 : l.t === 'garage' ? 2.6 : l.t === 'porte' ? 1.3 : l.t === 'fenetre' ? 1.1 : 0; if (w < .6 || H < 2.2) continue; const u = (l.u0 + l.u1 - w) / 2, y = Math.max(...so) + (l.t === 'fenetre' ? 1.0 : .05), h = l.t === 'fenetre' ? Math.min(1.7, H - 1.5) : l.t === 'boutique' ? Math.min(2.9, H - .7) : Math.min(2.5, H - .4);
          m.couche = l.t === 'boutique' ? 2 : 1; m.photo = 0; m.te = l.t === 'garage' ? [150, 150, 146] : [60, 52, 48]; m.pw = 0; m.alea = (g >>> 3 & 1023) << 4; m.ao = oc(y) * .8; const j = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, c]) => m.s(q.ox + q.dx * (u + a * w), y + c * h, q.oz + q.dz * (u + a * w), q.nx, 0, q.nz, a * w, c * h, w / 16, h / 16)); m.t(j[0], j[1], j[2]); m.t(j[0], j[2], j[3]);
        }
        m.alea = g & 16383; m.drap = 0; m.fin = false;
      }
    }
    m.ao = 1; const plans = [];
    for (const t of b.t) {
      if (t.p.length < 3) continue; const pl = plan(t.p); if (!pl || pl.aire < .15) continue;
      m.couche = COUCHE_TOIT[t.m] ?? C.tuile_canal; m.te = b.tt; m.drap = DR.TOIT;
      const e2 = t.p.map(pl.en); let ph = null; if (t.lo && t.lo[1].length === t.p.length) ph = affine(e2, t.lo[1]); m.photo = ph ? lo[t.lo[0]] ?? 255 : 255; m.pw = ph ? 1 : 0;
      const pp = simplifie(t.p, .08), { pts, tri } = triangule(pp.map(pl.en), (t.tr || []).map((q) => q.map(pl.en))), src = [...pp, ...(t.tr || []).filter((q) => q.length > 2).flat()], i0 = m.n;
      pts.forEach((q, i) => { const p = src[i], h = ph ? ph(q[0], q[1]) : [0, 0]; m.s(p[0], p[1], p[2], pl.n[0], pl.n[1], pl.n[2], q[0], q[1], h[0] / cote, h[1] / cote); });
      for (let i = 0; i < tri.length; i += 3) m.t(i0 + tri[i], i0 + tri[i + 1], i0 + tri[i + 2]);
      so.toit(bats.length, pp, m.couche); pp.forEach((p) => { if (p[1] > y1) y1 = p[1]; if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[2] < z0) z0 = p[2]; if (p[2] > z1) z1 = p[2]; if (p[1] < y0) y0 = p[1]; });
      plans.push({ t, pl }); if (b.gen) { terrasse(m, b, t, pl, g, 0); m.drap = DR.TOIT; }
    }
    m.drap = 0; m.photo = 255; m.pw = 0; if (!cache) DE.push([b, plans, g, id]);
    if (cache) { m.n = n0; m.k = k0; m.j = j0; }
    else if (m.k > k0 || m.j > j0) { const c = cle + cases[ib]; if (AM?.c !== c) amas.push(AM = { c, x0, y0, z0, x1, y1, z1, a: k0, b: m.k, d: j0, e: m.j }); else { AM.x0 = Math.min(AM.x0, x0); AM.y0 = Math.min(AM.y0, y0); AM.z0 = Math.min(AM.z0, z0); AM.x1 = Math.max(AM.x1, x1); AM.y1 = Math.max(AM.y1, y1); AM.z1 = Math.max(AM.z1, z1); AM.b = m.k; AM.e = m.j; } }
    bats.push({ x: b.f.map((f) => f._x), cache, id: b.id, idx: id, cle, bb: [x0, y0, z0, x1, y1, z1], sol: b.y0, pages: [...pages], st: b.st, adr: b.adr, te: b.te, tv: b.tv || (b.co ? b.te : null), prof: style(b).tab });
  } }
  details(); return { geo: m.emballe(), amas: new Float32Array(amas.flatMap((q) => [q.x0 - 1.2, q.y0 - 3, q.z0 - 1.2, q.x1 + 1.2, q.y1 + 6, q.z1 + 1.2, q.a, q.b, q.d, q.e, q.f ?? q.e])), bats, solides: so.emballe(), stats: { ...dehors, tri: (m.k + m.j) / 3, som: m.n } };
}
