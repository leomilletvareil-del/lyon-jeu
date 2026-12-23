// Téléphones : tous les immeubles proches dans un seul maillage par matière, donc un seul appel de dessin. Chaque immeuble occupe une plage de sommets et une plage d'indices ; une plage rendue est remplie de triangles vides.
import * as THREE from 'three';
import { Plages } from './atelier.js';
const CHAMPS = [['normal', 'N', Int8Array, 4, true], ['aUv', 'U', Int16Array, 2, false], ['aPh', 'F', Uint16Array, 2, true], ['aMat', 'M', Uint8Array, 4, false], ['aTe', 'T', Uint8Array, 4, true], ['aBat', 'B', Uint16Array, 2, false]];
export class Reserve {
  constructor(gr, matiere, sommets, indices, nom) {
    this.gr = gr; this.s = new Plages(sommets); this.i = new Plages(indices); this.nI = indices; this.tri = 0; const b = (this.b = new THREE.BufferGeometry()), pose = (n, A, t, norm) => { const q = new THREE.BufferAttribute(A, t, norm); q.setUsage(THREE.DynamicDrawUsage); b.setAttribute(n, q); return q; };
    this.P = pose('position', new Float32Array(sommets * 3), 3, false); this.A = CHAMPS.map(([n, , T, t, norm]) => pose(n, new T(sommets * t), t, norm)); this.I = new THREE.BufferAttribute(new Uint32Array(indices), 1); this.I.setUsage(THREE.DynamicDrawUsage); b.setIndex(this.I); b.setDrawRange(0, 0);
    b.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity); const m = (this.m = new THREE.Mesh(b, matiere)); m.name = nom; m.frustumCulled = false; m.matrixAutoUpdate = false; m.receiveShadow = true; m.visible = false; gr.add(m); this.octets = sommets * 36 + indices * 4;
  }
  /** g : géométrie de l'ouvrier (positions entières autour de g.o) ; rend la place occupée, ou null si la réserve est pleine */
  pose(g) {
    const n = g.P.length / 4, k = g.I.length, a = this.s.prend(n); if (a < 0) return null; const c = this.i.prend(k); if (c < 0) { this.s.rend(a, n); return null; }
    const P = this.P.array, I = this.I.array, [x, y, z] = g.o, e = g.e; for (let j = 0, p = a * 3, q = 0; j < n; j++, p += 3, q += 4) { P[p] = g.P[q] * e + x; P[p + 1] = g.P[q + 1] * e + y; P[p + 2] = g.P[q + 2] * e + z; } this.touche(this.P, a * 3, n * 3);
    CHAMPS.forEach(([, cle, , t], j) => { this.A[j].array.set(g[cle], a * t); this.touche(this.A[j], a * t, n * t); }); for (let j = 0; j < k; j++) I[c + j] = g.I[j] + a; this.touche(this.I, c, k); this.tri += k / 3; this.fin(); return { a, n, c, k };
  }
  retire(e) { this.I.array.fill(0, e.c, e.c + e.k); this.touche(this.I, e.c, e.k); this.s.rend(e.a, e.n); this.i.rend(e.c, e.k); this.tri -= e.k / 3; this.fin(); }
  touche(q, d, n) { q.addUpdateRange(d, n); q.needsUpdate = true; }
  /** on ne dessine que jusqu'au dernier indice occupé */
  fin() { const L = this.i.L, d = L[L.length - 1], f = d && d[0] + d[1] === this.nI ? d[0] : this.nI; this.b.setDrawRange(0, f); this.m.visible = f > 0; }
  get aMat() { return this.b.attributes.aMat; }
  dispose() { this.gr.remove(this.m); this.b.dispose(); }
}
