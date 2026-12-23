// Ce qui change dans les immeubles : fenêtres allumées selon l'heure, vitres cassées, matière touchée par une balle.
import { DR } from './maille.js';
/** part des logements éclairés selon l'heure (0 à 24) */
const ALLUMES = [[0, .20], [1.5, .10], [3, .05], [5, .07], [6.5, .26], [8, .30], [9.5, .16], [16, .18], [18, .40], [19.5, .56], [21.5, .58], [22.7, .42], [24, .20]];
export const partAllumee = (h) => { h = ((h % 24) + 24) % 24; for (let i = 1; i < ALLUMES.length; i++) if (h <= ALLUMES[i][0]) { const [a, p] = ALLUMES[i - 1], [b, q] = ALLUMES[i]; return p + ((q - p) * (h - a)) / (b - a); } return .2; };
export class Vie {
  constructor(X) { this.X = X; this.t = 0; this.h = 20.5; this.casse = new Map(); this.perce = new Map(); this.fins = []; this.X.M.u.uPart.value = partAllumee(this.h); }
  maj(dt) { this.t -= dt; if (this.t > 0) return; this.t = 1; const h = this.X.ctx.jeu?.heure; if (typeof h === 'number') this.heure(h); }
  heure(h) { this.h = h; this.X.M.u.uPart.value = partAllumee(h); }
  /** évènements du jeu : `vitre` = un carreau vient de casser (équipe ARMES) */
  ecoute(bus) {
    this.fins.push(bus.on('vitre', (e) => { if (!e.facades) this.vitre(e); }));
    // une explosion souffle les vitres alentour, celles qui lui font face d'abord ; les huit plus proches lancent leurs éclats (équipe ARMES)
    this.fins.push(bus.on('explosion', (e) => { const R = Math.min(26, (e.rayon || 6) * 2.2); let n = 0; for (const w of this.X.col.fenetres(e.x, e.y + 1, e.z, R)) { if (n > 70) break; const face = (e.x - w.x) * w.nx + (e.z - w.z) * w.nz; if (face < -.5 || w.d > R * (.55 + .45 * Math.random())) continue; if (!this.vitre(w)) continue; if (n++ < 8) bus.emet('vitre', { ...w, facades: true, quoi: w }); } }));
  }
  matiereA(x, y, z) { const s = this.X.col.surface(x, y, z); return s ? s.matiere : null; }
  /** casse la vitre au point donné ; renvoie { x, y, z, L, H, nx, nz } (centre et taille du carreau) ou null s'il n'y en a pas */
  vitre({ x, y, z }) {
    const s = this.X.col.surface(x, y, z, .6); if (!s?.fenetre) return null; const { immeuble: b, facade: f, fenetre: w } = s, cle = f.rang + ':' + w.n; let C = this.casse.get(b.id); if (!C) this.casse.set(b.id, (C = new Set())); C.add(cle); if (this.casse.size > 400) this.casse.delete(this.casse.keys().next().value);
    for (const g of [b.v?.[1], b.v?.[2]]) if (g) this.applique(b, g); return { x: w.x, y: w.yc, z: w.z, L: w.L, H: w.H, nx: w.nx, nz: w.nz };
  }
  /** ouvertures derrière lesquelles une autre équipe dessine la vraie pièce : o = { f, ou: [indices] } ou une liste */
  retire(id, o) { let P = this.perce.get(id); if (!P) this.perce.set(id, (P = new Set())); for (const q of Array.isArray(o) ? o : [o]) for (const n of q.ou) P.add(q.f + ':' + n); this.refait(id); }
  remet(id) { this.perce.delete(id); this.refait(id); }
  refait(id) { for (const b of this.X.proches.actifs) if (b.id === id) for (const g of [b.v[1], b.v[2]]) if (g) this.applique(b, g); }
  /** un palier proche vient d'être monté : ses vitres cassées le restent, ses vitres retirées aussi */
  monte(b, g) { if (this.casse.has(b.id) || this.perce.has(b.id)) this.applique(b, g); }
  applique(b, g) {
    const C = this.casse.get(b.id), P = this.perce.get(b.id), V = g.vitres, m = g.vitre; if (!V || !m) return; const a = m.geometry.attributes.aMat, A = a.copie || a.array, base = g.base || 0; if (!A) return; let n = 0;                          // base : début de l'immeuble dans la réserve commune
    for (let i = 0; i < V.length; i += 3) { const c = V[i] + ':' + V[i + 1], d = (C?.has(c) ? DR.CASSE : 0) | (P?.has(c) ? DR.PERCE : 0); for (let k = base + V[i + 2]; k < base + V[i + 2] + 4; k++) { const q = k * 4 + 2, v = (A[q] & ~(DR.CASSE | DR.PERCE)) | d; if (v !== A[q]) { A[q] = v; n++; if (!a.copie) a.addUpdateRange(q, 1); } } } if (n) { a.array = A; a.needsUpdate = true; }
  }
  dispose() { for (const f of this.fins) f(); this.fins = []; }
}
