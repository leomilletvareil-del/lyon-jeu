// Se faire oublier : qui voit, qui entend, qui l'on peut endormir par-derrière. Une seule jauge pour tout le monde.
//   const g = h.discret({ gardes, vue: 11, ouie: 4.5, vu: (garde) => h.rate('echec_repere') });   g.niveau 0..1   g.arrete()
import { borne, ecartAngle } from '../jeu/outils.js';

export class Discretion {
  constructor(h, { gardes = [], vue = 11, angle = 1.05, ouie = 4.5, dur = 1, texte = 'Discrétion', vu = null, inquiet = null, assomme = true, mot = null, si = null } = {}) {
    Object.assign(this, { h, gardes, vue, angle, ouie, dur, texte, vu, inquiet, mot, si }); this.niveau = 0; this.actif = true; this.invites = []; this.tInq = 0; if (h.rapide) return;
    this.fin = h.chaque((dt) => this.maj(dt)); if (assomme) for (const a of gardes) { const inv = h.jeu.invites.point({ x: a.x, z: a.z, r: 1.5, priorite: 4, texte: 'L’endormir', si: () => this.actif && this.valide(a) && this.derriere(a), action: () => this.endort(a) }); this.invites.push([inv, a]); h.m.defait.push(() => inv.retire()); } h.m.defait.push(() => this.arrete());
  }
  valide(a) { return !a.assomme && !a.entite?.mort && !a.fantome; }
  get debout() { return this.gardes.filter((a) => this.valide(a)); }
  derriere(a) { const J = this.h.J; return Math.abs(ecartAngle(Math.atan2(J.x - a.x, J.z - a.z), a.cap)) > 1.75; }
  libre(a) { const J = this.h.J, W = this.h.jeu.W, S = W.salle; if (S?.murs?.rayon) return S.murs.rayon(a.x, a.z, J.x, J.z) > 0.97; return W.voit ? W.voit(a.x, a.z, J.x, J.z) : true; }
  endort(a) { a.assomme = true; a.arrete?.(); this.h.moi().joue('salue', { duree: 0.8 }); if (a.tombe) try { a.tombe({ vx: 0, vz: 0, tonus: 0.1, duree: 1e6 }); } catch { /* corps simple */ } try { a.posture = 'a_terre'; } catch { /* idem */ } this.h.jeu.bus.emet('bruit', { x: a.x, z: a.z, rayon: 3, genre: 'chute' }); if (this.mot) this.h.un(this.mot, { urgent: false }); }
  maj(dt) {
    if (!this.actif || this.h.jeu.faux || this.h.jeu.sceneActive || (this.si && !this.si())) return; const J = this.h.J, acc = this.h.jeu.marcheur?.r?.acc > 0.5, bruit = J.v > 2.4 ? 1 : J.v > 1.3 ? 0.35 : 0; let k = 0, qui = null;
    for (const [inv, a] of this.invites) { inv.x = a.x; inv.z = a.z; }
    for (const a of this.gardes) { if (!this.valide(a)) continue; const dx = J.x - a.x, dz = J.z - a.z, d = Math.hypot(dx, dz); let q = 0; if (d < this.vue && Math.abs(ecartAngle(Math.atan2(dx, dz), a.cap)) < this.angle && this.libre(a)) q = (1.15 - d / this.vue) * (acc ? 0.5 : 1) * (J.v > 2.4 ? 1.5 : 1) * 1.5; if (d < this.ouie * (bruit + 0.25)) q = Math.max(q, bruit * (1 - d / (this.ouie * 1.3)) * 1.1); if (q > k) { k = q; qui = a; } }
    this.niveau = borne(this.niveau + (k > 0 ? k * this.dur : -0.28) * dt, 0, 1.01); this.h.m.jauge('discretion', { valeur: this.niveau, texte: this.niveau > 0.55 ? 'On te cherche des yeux' : this.texte, couleur: this.niveau > 0.55 ? 'var(--rouge)' : '' });
    if (this.niveau > 0.55 && qui && (this.tInq -= dt) <= 0) { this.tInq = 5; qui.regarde?.(J); this.inquiet?.(qui); } if (this.niveau >= 1) { this.arrete(); this.vu?.(qui || this.gardes[0]); }
  }
  arrete() { if (!this.actif) return; this.actif = false; this.fin?.(); for (const [inv] of this.invites) inv.retire(); this.h.m.jauge('discretion', null); }
}

/** ° va et vient entre des points, avec une pause à chacun ; s'arrête quand on l'endort */
export function ronde(h, a, points, { pause = 4, allure = 'marche', geste = 'regarde' } = {}) {
  return h.fil(function* () { let i = 0; const P = points.map((p) => h.pt(p)); for (;;) { if (a.assomme || a.entite?.mort || a.libre) return; const p = P[i++ % P.length]; let fini = false; Promise.resolve(a.va?.(p.x, p.z, { allure, cap: p.cap })).then(() => (fini = true)); let t = 0; while (!fini && t < 20) { t += h.m.dt; if (a.assomme) return; yield; } a.joue?.(geste, { duree: pause }); yield* h.m.attend(pause * (0.7 + Math.random() * 0.6)); } });
}
