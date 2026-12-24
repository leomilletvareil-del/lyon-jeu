// Tous les immeubles proches dans un seul maillage par matière, donc un seul appel de dessin ; chacun est trié à part (hors champ, caché par la rue, sans ombre). Chaque immeuble occupe une plage de sommets et une plage d'indices ; une plage rendue est remplie de triangles vides.
import * as THREE from 'three';
import { Plages } from './atelier.js';
import { grappe, champ, dansChamp, trace } from './voile.js';
import { GRANDE } from './matieres.js';
const CHAMPS = [['normal', 'N', Int8Array, 4, true], ['aUv', 'U', Int16Array, 2, false], ['aPh', 'F', Uint16Array, 2, true], ['aMat', 'M', Uint8Array, 4, false], ['aTe', 'T', Uint8Array, 4, true], ['aBat', 'B', Uint16Array, 2, false]];
export class Reserve {
  constructor(gr, matiere, sommets, indices, nom, X, ombre = null) {
    this.gr = gr; this.s = new Plages(sommets); this.i = new Plages(indices); this.nI = indices; this.tri = 0; const b = (this.b = new THREE.BufferGeometry()), pose = (n, A, t, norm) => { const q = new THREE.BufferAttribute(A, t, norm); q.setUsage(THREE.DynamicDrawUsage); b.setAttribute(n, q); return q; };
    this.P = pose('position', new Float32Array(sommets * 3), 3, false); this.A = CHAMPS.map(([n, , T, t, norm]) => pose(n, new T(sommets * t), t, norm)); this.I = new THREE.BufferAttribute(new Uint32Array(indices), 1); this.I.setUsage(THREE.DynamicDrawUsage); b.setIndex(this.I); b.setDrawRange(0, 0);
    b.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity); const m = (this.m = new THREE.Mesh(b, matiere)); m.name = nom; m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = true; m.visible = false; gr.add(m); this.octets = sommets * 36 + indices * 4; this.E = new Set(); grappe(m, 512, 4);
    m.onBeforeRender = (r, s, cam) => { m._multiDrawCount = 0; champ(cam); const V = X.voile, oeil = V.pour(cam); for (const e of this.E) { const q = e.bb; if (e.v.visible && dansChamp(q[0] - 1.5, q[1] - 3, q[2] - 1.5, q[3] + 1.5, q[4] + 5, q[5] + 1.5) && !(oeil && V.cache(q[0] - 1.5, q[2] - 1.5, q[3] + 1.5, q[5] + 1.5, q[4] + 6))) trace(m, e.c, e.k); } };
    if (ombre) { m.castShadow = true; m.customDepthMaterial = ombre; m.onBeforeShadow = (r, o, c, sc) => { m._multiDrawCount = 0; if (sc.right > GRANDE) return; champ(sc); for (const e of this.E) { const q = e.bb; if (e.v.ombre && e.v.b.om && e.gros && dansChamp(q[0] - 1.5, q[1] - 3, q[2] - 1.5, q[3] + 1.5, q[4] + 5, q[5] + 1.5)) trace(m, e.c, e.gros); } }; }
  }
  /** g : géométrie de l'ouvrier (positions entières autour de g.o) ; rend la place occupée, ou null si la réserve est pleine */
  pose(g, bb, v) {
    const n = g.P.length / 4, k = g.I.length, a = this.s.prend(n); if (a < 0) return null; const c = this.i.prend(k); if (c < 0) { this.s.rend(a, n); return null; }
    const P = this.P.array, I = this.I.array, [x, y, z] = g.o, e = g.e; for (let j = 0, p = a * 3, q = 0; j < n; j++, p += 3, q += 4) { P[p] = g.P[q] * e + x; P[p + 1] = g.P[q + 1] * e + y; P[p + 2] = g.P[q + 2] * e + z; } this.touche(this.P, a * 3, n * 3);
    CHAMPS.forEach(([, cle, , t], j) => { this.A[j].array.set(g[cle], a * t); this.touche(this.A[j], a * t, n * t); }); for (let j = 0; j < k; j++) I[c + j] = g.I[j] + a; this.touche(this.I, c, k); this.tri += k / 3; this.fin(); const e2 = { r: this, a, n, c, k, gros: g.gros, bb, v }; this.E.add(e2); return e2;
  }
  retire(e) { this.E.delete(e); this.s.rend(e.a, e.n); this.i.rend(e.c, e.k); this.tri -= e.k / 3; this.fin(); }
  touche(q, d, n) { q.addUpdateRange(d, n); q.needsUpdate = this.neuf = true; }
  fin() { this.b.setDrawRange(0, this.nI); this.m.visible = this.tri > 0; }
  get aMat() { return this.b.attributes.aMat; }
  dispose() { this.gr.remove(this.m); this.b.dispose(); }
}
/** Plusieurs réserves de taille moyenne, créées au besoin : ajouter un immeuble ne fait renvoyer qu'un petit tampon à la carte graphique. */
export class Reserves {
  constructor(gr, matiere, [sommets, indices, max], nom, X, ombre = null) { this.cree = () => { const r = new Reserve(gr, matiere, sommets, indices, nom, X, ombre); this.L.push(r); return r; }; this.max = max; this.L = []; }
  pose(g, bb, v) { for (const r of this.L) { const e = r.pose(g, bb, v); if (e) return e; } return this.L.length < this.max ? this.cree().pose(g, bb, v) : null; }
  get octets() { return this.L.reduce((s, r) => s + r.octets, 0); }
  dispose() { for (const r of this.L) r.dispose(); this.L.length = 0; }
}
