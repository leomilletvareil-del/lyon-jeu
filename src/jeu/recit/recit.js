// Une mission en cours. Le récit est une fonction génératrice, avancée d'un pas par image ; ses verbes sont ici et dans verbes.js.
//   yield* m.verbe(…) : attendre la fin.   m.verbe(…) sans yield* : agit tout de suite pour les verbes marqués ° dans docs/equipes/jeu.md.
// Reprise après un échec : le récit est rejoué depuis le début « en accéléré », chaque verbe rendant ce qu'il avait rendu, jusqu'au dernier m.point().
import { duree, borne } from '../outils.js';
import { Echec, GENS, attente, RIEN } from './commun.js';
import { verbes } from './verbes.js';

export { Echec, GENS, attente, RIEN };
const TOUR_MAX = 6000;                                           // pas de récit au plus pendant une reprise accélérée

export class Recit {
  /** reprise = { journal, point } laissé par une tentative précédente */
  constructor(P, def, arg, reprise = null) {
    this.P = P; this.jeu = P.jeu; this.def = def; this.titre = def.titre; this.type = def.id.split(':')[0]; this.ligne = ''; this.extra = ''; this.etape = 0; this.t = 0; this.dt = 0; this.chaque = null; this.choc = 0; this.prise = null; this.arg0 = arg;
    this.acteurs = []; this.vehicules = []; this.objets = []; this.gardes = []; this.defait = []; this.lignesOuvertes = null; this.scene_ = null; this.tChrono = null; this.dernierParleur = null; this.suivis = [];
    this.journal = reprise?.journal || []; this.iJ = 0; this.points = 0; this.but = reprise?.point || null; this.rapide = !!this.but; this.dernierPoint = this.but;
    if (def.circuit) this.prepareCircuit(def.circuit); this.g = def.recit(this);
  }
  prepareCircuit(c) { const P = this.P, cps = c.pts.map((n) => P.dests.find((d) => d.name === n || d.name.replace(/[’']/g, '') === n.replace(/[’']/g, ''))).filter(Boolean); this.ci = { ...c, cps }; let L = 0; for (let i = 0; i < cps.length - 1; i++) L += P.trajet(cps[i], cps[i + 1]); this.L = L; this.or = L / 13.2; this.arg = L / 10.8; this.bronze = L / 8.6; }

  /** avance d'une image ; renvoie null ou { ok, gain, texte } */
  pas(dt, ev) {
    this.dt = dt; this.t += dt; this.choc = ev.impact || 0; if (ev.photo) this.prise = ev.photo;
    try {
      if (this.rapide) { let n = 0; while (this.rapide) { const r = this.g.next(); if (r.done) return { ok: true, ...r.value }; if (++n > TOUR_MAX) { this.abandonneReprise = true; return { recommence: true }; } } this.replace(); return null; }
      this.chaque?.(dt); if (ev.eau && this.etape > 0 && !this.fuite && this.def.genre !== 'histoire') this.echec(this.eau || 'La voiture est tombée à l’eau'); this.surveille(dt); const r = this.g.next(); return r.done ? { ok: true, ...r.value } : null;
    } catch (e) { if (e instanceof Echec) return { ok: false, texte: e.message }; console.error(`[mission ${this.def.id}]`, e.stack || e); return { ok: false, texte: 'Un problème a interrompu la mission' }; }
  }
  surveille(dt) {
    for (let i = this.suivis.length - 1; i >= 0; i--) if (this.suivis[i]()) this.suivis.splice(i, 1);
    if (this.scene_) { this.scene_.maj(dt); if (this.scene_.fini) this.scene_ = null; }
    for (const g of this.gardes) if (g.a.entite?.mort || g.a.etat === 'epave') this.echec(g.texte);
    if (this.tChrono !== null && !this.jeu.sceneActive) { this.tChrono -= dt; this.jeu.ui.chrono?.(duree(this.tChrono).replace(/,\d$/, ''), this.texteChrono, this.tChrono < 15); if (this.tChrono <= 0) { const e = this.echecChrono; this.chrono(null); this.echec(e); } }
  }
  echec(t = 'Mission échouée') { throw new Echec(t); }

  // ---------- mémoire de la partie : tirages et résultats rejoués à l'identique
  memo(f) { if (this.iJ < this.journal.length && this.but) return this.journal[this.iJ++]; const v = f(); this.journal.length = this.iJ; this.journal.push(v); this.iJ++; return v; }
  /** même chose pour un verbe qui prend du temps : en accéléré, rend le résultat noté */
  *note(g, defaut) { if (this.rapide) return this.iJ < this.journal.length ? this.journal[this.iJ++] : defaut; const v = yield* g; this.journal.length = this.iJ; this.journal.push(v); this.iJ++; return v; }
  hasard() { return this.memo(Math.random); }
  auHasard(l) { return l[Math.floor(this.hasard() * l.length)]; }

  /** point de reprise : retient où en est le joueur */
  point(nom = '') {
    this.points++; if (this.rapide) { if (this.points >= this.but.n) { this.rapide = false; this.aPoser = this.but; } return RIEN; } const j = this.jeu, J = j.J, v = J.vehicule;
    this.dernierPoint = { n: this.points, nom, journal: this.journal.slice(0, this.iJ), x: J.x, z: J.z, cap: J.cap, pied: J.pied, salle: j.systemes?.get('interieurs')?.courant || null, v: v ? this.vehicules.indexOf(v) : -1, modele: v?.modele, coul: v?.coul, perso: !!v?.perso, vieV: v?.vie, vie: J.entite.vie, gilet: J.entite.gilet, heure: j.heure, ambiance: j.ambiance, etoiles: j.police?.etoiles || 0, armes: j.systemes?.get('armes')?.instantane?.() }; j.ui.toast?.('Point de passage', 2); return RIEN;
  }
  /** remet le joueur là où il était au point de reprise */
  replace() {
    const p = this.aPoser; this.aPoser = null; if (!p) return; const j = this.jeu, X = j.J.entite; this.t = 0; X.vie = Math.max(p.vie, 60); X.gilet = p.gilet; j.regleHeure(p.heure, 0); if (p.ambiance === 'pluie') j.regleAmbiance('pluie', 0); if (p.armes) j.systemes.get('armes')?.restaure?.(p.armes);
    const I = j.systemes?.get('interieurs'); if (I?.courant && I.courant !== p.salle) I.sort({ fondu: false }); if (p.salle && I?.courant !== p.salle && I?.entre) I.entre(p.salle, { fondu: false }); if (p.pied) j.joueur.tp(p.x, p.z, p.cap, { pied: true }); else { let v = p.v >= 0 ? this.vehicules[p.v] : null; if (!v && !p.perso) v = j.vehicules.cree({ modele: p.modele, couleur: p.coul, x: p.x, z: p.z, cap: p.cap, garde: true }); if (v) { v.x = p.x; v.z = p.z; v.cap = p.cap; j.joueur.attache(v); if (p.vieV) v.vie = p.vieV; } else j.joueur.maVoiture({ x: p.x, z: p.z, cap: p.cap }); j.joueur.installe(); j.joueur.pose(p.x, p.z, p.cap); j.cam.saut = true; } if (p.etoiles) j.loi?.etoiles(p.etoiles);
  }

  /** fin de mission : tout ce qu'elle avait posé disparaît */
  range(ok) {
    const j = this.jeu; this.scene_?.finit(); this.scene_ = null; j.dialogues?.vide(); j.ui.enLigne?.(null); if (this.tChrono !== null) this.chrono(null); for (const k of this.jauges || []) j.ui.jauge?.(k, null); for (const f of this.defait.splice(0).reverse()) try { f(ok); } catch (e) { console.error('[mission]', e.stack || e); }
    for (const a of this.acteurs) if (!a.garde) a.retire?.(); for (const o of this.objets) o.retire?.(); for (const v of this.vehicules) { if (v.garde === 'toujours') continue; if (v === j.vehicules.joueur) { v.mission = false; continue; } v.garde = false; v.mission = false; if (v.etat === 'pilote') j.vehicules.libere(v); } this.acteurs = []; this.vehicules = []; this.objets = [];
  }
  sensible(dt, k = 3.2) { this.repos = (this.repos || 0) - dt; if (this.choc > 3.5 && this.repos <= 0) { this.confort -= this.choc * k; this.repos = 0.4; } const a = Math.abs(this.P.J.ayl || 0); if (a > 7.5) this.confort -= (a - 7.5) * dt * 1.6; if (this.confort <= 0) this.echec('Le client descend, furieux'); }
  /** déposer un passager : confort, pourboire */
  *course(B, { texte, eau }) { this.L = this.longueur(B); this.par = this.L / 8.4 + 20; this.t = 0; this.confort = 100; this.eau = eau; this.chaque = (dt) => { this.sensible(dt); this.extra = `Confort ${Math.round(this.confort)} % · ${duree(this.t)}${this.t <= this.par ? ` (pourboire avant ${duree(this.par)})` : ''}`; }; this.ligne = texte; yield* this.va(B, {}); }
  longueur(B) { return (this.L = this.memo(() => this.P.trajet(this.P.J, B))); }
  /** une adresse au hasard entre a et b mètres ; s'il n'y en a pas, on élargit peu à peu : ne rend jamais rien */
  tire(a, b, de = null) { return this.memo(() => { const o = de || this.P.J; for (let k = 0; k < 6; k++) { const q = this.P.tire(o, a * (1 - k * 0.12), b * (1 + k * 0.35)); if (q) return q; } return this.P.accroche(o.x + a * 0.7, o.z + a * 0.7); }); }
  accroche(x, z, pied) { return this.P.accroche(x, z, pied); }
  rue(p) { return this.P.W.lieu(p.x, p.z).rue || 'dans la ville'; }
  passager(p) { if (!this.rapide) this.P.ui3d?.passager(p); }
  commerces(cat, x, z, r, n) { const W = this.P.W, l = W.carte.commerces.filter((c) => c[0] === cat && Math.hypot(c[2] - x, c[3] - z) < r).map((c) => ({ nom: c[1], ...(c[6] ? { x: c[2], z: c[3], ok: !W.batimentA(c[2], c[3]) } : this.P.devant(c[2], c[3])) })).filter((c) => c.ok); const o = []; l.sort((a, b) => ((a.nom.length * 7) % 13) - ((b.nom.length * 7) % 13)); for (const c of l) if (o.length < n && o.every((q) => Math.hypot(q.x - c.x, q.z - c.z) > 28)) o.push(c); return o; }
  borne(v, a, b) { return borne(v, a, b); }
}
Object.defineProperties(Recit.prototype, Object.getOwnPropertyDescriptors(verbes));
