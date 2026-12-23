// Petite rue plate pour les essais sans image : façades, voitures, poteaux ; mêmes interfaces que le vrai monde (W.rayon, W.voit, W.hAt, W.murs).
import { Entites } from '../../../src/coeur/entites.js'; import { Bus } from '../../../src/coeur/bus.js';
export const hasard = (g) => () => { g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** murs = [[x0, z0, x1, z1, hauteur, matiere]…] */
export function monde(murs, { eau = null } = {}) {
  const bus = new Bus(), entites = new Entites(bus);
  const W = { hAt: () => 0, h: () => 0, murs: { l: murs }, poteaux: [], surEau: (x, z) => !!eau?.(x, z), batimentA: () => null, dedans: () => true,
    rayon(o, d, portee, out = {}) { let tm = portee, r = null; if (d.y < -1e-6) { const t = -o.y / d.y; if (t >= 0 && t < tm) { tm = t; r = ['sol', 'asphalte', 0, 1, 0]; } } for (const [x0, z0, x1, z1, h, m] of murs) { const ex = x1 - x0, ez = z1 - z0, den = d.x * ez - d.z * ex; if (Math.abs(den) < 1e-9) continue; const t = ((x0 - o.x) * ez - (z0 - o.z) * ex) / den, u = ((x0 - o.x) * d.z - (z0 - o.z) * d.x) / den; if (t > 1e-4 && t < tm && u >= 0 && u <= 1 && o.y + d.y * t <= h && o.y + d.y * t >= 0) { tm = t; const l = Math.hypot(ex, ez), s = den > 0 ? -1 : 1; r = ['mur', m || 'enduit', (ez / l) * s, 0, (-ex / l) * s]; } } if (!r) return null; Object.assign(out, { t: tm, x: o.x + d.x * tm, y: o.y + d.y * tm, z: o.z + d.z * tm, quoi: r[0], matiere: r[1], nx: r[2], ny: r[3], nz: r[4], objet: null }); return out; },
    voit(x0, z0, x1, z1) { const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz) || 1, q = W.rayon({ x: x0, y: 1.5, z: z0 }, { x: dx / L, y: 0, z: dz / L }, L, {}); return !q; } };
  return { W, bus, entites };
}
export const personne = (x, z, o = {}) => ({ genre: 'acteur', camp: 'clan', x, y: 0, z, cap: 0, r: 0.3, h: 1.76, vx: 0, vz: 0, vie: 100, vieMax: 100, gilet: 0, mort: false, ...o });
export const voiture = (x, z, cap = 0, o = {}) => ({ genre: 'vehicule', camp: 'civil', x, y: 0, z, cap, L: 4.4, l: 1.8, h: 1.45, r: 2.4, vx: 0, vz: 0, vie: 100, vieMax: 100, mort: false, ...o });
let ko = 0, n = 0; export const verifie = (nom, ok, info = '') => { n++; if (!ok) ko++; console.log(`${ok ? '  ok ' : 'RATÉ '} ${nom}${info ? ' : ' + info : ''}`); }; export const fin = () => { console.log(ko ? `ÉCHEC : ${ko} sur ${n}` : `OK : ${n} vérifications`); process.exit(ko ? 1 : 0); };
