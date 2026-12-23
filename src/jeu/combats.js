// Qui se bat contre qui. L'équipe ARMES fournit l'intelligence : son système expose combat = { engage(acteur, cible), arrete(acteur) } ; sinon une version simple ici.
import { borne } from './outils.js';
export const PORTEES = { pistolet: 45, pm: 40, pompe: 18, fusil: 80, precision: 160 }, DEGATS = { pistolet: 11, pm: 7, pompe: 34, fusil: 12, precision: 70 }, CADENCE = { pistolet: 0.42, pm: 0.11, pompe: 0.95, fusil: 0.14, precision: 1.6 };
export class Combats {
  constructor(jeu) { this.jeu = jeu; this.l = new Map(); this.t = 0; this.d = { x: 0, y: 0, z: 0 }; this.r = {}; }
  get ia() { return this.jeu.systemes?.get('armes')?.combat; }
  /** l'acteur attaque la cible (entité, acteur ou joueur) jusqu'à ce que l'un des deux tombe */
  engage(a, cible = this.jeu.J.entite, o = undefined) { if (this.ia?.engage) return this.ia.engage(a, cible, o); this.l.set(a, { cible: cible.entite || cible, t: Math.random(), cote: Math.random() < 0.5 ? 1 : -1, d: 9 + Math.random() * 9 }); a.vise?.(cible.entite || cible); return a; }
  /** un tir simple, pour qui n'a pas d'arme en main : voiture de police, hélicoptère, acteurs de secours. Émet « tir » puis « impact » ou frappe la cible */
  tir(o, cible, { de = null, arme = 'pistolet', precision = 0.4, camp = '', portee = PORTEES[arme] || 60 } = {}) {
    const j = this.jeu, d = this.d, tx = cible.x + (cible.vx || 0) * 0.05, ty = cible.y + (cible.L ? 0.9 : (cible.h || 1.7) * 0.62), tz = cible.z + (cible.vz || 0) * 0.05, D = Math.hypot(tx - o.x, ty - o.y, tz - o.z) || 1, e = 0.01 + (1 - precision) * 0.055; d.x = (tx - o.x) / D + (Math.random() - 0.5) * e * 2; d.y = (ty - o.y) / D + (Math.random() - 0.5) * e; d.z = (tz - o.z) / D + (Math.random() - 0.5) * e * 2; const l = Math.hypot(d.x, d.y, d.z); d.x /= l; d.y /= l; d.z /= l;
    j.bus.emet('tir', { de, arme, x: o.x, y: o.y, z: o.z, dx: d.x, dy: d.y, dz: d.z, bruit: 110 }); const p = Math.max(portee, D + 5), m = j.W.rayon(o, d, p, this.r), q = j.entites.rayon(o, d, m ? m.t : p, { sauf: de, si: (x) => !camp || x.camp !== camp });
    if (q) { j.entites.frappe(q.e, { type: 'balle', degats: DEGATS[arme] || 12, arme, de, partie: q.partie, x: q.x, y: q.y, z: q.z, dx: d.x, dy: d.y, dz: d.z, force: 1 }); return q.e; } if (m) j.bus.emet('impact', { x: m.x, y: m.y, z: m.z, nx: m.nx, ny: m.ny, nz: m.nz, matiere: m.matiere, type: 'balle', force: 1, arme }); return null;
  }
  arrete(a) { if (this.ia?.arrete) return this.ia.arrete(a); this.l.delete(a); a.arrete?.(); }
  maj(dt) {
    const W = this.jeu.W; for (const [a, c] of this.l) {
      if (a.entite.mort || c.cible.mort) { this.l.delete(a); if (!a.entite.mort) { a.vise?.(null); a.arrete?.(); } continue; } const T = c.cible, d = Math.hypot(T.x - a.x, T.z - a.z), voit = d < 70 && W.voit(a.x, a.z, T.x, T.z); c.t -= dt;
      if (!a.arme) { if (d > 1.5) { if (c.t <= 0) { c.t = 0.6; a.suit?.(T, 1.1); } } else a.frappe?.(T); continue; }
      if (voit && d < c.d + 12) { if (c.t <= 0) { c.t = 1.4 + Math.random() * 2.2; if (Math.random() < 0.45) { const k = c.cote * (2 + Math.random() * 4), l = Math.max(d, 1); c.cote *= -1; a.va?.(a.x + ((T.z - a.z) / l) * k, a.z - ((T.x - a.x) / l) * k, { allure: 'trot' }); } } a.vise?.(T); c.pause = (c.pause || 0) - dt; if (c.pause <= 0 && c.t < 1.1 + borne(d / 60, 0, 0.8) && a.tire?.()) { c.coups = (c.coups || 0) + 1; if (c.coups >= (CADENCE[a.arme] < 0.2 ? 5 : 2)) { c.coups = 0; c.pause = 0.7 + Math.random() * 1.1; } } }
      else if (c.t <= 0) { c.t = 1; a.suit?.(T, c.d); }
    }
  }
}
