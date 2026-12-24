// Trams, funiculaires et métro. Les rames suivent les vraies voies (public/assets/vehicules/rails.json : tracés OpenStreetMap, arrêts officiels), avec départs réguliers, arrêts, freinage devant un obstacle.
// Position d'une rame = fonction du temps : rien n'est simulé au loin, et l'on retrouve la même rame en revenant. Le joueur monte et descend aux arrêts (touche E) et voyage en regardant dehors.
import * as THREE from 'three';
import { chocs } from '../jeu/stationnement.js';
import { Passagers } from './passagers.js';
/** composition : [modèle, centre par rapport au milieu de la rame, retourné] */
const RAMES = {
  tram: [['tram_tete', 12.77, 0], ['tram_nacelle', 5.66, 0], ['tram_bogie', 0, 0], ['tram_nacelle', -5.66, 0], ['tram_tete', -12.77, 1]],
  funi: [['funiculaire', 0, 0]], train: [['train_tete', 21.2, 0], ['train_inter', 0, 0], ['train_tete', -21.2, 1]], metro: [['metro', 17.5, 0], ['metro_inter', 0, 0], ['metro', -17.5, 1]],
};
/** vrais terminus des lignes que la carte coupe avant le bout */
const BOUTS = { T21: 'Saint-Priest Bel Air', T31: 'Meyzieu Les Panettes', T41: 'Hôpital Feyzin Vénissieux' };
const GENRE = { tram: { v: 12.5, a: 1.05, lat: .85, arret: 17, H: 150, titre: 'tram' }, funi: { v: 7, a: .6, lat: 2, arret: 24, H: 150, titre: 'funiculaire' }, train: { v: 25, a: .55, lat: .9, arret: 45, H: 300, titre: 'train', loin: 950, y: .62 } };
/** circulation selon l'heure : pointes du matin et du soir, creux de la nuit (relevés de trafic d'un jour de semaine, en gros) */
const DEBIT = [[0, .42], [2, .22], [4.5, .20], [6, .55], [7.3, 1.25], [8.2, 1.5], [9.3, 1.2], [10.5, .98], [12.2, 1.12], [14, 1], [16, 1.2], [17.6, 1.55], [18.8, 1.45], [20, 1.05], [21.5, .75], [24, .42]];
export const debit = (h) => { h = ((h % 24) + 24) % 24; let i = 0; while (i < DEBIT.length - 2 && DEBIT[i + 1][0] <= h) i++; const [a, u] = DEBIT[i], [b, v] = DEBIT[i + 1]; return u + ((v - u) * (h - a)) / (b - a); };
const q_ = (r) => r.q.genre === 'train'; /* un train ne s'arrête pas pour une voiture : elle n'a rien à faire là */
const borne = (x, a, b) => (x < a ? a : x > b ? b : x), RIEN = () => {}, FIXE = { avance: 0, cote: 0, course: false, lent: false };
/** un trajet orienté : points, abscisses, horaire (temps de passage tous les 4 m, arrêts compris) */
class Trajet {
  constructor(nom, genre, sens, o) {
    this.nom = nom; this.genre = genre; this.sens = sens; const n = (this.n = o.pts.length / 2), P = (this.P = new Float32Array(o.pts.length)), S = (this.S = new Float32Array(n)); for (let i = 0; i < P.length; i++) P[i] = o.pts[i] / 10; for (let i = 1; i < n; i++) S[i] = S[i - 1] + Math.hypot(P[i * 2] - P[i * 2 - 2], P[i * 2 + 1] - P[i * 2 - 1]); this.L = S[n - 1]; this.arrets = o.arrets.map(([s, nom]) => ({ s, nom })); this.vers = BOUTS[nom + sens] || this.arrets.at(-1).nom.replace('Cat. St-Jean', 'Cathédrale Saint-Jean').replace('Hôp.', 'Hôpital'); this.tunnels = o.tunnels || []; this.alt = o.alt || null; this.cle = nom + sens; this.phase = (sens * .43 + (nom.charCodeAt(1) * .27)) % 1;
    const G = GENRE[genre], pas = 4, m = (this.m = Math.ceil(this.L / pas) + 1), V = new Float32Array(m), a = [0, 0, 0, 0], b = [0, 0, 0, 0]; this.pas = pas; // vitesse permise : courbes, puis arrêts, puis accélérations dans les deux sens
    for (let i = 0; i < m; i++) { this.ou(i * pas - 5, a); this.ou(i * pas + 5, b); const k = Math.abs(Math.atan2(Math.sin(b[2] - a[2]), Math.cos(b[2] - a[2]))) / 10; V[i] = Math.min(G.v, k > 1e-3 ? Math.max(2.8, Math.sqrt(G.lat / k)) : G.v); }
    for (const q of this.arrets) V[(q.i = borne(Math.round(q.s / pas), 0, m - 1))] = 0; for (let i = 1; i < m; i++) V[i] = Math.min(V[i], Math.sqrt(V[i - 1] ** 2 + 2 * G.a * pas)); for (let i = m - 2; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] ** 2 + 2 * G.a * 1.1 * pas));
    this.V = V; const T = (this.T = new Float32Array(m)), A = new Set(this.arrets.map((q) => q.i)); this.arr = A; let t = A.has(0) ? G.arret : 0; for (let i = 1; i < m; i++) { t += (2 * pas) / Math.max(.8, V[i] + V[i - 1]); T[i] = t; if (A.has(i)) t += G.arret; } this.D = t + G.arret; for (const q of this.arrets) q.t = T[q.i];
  }
  /** [x, z, cap, indice] à l'abscisse s ; prolongé tout droit au-delà des bouts */
  ou(s, o) { const S = this.S, P = this.P; let a = 0, b = this.n - 2; while (a < b) { const m = (a + b + 1) >> 1; if (S[m] <= s) a = m; else b = m - 1; } const l = S[a + 1] - S[a] || 1, t = (s - S[a]) / l, dx = P[a * 2 + 2] - P[a * 2], dz = P[a * 2 + 3] - P[a * 2 + 1]; o[0] = P[a * 2] + dx * t; o[1] = P[a * 2 + 1] + dz * t; o[2] = Math.atan2(dx, dz); o[3] = a; return o; }
  /** abscisse d'une rame partie depuis t secondes ; null avant le départ ou après l'arrivée */
  abscisse(t) { if (t < 0 || t > this.D) return null; const T = this.T, A = this.arr, d = GENRE[this.genre].arret; let a = 0, b = this.m - 2; while (a < b) { const m = (a + b + 1) >> 1; if (T[m] <= t) a = m; else b = m - 1; } const t0 = T[a] + (A.has(a) ? d : 0); if (t <= t0) return a * this.pas; const D = T[a + 1] - t0, v0 = this.V[a], v1 = this.V[a + 1], u = borne((t - t0) / Math.max(D, 1e-3), 0, 1); const k = v0 + v1 > .05 ? (v0 * u + (v1 - v0) * u * u * .5) / ((v0 + v1) * .5) : u; return Math.min(this.L, (a + k) * this.pas); }
  /** hauteur du rail d'un train, relevée d'avance tous les 20 m (tools/vehicules/altitudes.mjs) */
  altitude(s) { const A = this.alt, u = borne(s / 20, 0, A.length - 1.001), i = u | 0; return (A[i] + (A[i + 1] - A[i]) * (u - i)) / 20 + .22; }
  /** vrai si l'abscisse s est sous terre */
  sous(s) { for (const [a, b] of this.tunnels) if (s >= a && s <= b) return true; return false; }
  /** prochain passage à l'arrêt q, en secondes, à l'heure T */
  prochain(q, T, H, passe) { let b = 1e9; for (let k = Math.floor((T - q.t) / H - this.phase) - 1; k < Math.ceil(T / H) + 40; k++) { const w = (k + this.phase) * H + q.t - T; if (w > -4 && passe(k)) { b = w; break; } } return b; }
}
export class Rails {
  static GENRE = GENRE;
  constructor(jeu) { this.jeu = jeu; this.trajets = []; this.rames = new Map(); this.t = 0; this.T0 = 2000; this.dans = null; this.o = [0, 0, 0, 0]; this.p = [0, 0, 0, 0]; this.arretsPres = []; this.voie = null; this.vx = 1e9; this.vz = 1e9; this.passagers = new Passagers(jeu); this.fins = []; this.station = null; this.masque = { x: 0, z: 0 }; }
  async charge() {
    const j = this.jeu, r = await fetch((j.ctx?.base || '') + 'assets/vehicules/rails.json').then((q) => (q.ok ? q.json() : null)).catch(() => null); if (!r) return this; for (const g of ['tram', 'funi', 'train']) for (const [n, l] of Object.entries(r[g] || {})) l.forEach((o, i) => this.trajets.push(new Trajet(n, g, i, o))); this.metro = r.metro; this.bus = r.bus; this.branche(); return this;
  }
  /** facteur de service selon l'heure : 1 départ sur n ; 0 = pas de service */
  service() { const h = this.jeu.heure ?? 12; return h > .7 && h < 4.8 ? 0 : (h > 6.9 && h < 9.6) || (h > 16 && h < 19.6) ? 1 : h > 21 || h < 6 ? 3 : 2; }
  get T() { return this.T0 + (this.jeu.temps || 0); }
  branche() {
    const j = this.jeu, C = j.circulation; // les voitures voient les rames comme des obstacles
    if (C?.maj) { const maj = C.maj.bind(C); C.maj = (dt, J, vue) => { C.actif = Math.round((C.max || 0) * debit(j.heure ?? 12)); for (const r of this.rames.values()) if (r.d < 170) for (const m of r.mods) C.obstacles.push(m); return maj(dt, J, vue); }; this.fins.push(() => { C.maj = maj; }); }
    if (j.invites) this.fins.push(j.invites.ajoute((J) => this.invite(J)));
  }
  // ---------- rames autour du joueur
  veille() {
    const { x, z } = this.jeu.J, T = this.T, n = this.service(), vues = new Set(), R = this.jeu.niveau === 'legere' ? 240 : 400, o = this.o;
    for (const q of this.trajets) { const H = GENRE[q.genre].H; for (let k = Math.ceil((T - q.D) / H - q.phase); k <= T / H - q.phase; k++) { const cle = q.cle + '#' + k, r = this.rames.get(cle); if (!r && (!n || ((k % n) + n) % n)) continue; const s = q.abscisse(T - (k + q.phase) * H - (r?.retard || 0)); if (s === null) continue; q.ou(s, o); if (this.jeu.W.dedans && !this.jeu.W.dedans(o[0], o[1], 40)) continue; const d = Math.hypot(o[0] - x, o[1] - z); if (d > (GENRE[q.genre].loin ? GENRE[q.genre].loin * R / 400 : R) + (r ? 60 : 0) && !(r && this.dans?.r === r)) continue; vues.add(cle); if (!r) this.cree(cle, q, k); } }
    for (const [c, r] of this.rames) if (!vues.has(c) && this.dans?.r !== r) this.retire(c);
  }
  cree(cle, q, k) {
    const F = this.jeu.M.vehicules.flotte, D = this.jeu.M.vehicules.modeles, L = RAMES[q.genre]; if (!L.every(([m]) => D[m])) return; const g = ((k * .618 + q.phase) % 1 + 1) % 1;
    const r = { cle, q, k, retard: 0, f: 1, v: 0, s: null, d: 0, arret: null, mods: L.map(([modele, ds, ret]) => ({ modele, ds, ret, id: F.ajoute(modele, undefined, { graine: g, salete: .12, usure: 0, girouette: q.genre === 'tram' ? 6 + 2 * Number(q.nom[1]) + q.sens : undefined }), x: 0, y: undefined, z: 0, cap: 0, tang: 0, v: 0, L: D[modele].longueur, l: 2.4, h: 3.3, m: 26000, rail: true, conducteur: true, places: D[modele].places || {}, siege: D[modele].conducteur })) }; r.mods.forEach((m) => { m.rame = r; }); this.rames.set(cle, r); this.avance(r, 0); return r;
  }
  retire(c) { const r = this.rames.get(c); if (!r) return; const F = this.jeu.M.vehicules.flotte; for (const m of r.mods) F.retire(m.id); this.passagers.oublie(r); this.rames.delete(c); }
  avance(r, dt) {
    const q = r.q, G = GENRE[q.genre], W = this.jeu.W, J = this.jeu.J; if (dt) { const b = this.gene(r) ? 0 : 1; r.f = b > r.f ? Math.min(1, r.f + dt * .22) : Math.max(0, r.f - dt * (r.v > 1 ? 1.6 / Math.max(1.6, r.v) + .12 : 1)); r.retard += dt * (1 - r.f); }
    const t = this.T - (r.k + q.phase) * G.H - r.retard, s = q.abscisse(t); if (s === null) { r.fini = true; return; } const s0 = r.s; r.s = s; r.v = dt > 0 && s0 !== null ? borne((s - s0) / dt, 0, 22) : r.v; r.arret = null; for (const a of q.arrets) if (Math.abs(a.s - s) < 2.5 && r.v < .3) r.arret = a; const o = this.o, p = this.p, F = this.jeu.M.vehicules.flotte; let d2 = 1e9;
    for (const m of r.mods) {
      const e = m.L * .36; q.ou(s + m.ds + e, o); q.ou(s + m.ds - e, p); const x = (o[0] + p[0]) / 2, z = (o[1] + p[1]) / 2, y1 = this.sol(q, o, m.ya, s + m.ds + e), y2 = this.sol(q, p, m.yb, s + m.ds - e), dx = o[0] - p[0], dz = o[1] - p[1], tg = Math.atan2(y1 - y2, Math.hypot(dx, dz)), cap = Math.atan2(dx, dz); m.ya = y1; m.yb = y2; m.x = x; m.z = z; m.y = (y1 + y2) / 2; m.cap = cap; m.tang = tg; m.v = r.v; m.vx = Math.sin(cap) * r.v; m.vz = Math.cos(cap) * r.v; d2 = Math.min(d2, Math.hypot(x - J.x, z - J.z)); const a = (this.opt ||= {});
      a.vitesse = r.v; a.tangage = m.ret ? -tg : tg; a.roulis = 0; a.braquage = 0; if (m.ret) { a.conduit = false; a.frein = 1; a.phares = undefined; a.clignotant = 0; } else { a.conduit = true; a.frein = 0; a.phares = undefined; a.clignotant = 0; } const cache = q.genre !== 'tram' && this.dans?.r !== r && q.sous(s + m.ds); m.cache = cache; F.pose(m.id, x, cache ? -300 : m.y, z, cap + (m.ret ? Math.PI : 0), a);
    } r.d = d2; if (dt) this.portes(r, dt);
  }
  /** à quai : on ouvre du côté du trottoir le plus haut, on referme trois secondes avant de partir */
  portes(r, dt) {
    const F = this.jeu.M.vehicules.flotte, G = GENRE[r.q.genre]; if (!F.coulisse || r.d > 130) return; r.tQuai = r.arret && r.v < .1 ? (r.tQuai || 0) + dt : 0; const but = r.tQuai > .7 && r.tQuai < G.arret - 3 ? 1 : 0; if (but === (r.po || 0)) return;
    if (!r.po) { const m = r.mods[0], W = this.jeu.W, h = (g) => W.h(m.x + Math.cos(m.cap) * 1.8 * g, m.z - Math.sin(m.cap) * 1.8 * g, m.y + .7); r.cote = h(1) > h(-1) + .08 ? 1 : -1; }
    r.po = but ? Math.min(1, (r.po || 0) + dt / 1.4) : Math.max(0, r.po - dt / 1.6); const k = r.po * r.po * (3 - 2 * r.po); for (const m of r.mods) F.coulisse(m.id, (r.cote > 0) !== !!m.ret ? 'g' : 'd', k);
  }
  /** hauteur du rail : le sol (ou le pont) ; funiculaire sous terre : une pente régulière d'un bout à l'autre du tunnel */
  sol(q, o, y0, s) {
    const W = this.jeu.W; if (q.alt) return q.altitude(s); if (q.genre !== 'tram') { for (const [a, b, ya, yb] of (q.pente ||= this.pente(q))) if (s >= a && s <= b) return ya + ((yb - ya) * (s - a)) / (b - a); y0 = y0 < -99 ? undefined : y0; }
    const h = W.h(o[0], o[1], y0); return y0 === undefined ? h : y0 + borne(h - y0, -.12, .12);
  }
  pente(q) { if (q.alt) return q.tunnels.map(([a, b]) => [a, b, q.altitude(a), q.altitude(b)]); const W = this.jeu.W, o = [0, 0, 0, 0], h = (s) => { q.ou(borne(s, 0, q.L), o); return W.h(o[0], o[1]); }; return q.tunnels.map(([a, b]) => [a - 4, b + 4, a < 5 ? h(0) - 4 : h(a - 4), b > q.L - 5 ? h(q.L) - 4 : h(b + 4)]); } // raccord à quatre mètres de la bouche : au ras du portail, le relief mesuré est celui du mur
  /** quelqu'un ou une voiture sur la voie, devant ? */
  gene(r) {
    const j = this.jeu, m = r.mods[0], s = Math.sin(m.cap), c = Math.cos(m.cap), lim = 5 + r.v * 1.4 + r.v * r.v / 2.6, vu = (x, z, l) => { const dx = x - m.x, dz = z - m.z, u = dx * s + dz * c - m.L / 2, w = Math.abs(dx * c - dz * s); return u > -.5 && u < lim && w < 1.35 + l; }; if (this.dans?.r === r || q_(r)) return false; if (vu(j.J.x, j.J.z, j.J.pied ? .4 : .9)) return true; const P = j.perso; if (P && P !== j.vehicules.joueur && vu(P.x, P.z, .9)) return true;
    for (const v of j.circulation?.cars || []) if (Math.abs(v.x - m.x) < 60 && Math.abs(v.z - m.z) < 60 && (v.v || 0) < 2.5 && vu(v.x, v.z, .8)) return true; return false;
  }
  /** silhouettes dans les rames où il n'y a pas de vrais personnages : conducteur devant, voyageurs selon l'heure */
  occupe(occ) { const n = this.service(); (this.station?.ids || []).forEach((i, k) => occ.set(i, k ? 2 : 3)); for (const r of this.rames.values()) { if (this.passagers.l.has(r.cle + ':c') || this.dans?.r === r) continue; r.mods.forEach((m, i) => { const b = (i ? 0 : 1) | (n && (n < 3 || i % 2) ? 2 : 0); if (b) occ.set(m.id, b); }); } }
  // ---------- monter, voyager, descendre
  invite(J) {
    if (this.dans) { const r = this.dans.r, a = r.arret; return { d: 0, priorite: 3, texte: a ? `Descendre à ${a.nom}` : r.v > .3 ? `Prochain arrêt : ${this.suivant(r)?.nom || 'terminus'}` : 'Descendre', action: () => (a || r.v < .3 ? this.descend() : null) }; }
    if (!J.pied) return null; let b = null, bd = 2.1; for (const r of this.rames.values()) { if (!r.arret || r.v > .2 || r.d > 24) continue; for (const m of r.mods) { const dx = J.x - m.x, dz = J.z - m.z, s = Math.sin(m.cap), c = Math.cos(m.cap), u = Math.abs(dx * s + dz * c), w = Math.abs(dx * c - dz * s), d = Math.hypot(Math.max(0, u - m.L / 2), Math.max(0, w - m.l / 2)); if (d < bd) { bd = d; b = [r, m]; } } }
    if (b) { const [r, m] = b; return { d: bd, priorite: 1, texte: `Monter : ${GENRE[r.q.genre].titre} ${r.q.nom} vers ${r.q.vers}`, action: () => this.monte(r, m) }; }
    for (const q of this.arretsPres) if (Math.hypot(q.x - J.x, q.z - J.z) < (q.funi ? 7 : 5)) { if (q.funi) { if (q.a === q.q.arrets.at(-1)) continue; const n = this.service(); return { d: 1.4, texte: n ? `Prendre le funiculaire ${q.q.nom} vers ${q.q.vers}` : `Funiculaire ${q.q.nom} : premier départ à 5 h`, action: () => { if (n) this.embarque(q); } }; } const w = this.attente(q); if (w.length) return { d: 1.5, texte: `${q.nom} : ${w.map((a) => `${a.nom} ${a.vers} ${a.t < 45 ? 'à l’approche' : Math.max(1, Math.round(a.t / 60)) + ' min'}`).join(', ')}. Attendre`, action: () => { const t = Math.min(...w.map((a) => a.t)); if (t > 12) this.jeu.ui.fondu(q.nom, () => { this.T0 += t - 9; this.veille(); }); } }; }
    return null;
  }
  attente(q) { const n = this.service(); if (!n) return []; const T = this.T; return this.trajets.flatMap((t) => { const a = t.arrets.find((e) => e.nom === q.nom); if (!a || a === t.arrets.at(-1)) return []; const w = t.prochain(a, T, GENRE[t.genre].H, (k) => ((k % n) + n) % n === 0); return w < 1500 ? [{ nom: t.nom, vers: t.vers, t: w }] : []; }).sort((a, b) => a.t - b.t).slice(0, 2); }
  suivant(r) { return r.q.arrets.find((a) => a.s > r.s + 3); }
  monte(r, m) {
    const j = this.jeu, M = j.marcheur; this.dans = { r, m, x: m.modele === 'funiculaire' ? .30 : m.modele.startsWith('train') ? .35 : .12, z: m.modele === 'tram_nacelle' ? .35 : m.modele === 'tram_tete' ? -2.2 : m.modele === 'funiculaire' ? 3.5 : 0, y: m.modele === 'funiculaire' ? .82 : m.modele.startsWith('train') ? 1.28 : .38, cap0: m.cap, dit: null }; j.piloteMarche = () => FIXE; M.montre?.(false); if ('lacet' in M) M.lacet = m.cap + (r.q.genre === 'funi' ? 0 : .8); { const h = r.q.genre === 'funi' ? -.05 : 0; if (M.r && 'camTan' in M.r) M.r.camTan = -h; else if (Object.getOwnPropertyDescriptor(M, 'hauteur')?.writable) M.hauteur = h; } j.son?.('portiere'); this.dans.cam = (c) => this.regarde(c); j.cameraPrise = this.dans.cam; if (r.q.genre !== 'tram') this.gaine(r.q); j.bus?.emet('monte_tram', { ligne: r.q.nom, arret: r.arret?.nom }); this.suit(0);
  }
  /** le voyageur suit sa caisse ; la vue tourne avec elle */
  suit() {
    const D = this.dans, m = D.m, j = this.jeu, M = j.marcheur, s = Math.sin(m.cap), c = Math.cos(m.cap), t = Math.tan(m.tang) * D.z, x = m.x + c * D.x + s * D.z, z = m.z - s * D.x + c * D.z, y = m.y + D.y + t, R = M.r; if (R) { R.x = x; R.z = z; R.y = y; R.synchro?.(); } M.position?.set?.(x, y, z); const J = j.J; J.x = x; J.y = y; J.z = z; J.entite.x = x; J.entite.y = y; J.entite.z = z; const d = Math.atan2(Math.sin(m.cap - D.cap0), Math.cos(m.cap - D.cap0)); D.cap0 = m.cap; if (d && 'lacet' in M) M.lacet += d; const n = this.suivant(D.r); if (n && D.r.v > 2 && D.dit !== n) { D.dit = n; j.ui?.toast?.(`Prochain arrêt : ${n.nom}`); }
  }
  regarde(c) { const D = this.dans; if (!D) return; if (D.r.q.genre !== 'tram') this.ombre(D.r.q.sous(D.r.s + D.z)); const M = this.jeu.marcheur, a = M.lacet ?? D.m.cap, h = borne(M.hauteur ?? 0, -.9, .6), J = this.jeu.J, b = Math.sin((this.jeu.temps || 0) * 7) * .004 * Math.min(1, D.r.v / 6); /* l'œil penche avec la caisse : dans un funiculaire, c'est la ville qui est de travers */ const m = D.m, p = m.tang * .9, hp = h + p * Math.cos(a - m.cap), sp = Math.sin(p); c.up.set(-Math.sin(m.cap) * sp, Math.cos(p), -Math.cos(m.cap) * sp); c.position.set(J.x, J.y + 1.60 + b, J.z); c.fov = 66; c.lookAt(J.x + Math.sin(a) * Math.cos(hp), J.y + 1.60 + b + Math.sin(hp), J.z + Math.cos(a) * Math.cos(hp)); }
  descend() {
    const D = this.dans, j = this.jeu; if (!D) return; if (D.r.q.genre === 'funi' && D.r.arret && j.ui?.fondu && !D.sort) { D.sort = true; const e = { x: D.m.x, z: D.m.z, a: D.r.arret }; this.porte(e); j.ui.fondu(D.r.arret.nom, () => this.pose(e.x, j.W.h(e.x, e.z), e.z, D.m.cap)); return; }
    const m = D.m, s = Math.sin(m.cap), c = Math.cos(m.cap), W = j.W, a = D.r.arret; let g = -1; if (a) { const q = this.arretsPres.find((e) => e.nom === a.nom); if (q) g = Math.sign((q.x - m.x) * c - (q.z - m.z) * s) || -1; } // on descend du côté du quai
    const lib = (k) => { const x = m.x + c * k * 2.15 + s * D.z, z = m.z - s * k * 2.15 + c * D.z; return W.batimentA?.(x, z) || W.surEau?.(x, z) ? null : [x, z]; }, p = lib(g) || lib(-g) || [m.x + c * g * 2.15, m.z - s * g * 2.15]; this.pose(p[0], W.h(p[0], p[1], m.y), p[1], m.cap + g * Math.PI / 2);
  }
  /** rend le joueur à la rue */
  pose(x, y, z, cap) { const D = this.dans, j = this.jeu, M = j.marcheur; this.dans = null; this.ombre(false); this.otGaine(); if (D && j.cameraPrise === D.cam) j.cameraPrise = null; j.piloteMarche = null; M.place(x, y, z, cap); M.montre?.(true); if (j.cam) j.cam.saut = true; j.son?.('portiere'); }
  /** porte d'une station de funiculaire : le passage piéton le plus proche du quai */
  porte(e) { const a = e.a.porte ||= (() => { const p = this.jeu.partie?.accroche?.(e.x, e.z, true); return p && Math.hypot(p.x - e.x, p.z - e.z) < 60 ? { x: p.x, z: p.z } : { x: e.x, z: e.z }; })(); e.x = a.x; e.z = a.z; }
  /** on entre dans la station, on attend la rame, on monte ; elle part cinq secondes plus tard */
  async embarque(e) {
    const j = this.jeu, n = this.service(), w = e.q.prochain(e.a, this.T, GENRE.funi.H, (k) => ((k % n) + n) % n === 0); if (!n || w > 1500) { j.ui?.toast?.('Le funiculaire ne circule plus à cette heure'); return; }
    await j.ui.fondu(`${e.q.nom} vers ${e.q.vers}`, () => { this.T0 += w + GENRE.funi.arret - 5; this.veille(); const r = [...this.rames.values()].find((c) => c.q === e.q && Math.abs(c.s - e.a.s) < 4); if (r) this.monte(r, r.mods[0]); });
  }
  /** le tunnel vu de la rame : une voûte de pierre, une lampe tous les quatorze mètres, le long de tout le trajet */
  gaine(q) {
    if (this.tunnel?.q === q) return; this.otGaine(); const P = [], C = [], I = [], e_ = q.genre === 'train' ? 1.45 : 1, F = [[-1.95, -.35], [-2.15, 1.4], [-1.95, 2.9], [-1.2, 3.95], [0, 4.3], [1.2, 3.95], [1.95, 2.9], [2.15, 1.4], [1.95, -.35], [-1.95, -.35]].map((c) => [c[0] * e_, c[1] * e_]), k = F.length, o = this.o; q.ou(0, o); const x0 = o[0], z0 = o[1];
    for (const [a, b, ya, yb] of (q.pente ||= this.pente(q))) { const n = Math.ceil((b - a) / 2), d0 = P.length / 3; for (let i = 0; i <= n; i++) { const s = a + ((b - a) * i) / n, y = ya + ((yb - ya) * i) / n; q.ou(s, o); const c = Math.cos(o[2]), d = -Math.sin(o[2]), u = (((s % 14) + 14) % 14) - 7, e = 1 / (1 + (u / 1.9) ** 2); for (const [w, h] of F) { const l = (.030 + .55 * e * (w > .5 ? 1 : w > -.5 ? .5 : .30) * (h > 1 ? 1 : .45)) * (.82 + .36 * Math.abs(Math.sin(s * 12.9 + w * 78.2 + h * 37.7))); P.push(o[0] + c * w - x0, y + h, o[1] + d * w - z0); C.push(l, l * .86, l * .66); } if (i) for (let f = 0; f < k - 1; f++) { const p = d0 + (i - 1) * k + f, r = p + k; I.push(p, r, p + 1, p + 1, r, r + 1); } }
      for (let s = Math.ceil(a / 14) * 14 + 7; s < b; s += 14) { const y = ya + ((yb - ya) * (s - a)) / (b - a) + 2.75, g = P.length / 3; for (const [ds, dy] of [[-.32, 0], [.32, 0], [.32, .12], [-.32, .12]]) { q.ou(s + ds, o); P.push(o[0] + Math.cos(o[2]) * 1.86 * e_ - x0, y + dy, o[1] - Math.sin(o[2]) * 1.86 * e_ - z0); C.push(5, 4.2, 2.9); } I.push(g, g + 1, g + 2, g, g + 2, g + 3); } }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); G.setIndex(I); const m = new THREE.Mesh(G, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false })); m.name = 'tunnel_funiculaire'; m.position.set(x0, 0, z0); m.frustumCulled = false; this.jeu.ctx.scene.add(m); this.tunnel = { q, m };
  }
  otGaine() { const T = this.tunnel; if (!T) return; this.jeu.ctx.scene.remove(T.m); T.m.geometry.dispose(); T.m.material.dispose(); this.tunnel = null; }
  /** sous terre, la lumière d'une pièce : plus de ciel, les lampes du tunnel et de la rame */
  ombre(oui) { if (!!oui === !!this.noir) return; this.noir = !!oui; this.jeu.ctx.R?.interieur?.(!!oui, { lumiere: .30, couleur: 0xffe6c4, expo: 1, duree: .5 }); }
  // ---------- voies dessinées autour du joueur : deux rails et leur gorge, posés sur le sol réel
  poseVoies() {
    const { x, z } = this.jeu.J; if (Math.hypot(x - this.vx, z - this.vz) < 70) return; this.vx = x; this.vz = z; const R = this.jeu.niveau === 'legere' ? 130 : 230, W = this.jeu.W, P = [], N = [], C = [], I = [], F = [], o = this.o; this.arretsPres = []; const faits = new Map();
    for (const q of this.trajets) {
      for (const a of q.arrets) { q.ou(a.s, o); if (Math.hypot(o[0] - x, o[1] - z) < 160) { const e = { nom: a.nom, x: o[0] + Math.cos(o[2]) * -2.4, z: o[1] + Math.sin(o[2]) * 2.4, q, a, funi: q.genre === 'funi' }; if (e.funi) this.porte(e); this.arretsPres.push(e); } } let av = null, y0, fil = null; const fu = q.genre !== 'tram';
      for (let s = 0; s < q.L; s += 3) { q.ou(s, o); if (Math.abs(o[0] - x) > R || Math.abs(o[1] - z) > R) { av = null; y0 = undefined; s += 24; continue; } if (fu && q.sous(s)) { av = null; y0 = undefined; continue; } const k = Math.round(o[0] / 1.2) * 65536 + Math.round(o[1] / 1.2); if (faits.has(k) && faits.get(k) !== q) { av = null; continue; } faits.set(k, q); // deux lignes sur la même voie : dessinée une fois
        const c = Math.cos(o[2]), n = -Math.sin(o[2]), base = P.length / 3; y0 = W.h(o[0], o[1], y0); for (const g of [.7175, -.7175]) { const e = Math.sign(g); for (const [w, noir] of [[g + e * .034, 0], [g - e * .034, 0], [g - e * .034, 1], [g - e * .075, 1]]) { const px = o[0] + c * w, pz = o[1] + n * w; P.push(px - x, W.h(px, pz, y0) + .018, pz - z); N.push(0, 1, 0); const v = noir ? .02 : .42; C.push(v, v, v * 1.02); } }
        if (!fu) { const u = (s % 39) / 39, f = [o[0] - x, y0 + 5.78, o[1] - z, y0 + 6.35 + .62 * (2 * u - 1) ** 2, s]; if (av !== null && fil && f[4] - fil[4] === 3) { F.push(fil[0], fil[1], fil[2], f[0], f[1], f[2], fil[0], fil[3], fil[2], f[0], f[3], f[2]); if (s % 9 === 0) F.push(f[0], f[1], f[2], f[0], f[3], f[2]); } fil = f; } // fil de contact, porteur et pendules
        if (av !== null) for (const d of [0, 2, 4, 6]) { const a = av + d, b = base + d; if (d < 4) I.push(a, a + 1, b, a + 1, b + 1, b); else I.push(a, b, a + 1, a + 1, b, b + 1); } av = base; }
    }
    for (const m of [this.voie, this.fils]) if (m) { this.jeu.ctx.scene.remove(m); m.geometry.dispose(); } this.fils = null; if (!I.length) { this.voie = null; return; }
    if (F.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(F, 3)); this.fils = new THREE.LineSegments(g, (this.matF ||= new THREE.LineBasicMaterial({ color: 0x0c0d0f, transparent: true, opacity: .75 }))); this.fils.name = 'catenaire'; this.fils.position.set(x, 0, z); this.jeu.ctx.scene.add(this.fils); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); G.setIndex(I);
    if (!this.mat) { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .34, metalness: .75, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); m.name = 'rails'; this.mat = this.jeu.ctx.mat?.prepare?.(m) || m; } this.voie = new THREE.Mesh(G, this.mat); this.voie.name = 'rails'; this.voie.position.set(x, 0, z); this.voie.receiveShadow = true; this.jeu.ctx.scene.add(this.voie);
  }
  // ---------- métro : dans une station, une rame arrive, attend, repart
  metroEnStation(dt) {
    const j = this.jeu, c = j.J.salle, I = j.interieurs, F = j.M.vehicules.flotte; if (!c || !/^metro_/.test(c) || !I?.points) { if (this.station) this.fermeStation(); return; }
    if (this.station?.c !== c) { this.fermeStation(); if (!j.M.vehicules.modeles.metro) return; const p = I.points(c); if (!p.quai_a || !p.quai_b || !p.tunnel_a || !p.tunnel_b) return; const A = p.quai_a, B = p.quai_b; let nx = B.x - A.x, nz = B.z - A.z; const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl; let ux = p.tunnel_b.x - p.tunnel_a.x, uz = p.tunnel_b.z - p.tunnel_a.z; const k = ux * nx + uz * nz; ux -= k * nx; uz -= k * nz; const cap = Math.atan2(ux, uz); // la voie passe entre les deux quais
      this.station = { c, x: (A.x + B.x) / 2, y: A.y - 1.2, z: (A.z + B.z) / 2, cap, t: 6, etat: 'vide', s: -120, v: 0, sens: 1, ids: null, nom: { metro_bellecour: ['D', 'Gare de Vaise', 'Gare de Vénissieux'], metro_vieux_lyon: ['D', 'Gare de Vaise', 'Gare de Vénissieux'], metro_croix_rousse: ['C', 'Cuire', 'Hôtel de Ville'] }[c] || ['A', 'Perrache', 'Vaulx-en-Velin'] }; j.M.vehicules.precharge(['metro', 'metro_inter']); }
    const S = this.station; S.t -= dt; if (S.etat === 'vide' && S.t <= 0) { S.etat = 'arrive'; S.s = -95; S.v = 13; S.ids = RAMES.metro.map(([m]) => F.ajoute(m, undefined, { graine: .3 + S.sens * .1, salete: .15, usure: 0, girouette: S.nom[0] === 'C' ? (S.sens > 0 ? 22 : 23) : S.sens > 0 ? 20 : 21 })); j.son?.('metro'); }
    if (S.etat === 'arrive') { S.v = Math.sqrt(Math.max(.05, 2 * .95 * Math.max(0, -S.s))); S.v = Math.min(13, S.v); S.s += S.v * dt; if (S.s > -.03) { S.s = 0; S.v = 0; S.etat = 'quai'; S.t = 20; j.son?.('portiere'); } } else if (S.etat === 'quai' && S.t <= 0) { S.etat = 'part'; j.son?.('portiere'); } else if (S.etat === 'part') { S.v = Math.min(14, S.v + 1.05 * dt); S.s += S.v * dt; if (S.s > 100) { for (const i of S.ids) F.retire(i); S.ids = null; S.etat = 'vide'; S.t = 28; S.sens *= -1; } }
    if (S.ids && F.coulisse) { const but = S.etat === 'quai' && S.t < 19.2 && S.t > 2.4 ? 1 : 0; if (but !== (S.po || 0)) { if (!S.po) { const J = j.J, u = (J.x - S.x) * Math.cos(S.cap) - (J.z - S.z) * Math.sin(S.cap); S.cote = (u > 0 ? 1 : -1) * S.sens; } S.po = but ? Math.min(1, (S.po || 0) + dt / 1.4) : Math.max(0, S.po - dt / 1.6); RAMES.metro.forEach(([, , ret], i) => F.coulisse(S.ids[i], (S.cote > 0) !== !!ret ? 'g' : 'd', S.po * S.po * (3 - 2 * S.po))); } } else S.po = 0;
    if (S.ids) { const cap = S.cap + (S.sens < 0 ? Math.PI : 0), s = Math.sin(cap), k = Math.cos(cap); RAMES.metro.forEach(([, ds, ret], i) => { const d = S.s + ds; F.pose(S.ids[i], S.x + s * d, S.y, S.z + k * d, cap + (ret ? Math.PI : 0), { vitesse: S.v, conduit: !ret, frein: ret ? 1 : 0, phares: ret ? undefined : 1 }); }); }
  }
  fermeStation() { const S = this.station; if (S?.ids) for (const i of S.ids) this.jeu.M.vehicules.flotte.retire(i); this.station = null; }
  inviteMetro(J) { const S = this.station; if (!S || S.etat !== 'quai' || !J.pied) return null; const V = { metro_bellecour: ['metro_vieux_lyon', 'Vieux Lyon'], metro_vieux_lyon: ['metro_bellecour', 'Bellecour'], metro_croix_rousse: ['metro_bellecour', 'Bellecour, par l’Hôtel de Ville'] }[S.c]; if (!V || Math.hypot(J.x - S.x, J.z - S.z) > 26) return null; return { d: .8, priorite: 1, texte: `Monter : ligne ${S.nom[0]} vers ${V[1]}`, action: async () => { this.jeu.bloque('metro'); try { await this.jeu.ui.fondu(V[1], async () => { this.fermeStation(); await this.jeu.interieurs.entre(V[0], { par: 'quai_a', fondu: false }); }, 1.4); } finally { this.jeu.debloque('metro'); } } }; }
  // ---------- à chaque pas
  maj(dt) {
    if (!this.trajets.length) return; const j = this.jeu; if ((this.t -= dt) <= 0) { this.t = .5; if (!j.J.salle) { this.veille(); this.poseVoies(); } }
    if (!j.J.salle) { for (const [c, r] of this.rames) { this.avance(r, dt); if (r.fini) { if (this.dans?.r === r) this.descend(); this.retire(c); } } if (this.dans) this.suit(); else this.heurts(); this.passagers.maj(dt, this.rames); } this.metroEnStation(dt); if (!this.m1 && this.station) { this.m1 = true; this.fins.push(j.invites.ajoute((J) => this.inviteMetro(J))); }
  }
  /** une rame ne se traverse pas : voiture repoussée, piéton écarté ou renversé */
  heurts() {
    const j = this.jeu, J = j.J; for (const r of this.rames.values()) { if (r.d > 40) continue; if (!J.pied && j.V && j.vehicules.joueur) { const t = chocs(j.V, r.mods, RIEN); if (t && t.force > 2.5) j.vehicules.joueur.vie = Math.max(1, (j.vehicules.joueur.vie ?? 100) - t.force * 1.5); continue; }
      if (J.pied) for (const m of r.mods) { const dx = J.x - m.x, dz = J.z - m.z, s = Math.sin(m.cap), c = Math.cos(m.cap), u = dx * s + dz * c, w = dx * c - dz * s, hu = m.L / 2 + .32, hw = m.l / 2 + .32; if (Math.abs(u) > hu || Math.abs(w) > hw || Math.abs(J.y - m.y) > 2.5) continue; const lat = hw - Math.abs(w), lon = hu - Math.abs(u); let k = lat < lon || r.v < .5 ? [c * Math.sign(w || 1) * lat, -s * Math.sign(w || 1) * lat] : [s * Math.sign(u) * lon, c * Math.sign(u) * lon]; const R = j.marcheur.r; if (R) { R.x += k[0]; R.z += k[1]; } j.marcheur.position?.set?.(J.x + k[0], J.y, J.z + k[1]); if (r.v > 3 && lon < lat + .5 && !(J.entite.tRenverse > (j.temps || 0) - 1.5)) { J.entite.tRenverse = j.temps; j.entites?.frappe?.(J.entite, { type: 'choc', degats: r.v * 7, partie: 'torse', x: J.x, y: J.y + .8, z: J.z, dx: s, dy: .3, dz: c, force: r.v }); } } }
  }
  dispose() { if (this.dans) this.pose(this.dans.m.x, this.jeu.W.h(this.dans.m.x, this.dans.m.z), this.dans.m.z, this.dans.m.cap); for (const c of [...this.rames.keys()]) this.retire(c); this.fermeStation(); this.passagers.dispose(); for (const f of this.fins) f?.(); for (const m of [this.voie, this.fils]) if (m) { this.jeu.ctx.scene.remove(m); m.geometry.dispose(); } }
}
