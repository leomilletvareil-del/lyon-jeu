// L'horizon, côté page : toute la ville en un seul appel de dessin, par carrés de 1 km écartés un par un quand ils sont hors champ. S'efface secteur par secteur là où le lointain est monté (uSect).
import * as THREE from 'three';
import { estAnnule } from './atelier.js';
import { CRANS } from './horizon.js';
const DEMI = 256, BORD = 96;                                       // demi-côté d'un carré ; débord des immeubles à cheval (m)
export class Horizon {
  constructor(X) { this.X = X; this.L = []; this.o = null; this.pret = this.lance = false; this.n = 0; this.t = 0; this.octets = 0; }
  async charge() {
    const { X } = this; if (this.lance) return; this.lance = true; if (X.ctx.horizon === false) { this.pret = true; return; }
    try {
      const buf = await X.flux.telecharge(X.dossier + 'horizon.pk', { cle: 'horizon' }), r = await X.atelier.fais(1, 'horizon', { buf, monuments: X.ctx.monuments !== false, leger: !!X.Q.simple }, { prio: 30, passe: [buf] }); this.n = r.n; if (!r.morceaux.length) throw new Error('vide');
      const ns = r.morceaux.reduce((s, m) => s + m.P.length / 4, 0), ni = r.morceaux.reduce((s, m) => s + m.I.length, 0), o = (this.o = new THREE.BatchedMesh(r.morceaux.length, ns, ni, X.M.horizon)); this.octets = ns * 24 + ni * 4;
      o.name = 'horizon'; o.sortObjects = false; o.frustumCulled = false; o.receiveShadow = true; o.matrixAutoUpdate = false; o.layers.set(1);                 // couche 1 : vu par la caméra du jeu, pas par la vue du dessus qui mesure le ciel
      for (const m of r.morceaux) await X.pose(() => this.ajoute(m), X.cam.x, X.cam.z, 'horizon'); if (X.atelier.mort) return;
      // une fois sur la carte graphique, les tableaux ne servent plus
      const b = o.geometry; for (const q of [b.index, ...Object.values(b.attributes)]) q.onUpload(function () { this.array = new this.array.constructor(0); }); this.regle(); X.pousse(b); X.gr.add(o); const dessine = o.onBeforeRender, c = DEMI + BORD; o.onBeforeRender = (...q) => { const V = X.voile, oeil = V.pour(q[2]); for (const p of this.L) o.setVisibleAt(p.i, !(oeil && V.cache(p.x - c, p.z - c, p.x + c, p.z + c, p.y1))); dessine.apply(o, q); };     // carrés cachés par la rue, pour la caméra qui dessine
    } catch (e) { if (!estAnnule(e)) console.info('façades : pas d’horizon (' + e.message + ')'); } this.pret = true;
  }
  ajoute(m) {
    const { o } = this, b = new THREE.BufferGeometry(), a = (n, A, t, norm) => b.setAttribute(n, new THREE.BufferAttribute(A, t, norm)); a('position', m.P, 4, false); a('aTe', m.T, 4, true); a('aTt', m.U, 4, true); a('aPied', m.D, 4, false); b.setIndex(new THREE.BufferAttribute(m.I, 1));
    const y = (m.y0 + m.y1) * 5, h = (m.y1 - m.y0) * 5, r = (DEMI + BORD) * 10; b.boundingBox = new THREE.Box3(new THREE.Vector3(-r, m.y0 * 10, -r), new THREE.Vector3(r, m.y1 * 10, r)); b.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, y, 0), Math.hypot(r, r, h));
    const g = o.addGeometry(b), i = o.addInstance(g); o.setMatrixAt(i, new THREE.Matrix4().makeScale(.1, .1, .1).setPosition(...m.o)); b.dispose(); this.L.push({ i, y1: m.y1, g: o._geometryInfo[g], n: m.I.length, crans: m.crans, x: m.o[0], z: m.o[2] });
  }
  /** un immeuble qui ne fait plus que quelques pixels n'est pas dessiné : dans chaque carré les plus gros sont en tête. Dans la rue on voit peu l'horizon : on est plus sévère. */
  regle() {
    const { cam, Q, ctx } = this.X, sol = ctx.monde?.hAt?.(cam.x, cam.z) ?? 0, grain = Q.grain * (cam.y - sol > 25 ? 1 : 2); this.X.perche = cam.y - sol > 25;                              // vue de haut : les toits au loin comptent
    for (const p of this.L) { const s = Math.hypot(Math.max(Math.abs(cam.x - p.x) - DEMI, 0), Math.max(Math.abs(cam.z - p.z) - DEMI, 0)) * grain; let k = 0; while (k < CRANS.length - 1 && CRANS[k + 1] <= s) k++; p.g.count = s < CRANS[0] ? p.n : p.crans[k]; }
  }
  maj(dt) { if (!this.o || (this.t -= dt) > 0) return; this.t = .5; this.regle(); }
  /** triangles gardés en ce moment, avant le tri de la caméra */
  get triangles() { return this.L.reduce((s, p) => s + p.g.count / 3, 0); }
  dispose() { if (this.o) { this.X.gr.remove(this.o); this.o.dispose(); } this.o = null; this.L = []; }
}
