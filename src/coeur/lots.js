// Lots de dessin (THREE.BatchedMesh) sans envoi d'image à chaque passe.
// Three range à chaque passe la liste des morceaux visibles dans une petite image (« _indirectTexture ») et la renvoie à la carte : une quinzaine de lots, trois à cinq passes par image.
// Sur un Mac ou un iPhone, écrire dans une image dont la carte se sert encore oblige le jeu à attendre la carte, ou coupe la passe en deux (mesuré : jusqu'à cinq secondes sur un seul de ces envois).
// Ici chaque morceau garde sa place : le numéro du dessin est le numéro du morceau, une fois pour toutes, et un morceau caché est dessiné avec zéro sommet (la carte le saute). Même image, aucun envoi.
//   lotsDroits(renderer)      à appeler une fois, avant de créer la ville ; vaut pour tous les lots de toutes les équipes
import * as THREE from 'three';
const champ = new THREE.Frustum(), M = new THREE.Matrix4(), S = new THREE.Sphere();
export function lotsDroits(renderer) {
  const P = THREE.BatchedMesh.prototype, brut = P._updateDrawParameters; if (P.droit || typeof brut !== 'function' || !renderer?.extensions?.has?.('WEBGL_multi_draw')) return false; P.droit = true;
  P._updateDrawParameters = function (camera, geometry, material, format = 'multiDraw', indirecte = this._indirectTexture) {
    // vitres : l'ordre de dessin compte, on laisse three trier
    if (format !== 'multiDraw' || material.wireframe || camera.isArrayCamera || (this.sortObjects && (material.transparent || this.customSort))) { this.droite = null; return brut.call(this, camera, geometry, material, format, indirecte); }
    if (this.droite === indirecte && !this._visibilityChanged && !this.perObjectFrustumCulled) return;
    if (this.droite !== indirecte) { const a = indirecte.image.data; for (let i = 0; i < a.length; i++) a[i] = i; indirecte.needsUpdate = true; this.droite = indirecte; }
    const I = this._instanceInfo, G = this._geometryInfo, D = this._multiDrawStarts, C = this._multiDrawCounts, index = geometry.getIndex(), octets = index === null ? 1 : index.array?.BYTES_PER_ELEMENT || 4, trie = this.perObjectFrustumCulled; let n = 0;
    if (trie) champ.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(this.matrixWorld), camera.coordinateSystem, camera.reversedDepth);
    for (let i = 0, l = I.length; i < l; i++) {
      const q = I[i]; if (!q.visible || !q.active) { C[i] = 0; continue; } const g = G[q.geometryIndex];
      if (trie) { this.getMatrixAt(i, M); this.getBoundingSphereAt(q.geometryIndex, S).applyMatrix4(M); if (!champ.intersectsSphere(S)) { C[i] = 0; continue; } }
      D[i] = g.start * octets; C[i] = g.count; n = i + 1;
    }
    this._multiDrawCount = n; this._mergedDrawCount = 0; this._multiDrawBytesPerElement = octets; this._visibilityChanged = false;
  };
  return true;
}
