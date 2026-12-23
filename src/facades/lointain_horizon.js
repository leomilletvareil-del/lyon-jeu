// L'horizon, côté page : toute la ville d'un coup, en quelques dizaines d'appels. S'efface secteur par secteur là où le lointain est monté (uSect).
import * as THREE from 'three';
import { estAnnule } from './atelier.js';
export class Horizon {
  constructor(X) { this.X = X; this.L = []; this.pret = this.lance = false; this.n = 0; }
  async charge() {
    const { X } = this; if (this.lance) return; this.lance = true; if (X.ctx.horizon === false) { this.pret = true; return; }
    try {
      const buf = await X.flux.telecharge(X.dossier + 'horizon.pk', { cle: 'horizon' }), r = await X.atelier.fais(1, 'horizon', { buf, monuments: X.ctx.monuments !== false }, { prio: 60, passe: [buf] }); this.n = r.n;
      for (const m of r.morceaux) await X.pose(() => this.montre(m), m.o[0], m.o[2], 'horizon');
    } catch (e) { if (!estAnnule(e)) console.info('façades : pas d’horizon (' + e.message + ')'); } this.pret = true;
  }
  montre(m) {
    if (this.X.atelier.mort) return; const b = new THREE.BufferGeometry(), a = (n, A, k, norm) => { const q = new THREE.BufferAttribute(A, k, norm); q.onUpload(function () { this.array = null; }); b.setAttribute(n, q); }; a('position', m.P, 4, false); a('aTe', m.T, 4, true); a('aTt', m.U, 4, true); a('aPied', m.D, 4, false); const I = new THREE.BufferAttribute(m.I, 1); I.onUpload(function () { this.array = null; }); b.setIndex(I);
    b.boundingBox = new THREE.Box3(new THREE.Vector3(-11200, m.y0 * 10, -11200), new THREE.Vector3(11200, m.y1 * 10, 11200)); b.boundingSphere = b.boundingBox.getBoundingSphere(new THREE.Sphere());
    const o = new THREE.Mesh(b, this.X.M.horizon); o.name = 'horizon'; o.position.set(...m.o); o.scale.setScalar(.1); o.updateMatrix(); o.matrixAutoUpdate = false; o.updateMatrixWorld(true); o.receiveShadow = true; o.layers.set(1);                 // couche 1 : vu par la caméra du jeu, pas par la vue du dessus qui mesure le ciel
    o.tri = m.I.length / 3; this.X.gr.add(o); this.L.push(o);
  }
  maj() {}
  get triangles() { return this.L.reduce((s, o) => s + o.tri, 0); }
  dispose() { for (const o of this.L) { this.X.gr.remove(o); o.geometry.dispose(); } this.L = []; }
}
