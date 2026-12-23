// Beaucoup de morceaux, un seul appel de dessin : un BatchedMesh par matière, où les morceaux (tuiles, secteurs) entrent et sortent pendant le jeu.
// Un morceau parti laisse sa place vide ; quand la réserve arrive au bout, elle se resserre (moins de 4 ms), et ne grandit que si tout est vraiment plein.
import * as THREE from 'three';
const M4 = new THREE.Matrix4();
export class Lot {
  /** parent : groupe où poser le lot ; sommets, indices : taille de départ ; ombre : projette une ombre ; ordre : renderOrder */
  constructor(parent, materiau, { nom = 'lot', sommets = 40000, indices = sommets * 3, morceaux = 200, ombre = false, ordre = 0 } = {}) {
    const b = (this.b = new THREE.BatchedMesh(morceaux, sommets, indices, materiau)); b.name = nom; b.sortObjects = false; b.frustumCulled = false; b.castShadow = ombre; b.receiveShadow = true; b.renderOrder = ordre; b.matrixAutoUpdate = false; b.visible = false; this.n = 0; this.morceaux = morceaux; parent.add(b);
  }
  /** ajoute une géométrie (avec sa sphère englobante) au point donné ; rend son numéro */
  pose(g, x = 0, y = 0, z = 0) {
    const b = this.b, nv = g.attributes.position.count, ni = g.index ? g.index.count : 0; if (!nv) return -1;
    if (b.unusedVertexCount < nv || (ni && b.unusedIndexCount < ni)) { b.optimize(); if (b.unusedVertexCount < nv || (ni && b.unusedIndexCount < ni)) b.setGeometrySize(Math.ceil((b._maxVertexCount - b.unusedVertexCount + nv) * 1.4), Math.ceil((b._maxIndexCount - b.unusedIndexCount + ni) * 1.4)); }
    if (this.n + 1 >= this.morceaux) { this.morceaux *= 2; b.setInstanceCount(this.morceaux); }
    const q = b.addGeometry(g); b.setMatrixAt(b.addInstance(q), M4.makeTranslation(x, y, z)); b.visible = true; this.n++; return q;
  }
  retire(q) { if (q < 0) return; this.b.deleteGeometry(q); if (!--this.n) this.b.visible = false; }
  dispose() { this.b.removeFromParent(); this.b.dispose(); }
}
