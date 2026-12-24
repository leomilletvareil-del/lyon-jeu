// Lots de dessin (THREE.BatchedMesh) sans envoi d'image à chaque passe.
// Three range à chaque passe la liste des morceaux visibles dans une petite image (« _indirectTexture ») et la renvoie à la carte : une quinzaine de lots, trois à cinq passes par image.
// Sur un Mac ou un iPhone, écrire dans une image dont la carte se sert encore oblige le jeu à attendre la carte, ou coupe la passe en deux (mesuré : jusqu'à cinq secondes sur un seul de ces envois).
// Ici chaque morceau garde sa place : le numéro du dessin est le numéro du morceau, une fois pour toutes, et un morceau caché est dessiné avec zéro sommet (la carte le saute). Même image, aucun envoi.
//   lotsDroits(renderer)      à appeler une fois, avant de créer la ville ; vaut pour tous les lots de toutes les équipes
import * as THREE from 'three';
/** faux : on repasse à la méthode de three (essais de vitesse, tools/ferme/mac.mjs) */ export const reglage = { droits: true };
const champ = new THREE.Frustum(), M = new THREE.Matrix4(), S = new THREE.Sphere();
export function lotsDroits(renderer) {
  const P = THREE.BatchedMesh.prototype, brut = P._updateDrawParameters; if (P.droit || typeof brut !== 'function' || !renderer?.extensions?.has?.('WEBGL_multi_draw')) return false; P.droit = true;
  P._updateDrawParameters = function (camera, geometry, material, format = 'multiDraw', indirecte = this._indirectTexture) {
    // vitres : l'ordre de dessin compte, on laisse three trier
    if (!reglage.droits || format !== 'multiDraw' || material.wireframe || camera.isArrayCamera || (this.sortObjects && (material.transparent || this.customSort))) { this.droite = null; return brut.call(this, camera, geometry, material, format, indirecte); }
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

const FORMAT = { [`${THREE.RGBAFormat}/${THREE.FloatType}`]: 0x8814, [`${THREE.RGBAFormat}/${THREE.HalfFloatType}`]: 0x881A, [`${THREE.RedFormat}/${THREE.FloatType}`]: 0x822E, [`${THREE.RGFormat}/${THREE.FloatType}`]: 0x8230, [`${THREE.RedIntegerFormat}/${THREE.UnsignedIntType}`]: 0x8236, [`${THREE.RGBAIntegerFormat}/${THREE.UnsignedIntType}`]: 0x8D70, [`${THREE.RGBAFormat}/${THREE.UnsignedByteType}`]: 0x8058 };
/** petite image refaite à chaque image du jeu (squelettes, places des voitures, lampes) : la carte lit encore celle d'avant, on écrit donc dans une autre, à tour de rôle. Rend faux si ce n'est pas possible */
export function tourne(renderer, t, n = 3) {
  const p = renderer.properties.get(t), A = p.__webglTexture, i = t.image, F = FORMAT[`${t.format}/${t.type}`]; if (!A || t.tournante || !F || !i?.data || !t.isDataTexture || t.generateMipmaps || t.updateRanges?.length || (t.type === THREE.UnsignedByteType && t.colorSpace === THREE.SRGBColorSpace)) return false;
  const gl = renderer.getContext(), st = renderer.state, T2 = gl.TEXTURE_2D, Q = [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER, gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T], L = [A]; st.activeTexture(gl.TEXTURE0); st.bindTexture(T2, A); const V = Q.map((q) => gl.getTexParameter(T2, q));
  for (let k = 1; k < n; k++) { const B = gl.createTexture(); if (!B) return false; st.bindTexture(T2, B); gl.texStorage2D(T2, 1, F, i.width, i.height); Q.forEach((q, j) => gl.texParameteri(T2, q, V[j])); L.push(B); } st.unbindTexture();
  let k = 0; t.tournante = true;
  Object.defineProperty(t, 'needsUpdate', { configurable: true, set(v) { if (v !== true) return; this.version++; this.source.needsUpdate = true; if (this.updateRanges?.length) return; k = (k + 1) % n; p.__webglTexture = L[k]; } });
  const fin = () => { t.removeEventListener('dispose', fin); delete t.needsUpdate; t.tournante = false; for (const B of L) if (B !== p.__webglTexture) gl.deleteTexture(B); }; t.addEventListener('dispose', fin); return true;
}
/** cherche dans la scène les images refaites sans cesse, et les met à tourner ; à appeler de temps en temps, avec le numéro de l'image : la première fois compte, la suivante agit */
export function tournantes(R, scene, image) {
  if (!R.renderer?.properties?.get) return 0; const etat = (R.tournantes ||= { vus: new Map(), image: 0, n: 0 });
  const P = R.renderer.properties, S = new Set(), note = (t) => { if (t?.isDataTexture && t.version > 1 && !t.tournante) S.add(t); }, lit = (U) => { for (const k in U) { const v = U[k]?.value; if (v?.isTexture) note(v); } };
  scene.traverse((o) => { note(o._matricesTexture); note(o._indirectTexture); note(o._colorsTexture); for (const m of Array.isArray(o.material) ? o.material : [o.material]) if (m) { if (m.uniforms) lit(m.uniforms); const u = P.get(m).uniforms; if (u) lit(u); } });
  const d = image - etat.image; if (etat.image && d > 12) for (const t of S) { const v = etat.vus.get(t); if (v !== undefined && t.version - v > d * 0.6 && tourne(R.renderer, t)) etat.n++; } etat.vus = new Map([...S].map((t) => [t, t.version])); etat.image = image; return etat.n;
}
reglage.tournantes = tournantes; // pour les essais
