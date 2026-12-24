// Voitures garées, aux vraies places : véhicules vus sur la photo aérienne (couche sol/p, équipe RUES), places dessinées dans OpenStreetMap entre eux. Montrées autour du joueur, les mêmes à chaque partie. Elles gênent, se poussent, s'empruntent.
import { hasard, pointSur, borne } from './outils.js';
import { chargePietons } from '../sol/pietons.js';
import { neuf } from './vehicules.js';
import { TX0, TZ0 } from '../core/const.js';
const t0 = [0, 0, 0, 0], GLISSE = [0.25, -0.25, 0.5, -0.5, 0.75, -0.75], COINS = [[-10, -10], [10, -10], [-10, 10], [10, 10]];
const TEINTES = ['#e9e9e6', '#1b1c1f', '#8d9096', '#3a4046', '#1f3566', '#6f1d22', '#c9c2b0', '#27463a', '#555a61', '#dcdcd8', '#7d3f22'];

export class Stationnement {
  constructor({ W, parc, max = 140, rayon = 135 }) {
    this.W = W; this.parc = parc; this.max = max; this.rayon = rayon; this.vrais = new Set(); this.cases = new Map(); this.vus = new Map(); this.l = []; this.t = 0; this.libres = new Set();
    const l = W.reseau.stationnements || this.devine(); this.n = l.length;
    l.forEach((p, i) => { const k = Math.floor(p[0] / 64) * 1000 + Math.floor(p[1] / 64); let a = this.cases.get(k); if (!a) this.cases.set(k, (a = [])); a.push([p[0], p[1], p[2], i, p[3]]); });
    this.reel = !!W.reseau.stationnements; this.bordes = new Set(); this.passages = new Map(); this.rang = new Map(W.reseau.edges.map((e, i) => [e, i]));
    for (const a of W.reseau.pietons?.aretes || []) if (a.type === 'passage') { const p = a.points[a.points.length >> 1]; this.ajoute(this.passages, p[0], p[1], p); }
    for (const p of W.reseau.arrets || []) this.ajoute(this.passages, p.x, p.z, [p.x, p.z, 11]);
  }
  /** vraies places des secteurs relevés (véhicules vus sur la photo), à la place de celles d'OpenStreetMap : d'un coup au centre, au fil des secteurs dans toute la ville.
   *  Chaque rue apprend, la première fois qu'on en a besoin, de quel côté on s'y gare et où il reste la place de rouler. */
  async prepare({ index = null, flux = null, base = '' } = {}) {
    const W = this.W, K = 512, L = []; this.src = { index, flux, base }; W.reseau.avant = (e) => this.rue(e); if (!index?.a) return;
    if (W.ville && W.secteurs) { W.secteurs.quandMonte.push((q) => this.secteur(q.i, q.j)); for (const q of W.secteurs.S.values()) if (q.la) L.push(this.secteur(q.i, q.j)); }
    else for (let i = Math.floor((W.minX - TX0) / K); i <= Math.floor((W.maxX - TX0) / K); i++) for (let j = Math.floor((W.minZ - TZ0) / K); j <= Math.floor((W.maxZ - TZ0) / K); j++) L.push(this.secteur(i, j)); await Promise.all(L);
  }
  async secteur(I, J) {
    const { index, flux, base } = this.src, k = I * 1000 + J, K = 512; if (this.vrais.has(k) || !index.a('sol/p', I, J)) return; const s = await chargePietons(I, J, { base, flux, index }).catch(() => null); if (!s?.stationnements.length || this.vrais.has(k)) return; this.vrais.add(k); this.reel = true;
    const x0 = TX0 + I * K, z0 = TZ0 + J * K, num = 3e6 + ((I + 64) * 128 + J + 64) * 1024, M = new Map(), dedans = (p) => p[0] >= x0 && p[0] < x0 + K && p[1] >= z0 && p[1] < z0 + K; s.stationnements.forEach((p, i) => this.ajoute(M, p[0], p[1], [p[0], p[1], p[2], num + i, p[3]])); const touchees = new Set();
    for (let a = Math.floor(x0 / 64); a <= Math.floor((x0 + K) / 64); a++) for (let b = Math.floor(z0 / 64); b <= Math.floor((z0 + K) / 64); b++) { const c = this.cases.get(a * 1000 + b); if (!c) continue; const g = c.filter((p) => !dedans(p) || !this.pres(M, p[0], p[1], 4.9)); if (g.length !== c.length) { for (const p of c) if (p[5]) touchees.add(p[5]); this.cases.set(a * 1000 + b, g); } }
    for (const l of M.values()) for (const p of l) { this.ajoute(this.cases, p[0], p[1], p); const e = this.rattache(p)[5]; if (e) touchees.add(e); }
    for (const e of touchees) if (e.gar) { e.gar = 0; e.lu = e.ax = 0; e.pv = null; e.files = []; }                 // les files sont refaites à la prochaine lecture ; une voiture déjà engagée finit sur la sienne
  }
  /** rue le long de laquelle on se gare (p[5]) et de combien on s'écarte de son tracé (p[6], à droite : positif) ; calculé une fois */
  rattache(p) {
    if (p.length > 5) return p; p.push(null, 0); const q = this.W.reseau.proche(p[0], p[1], 10, (e) => e.t <= 7 && !e.b), t = t0; if (!q) return p; pointSur(q.e.pts, q.e.cum, q.s, t);
    if (Math.abs(Math.sin(p[2]) * t[2] + Math.cos(p[2]) * t[3]) < 0.82) return p; /* en épi ou sur un parking */ p[5] = q.e; p[6] = (p[1] - t[1]) * t[2] - (p[0] - t[0]) * t[3]; return p;
  }
  /** voitures garées le long d'une rue, et ce qu'elles laissent à la circulation */
  rue(e) {
    if (e.gar) return; e.gar = 1; e.nGar = 0; if (e.t > 7 || e.b || e.len < 4) return; const vus = new Set(), l = [], P = e.pts;
    for (let i = 0; i < P.length - 2; i += 2) { const n = Math.max(1, Math.ceil(Math.hypot(P[i + 2] - P[i], P[i + 3] - P[i + 1]) / 24)); for (let k = 0; k <= n; k++) { const x = P[i] + ((P[i + 2] - P[i]) * k) / n, z = P[i + 1] + ((P[i + 3] - P[i + 1]) * k) / n; for (const [a, b] of COINS) vus.add(Math.floor((x + a) / 64) * 1000 + Math.floor((z + b) / 64)); } }
    for (const k of vus) for (const p of this.cases.get(k) || []) if (p[4] !== 'b' && this.rattache(p)[5] === e) l.push(p[6]); e.nGar = l.length; if (l.length) this.partage(e, l);
  }
  /** ce qui reste à la circulation entre les voitures garées */
  partage(e, l) {
    const bord = (s) => { const c = l.filter((w) => w * s > 0).map((w) => w * s - 0.92).sort((a, b) => a - b); return c.length >= 2 || (c.length && e.len < 60) ? { v: c[Math.floor(c.length * 0.2)], n: c.length } : null; }, D = bord(1), G = bord(-1), m = e.width / 2; if (!D && !G) return;
    let b = D ? Math.max(D.v, -1.6) : m, a = G ? -Math.max(G.v, -1.6) : -m; if (b - a < 2.35 && D && G) { if (D.n >= G.n) a = Math.min(-m, b - 2.6); else b = Math.max(m, a + 2.6); } if (b - a < 2.35) return; this.W.reseau.axe(e, borne((a + b) / 2, -2.2, 2.2), b - a);
  }
  /** la place, ou la même rapprochée d'un rien de la bordure, qui laisse passer les files voisines ; null si une voiture y gênerait */
  loge(x, z, cap) {
    if (this.degage(x, z, cap)) return [x, z]; const W = this.W, c = Math.cos(cap), s = Math.sin(cap), monte = (u, v, k) => W.marche(u + c * k * 0.85, v - s * k * 0.85) > 0.06;
    for (const d of GLISSE) { const k = Math.sign(d), u = x + c * d, v = z - s * d; if (monte(u, v, k) && !monte(x, z, k)) continue; if (this.degage(u, v, cap)) return [u, v]; } return null;
  }
  ajoute(M, x, z, v) { const k = Math.floor(x / 64) * 1000 + Math.floor(z / 64); let a = M.get(k); if (!a) M.set(k, (a = [])); a.push(v); }
  pres(M, x, z, r) { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of M.get((Math.floor(x / 64) + i) * 1000 + Math.floor(z / 64) + j) || []) if (Math.hypot(p[0] - x, p[1] - z) < Math.max(r, p.length === 3 ? p[2] : 0)) return true; return false; }
  /** complète les places relevées : le long des bordures, là où la chaussée réelle laisse la largeur d'une voiture en dehors des files */
  borde(e) {
    const W = this.W, t = [0, 0, 0, 0], n = this.rang.get(e), r = hasard(n * 131 + 7); const arbres = /^(Quai|Cours|Avenue|Boulevard)/.test(e.name || ''); /* sous les arbres, la photo ne voit pas les voitures */ if (e.t < (arbres ? 1 : 3) || e.t > 6 || e.b || e.len < 30 || (this.rue(e), e.nGar && !arbres)) return; if (!arbres) { const m = (e.pts.length >> 2) * 2; if (this.vrais.has(Math.floor((e.pts[m] - TX0) / 512) * 1000 + Math.floor((e.pts[m + 1] - TZ0) / 512))) return; } // secteur relevé : personne ne s'y gare
    for (const c of [1, -1]) { if (r() < 0.2) continue; for (let s = 12, k = 0; s < e.len - 12; s += 5.7, k++) {
      if (r() > 0.8) continue; pointSur(e.pts, e.cum, s, t); let d = 0; while (d < 9 && W.marche(t[0] - t[3] * d * c, t[1] + t[2] * d * c) < 0.06) d += 0.2; if (d > 8.5 && W.ville && W.murs.rayon(t[0], t[1], t[0] - t[3] * (e.width / 2 + 3.4) * c, t[1] + t[2] * (e.width / 2 + 3.4) * c) > 0.99) d = e.width / 2 + 2.1; /* bordures pas encore relevées dans ce secteur */ if (d > 8.5 || d < 2.6) continue;
      const o = d - 1.1, x = t[0] - t[3] * o * c, z = t[1] + t[2] * o * c; if (!W.dedans(x, z, 6) || this.pres(this.cases, x, z, 5.2) || this.pres(this.passages, x, z, 5.5)) continue;
      const q = [x, z, Math.atan2(t[2] * (e.o ? 1 : c), t[3] * (e.o ? 1 : c)), 1e6 + n * 400 + (c > 0 ? 0 : 200) + (k % 200), 'b']; this.ajoute(this.cases, x, z, q);
    } }
  }
  /** sans données : le long des rues assez larges, loin des carrefours et des murs */
  devine() {
    const out = [], W = this.W, r = hasard(99), t = [0, 0, 0, 0];
    for (const e of W.reseau.edges) {
      if (e.t < 3 || e.t > 5 || e.len < 32 || e.b) continue; const cotes = e.width > 6.8 ? [1, -1] : [r() < 0.5 ? 1 : -1];
      for (const c of cotes) { if (r() < 0.35) continue; const off = e.width / 2 + 1.05; for (let s = 13; s < e.len - 13; s += 5.7) { pointSur(e.pts, e.cum, s, t); const x = t[0] - t[3] * off * c, z = t[1] + t[2] * off * c; if (!W.dedans(x, z, 6) || W.batimentA(x, z)) continue; let ok = true; W.murs.autour(x, z, 1.9, (id) => { const S = W.murs.s, ax = S[id * 4], az = S[id * 4 + 1], ex = S[id * 4 + 2] - ax, ez = S[id * 4 + 3] - az, u = borne(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1), 0, 1); if (Math.hypot(x - ax - ex * u, z - az - ez * u) < 1.6) ok = false; }); if (!ok) continue; const q = W.reseau.proche(x, z, 8, (o) => o !== e && o.t <= 8); if (q && q.d < q.e.width / 2 + 1.4) continue; out.push([x, z, Math.atan2(t[2] * (e.o ? 1 : c), t[3] * (e.o ? 1 : c))]); } }
    }
    return out;
  }
  /** la place laisse-t-elle passer les files voisines ? (vérifié une fois, à la première apparition) */
  degage(x, z, cap) {
    const R = this.W.reseau, s = Math.sin(cap), c = Math.cos(cap), vus = new Set(); R.hash.autour(x, z, 8, (id) => vus.add(R.edges[Math.floor(R.hash.meta[id] / 4096)]));
    // milieu de chaque rue, prolongé à travers les carrefours : c'est la trajectoire du GPS et des pilotes ; et personne ne se gare à moins de cinq mètres d'un carrefour
    const large = (x0, z0, x1, z1, m) => { const dx = x1 - x0, dz = z1 - z0, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.8)); for (let j = 0; j <= n; j++) { const a = x0 + (dx * j) / n - x, b = z0 + (dz * j) / n - z, u = Math.max(0, Math.abs(a * s + b * c) - 2.2), w = Math.max(0, Math.abs(a * c - b * s) - 0.9); if (u * u + w * w < m) return false; } return true; };
    for (const e of vus) { if (e.t > 7) continue; const p = e.pv || e.pts, n = p.length; for (let i = 0; i < n - 3; i += 2) if (!large(p[i], p[i + 1], p[i + 2], p[i + 3], 1.5)) return false;
      for (const k of [0, 1]) { const N = R.nodes[k ? e.b2 : e.a]; if (N.deg > 2 && Math.hypot(x - N.x, z - N.z) < N.r + 5) return false; const ex = p[k ? n - 2 : 0], ez = p[k ? n - 1 : 1]; for (const q of N.tous) { const o = q.e; if (o === e || o.t > 7) continue; const v = o.pv || o.pts, f = q.dir > 0 ? 0 : v.length - 2; if (Math.hypot(v[f] - ex, v[f + 1] - ez) > 0.3 && !large(ex, ez, v[f], v[f + 1], 1.3)) return false; }
        // virages : l'arrière d'une voiture qui tourne coupe, son avant déborde ; il lui faut un mètre et demi de chaque côté
        if (N.deg > 2 && Math.hypot(x - N.x, z - N.z) < N.r + 14) for (const i of N.tous) { if (i.e.t > 7 || (i.e.o && i.dir > 0) || i.e.len < 3) continue; const F = R.file(i.e, -i.dir, 0); for (const j of N.out) { if (j.e === i.e || j.e.t > 7 || j.e.len < 3) continue; const L = R.liaison(F, R.file(j.e, j.dir, 0)).pts; for (let q = 0; q < L.length - 3; q += 2) if (!large(L[q], L[q + 1], L[q + 2], L[q + 3], 2.4)) return false; } } } }
    for (const e of vus) { if (e.t > 7) continue; for (const dir of e.o ? [1] : [1, -1]) for (let k = 0; k < R.nbFiles(e); k++) { const p = R.file(e, dir, k).pts; for (let i = 0; i < p.length - 3; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.8)); for (let j = 0; j <= n; j++) { const a = p[i] + (dx * j) / n - x, b = p[i + 1] + (dz * j) / n - z, u = Math.max(0, Math.abs(a * s + b * c) - 2.2), w = Math.max(0, Math.abs(a * c - b * s) - 0.9); if (u * u + w * w < 1.25) return false; } } } }
    return !this.W.batimentA(x, z);
  }
  maj(dt, J) {
    this.t -= dt; const saut = Math.hypot(J.x - this.jx, J.z - this.jz) > 70 || this.jx === undefined; if (saut) { this.pretes = false; this.presse = true; } else if (this.t > 0) return; this.t = 0.2; this.jx = J.x; this.jz = J.z; const R = this.rayon * (0.6 + 0.4 * (this.part ?? 1)), max = this.max * (this.part ?? 1), voulus = [];
    if (this.reel) { const H = this.W.reseau.hash; let n = 0; H.autour(J.x, J.z, R + 20, (id) => { const e = this.W.reseau.edges[Math.floor(H.meta[id] / 4096)]; if (!this.bordes.has(e) && (n < 3 || !this.pretes)) { this.bordes.add(e); this.borde(e); n++; } }); this.pretes = true; }
    for (let i = Math.floor((J.x - R) / 64); i <= Math.floor((J.x + R) / 64); i++) for (let j = Math.floor((J.z - R) / 64); j <= Math.floor((J.z + R) / 64); j++) { const a = this.cases.get(i * 1000 + j); if (a) for (const p of a) { const d = Math.hypot(p[0] - J.x, p[1] - J.z); if (d < R && !this.libres.has(p[3]) && !this.vus.has(p[3])) { const r = hasard(p[3] * 7919 + 13); const q = r() < (p[4] === 'h' ? 0.45 : p[4] === 'l' ? 0.4 : p[4] === 'b' ? 0.8 : 0.89); if (q) voulus.push([d, p, r]); else this.libres.add(p[3]); } } }
    for (let i = this.l.length - 1; i >= 0; i--) { const c = this.l[i], d = Math.hypot(c.x - J.x, c.z - J.z); if (d > R + 25 && !c.garde && !c.perso) { this.ote(c); this.parc.retire(c.id); c.id = -1; this.quandPart?.(c); } }
    voulus.sort((a, b) => a[0] - b[0]); let n = 0, reste = false; const lot = this.presse ? 25 : 6, fin = performance.now() + (this.presse ? 8 : 3); /* après un saut, les plus proches d'abord, sur quelques images, derrière le rideau : tout d'un coup, l'arrivée se figeait */
    for (const [, p, r] of voulus) { if (this.vus.size >= max) break; if (n >= lot || performance.now() > fin) { reste = true; break; } const q = this.loge(p[0], p[1], p[2]); if (!q) { this.libres.add(p[3]); continue; } const [px, pz] = q; if (this.serre(px, pz, p[2]) || this.penche(px, pz, p[2])) { this.libres.add(p[3]); continue; } n++; const ferme = r() < 0.88, gare = (...q) => { const c = this.gare(...q); c.verrou = ferme && !c.deux; return c; };      // fermée à clef, sauf quelques étourdis
      if (this.parc.tire && p[4] !== 'l') { const q = this.parc.tire('gare', r, { quartier: this.quartier, heure: this.heure }); if (q && this.parc.connait(q.modele)) { gare(p[3], q.modele, q.couleur, px, pz, p[2] + (r() < 0.12 ? Math.PI : 0) + (r() - 0.5) * 0.04, q.options ? { identite: { options: q.options } } : undefined); continue; } } const M = this.parc.modeles.filter((m) => !/bus|velo|scooter|police|taxi/.test(m)), w = p[4] === 'l' ? r() * 0.17 : r(), modele = w < 0.14 && M.includes('utilitaire') ? 'utilitaire' : w < 0.17 && M.includes('sportive') ? 'sportive' : M.filter((m) => m !== 'sportive' && m !== 'utilitaire')[Math.floor(r() * M.filter((m) => m !== 'sportive' && m !== 'utilitaire').length)] || M[0]; gare(p[3], modele, TEINTES[Math.floor(r() * TEINTES.length)], px, pz, p[2] + (r() < 0.12 ? Math.PI : 0) + (r() - 0.5) * 0.04); }
    if (this.presse) { if (reste) this.t = 0; else this.presse = false; }
  }
  /** place à cheval sur un talus ou un muret (plus de 26 % en long, 17 % en travers) : personne ne s'y gare */
  penche(x, z, cap) { const W = this.W, s = Math.sin(cap), c = Math.cos(cap), long = Math.abs(W.h(x + s * 1.3, z + c * 1.3) - W.h(x - s * 1.3, z - c * 1.3)), large = Math.abs(W.h(x + c * 0.75, z - s * 0.75) - W.h(x - c * 0.75, z + s * 0.75)); return long > 0.68 || large > 0.26; }
  /** une autre voiture occupe-t-elle déjà la place ? */
  serre(x, z, cap) { for (const c of this.l) { const dx = x - c.x, dz = z - c.z; if (Math.abs(dx) > 6 || Math.abs(dz) > 6) continue; const s = Math.sin(c.cap), k = Math.cos(c.cap), a = Math.abs(Math.cos(cap - c.cap)), b = Math.abs(Math.sin(cap - c.cap)); if (Math.abs(dx * s + dz * k) < c.L * 0.47 + a * 2 + b * 0.9 && Math.abs(dx * k - dz * s) < c.l / 2 + a * 0.95 + b * 2) return true; } return false; }
  met(cle, c) { const a = this.vus.get(cle); if (a === c) return; if (a) this.ote(a); this.vus.set(cle, c); this.l.push(c); }
  ote(c) { if (this.vus.get(c.cle) !== c) return; this.vus.delete(c.cle); const l = this.l, i = l.indexOf(c); if (i >= 0) { l[i] = l[l.length - 1]; l.pop(); } }
  gare(cle, modele, coul, x, z, cap, plus = {}) {
    const c = neuf(this.parc, modele, coul, x, 0, z, cap); c.cle = cle; c.garee = true; c.eteint = true; if (plus.y === undefined) delete plus.y; Object.assign(c, plus); this.redresse(c, plus.y);
    c.id = this.parc.ajoute(modele, coul, c.identite); this.met(cle, c); this.parc.pose(c.id, c); this.quandNait?.(c); return c;
  }
  /** pose le véhicule sur le sol : hauteur et assiette */
  redresse(c, y0) {
    const W = this.W, f0 = Math.sin(c.cap), f1 = Math.cos(c.cap), a = c.L * 0.29, b = c.l * 0.41, ha = W.h(c.x + f0 * a, c.z + f1 * a, y0), hb = W.h(c.x - f0 * a, c.z - f1 * a, y0), hg = W.h(c.x + f1 * b, c.z - f0 * b, y0), hd = W.h(c.x - f1 * b, c.z + f0 * b, y0);
    c.y = (ha + hb) / 2; c.tang = Math.atan2(ha - hb, a * 2); c.roul = Math.atan2(hg - hd, b * 2);
  }
  /** reçoit un véhicule qui s'arrête là (abandonné par le joueur, un pilote ou un conducteur) */
  accueille(c, cle) { c.cle = cle; c.garee = true; c.eteint = true; c.v = c.vx = c.vz = 0; c.frein = 0; c.clign = 0; c.braq *= 0.6; if (c.id < 0) c.id = this.parc.ajoute(c.modele, c.coul, c.identite); this.met(cle, c); this.redresse(c, c.y); this.parc.pose(c.id, c); return c; }
  /** sort un véhicule de la liste sans l'effacer */
  lache(c) { this.ote(c); if (typeof c.cle === 'number') this.libres.add(c.cle); c.garee = false; c.alarme = 0; return c; }
  enleve(c) { this.lache(c); this.parc.retire(c.id); c.id = -1; this.quandPart?.(c); }
  glisse(dt, circ) { const l = this.l; for (let i = l.length - 1; i >= 0; i--) { const c = l[i]; if (c.choc) { circ.glisse(c, dt); this.redresse(c, c.y); } else if (!(c.alarme > 0)) continue; if (c.alarme > 0) { c.alarme -= dt; c.clign = c.alarme > 0 ? 2 : 0; } this.parc.pose(c.id, c); } }
  alentour(x, z, r) { const o = []; for (const c of this.l) if (Math.abs(c.x - x) < r && Math.abs(c.z - z) < r) o.push(c); return o; }
}

/** chocs entre la voiture pilotée V et les autres véhicules (rectangles) ; renvoie la liste des touchés */
export function chocs(V, autres, pousse, moi = null) {
  const R = V.f.l / 2, o = V.f.L / 2 - R, s = Math.sin(V.cap), c = Math.cos(V.cap); let touche = null;
  for (const a of autres) {
    if (a === moi) continue; const dx = V.x - a.x, dz = V.z - a.z, lim = (V.f.L + a.L) / 2 + 0.3; if (dx * dx + dz * dz > lim * lim || Math.abs((a.y || 0) - V.y) > 2.5) continue;
    const fa = Math.sin(a.cap), fb = Math.cos(a.cap);
    for (let k = -1; k <= 1; k++) {
      const rx = s * o * k, rz = c * o * k, px = V.x + rx - a.x, pz = V.z + rz - a.z, u = px * fa + pz * fb, w = px * fb - pz * fa, hu = a.L / 2, hw = a.l / 2, qu = borne(u, -hu, hu), qw = borne(w, -hw, hw);
      let nu = u - qu, nw = w - qw, d = Math.hypot(nu, nw), pen; if (d >= R) continue;
      if (d < 1e-4) { const eu = hu - Math.abs(u), ew = hw - Math.abs(w); if (eu < ew) { nu = Math.sign(u) || 1; nw = 0; pen = R + eu; } else { nw = Math.sign(w) || 1; nu = 0; pen = R + ew; } } else { nu /= d; nw /= d; pen = R - d; }
      const nx = nu * fa + nw * fb, nz = nu * fb - nw * fa, vax = a.choc ? a.choc.vx : a.vx ?? fa * (a.v || 0), vaz = a.choc ? a.choc.vz : a.vz ?? fb * (a.v || 0);
      const vr = -((V.vx - vax) * nx + (V.vz - vaz) * nz), j = V.heurte(rx - nx * R, rz - nz * R, nx, nz, Math.min(pen, 0.35) * 0.8, 0.18, 0.18, a.m || 1500, vax, vaz);
      if (j > 0 && vr > 0.4) { pousse(a, -nx * j, -nz * j, qu * fa + qw * fb, qu * fb - qw * fa, vr); if (!touche || vr > touche.force) touche = { a, force: vr, nx, nz }; }
    }
  }
  return touche;
}
