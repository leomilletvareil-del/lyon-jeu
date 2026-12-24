// Qui l'on joue : jeu.personnages = { liste, courant, passe(cle, { mission, lieu }), peut(cle), impose(cle), ouvre(cle), roue() }.
// Chacun a sa vie pendant qu'on joue l'autre : on le retrouve là où il a de bonnes raisons d'être, selon l'heure.
import { PERSONNAGES, ROUE } from './personnages.js';
import { LIEUX } from './lieux.js';
import { bloc } from './textes.js';

/** où l'on tombe sur chacun, selon l'heure : [de, à, lieu, geste] */
const VIES = {
  zef: [[6, 10, 'bellevue', 'texto'], [10, 12, 'garage_paulo', 'attente'], [12, 15, 'bouchon', 'boit'], [15, 19, 'sathonay', 'parle'], [19, 22, 'quai_antoine', 'telephone'], [22, 6, 'gros_caillou', 'regarde']],
  fine: [[6, 10, 'comtesse', 'regarde'], [10, 13, 'celestins', 'attente2'], [13, 18, 'aubepin', 'ecoute'], [18, 22, 'opera_cote', 'telephone'], [22, 6, 'pont_bonaparte', 'regarde']],
  jo: [[6, 12, 'surete', 'telephone'], [12, 20, 'palais', 'attente'], [20, 6, 'haut_chazeaux', 'regarde']],
};
const dans = (h, a, b) => (a < b ? h >= a && h < b : h >= a || h < b);

export class Distribution {
  constructor(jeu) { this.jeu = jeu; this.cle = 'zef'; this.ouverts = ['zef']; this.places = {}; this.tenues = {}; this.occupe = false; this.fermes = {}; }
  fiche(cle) { const p = PERSONNAGES[cle]; if (!p) return null; const t = this.tenues[cle] || {}; return { cle, nom: p.nom, complet: p.complet, couleur: p.couleur, voix: cle, avatar: t.avatar || (p.ideal && this.corps(p.ideal) ? p.ideal : p.avatar), habits: t.habits || p.habits, competence: p.competence, ouvert: this.ouverts.includes(cle) }; }
  corps(id) { return !!this.jeu.M?.gens?.info?.avatars?.some?.((a) => a.id === id); }
  get courant() { return (this.c_ && this.c_.cle === this.cle ? this.c_ : (this.c_ = this.fiche(this.cle))); }
  /** les cases de la roue, dans l'ordre : gauche, milieu, droite. Celle du milieu reste vide tant que l'histoire ne l'a pas remplie. */
  get liste() { return ['zef', 'jo', 'fine'].map((k) => (this.ouverts.includes(k) ? this.fiche(k) : { cle: k, nom: '', vide: true, ouvert: false })); }
  ouvre(cle) { if (!this.ouverts.includes(cle)) this.ouverts.push(cle); }
  /** quelqu'un qu'on ne peut plus jouer pour l'instant (en cellule, disparu) ; raison : écrite dans la roue. Si c'était lui, on passe à un autre. */
  ferme(cle, raison = 'Injoignable') { this.fermes[cle] = raison; if (this.cle === cle) { const a = this.ouverts.find((k) => !this.fermes[k]); if (a) this.impose(a); } }
  rouvre(cle) { delete this.fermes[cle]; }
  peut(cle) { const j = this.jeu; return cle !== this.cle && this.ouverts.includes(cle) && !this.fermes[cle] && !this.occupe && !j.partie.m && !j.sceneActive && !(j.police?.etoiles > 0) && !j.J.entite.mort && !j.marcheur?.occupe && !(j.V?.vitesse > 25); }
  /** changement immédiat, sans mise en scène : corps, tenue, nom */
  impose(cle, tenue = null) { if (!PERSONNAGES[cle]) return; const avant = this.cle; if (tenue) this.tenues[cle] = tenue; this.cle = cle; this.c_ = null; const c = this.courant; try { this.jeu.marcheur?.r?.apparence?.({ avatar: c.avatar, habits: c.habits }); } catch (e) { console.error('[histoire] apparence', e.stack || e); } if (avant !== cle) this.jeu.bus.emet('personnage', { cle, avant }); }
  tenue(cle, t) { this.tenues[cle] = t; if (cle === this.cle) this.impose(cle); }
  /** là où l'autre se trouve en ce moment */
  chez(cle) { const g = this.places[cle], j = this.jeu; if (g && j.temps - g.t < 240) return g; const h = j.heure, v = (VIES[cle] || VIES.zef).find((q) => dans(h, q[0], q[1])) || VIES[cle][0], L = LIEUX[v[2]]; return { x: L.x, z: L.z, cap: L.cap, geste: v[3], lieu: v[2] }; }
  /** passe d'un personnage à l'autre : la caméra monte, la ville défile, elle redescend */
  async passe(cle, { mission = false, lieu = null } = {}) {
    const j = this.jeu; if (cle === this.cle && !lieu) return true; if (!mission && !this.peut(cle)) return false; this.occupe = true; j.bloque('personnage');
    try {
      const J = j.J; if (!mission) this.places[this.cle] = { x: J.x, z: J.z, cap: J.cap, t: j.temps }; const p = lieu ? (typeof lieu === 'string' ? LIEUX[lieu] : lieu) : mission ? null : this.chez(cle), P = PERSONNAGES[cle];
      if (!mission && j.ui.actif !== false) await this.monte(j, true); await j.ui.fondu(P.nom, async () => { this.impose(cle); if (p) await j.tp(p.x, p.z, p.cap || 0, { pied: true }); j.cam.saut = true; }, 0.45); if (!mission && j.ui.actif !== false) this.monte(j, false);
      if (p?.geste) try { j.marcheur.r?.joue?.(p.geste, { duree: 2.6 }); } catch { /* geste inconnu */ } if (!mission) { const b = bloc('joueurs', 'retrouve_' + cle); if (b && Math.random() < 0.7) { const r = b.l[Math.floor(Math.random() * b.l.length)]; setTimeout(() => j.dialogues.dis({ cle, nom: P.nom, couleur: P.couleur, voix: cle }, r.texte, { cle: r.cle }), 900); } } return true;
    } finally { this.occupe = false; j.debloque('personnage'); }
  }
  /** la caméra s'élève au-dessus des toits (ou en redescend) */
  monte(j, haut) { return new Promise((ok) => { const J = j.J, x = J.x, z = J.z, y = J.y; let t = 0; const D = 0.9; j.cameraPrise = (cam, dt, brut) => { t += brut || dt || 0.016; const k = Math.min(1, t / D), e = haut ? k * k : 1 - (1 - k) * (1 - k), q = haut ? e : 1 - e; cam.up.set(0, 1, 0); cam.position.set(x - 0.6, (haut ? y : j.J.y) + 3 + q * 85, z + 3.4 - q * 1.5); if (!haut) { cam.position.x += j.J.x - x; cam.position.z += j.J.z - z; } cam.lookAt(haut ? x : j.J.x, haut ? y : j.J.y, haut ? z : j.J.z); cam.fov = 52; if (k >= 1) { j.cameraPrise = null; j.cam.saut = true; ok(); } }; setTimeout(() => { if (t < D) { j.cameraPrise = null; ok(); } }, 2500); }); }
  /** la roue : trois cases, dont celle du milieu, vide */
  roue() {
    const j = this.jeu; if (j.partie.m || j.figeUi || this.ouverts.length < 2) return null; const l = this.liste; return j.ui.roue?.({ titre: '', courant: this.cle, cases: l.map((c) => ({ cle: c.cle, nom: c.nom, svg: silhouette(c), detail: this.fermes[c.cle] || '', bloque: !!c.vide || (c.cle !== this.cle && !this.peut(c.cle)) })), choix: (k) => this.passe(k) });
  }
  sauve() { return { cle: this.cle, ouverts: this.ouverts, tenues: this.tenues, fermes: this.fermes }; }
  charge(o) { if (!o) return; this.ouverts = o.ouverts || ['zef']; this.tenues = o.tenues || {}; this.fermes = o.fermes || {}; if (o.cle && o.cle !== this.cle) this.impose(o.cle); }
}
/** profil dessiné d'un trait ; la case vide n'a qu'un contour pointillé */
const silhouette = (c) => (c.vide ? '<svg width="50" height="50" viewBox="0 0 50 50"><circle cx="25" cy="25" r="17" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2 5" opacity=".45"/></svg>' : c.cle === 'fine' ? '<svg width="50" height="50" viewBox="0 0 50 50" fill="currentColor"><path d="M25 5c6 0 10 4 10 10 0 7-4 12-10 12S15 22 15 15C15 9 19 5 25 5zm-3-4h6v4h-6z"/><path d="M9 47c1-11 7-17 16-17s15 6 16 17z"/></svg>' : c.cle === 'zef' ? '<svg width="50" height="50" viewBox="0 0 50 50" fill="currentColor"><path d="M14 13C14 6 19 3 25 3s11 3 11 10v2H14z"/><path d="M16 17h18c0 6-4 11-9 11s-9-5-9-11z"/><path d="M8 47c1-11 8-16 17-16s16 5 17 16z"/></svg>' : '<svg width="50" height="50" viewBox="0 0 50 50" fill="currentColor"><path d="M25 4c6 0 10 5 10 11s-4 12-10 12-10-6-10-12S19 4 25 4z"/><path d="M8 47l3-14 10-3 4 6 4-6 10 3 3 14z"/></svg>');
