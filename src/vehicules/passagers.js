// Gens assis dans les rames et dans les voitures qui passent : conducteur du tram, voyageurs, passager à côté du conducteur. Peu nombreux, et seulement tout près : ce sont de vrais personnages (équipe MOUVEMENT).
import * as THREE from 'three';
const MAX = { haute: [6, 34, 4, 17], moyenne: [3, 24, 2, 12], legere: [0, 0, 0, 0] };
export class Passagers {
  constructor(jeu) { this.jeu = jeu; this.C = jeu.M?.gens?.conducteurs || null; this.max = MAX[jeu.niveau] || MAX.haute; this.l = new Map(); this.t = 0; }
  /** une place : objet posé dans le monde + position du bassin dans le véhicule */
  assoit(cle, porte, bassin, C) { const o = new THREE.Object3D(); o.rotation.order = 'YXZ'; this.place(o, porte); const [x, y, z] = bassin, h = this.C.cree({ objet: o, type: 'voiture', places: { conducteur: { x, y, z }, volant: C?.volant ? { x: C.volant[0] - x, y: C.volant[1] - y, z: C.volant[2] - z, rayon: .17, incline: .5 } : { x: 0, y: -.02, z: .30, rayon: .13, incline: 1.2 }, pieds: [[.11, -.42, .42], [-.11, -.42, .42]] }, braquage: 0, pedales: 0 }); if (h) this.l.set(cle, { h, o, porte }); return !!h; }
  place(o, p) { o.position.set(p.x, p.y || 0, p.z); o.rotation.set(-(p.tang || 0), p.cap + (p.ret ? Math.PI : 0), p.roul || 0); }
  maj(dt, rames) {
    if (!this.C?.cree || !this.max[0]) return; for (const q of this.l.values()) this.place(q.o, q.porte); if ((this.t -= dt) > 0) return; this.t = .3; const [nt, dt_, nv, dv] = this.max, J = this.jeu.J, voulus = new Map();
    let pres = null; for (const r of rames.values()) if (r.d < dt_ && (!pres || r.d < pres.d)) pres = r; if (pres) { const m0 = pres.mods[0]; if (m0.siege) voulus.set(pres.cle + ':c', [m0, m0.siege.bassin, m0.siege]); for (const m of pres.mods) for (const [n, b] of Object.entries(m.places)) if (voulus.size < nt && !/^debout/.test(n) && b[1] < 1.6) voulus.set(pres.cle + ':' + m.ds + n, [m, b, null]); }
    let k = 0; for (const c of (this.jeu.circulation?.cars || []).filter((v) => v.conducteur && !v.deux && v.id >= 0 && Math.hypot(v.x - J.x, v.z - J.z) < dv)) { const P = this.jeu.M.vehicules.modeles[c.modele]?.places?.avd; if (P && k < nv && (c.id * 7919 + 13) % 10 < 4 && this.jeu.M.vehicules.flotte.dessine(c.id)) { k++; voulus.set('v' + c.id, [c, P, null]); } }
    for (const [c, q] of this.l) if (!voulus.has(c) || voulus.get(c)[0] !== q.porte) { this.C.retire(q.h); this.l.delete(c); } let n = 0; for (const [c, [p, b, s]] of voulus) if (!this.l.has(c) && n < 1) { n++; try { if (!this.assoit(c, p, b, s)) break; } catch (e) { console.warn('[vehicules] passager', e.message); this.C = null; return; } }
  }
  oublie(r) { for (const [c, q] of this.l) if (r.mods.includes(q.porte)) { this.C?.retire(q.h); this.l.delete(c); } }
  dispose() { for (const q of this.l.values()) this.C?.retire(q.h); this.l.clear(); }
}
