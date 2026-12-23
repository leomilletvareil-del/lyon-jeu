// Santé du joueur : blessures, récupération, mort puis hôpital, arrestation puis commissariat. Tout se compte en temps de jeu (marche aussi sous Node).
import { borne } from './outils.js';
/** adresses inventées, posées sur de vraies rues */
const HOPITAUX = [[402, -96, 'Dispensaire des quais'], [-150, -1945, 'Clinique du Plateau'], [-420, -90, 'Infirmerie Saint-Georges']], POSTES = [[-60, 640, 'Poste de la Charité'], [-355, -170, 'Poste du Vieux Lyon'], [740, -330, 'Poste de la Préfecture'], [-120, -1830, 'Poste du Plateau']];
const proche = (l, x, z) => l.reduce((a, b) => (Math.hypot(b[0] - x, b[1] - z) < Math.hypot(a[0] - x, a[1] - z) ? b : a));

export class Sante {
  constructor(jeu) {
    this.jeu = jeu; this.depuis = 99; this.phase = null; this.t = 0; this.abri = 0; const X = jeu.J.entite; if (jeu.save.gilet) X.gilet = borne(jeu.save.gilet, 0, 100);
    jeu.bus.on('degats', (e) => { if (e.cible !== X) return; this.depuis = 0; const d = e.degats || 0; jeu.cam.secoue(borne(d / 30, 0.05, 0.8)); jeu.entrees?.vibre(d / 40, d / 25, 120); }); jeu.bus.on('mort', (e) => { if (e.cible === X) this.meurt(e); });
  }
  soigne(n) { const X = this.jeu.J.entite; if (X.mort) return; X.vie = Math.min(X.vieMax, X.vie + n); this.jeu.bus.emet('soin', { vie: X.vie, gilet: X.gilet }); } protege(n) { const X = this.jeu.J.entite; X.gilet = Math.min(X.giletMax, X.gilet + n); this.jeu.bus.emet('soin', { vie: X.vie, gilet: X.gilet }); }
  meurt(e) {
    if (this.phase) return; const j = this.jeu; this.phase = 'mort'; this.t = 0; j.loi.bilan.morts++; j.partie.stats.morts = (j.partie.stats.morts || 0) + 1; j.bloque('mort'); j.ralenti(0.28, 2.6); if (j.J.pied) { const c = e.coup || {}; j.marcheur.r?.meurt ? j.marcheur.r.meurt(c) : j.marcheur.r?.tombe?.((c.dx || 0) * 3, (c.dz || 0) * 3); } j.ui.grand?.('Au tapis', 'mort'); j.son?.('echec'); if (j.partie.m) j.partie.termine({ ok: false, texte: 'Tu es resté sur le carreau' });
  }
  /** arrêté : amende, armes gardées par la police */
  arrete() { if (this.phase) return; const j = this.jeu; this.phase = 'arret'; this.t = 0; j.bloque('mort'); j.J.entite.invincible = true; j.V.fige = 4; j.ui.grand?.('Embarqué', 'arret'); j.son?.('echec'); this.etoiles = j.loi.n; if (j.partie.m) j.partie.termine({ ok: false, texte: 'Arrêté par la police' }); }
  /** nouvelle chance, debout devant l'hôpital ou le commissariat */
  revient() {
    const j = this.jeu, J = j.J, X = J.entite, S = j.save, mort = this.phase === 'mort', [x, z, nom] = proche(mort ? HOPITAUX : POSTES, J.x, J.z), p = j.partie.trottoir(x, z), prix = mort ? Math.min(Math.round(S.money * 0.08), 400) : Math.min(Math.round(S.money * 0.12) + 40 * (this.etoiles || 1), S.money); S.money = Math.max(0, S.money - prix);
    j.partie.tOffre = Math.max(j.partie.tOffre || 0, 35); /* on souffle avant la prochaine proposition */ j.loi.calme(); j.loi.forces.vide(); j.joueur.tp(p.x, p.z, p.cap, { pied: true }); j.flux.place(p.x, p.z); X.mort = false; X.vie = mort ? 70 : Math.max(X.vie, 50); X.gilet = 0; X.invincible = false; this.abri = 3; j.vitesse = 1; j.vehicules.joueur && j.joueur.laisse();
    if (j.perso && !j.perso.garee) { /* détruite : elle attend au garage */ } if (!mort && j.perso && j.perso.garee && Math.hypot(j.perso.x - p.x, j.perso.z - p.z) > 60) { const q = j.partie.accroche(p.x + 25, p.z + 10); j.vehicules.retire(j.perso); j.perso = j.vehicules.cree({ modele: S.car, couleur: S.color, x: q.x - Math.cos(q.cap) * 2.2, z: q.z + Math.sin(q.cap) * 2.2, cap: q.cap, perso: true, camp: 'joueur' }); }
    j.regleHeure(j.heure + (mort ? 4 : 6), 0); j.bus.emet(mort ? 'hopital' : 'arrete', { prix, amende: prix, lieu: nom, x: p.x, z: p.z }); this.nom = nom; this.prix = prix; j.sauve();
  }
  /** se réveille dans un vrai lieu quand l'équipe BOUTIQUES l'a construit : lit d'hôpital, cellule */
  async lieu(mort) { const j = this.jeu, I = j.systemes.get('interieurs'), l = I?.genre?.(mort ? 'hopital' : 'commissariat')?.filter((q) => q.pret).sort((a, b) => Math.hypot(a.x - j.J.x, a.z - j.J.z) - Math.hypot(b.x - j.J.x, b.z - j.J.z))[0]; if (!l) return; try { await I.entre(l.cle, { par: mort ? 'lit_joueur' : 'cellule', fondu: false }); this.nom = l.nom; } catch (e) { console.error('[santé]', e.stack || e); } }
  maj(dt) {
    const j = this.jeu, X = j.J.entite; this.depuis += dt; if (this.abri > 0) { this.abri -= dt; X.invincible = this.abri > 0; }
    if (!this.phase) { if (!X.mort && this.depuis > 7 && X.vie < X.vieMax * 0.5) X.vie = Math.min(X.vieMax * 0.5, X.vie + dt * 4 * (j.reglages.difficulte === 'dur' ? 0.4 : j.reglages.difficulte === 'doux' ? 2 : 1)); return; }
    if (this.phase === 'noir') return; const v = this.phase; this.t += dt; if (this.t < (v === 'mort' ? 0.9 : 2.2)) return; const nom = v === 'mort' ? 'Quelques heures plus tard' : 'Au poste'; const suite = () => { this.phase = v; this.revient(); this.phase = 'noir'; };
    this.phase = 'noir'; Promise.resolve(j.ui.fondu(nom, async () => { suite(); await this.lieu(v === 'mort'); await j.force?.(j.J); }, 0.9)).then(() => { this.phase = null; j.debloque('mort'); j.ui.argent?.(j.save.money, -this.prix); j.ui.toast(v === 'mort' ? `${this.nom} : ${this.prix ? `les soins ont coûté ${this.prix} €.` : 'on t’a soigné gratuitement.'}` : `${this.nom} : ${this.prix} € d’amende, armes confisquées.`, 6); });
  }
}
/** Un véhicule qui roule et quelqu'un sur sa route : coup de type « choc », à l'équipe MOUVEMENT de faire tomber la personne. */
export class Renverse {
  constructor(jeu) { this.jeu = jeu; this.l = []; this.si = (e) => e.genre !== 'vehicule' && e.genre !== 'objet' && !e.mort && !e.auVolant && (e !== jeu.J.entite || jeu.J.pied); }
  maj() {
    const { vehicules, entites, J, circulation, pilotes } = this.jeu; if (vehicules.joueur) this.regarde(vehicules.joueur, J.pied ? null : J.entite); for (const v of pilotes.l) this.regarde(v, v.entite); for (const c of circulation.cars) if (Math.abs(c.x - J.x) < 70 && Math.abs(c.z - J.z) < 70) this.regarde(c, c.entite); void entites;
  }
  regarde(v, de) {
    const sp = Math.hypot(v.vx, v.vz); if (sp < 2.6) return; const j = this.jeu, l = this.l; l.length = 0; j.entites.pres(v.x, v.z, v.L / 2 + 0.6, this.si, l); if (!l.length) return; const s = Math.sin(v.cap), c = Math.cos(v.cap);
    for (const e of l) {
      if (e.tRenverse && j.temps - e.tRenverse < 0.9) continue; const dx = e.x - v.x, dz = e.z - v.z, u = dx * s + dz * c, w = dx * c - dz * s, r = e.r || 0.3; if (Math.abs(u) > v.L / 2 + r + 0.1 || Math.abs(w) > v.l / 2 + r * 0.7 || Math.abs((e.y || 0) - v.y) > 1.7) continue; const rx = v.vx - (e.vx || 0), rz = v.vz - (e.vz || 0), k = Math.hypot(rx, rz), d = Math.hypot(dx, dz) || 1; if ((rx * dx + rz * dz) / d < 1.8 && Math.abs(w) < v.l / 2 - 0.1) continue; const degats = v.deux ? k * 2.2 : k < 2.6 ? 0 : borne((k - 2) ** 2 * 1.15, 4, 400); if (!degats) continue;
      e.tRenverse = j.temps; j.entites.frappe(e, { type: 'choc', degats, partie: 'torse', de, vehicule: v, x: e.x, y: (e.y || 0) + 0.7, z: e.z, dx: rx / k, dy: 0.35, dz: rz / k, force: k }); j.bus.emet('renverse', { v, e, vitesse: k }); j.bus.emet('choc', { v, avec: e, force: k * 0.4 }); if (v === j.vehicules.joueur) { j.cam.secoue(borne(k / 16, 0.1, 0.8)); j.son?.('choc', borne(k / 26, 0.08, 0.6)); j.V.vx *= 0.955; j.V.vz *= 0.955; j.vehicules.perd(v, k * 0.12); } else if (v.V) { v.V.vx *= 0.94; v.V.vz *= 0.94; } else v.v *= 0.6;
    }
  }
}
