// Rien ne doit partir à la carte graphique au moment où l'on découvre une rue : les formes y sont envoyées une à une dès qu'elles sont prêtes, les nuanceurs sont compilés pendant le chargement.
import * as THREE from 'three';
import { grappe } from './voile.js';
/** envoie(geometrie) : la pose sur la carte tout de suite, en dessinant un seul triangle dans une image de quatre pixels que personne ne voit */
export function envoyeur(r) {
  if (!r.render || !r.capabilities) return Object.assign(() => {}, { dispose() {} });                // essais sans carte graphique
  const s = new THREE.Scene(), c = new THREE.OrthographicCamera(), t = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false }), m = new THREE.MeshBasicMaterial({ colorWrite: false, depthTest: false, depthWrite: false }), vide = new THREE.BufferGeometry(), q = new THREE.Mesh(vide, m); q.frustumCulled = false; q.boundingSphere = new THREE.Sphere(); /* sans elle, three parcourt tous les sommets */ s.add(q); s.matrixWorldAutoUpdate = false;
  const f = (b) => { const { start, count } = b.drawRange, avant = r.getRenderTarget(), face = r.getActiveCubeFace(), mip = r.getActiveMipmapLevel(), o = r.shadowMap.enabled; b.setDrawRange(0, 3); q.geometry = b; r.shadowMap.enabled = false; try { r.setRenderTarget(t); r.render(s, c); } finally { q.geometry = vide; r.setRenderTarget(avant, face, mip); r.shadowMap.enabled = o; b.setDrawRange(start, count); } };
  f.dispose = () => { t.dispose(); m.dispose(); }; return f;
}
/** un triangle de chaque matière, dans toutes ses variantes (dessin groupé, ombres) : invisibles, mais présents dans la scène pour être compilés d'avance */
export function echantillons(M, simple) {
  const g = new THREE.Group(); g.name = 'échantillons'; g.visible = false; const A = (T, k) => new T(3 * k), base = (o) => { const b = new THREE.BufferGeometry(); for (const [n, T, k, norm] of o) b.setAttribute(n, new THREE.BufferAttribute(A(T, k), k, norm)); b.setIndex(new THREE.BufferAttribute(new Uint16Array([0, 1, 2]), 1)); b.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1); return b; };
  const mur = base([['position', Int16Array, 4, false], ['normal', Int8Array, 4, true], ['aUv', Int16Array, 2, false], ['aPh', Uint16Array, 2, true], ['aMat', Uint8Array, 4, false], ['aTe', Uint8Array, 4, true], ['aBat', Uint16Array, 2, false]]), loin = base([['position', Int16Array, 4, false], ['aTe', Uint8Array, 4, true], ['aTt', Uint8Array, 4, true], ['aPied', Uint8Array, 4, false]]);
  for (const [b, m, ombre] of [[mur, M.mur], [mur, M.vitre], [loin, M.horizon], [mur, M.ombre, 1], [mur, M.ombreP, 1]]) { if (!m || (ombre && simple && m === M.ombreP)) continue; const o = grappe(new THREE.Mesh(b, m), 1, 2); o.receiveShadow = !ombre; o.matrixAutoUpdate = false; g.add(o); }
  return g;
}
