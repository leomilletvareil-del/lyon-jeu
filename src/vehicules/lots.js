// Dessin groupé : tous les modèles d'un même niveau de détail tiennent dans une seule géométrie et partent en un seul appel (WEBGL_multi_draw).
// Même principe que THREE.BatchedMesh, mais les listes sont écrites par la flotte et les données viennent du Registre.
import * as THREE from 'three';
const DEF = { position: [Float32Array, 3, false], normal: [Int8Array, 4, true], aTeinte: [Uint8Array, 4, true], aPbr: [Uint8Array, 4, true], aCanal: [Uint8Array, 4, false], uv: [Float32Array, 2, false] };
/** Grande géométrie où l'on range des morceaux. ajoute() rend { debut, nombre } (en indices). */
export class Reserve {
  constructor(sommets = 60000, indices = 180000) { this.v = 0; this.i = 0; this.lots = new Set(); this.fait(sommets, indices); }
  fait(cv, ci) {
    const a = this.geo, g = new THREE.BufferGeometry(); this.cv = cv; this.ci = ci;
    for (const [k, [T, n, norm]] of Object.entries(DEF)) { const t = new T(cv * n); if (a) t.set(a.attributes[k].array.subarray(0, this.v * n)); g.setAttribute(k, new THREE.BufferAttribute(t, n, norm)); }
    const ix = new Uint32Array(ci); if (a) ix.set(a.index.array.subarray(0, this.i)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1e5, -1e5, -1e5), new THREE.Vector3(1e5, 1e5, 1e5)); this.geo = g; for (const l of this.lots) l.geometry = g; a?.dispose();
  }
  /** m = { n, position, normal, aTeinte, aPbr, aCanal, uv, index } */
  ajoute(m) {
    const ni = m.index.length; if (this.v + m.n > this.cv || this.i + ni > this.ci) this.fait(Math.max(this.cv, Math.ceil((this.v + m.n) * 1.5)), Math.max(this.ci, Math.ceil((this.i + ni) * 1.5)));
    const g = this.geo; for (const [k, [, n]] of Object.entries(DEF)) { const b = g.attributes[k]; b.array.set(m[k], this.v * n); b.addUpdateRange(this.v * n, m.n * n); b.needsUpdate = true; } const ix = g.index.array; for (let q = 0; q < ni; q++) ix[this.i + q] = m.index[q] + this.v; g.index.addUpdateRange(this.i, ni); g.index.needsUpdate = true; // toujours dire ce qui change : un tampon encore vide a pu partir vers la carte graphique (préchauffage), et le premier morceau n'y arriverait jamais
    const r = { debut: this.i, nombre: ni }; this.v += m.n; this.i += ni; return r;
  }
  vide() { this.v = this.i = 0; }
  dispose() { this.geo.dispose(); }
}
/** Un dessin groupé. À chaque image : debut(), met(morceau, ligne, roue)…, fin(). */
export class Lot extends THREE.Mesh {
  constructor(scene, reserve, matiere, registre, max, { ombre = false, ordre = 0, nom = 'vehicules' } = {}) {
    super(reserve.geo, matiere); reserve.lots.add(this); this.reserve = reserve; this.isBatchedMesh = true; this._matricesTexture = registre.matrices; this._colorsTexture = null; this.n = 0; this.tri = 0; this.taille(max); this._multiDrawCount = 0; this.frustumCulled = false; this.matrixAutoUpdate = false; this.renderOrder = ordre; this.name = nom; this.castShadow = ombre; this.receiveShadow = !ombre; this.scene = scene;
    if (ombre) { this.onBeforeRender = () => { this._multiDrawCount = 0; }; this.onBeforeShadow = () => { this._multiDrawCount = this.n; }; } scene.add(this);
  }
  taille(max) { const c = Math.ceil(Math.sqrt(max)); this.max = c * c; const s = new Int32Array(this.max), n = new Int32Array(this.max); if (this._multiDrawStarts) { s.set(this._multiDrawStarts); n.set(this._multiDrawCounts); } this._multiDrawStarts = s; this._multiDrawCounts = n; const v = this._indirectTexture, t = new THREE.DataTexture(new Uint32Array(this.max), c, c, THREE.RedIntegerFormat, THREE.UnsignedIntType); if (v) { t.image.data.set(v.image.data); v.dispose(); } t.needsUpdate = true; this._indirectTexture = t; this.id_ = t.image.data; }
  debut() { this.n = 0; this.tri = 0; }
  met(g, ligne, roue = 0) { if (!g) return; if (this.n >= this.max) this.taille(this.max * 2); const i = this.n++; this._multiDrawStarts[i] = g.debut * 4; this._multiDrawCounts[i] = g.nombre; this.id_[i] = ligne + roue * 1024; this.tri += g.nombre / 3; }
  fin() { this._multiDrawCount = this.n; this.visible = this.n > 0; if (this.n) this._indirectTexture.needsUpdate = true; }
  raycast() {}
  dispose() { this.scene.remove(this); this.reserve.lots.delete(this); this._indirectTexture.dispose(); }
}
