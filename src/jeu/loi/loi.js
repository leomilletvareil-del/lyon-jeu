// Crime et loi : ce qui se sait (policiers, témoins, bruit), le signalement qui se perd, cinq étoiles, poursuite, recherche, arrestation.
//   jeu.loi.crime({ type, x, z, gravite?, victime?, de?, bruit? })   tout le reste en découle.   jeu.police : même chose vue par les anciennes missions.
import { borne } from '../outils.js';
import { Temoins } from './temoins.js';
import { Forces } from './forces.js';

/** gravité, distance où on le voit, distance où on l'entend, délai avant que la répétition compte de nouveau */
export const CRIMES = {
  agression: [1, 40, 0, 3], meurtre: [3, 50, 0, 1], meurtre_police: [6, 90, 60, 0.5], tir: [1, 60, 130, 2.5], arme_visible: [0.5, 25, 0, 12], vol_vehicule: [1, 45, 0, 2], vol: [1, 30, 0, 3], braquage: [4, 40, 30, 20], cambriolage: [2, 20, 15, 20], choc: [0.45, 40, 25, 4], delit_fuite: [0.7, 40, 0, 10],
  renverse: [1.6, 55, 20, 1], explosion: [5, 120, 250, 2], incendie: [2, 60, 0, 8], vandalisme: [0.4, 30, 20, 5], intrusion: [1.5, 30, 0, 15], insulte: [0.3, 12, 0, 20],
};
const SEUILS = [0.9, 3, 7, 14, 25], RECHERCHE = [0, 18, 28, 42, 58, 75];
const NOMS = { berline: ['berline', 1], citadine: ['petite voiture', 1], compacte: ['compacte', 1], suv: ['4 × 4', 0], utilitaire: ['camionnette', 1], sportive: ['voiture de sport', 1], break: ['break', 0], ancienne: ['voiture ancienne', 1], taxi: ['taxi', 0], bus: ['bus', 0], scooter: ['scooter', 0], velo: ['vélo', 0], police: ['voiture de police', 1], ambulance: ['ambulance', 1], moto: ['moto', 1] };
const TEINTES = [['noir', 'noire', 0x17181b], ['blanc', 'blanche', 0xe8e8e4], ['gris', 'grise', 0x8d9096], ['rouge', 'rouge', 0xa3171c], ['bleu', 'bleue', 0x24427c], ['vert', 'verte', 0x2f5a44], ['jaune', 'jaune', 0xd0a01e], ['marron', 'marron', 0x7a4a2a], ['beige', 'beige', 0xc9c0ac]];
/** « berline rouge », « 4 × 4 noir » */
export function decrit(v) {
  if (!v) return ''; const [nom, fem] = NOMS[v.modele] || [v.modele, 0], n = parseInt(String(v.coul || '#888888').slice(1), 16); let b = TEINTES[2], m = 1e9; for (const t of TEINTES) { const c = t[2], d = ((n >> 16) - (c >> 16)) ** 2 + (((n >> 8) & 255) - ((c >> 8) & 255)) ** 2 + ((n & 255) - (c & 255)) ** 2; if (d < m) { m = d; b = t; } }
  return /police|bus|taxi/.test(nom) ? nom : `${nom} ${b[fem ? 1 : 0]}`;
}

export class Loi {
  constructor(jeu) {
    this.jeu = jeu; this.n = 0; this.chaleur = 0; this.etat = 'calme'; this.dernier = { x: 0, z: 0, n: 0 }; this.zone = 70; this.vu = false; this.tPerdu = 0; this.tArret = 0; this.muet = false; this.tenue = 'depart'; this.recents = {}; this.bilan = { crimes: 0, etoiles: 0, arrestations: 0, morts: 0 };
    this.signalement = { tenue: null, vehicule: null, plaque: null, connu: false }; this.quand = {}; this.temoins = new Temoins(this); this.forces = new Forces(this); const loi = this;
    /** façade gardée pour les petites missions, la carte et les essais */
    this.police = { get etoiles() { return loi.n; }, get etat() { return loi.etat; }, get vu() { return loi.vu; }, get dernier() { return loi.dernier; }, get pres() { return loi.forces.pres; }, get autos() { return loi.forces.autos; }, get agents() { return loi.forces.agents; }, get tPerdu() { return loi.tPerdu; }, set tPerdu(v) { loi.tPerdu = v; }, get quand() { return loi.quand; }, set quand(q) { loi.quand = q; }, alerte: (n, r) => loi.sait([0, 1, 2.2, 7, 14, 25][n] || 1, { raison: r }), regle: (n) => loi.etoiles(n), calme: () => loi.calme(), vide: () => loi.forces.vide() };
    jeu.bus.on('mort', (e) => this.surMort(e)); jeu.bus.on('tir', (e) => { if (e.de === jeu.J.entite) this.crime({ type: 'tir', x: e.x, z: e.z, bruit: e.bruit, de: e.de }); }); jeu.bus.on('explosion', (e) => { if (e.de === jeu.J.entite) this.crime({ type: 'explosion', x: e.x, z: e.z, de: e.de }); });
    jeu.bus.on('degats', (e) => { if (e.de === jeu.J.entite && e.cible?.genre !== 'vehicule' && !e.cible?.mort && e.cible.camp !== 'joueur' && e.cible.vie > 0) this.crime({ type: e.type === 'choc' ? 'renverse' : 'agression', x: e.cible.x, z: e.cible.z, victime: e.cible, de: e.de }); }); jeu.bus.on('vol_vehicule', (e) => { if (!e.v.mission) this.crime({ type: 'vol_vehicule', x: e.v.x, z: e.v.z, victime: e.proprietaire || null, gravite: e.v.police ? 2.4 : undefined }); });
  }
  surMort(e) { const c = e.cible, J = this.jeu.J; if (e.de !== J.entite || !c || c === J.entite || c.genre === 'vehicule' || c.legitime) return; if (c.camp !== 'police' && c.genre !== 'police' && c.camp !== 'civil' && c.genre !== 'passant') { this.crime({ type: 'agression', x: c.x, z: c.z, victime: c }); return; } this.crime({ type: c.camp === 'police' || c.genre === 'police' ? 'meurtre_police' : 'meurtre', x: c.x, z: c.z, victime: c }); }

  // ---------- ce qui arrive et ce qui se sait
  crime({ type = 'agression', gravite, x = this.jeu.J.x, z = this.jeu.J.z, victime = null, de = this.jeu.J.entite, bruit } = {}) {
    const D = CRIMES[type] || CRIMES.agression, J = this.jeu.J; if (this.muet || de !== J.entite || J.entite.mort) return; let g = gravite ?? D[0]; const t = this.jeu.temps, r = this.recents[type]; if (r !== undefined && t - r < D[3]) g *= 0.12; else this.recents[type] = t; if (victime && victime.camp && !['civil', 'police'].includes(victime.camp)) g *= 0.35;       // un règlement de comptes émeut moins
    this.bilan.crimes++; const e = this.jeu.bus.emet('crime', { type, gravite: g, x, z, de, victime, annule: false }); if (e.annule) return;
    if (victime?.genre === 'police' || this.forces.assiste(x, z, D, bruit)) { this.sait(g, { vu: true }); return; } if (this.n && this.etat === 'poursuite') { this.sait(g * 0.6, {}); return; } this.temoins.alerte({ type, x, z, victime, g, vue: D[1], ouie: bruit ? bruit * 1.1 : D[2] });
  }
  /** la police l'apprend : par un policier qui a vu, un témoin, ou une mission */
  sait(g, { vu = false, x = this.jeu.J.x, z = this.jeu.J.z, sig = null, raison = '' } = {}) {
    const av = this.n; this.chaleur += g; let n = 0; while (n < 5 && this.chaleur >= SEUILS[n]) n++; if (n < 1) return; this.dernier.x = x; this.dernier.z = z; if (vu || sig) this.note(sig); else if (raison) this.note();
    if (n > this.n) { this.n = n; this.bilan.etoiles = Math.max(this.bilan.etoiles, n); this.jeu.bus.emet('etoiles', { n, avant: av, raison }); this.quand.etoiles?.(n, raison); } if (this.etat !== 'poursuite') this.dernier.n++; if (this.etat === 'calme') { this.etat = 'recherche'; this.vu = false; this.zone = 60; } this.tPerdu = vu || raison ? -9 : -14; if (vu) this.repere();
  }
  /** retient de quoi le joueur a l'air */
  note(sig = null) { const S = this.signalement, v = this.jeu.J.vehicule; S.connu = true; S.tenue = sig ? sig.tenue ?? S.tenue : this.tenue; const w = sig ? sig.vehicule : v; if (w) { S.vehicule = w; S.plaque = w.plaque; } }
  /** un policier le voit : poursuite */
  repere() { const J = this.jeu.J; this.vu = true; this.tPerdu = Math.min(this.tPerdu, 0); this.dernier.x = J.x; this.dernier.z = J.z; if (this.etat !== 'poursuite') { this.etat = 'poursuite'; this.quand.vu?.(); } this.note(); }
  /** 0 à 1 : à quel point le joueur ressemble à son signalement */
  ressemble() {
    const S = this.signalement, v = this.jeu.J.vehicule; if (!S.connu) return this.jeu.armeVisible?.() ? 1 : 0.12; if (this.jeu.armeVisible?.()) return 1; const t = S.tenue === null || S.tenue === this.tenue; if (v) return S.plaque === v.plaque ? 1 : t ? (S.plaque ? 0.22 : 0.45) : 0.05; return t ? 1 : 0.1;
  }
  /** le joueur a changé d'apparence, de véhicule, de plaque ou de couleur */
  change(quoi, valeur) { if (quoi === 'tenue') this.tenue = valeur ?? 'tenue' + Math.random(); else if (quoi === 'plaque' || quoi === 'vehicule') { const v = this.jeu.J.auto; if (v && this.signalement.plaque === v.plaque && !this.vu) this.signalement.plaque = null; } if (this.n && !this.vu && this.ressemble() < 0.3) this.jeu.ui.toast('Ils ne cherchent plus quelqu’un comme toi. Fais-toi discret.'); }
  get discret() { return !this.vu && this.ressemble() < 0.3; }

  // ---------- réservé aux missions et aux essais
  etoiles(n) { n = borne(n, 0, 5); if (!n) return this.calme(); const av = this.n; this.n = n; this.chaleur = SEUILS[n - 1] + 0.01; this.etat = 'poursuite'; this.tPerdu = -13; this.tAttente = 0; this.vu = false; const J = this.jeu.J; this.dernier.x = J.x; this.dernier.z = J.z; this.note(); this.jeu.bus.emet('etoiles', { n, avant: av, raison: '' }); this.quand.etoiles?.(n, ''); }
  calme(seme = false) { const av = this.n; this.n = 0; this.chaleur = 0; this.etat = 'calme'; this.vu = false; this.tPerdu = 0; this.tAttente = 0; this.tArret = 0; this.signalement = { tenue: null, vehicule: null, plaque: null, connu: false }; this.temoins.vide(); this.forces.rentre(); if (av) { this.jeu.bus.emet('etoiles', { n: 0, avant: av, raison: seme ? 'seme' : '' }); this.quand.etoiles?.(0, ''); } }
  get dureeRecherche() { return RECHERCHE[this.n] * (this.discret ? 0.45 : 1); }
  /** la police tire-t-elle ? */
  get letal() { return !this.jeu.seRend && (this.n >= 3 || (this.n === 2 && (this.jeu.temps - (this.recents.tir ?? -99) < 20 || !!this.jeu.armeVisible?.()))); }

  /** B tenu, à pied et recherché : mains en l'air, la police ne tire plus et vient l'arrêter */
  seRend() { const j = this.jeu, oui = this.n > 0 && j.J.pied && !j.J.entite.mort && !!j.entrees?.k.parler && !j.figeUi; if (oui === !!j.seRend) return; j.seRend = oui; j.marcheur.mainsEnLair?.(oui); j.bus.emet('reddition', { oui }); }
  /** renvoie 'arrete' ou 'seme' au moment où cela arrive */
  maj(dt) {
    const J = this.jeu.J; this.temoins.maj(dt); this.seRend(); this.chaleur = this.n ? this.chaleur : Math.max(0, this.chaleur - dt * 0.05); const vu = this.forces.maj(dt); if (!this.n) return null;
    if (vu) { this.repere(); this.tPerdu = 0; this.zone = 60; } else {
      this.vu = false; /* tant que personne n'est arrivé sur place, la recherche n'a pas commencé */ const place = this.forces.enPlace(this.dernier, 45); this.tAttente = place ? 0 : (this.tAttente || 0) + dt; this.tPerdu += this.etat === 'recherche' && !place && this.tAttente < 50 ? dt * 0.08 : dt; if (this.etat === 'poursuite' && this.tPerdu < 0) { this.dernier.x = J.x; this.dernier.z = J.z; } if (this.etat === 'poursuite' && this.tPerdu > 2.5) { this.etat = 'recherche'; this.dernier.n++; this.tPerdu = 0; this.zone = 60; this.quand.perdu?.(this.signalement); }
      if (this.etat === 'recherche') { this.zone = Math.min(130 + this.n * 25, this.zone + dt * 4.5); if (this.tPerdu > this.dureeRecherche && !this.temoins.actifs) { this.calme(true); this.quand.seme?.(); return 'seme'; } }
    }
    // arrestation : un policier à portée de main, ou une voiture contre la portière, et le joueur ne bouge plus
    const F = this.forces, prise = J.pied ? F.agentPres < 2.1 && J.v < 2.6 : (F.agentPres < 3 || F.pres < 8.5) && J.v < 1.8; this.tArret = prise && !J.entite.mort && !this.jeu.sceneActive && (!this.letal || this.jeu.seRend) ? this.tArret + dt : Math.max(0, this.tArret - dt * 1.5); if (this.tArret > (J.pied ? 1.5 : 2.6)) { this.tArret = 0; this.bilan.arrestations++; return 'arrete'; } return null;
  }
}
