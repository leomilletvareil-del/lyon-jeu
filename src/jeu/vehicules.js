// Tous les véhicules de la ville sous une seule main : circulation, voitures garées, véhicules dirigés (police, missions, clans), celui du joueur.
// Un véhicule garde le même objet toute sa vie ; seul `etat` change : 'roule' | 'gare' | 'pilote' | 'joueur' | 'epave'.
import { borne } from './outils.js';

const LETTRES = 'ABCDEFGHJKLMNPQRSTVWXYZ', FUMEE = 45, AVANT_BOUM = 7;
const HAUTEURS = { bus: 3.05, utilitaire: 1.98, suv: 1.68, scooter: 1.15, velo: 1.1, sportive: 1.28 };
export const DEUX_ROUES = /^(velo|scooter|moto|trottinette)/;
export const masseDe = (m, L) => (m === 'bus' ? 11000 : /^(camion|benne|pompiers)/.test(m) ? 9000 : L < 2.4 ? (m === 'velo' ? 90 : 160) : /util|fourg|ambul/.test(m) ? 2000 : m === 'suv' ? 1700 : 1300);
let nPlaque = Math.floor(Math.random() * 90000);
const plaque = () => { const n = (nPlaque = (nPlaque + 7919) % 270000), l = LETTRES.length, a = Math.floor(n / 999), q = a % l, r = Math.floor(a / l) % l; return `${LETTRES[(q * 7 + 3) % l]}${LETTRES[r]}-${String((n % 999) + 1).padStart(3, '0')}-${LETTRES[(r * 5 + q) % l]}${LETTRES[q]}`; };

/** fabrique un véhicule : tous les champs, toujours dans le même ordre (circulation, stationnement et pilotes s'en servent) */
export function neuf(parc, modele, coul, x, y, z, cap) {
  const [L, l] = parc.gabarit(modele), deux = DEUX_ROUES.test(modele);
  return {
    id: -1, cle: null, modele, coul, plaque: plaque(), L, l, h: parc.hauteur?.(modele) || HAUTEURS[modele] || 1.48, m: masseDe(modele, L), emp: L * 0.6, deux,
    x, y, z, cap, v: 0, vx: 0, vz: 0, tang: 0, roul: 0, a: 0, braq: 0, tour: 0, frein: 0, clign: 0, gyro: false, phares: undefined,
    etat: 'gare', garee: false, eteint: true, verrou: false, perso: false, mission: false, garde: false, police: false, camp: 'civil',
    conducteur: null, passagers: [], vie: 100, pneus: [1, 1, 1, 1], vitres: 0, feu: 0, fuite: 0, casse: null, identite: null, enfonce: 0, vieC: 100, alarme: 0, choc: null, entite: null, V: null, P: null, ordre: null,
    // circulation : file suivie, position dessus, humeur du conducteur, décision en cours
    F: null, prec: null, suiv: null, s: 0, dec: 0, decC: 0, base: 0, humeur: 1, T: 1.3, bloc: 0, tKlax: 0, tDec: 0, dts: 0.1, lim: 99, gap: 1e9, vd: 0, hit: null, gene: null, arret: 0, vuArret: null, passe: 0, fantome: 0, virage: 0, kVoulu: 0,
    noeud: null, rouge: false, cede: false, tAtt: 0, clignF: 0, clignK: 0, clignS: 0, tFile: 0, perdu: false, nEpave: 0, tangS: 0, poseY: false, peur: 0, serre: 0, livre: 0, tLivre: 99, double: null, colere: 0, klaxonne: 0, sorti: false, vole: false, mortAuVolant: null, equipage: 0,
  };
}

// Tous les champs chiffrés deviennent des nombres à virgule dès le départ : sinon le moteur JavaScript recompile les boucles chaudes à chaque champ qui passe de 0 à 0,3.
{ const q = neuf({ gabarit: () => [4.4, 1.8] }, 'berline', '', 0.5, 0.5, 0.5, 0.5); for (const k in q) if (typeof q[k] === 'number' && k !== 'id') q[k] = 0.123; }

const T = { t: 0, partie: null };                               // réponse réutilisée des tests de tir
/** entrée d'une demi-droite dans une boîte alignée ; -1 si elle passe à côté. face : 0 avant ou arrière, 1 côté, 2 dessus ou dessous */
let face = 0;
function boite(u, w, y, du, dw, dy, u0, u1, w0, w1, y0, y1, tm) {
  let a = 0, b = tm; face = -1;
  if (Math.abs(du) < 1e-9) { if (u < u0 || u > u1) return -1; } else { let p = (u0 - u) / du, q = (u1 - u) / du; if (p > q) { const r = p; p = q; q = r; } if (p > a) { a = p; face = 0; } if (q < b) b = q; }
  if (Math.abs(dw) < 1e-9) { if (w < w0 || w > w1) return -1; } else { let p = (w0 - w) / dw, q = (w1 - w) / dw; if (p > q) { const r = p; p = q; q = r; } if (p > a) { a = p; face = 1; } if (q < b) b = q; }
  if (Math.abs(dy) < 1e-9) { if (y < y0 || y > y1) return -1; } else { let p = (y0 - y) / dy, q = (y1 - y) / dy; if (p > q) { const r = p; p = q; q = r; } if (p > a) { a = p; face = 2; } if (q < b) b = q; }
  return a > b ? -1 : a;
}
/** partie touchée par un tir : caisse basse, habitacle, roues, moteur, réservoir, conducteur */
function partieTouchee(v, o, d, tm) {
  const s = Math.sin(v.cap), c = Math.cos(v.cap), px = o.x - v.x, pz = o.z - v.z, y = o.y - v.y, u = px * s + pz * c, w = px * c - pz * s, du = d.x * s + d.z * c, dw = d.x * c - d.z * s, dy = d.y, hu = v.L / 2, hw = v.l / 2, H = v.h, haut = H > 1.75;
  if (v.deux) {                                                  // deux-roues : le cycliste d'abord, puis la machine
    const t = boite(u, w, y, du, dw, dy, -0.35, 0.35, -0.28, 0.28, 0.75, 1.75, tm); if (t >= 0 && v.conducteur) { T.t = t; T.partie = 'passager'; return T; }
    const q = boite(u, w, y, du, dw, dy, -hu, hu, -0.2, 0.2, 0, 1, tm); if (q < 0) return null; const U = u + du * q; T.t = q; T.partie = U > hu * 0.45 ? 'pneu0' : U < -hu * 0.45 ? 'pneu2' : 'caisse'; return T;
  }
  const ceinture = haut ? H * 0.5 : H * 0.6, tb = boite(u, w, y, du, dw, dy, -hu, hu, -hw, hw, 0.16, ceinture, tm), fb = face;
  const u0 = haut ? -hu : -hu * 0.74, u1 = haut ? hu * 0.86 : hu * 0.42, tc = boite(u, w, y, du, dw, dy, u0, u1, -hw * 0.86, hw * 0.86, ceinture, H, tm), fc = face;
  if (tb < 0 && tc < 0) return null;
  if (tb >= 0 && (tc < 0 || tb <= tc)) {
    const U = u + du * tb, Y = y + dy * tb, W = w + dw * tb, e = v.emp / 2; T.t = tb;
    if (fb !== 2 && Y < 0.68 && Math.abs(W) > hw * 0.62 && Math.min(Math.abs(U - e), Math.abs(U + e)) < 0.36) { T.partie = (U > 0 ? 0 : 2) + (W > 0 ? 0 : 1) ? 'pneu' + ((U > 0 ? 0 : 2) + (W > 0 ? 0 : 1)) : 'pneu0'; return T; }
    T.partie = U > hu * 0.5 && Y > 0.38 ? 'moteur' : U < -hu * 0.58 && W < 0 && Y > 0.3 && Math.abs(U + hu * 0.72) < 0.32 ? 'reservoir' : 'caisse'; return T;
  }
  T.t = tc; if (fc === 2 || (haut && u + du * tc < hu * 0.12)) { T.partie = 'caisse'; return T; }
  // à travers la vitre : le conducteur est à gauche, à hauteur de poitrine et de tête
  if (v.conducteur) { const cu = haut ? hu * 0.45 : 0.02, cw = 0.36, cy = haut ? H * 0.66 : H * 0.72, k = (cu - u) * du + (cw - w) * dw + (cy - y) * dy; if (k > 0 && Math.hypot(u + du * k - cu, w + dw * k - cw, (y + dy * k - cy) * 0.7) < 0.27) { T.partie = 'passager'; return T; } }
  T.partie = 'vitre'; return T;
}

const oc = { conducteur: null }; const occupant = (M, v) => { oc.conducteur = M.modeles?.[v.modele]?.conducteur?.bassin || null; return oc; };
/** cible d'un véhicule dans jeu.entites : lit ses champs, ne les recopie pas */
export class CibleVehicule {
  get pose_() { return this.v.garee && !this.v.choc; }
  constructor(v, G) { this.k_ = -1e9; this.case_ = null; this.v = v; this.G = G; this.genre = 'vehicule'; this.id = undefined; this.mort = false; this.invincible = false; this.vieMax = 100; }
  get x() { return this.v.x; } get y() { return this.v.y; } get z() { return this.v.z; } get cap() { return this.v.cap; } get vx() { return this.v.vx; } get vz() { return this.v.vz; }
  get L() { return this.v.L; } get l() { return this.v.l; } get h() { return this.v.h; } get r() { return this.v.L / 2; } get camp() { return this.v.camp; } get vie() { return this.v.vie; } set vie(n) { this.v.vie = n; }
  /** test fin de l'équipe VÉHICULES (chaque vitre, chaque panneau, ce qu'il y a derrière) ; sinon boîtes simples */
  parties(o, d, tm) { const v = this.v, M = this.G.jeu.M.vehicules; if (M.parties) { const x = v === this.G.joueur ? this.G.jeu.vis.o : v.id; if (x !== null && x !== -1) { const q = v.conducteur || (v === this.G.joueur && !this.G.jeu.J.pied) ? occupant(M, v) : null, r = M.parties(x, o, d, tm, q); if (r) return r; } } return partieTouchee(v, o, d, tm); }
  touche(coup) { this.G.touche(this.v, coup); return true; }
}

export class Vehicules {
  constructor(jeu, { circulation, garees, pilotes }) {
    Object.assign(this, { jeu, circulation, garees, pilotes }); this.joueur = null; this.malades = new Set(); this.n = 0; this.epaves = [];
    for (const q of [circulation, garees]) { q.quandNait = (v) => this.inscrit(v); q.quandPart = (v) => this.oublie(v); }
  }
  // ---------- registre
  inscrit(v) { if (!v.entite) v.entite = new CibleVehicule(v, this); this.jeu.entites.ajoute(v.entite); this.jeu.bus.emet('vehicule', { v, etat: v.etat }); return v; }
  oublie(v) { if (v.entite) this.jeu.entites.retire(v.entite); this.malades.delete(v); this.jeu.bus.emet('retire_vehicule', { v }); }
  etat(v, e) { if (v.etat === e) return; v.etat = e; v.garee = e === 'gare' || e === 'epave'; this.jeu.bus.emet('vehicule', { v, etat: e }); }
  *tous() { if (this.joueur) yield this.joueur; yield* this.pilotes.l; yield* this.circulation.cars; yield* this.garees.l; }
  /** véhicules à moins de r mètres, tous états confondus */
  pres(x, z, r, si = null, out = []) {
    const v = this.joueur, R = r * r; if (v && (v.x - x) * (v.x - x) + (v.z - z) * (v.z - z) < R && (!si || si(v))) out.push(v);
    for (let k = 0; k < 3; k++) { const l = k === 0 ? this.pilotes.l : k === 1 ? this.circulation.cars : this.garees.l; for (let i = 0; i < l.length; i++) { const v = l[i], dx = v.x - x, dz = v.z - z; if (dx < r && dx > -r && dz < r && dz > -r && dx * dx + dz * dz < R && (!si || si(v))) out.push(v); } } return out;
  }
  proche(x, z, r = 30, si = null) { let b = null, m = r * r; for (const v of this.tous()) { const d = (v.x - x) ** 2 + (v.z - z) ** 2; if (d < m && (!si || si(v))) { m = d; b = v; } } return b; }
  existe(v) { return v === this.joueur || v?.etat === 'pilote' ? this.pilotes.l.includes(v) || v === this.joueur : v?.etat === 'roule' ? this.circulation.cars.includes(v) : this.garees.vus.has(v?.cle); }

  // ---------- naissance et fin
  cree({ modele = 'berline', couleur, coul, x, z, y, cap = 0, verrou = false, conducteur = null, perso = false, mission = false, garde = mission || perso, camp = 'civil', ...plus } = {}) {
    const v = this.garees.gare('v' + ++this.n, modele, couleur || coul || this.circulation.couleur(modele), x, z, cap, { y, verrou, perso, mission, garde, camp, ...plus }); v.conducteur = conducteur; return v;
  }
  retire(v) { if (!v || v === this.joueur) return; this.detache(v); this.jeu.parc.retire(v.id); v.id = -1; this.oublie(v); }
  /** sort un véhicule de la liste qui s'en occupe, sans l'effacer de l'écran */
  detache(v) { if (v.etat === 'roule') this.circulation.lache(v); else if (v.etat === 'pilote') this.pilotes.lache(v); else if (v !== this.joueur) this.garees.lache(v); }
  /** le laisse sur place, moteur coupé */
  gare(v) { if (v.garee && this.garees.vus.has(v.cle)) return v; this.detache(v); this.garees.accueille(v, v.cle ?? 'v' + ++this.n); this.etat(v, v.vie <= 0 ? 'epave' : 'gare'); return v; }
  /** pilote automatique avec la vraie physique ; voir pilotes.js pour les ordres */
  dirige(v, ordre) { if (v === this.joueur || v.etat === 'epave') return null; if (v.etat !== 'pilote') { this.detache(v); this.pilotes.prend(v); v.eteint = false; if (!v.conducteur) v.conducteur = true; this.etat(v, 'pilote'); } this.pilotes.ordonne(v, ordre); return v; }
  libere(v) { return this.gare(v); }
  vole(v, o = {}) { return this.jeu.joueur.prends(v, o); }

  // ---------- dégâts. La casse détaillée (tôle, vitres, pièces, moteur, feu) est à l'équipe VÉHICULES ; sans elle, un état simple de 0 à 100
  /** objet Casse de ce véhicule, ou null */
  casseDe(v) { if (v.casse) return v.casse; const M = this.jeu.M.vehicules, x = v === this.joueur ? this.jeu.vis.o : v.id; if (!M.casse || x === null || x === -1) return null; return (v.casse = M.casse(x) || null); }
  /** recopie l'état de la casse dans le véhicule : pneus, vie, feu */
  lis(v) {
    const c = v.casse; if (!c || v.etat === 'epave') return; for (let i = 0; i < 4; i++) { const p = c.butPneus && c.butPneus[i] >= 1 ? 0 : 1; if (v.pneus[i] !== p) this.pneu(v, i, p); }
    v.vie = Math.max(0.5, Math.min(100, c.moteur, c.caisse)); if (c.feu > 0 && !v.feu) { v.feu = 0.01; this.prendFeu(v); } else if (!c.feu) v.feu = 0;
  }
  pneu(v, i, bon) { v.pneus[i] = bon; if (v.V) v.V.pneus[i] = bon; if (v === this.joueur && this.jeu.V.pneus) this.jeu.V.pneus[i] = bon; }
  /** point du monde -> repère du véhicule { x gauche, y haut, z devant } */
  local(v, x, y, z) { const s = Math.sin(v.cap), c = Math.cos(v.cap), dx = x - v.x, dz = z - v.z; return { x: dx * c - dz * s, y: y - v.y, z: dx * s + dz * c }; }
  sens(v, dx, dy, dz) { const s = Math.sin(v.cap), c = Math.cos(v.cap); return { x: dx * c - dz * s, y: dy, z: dx * s + dz * c }; }
  touche(v, coup) {
    if (v.etat === 'epave') return; const J = this.jeu, d = coup.degats || 0, p = coup.partie || 'caisse', de = coup.de || null, C = this.casseDe(v), avait = v.vitres; v.agresseur = de || v.agresseur;
    if (C) {
      const q = this.local(v, coup.x ?? v.x, coup.y ?? v.y + 0.6, coup.z ?? v.z);
      if (coup.type === 'explosion') C.souffle(q, borne(d / 170, 0.05, 1)); else if (coup.type === 'choc' || coup.type === 'objet') C.choc(q, this.sens(v, coup.dx || 0, coup.dy || 0, coup.dz || 1), borne((coup.force ?? d / 4) / 25, 0, 1.2)); else if (coup.type === 'feu') { C.moteur = Math.max(0, C.moteur - d * 0.5); if (C.moteur < 20) C.enflamme(); }
      else if (coup.type === 'balle') C.balle(p, q, d, coup.calibre || 1); else if (p.startsWith('vitre')) C.balle(p, q, 80, 1); else C.choc(q, this.sens(v, coup.dx || 0, 0, coup.dz || 1), 0.03 + d * 0.0012);
      this.lis(v); if (coup.type === 'balle' && p.startsWith('vitre')) v.vitres |= 1;
    } else this.toucheSimple(v, coup, d, p, de);
    if (!(avait & 1) && v.vitres & 1 && !C) J.bus.emet('vitre', { x: coup.x ?? v.x, y: coup.y ?? v.y + 1.1, z: coup.z ?? v.z, L: 1.1, H: 0.45, nx: -(coup.dx || 0), nz: -(coup.dz || 0), v });
    // ce que la balle atteint derrière la première paroi
    const der = coup.detail?.derriere; if (p === 'passager' || p === 'conducteur') this.blesseConducteur(v, coup); else if (coup.type === 'balle' && der) for (const q of der) { if (q.partie === 'conducteur' && (p.startsWith('vitre') || Math.random() < 0.45)) { this.blesseConducteur(v, { ...coup, degats: d * (p.startsWith('vitre') ? 0.85 : 0.45) }); break; } if (C && (q.partie === 'moteur' || q.partie === 'reservoir')) { C.balle(q.partie, null, d * 0.8, coup.calibre || 1); this.lis(v); break; } }
    if (v.garee && !v.perso && d > 3) this.alarme(v, 14); J.parc.etat?.(v); if (v.etat === 'roule') this.circulation.effraie?.(v, coup);
  }
  toucheSimple(v, coup, d, p, de) {
    let k = 0.12; if (coup.type === 'explosion') k = 0.9; else if (coup.type === 'feu') k = 0.5; else if (coup.type === 'choc') k = 0.35; else if (coup.type === 'poing' || coup.type === 'lame') k = p === 'vitre' ? 0 : 0.01;
    else if (p.startsWith('pneu')) { k = 0.02; this.creve(v, +p[4]); } else if (p === 'moteur') k = 0.55; else if (p === 'reservoir') { k = 0.5; v.fuite += d; if (v.fuite > 60) this.enflamme(v, de); } if (p === 'vitre' || p === 'passager') { k = 0.03; v.vitres |= 1; } this.perd(v, d * k, de);
  }
  /** retire de la vie ; fumée sous 45, feu à 0 */
  perd(v, n, de = null) {
    if (n <= 0 || v.etat === 'epave') return; const C = this.casseDe(v); v.agresseur = de || v.agresseur; if (C) { C.moteur = Math.max(0, C.moteur - n * 0.8); C.caisse = Math.max(0, C.caisse - n); if (C.moteur <= 0 && !C.feu) C.enflamme(); this.lis(v); return; }
    const av = v.vie; v.vie = Math.max(0.5, v.vie - n); if (v.vie < FUMEE) this.malades.add(v); if (v.vie <= 1 && av > 0) this.enflamme(v, de);
  }
  /** fixe l'état de 0 à 100 (missions, garage) */
  regle(v, n) { if (n >= 100) return this.repare(v); const C = this.casseDe(v); if (n > 1 && (v.feu || C?.feu || C?.explose)) this.repare(v); /* éteint, puis remis à l'état voulu */ if (C) { C.moteur = Math.max(n, 0); C.caisse = Math.max(n, 0); this.lis(v); } else { v.vie = Math.max(0, n); if (n < FUMEE) this.malades.add(v); } }
  abime(v, degats, partie = 'caisse', de = null) { this.touche(v, { type: 'choc', degats: degats / 0.35, partie, de, force: degats * 0.6 }); }
  blesseConducteur(v, coup) {
    if (v === this.joueur) { if (!this.jeu.J.pied) this.jeu.entites.frappe(this.jeu.J.entite, { ...coup, partie: 'torse', cible: null }); return; } const c = v.conducteur; if (!c) return;
    if (c.entite) { this.jeu.entites.frappe(c.entite, { ...coup, partie: 'torse', cible: null }); if (!c.entite.mort) return; } else if ((v.vieC = (v.vieC ?? 100) - (coup.degats || 0) * 1.6) > 0) return; v.conducteur = null; v.mortAuVolant = c === true ? true : c;
    this.jeu.bus.emet('mort', { cible: { genre: v.police ? 'police' : 'passant', camp: v.camp, x: v.x, y: v.y, z: v.z, vehicule: v, mort: true }, de: coup.de, coup }); if (v.etat === 'roule') { this.circulation.pousse(v, 0, 0, 0, 0, 1); v.klaxonne = 12; } else if (v.etat === 'pilote') this.pilotes.ordonne(v, { roueLibre: true });
  }
  creve(v, i) { if (v.pneus[i] === 0) return; const C = this.casseDe(v); if (C) { C.creve(i); this.lis(v); } if (v.pneus[i]) this.pneu(v, i, 0); this.jeu.son?.('pneu', v.x, v.z); if (v.etat === 'roule') v.humeur = Math.min(v.humeur, 0.45); }
  prendFeu(v) { this.jeu.bus.emet('feu', { x: v.x, y: v.y + 0.7, z: v.z, v, duree: AVANT_BOUM }); if (v.etat === 'roule') this.circulation.abandonne?.(v); }
  enflamme(v, de = null) { if (v.feu || v.etat === 'epave' || v.deux) return; v.agresseur = de || v.agresseur; const C = this.casseDe(v); if (C) { C.enflamme(); this.lis(v); return; } v.feu = 0.01; this.malades.add(v); this.prendFeu(v); }
  /** explose tout de suite */
  detruit(v, { de = v.agresseur || null, force = 1, muet = false } = {}) {
    if (!v || v.etat === 'epave') return; const J = this.jeu, moi = v === this.joueur, C = this.casseDe(v); v.vie = 0; v.feu = 0; v.vitres = 3; v.conducteur = null; v.eteint = true; v.gyro = false; v.alarme = 0; v.pneus.fill(0); v.entite.mort = true; if (C && !C.explose) C.detruit();
    if (moi) J.joueur.expulse(); const p = { x: v.x, y: v.y + 0.6, z: v.z, rayon: v.deux ? 3.5 : 7, force, de, v }; this.detache(v); this.garees.accueille(v, v.cle ?? 'v' + ++this.n); this.etat(v, 'epave'); this.malades.delete(v); v.garde = false; v.tEpave = 0; this.epaves.push(v); J.parc.etat?.(v); this.garees.redresse(v);
    if (moi && !J.J.entite.mort) J.entites.frappe(J.J.entite, { type: 'explosion', degats: 400, de, x: v.x, y: v.y, z: v.z, dx: 0, dy: 1, dz: 0, force: 1 });
    if (!muet) J.bus.emet('explosion', p); J.bus.emet('mort', { cible: v.entite, de, coup: { type: 'explosion', de } });
  }
  repare(v) { const C = this.casseDe(v); if (C) C.repare(); v.vie = 100; for (let i = 0; i < 4; i++) this.pneu(v, i, 1); v.vitres = 0; v.feu = 0; v.fuite = 0; v.enfonce = 0; this.malades.delete(v); if (!C && v === this.joueur) this.jeu.vis.o?.repare?.(); this.jeu.parc.etat?.(v); }
  /** événements de la casse détaillée : pneu, vitre, feu, explosion… */
  evenement(e, porteur) {
    let v = null; if (porteur === this.jeu.vis.o) v = this.joueur; else for (const q of this.tous()) if (q.id === porteur.id) { v = q; break; } if (!v) return; const m = e.monde || { x: v.x, y: v.y + 1, z: v.z };
    if (e.type === 'explosion') { if (v.etat !== 'epave') this.detruit(v); } else { this.lis(v); if (e.type === 'vitre') { v.vitres |= 1; this.jeu.bus.emet('vitre', { ...m, L: 1.1, H: 0.5, nx: 0, nz: 0, v, vitre: e.vitre }); } else if (e.type === 'pneu') this.jeu.son?.('pneu', v.x, v.z); }
  }
  alarme(v, s = 14) { if (!v.garee || v.etat === 'epave' || v.deux) return; if (!(v.alarme > 0)) this.jeu.bus.emet('bruit', { x: v.x, z: v.z, rayon: 45, genre: 'alarme' }); v.alarme = Math.max(v.alarme || 0, s); }
  verrouille(v, oui = true) { v.verrou = oui; }
  peint(v, couleur) { v.coul = couleur; if (v === this.joueur) this.jeu.joueur.redessine(); else if (v.id >= 0) { const o = this.garde(v); this.jeu.parc.retire(v.id); v.id = this.jeu.parc.ajoute(v.modele, couleur, o); this.jeu.parc.pose(v.id, v); } }
  /** ce qui rend ce véhicule unique (bosses, plaque, jantes), à redonner au dessin quand il change de main */
  garde(v) { const M = this.jeu.M.vehicules, x = v === this.joueur ? this.jeu.vis.o : v.id; if (!M.identite || x === null || x === -1) return v.identite; this.casseDe(v); return (v.identite = { ...M.identite(x), casse: v.casse || undefined }); }

  /** une fois par image : ne regarde que les véhicules abîmés et les épaves */
  maj(dt) {
    const J = this.jeu.J, R = this.jeu.reperes;
    for (const v of this.malades) {
      if (v.etat === 'epave' || v.casse) { this.malades.delete(v); continue; }
      const pres = Math.abs(v.x - J.x) < 90 && Math.abs(v.z - J.z) < 90, s = Math.sin(v.cap), c = Math.cos(v.cap), a = v.L * 0.34;
      if (v.feu > 0) { v.feu += dt; if (pres && Math.random() < dt * 22) R.souffle(v.x + s * a, v.y + 0.9, v.z + c * a, 0.75, v.vx * 0.4, v.vz * 0.4); if (v.feu > AVANT_BOUM) this.detruit(v); }
      else if (pres && Math.random() < dt * (2 + (FUMEE - v.vie) * 0.35)) R.souffle(v.x + s * a, v.y + 0.95, v.z + c * a, 0.4 + (FUMEE - v.vie) * 0.008, v.vx * 0.5, v.vz * 0.5);
      if (v.vie >= FUMEE && !v.feu) this.malades.delete(v);
    }
    for (let i = this.epaves.length - 1; i >= 0; i--) { const v = this.epaves[i]; v.tEpave += dt; const d = Math.hypot(v.x - J.x, v.z - J.z); if (v.tEpave < 25 && !v.casse && d < 80 && Math.random() < dt * 5) R.souffle(v.x, v.y + 1, v.z, 0.7, 0, 0); if (!this.garees.vus.has(v.cle)) this.epaves.splice(i, 1); else if (d > 130 || (v.tEpave > 90 && d > 45)) { this.retire(v); this.epaves.splice(i, 1); } }
  }
  /** véhicule qui percute quelqu'un : v (m/s) au contact -> dégâts */
  static renverse(v) { return v < 2.6 ? 0 : borne((v - 2) ** 2 * 1.15, 4, 400); }
}
