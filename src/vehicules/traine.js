// Véhicules en plusieurs caisses (trolleybus articulé, tram, train) : chaque caisse est un véhicule de la flotte, accroché à celle qui la précède. Le jeu ne pose que la première.
// MODELES[nom].suite = [nom de la caisse suivante, …] ; fiches : attelage (z du crochet arrière), attelage_av (z du crochet avant), timon (du crochet avant à l'essieu qui suit).
import { MODELES } from './catalogue.js';
import FICHES from './fiches.js';
const fiche = (m) => FICHES[MODELES[m]?.fichier] || {};
export class Traine {
  constructor(flotte, modele, couleur, opts = {}) {
    this.f = flotte; this.tete = fiche(modele); this.l = (MODELES[modele].suite || []).filter((m) => FICHES[MODELES[m]?.fichier]).map((m) => { const F = fiche(m); return { id: flotte.ajoute(m, couleur, { graine: opts.graine, salete: opts.salete, usure: opts.usure, peinture: opts.peinture }), F, av: F.attelage_av ?? F.longueur / 2, timon: F.timon ?? F.longueur * .6, ar: F.attelage ?? -F.longueur / 2, cap: null, bx: 0, bz: 0, x: 0, y: 0, z: 0 }; });
  }
  /** suit la caisse de tête, posée en (x, y, z, cap) ; h(x, z, y) : hauteur du sol, facultative */
  pose(x, y, z, cap, o, h) {
    let ax = x + Math.sin(cap) * (this.tete.attelage ?? -this.tete.longueur / 2), az = z + Math.cos(cap) * (this.tete.attelage ?? -this.tete.longueur / 2), capAv = cap, yAv = y;
    for (const q of this.l) {
      const saut = q.cap === null || Math.hypot(ax - q.bx, az - q.bz) > q.timon + 6; if (saut) q.cap = capAv; else { let c = Math.atan2(ax - q.bx, az - q.bz), e = Math.atan2(Math.sin(c - capAv), Math.cos(c - capAv)); if (Math.abs(e) > .95) c = capAv + Math.sign(e) * .95; q.cap = c; } // l'essieu suit le crochet ; butée du soufflet à 55°
      const s = Math.sin(q.cap), c = Math.cos(q.cap); q.bx = ax - s * q.timon; q.bz = az - c * q.timon; q.x = ax - s * q.av; q.z = az - c * q.av; let tang = o?.tangage || 0; if (h) { const y1 = h(ax, az, yAv), y2 = h(q.bx, q.bz, yAv); tang = Math.atan2(y1 - y2, q.timon); q.y = y1 - Math.tan(tang) * q.av; } else q.y = yAv; const p = (this.o ||= {}); Object.assign(p, o); p.tangage = tang; p.roulis = o?.roulis || 0; p.braquage = 0; this.f.pose(q.id, q.x, q.y, q.z, q.cap, p); ax += s * (q.ar - q.av); az += c * (q.ar - q.av); capAv = q.cap; yAv = q.y;
    }
  }
  retire() { for (const q of this.l) this.f.retire(q.id); this.l.length = 0; }
}
