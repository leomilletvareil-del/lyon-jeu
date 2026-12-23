// Chargement des modèles .glb. Les images sont décodées directement (pas de fetch de blob: ni de réseau), ce qui marche aussi une fois le jeu publié.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
const ENROULE = { 33071: THREE.ClampToEdgeWrapping, 33648: THREE.MirroredRepeatWrapping, 10497: THREE.RepeatWrapping };
class ImagesDirectes {
  constructor(parser) { this.parser = parser; this.name = 'LYON_images'; this.cache = new Map(); }
  loadTexture(i) {
    const j = this.parser.json, t = j.textures[i], src = t.extensions?.EXT_texture_webp?.source ?? t.source, im = j.images?.[src];
    if (!im || im.bufferView === undefined) return null;
    if (!this.cache.has(i)) this.cache.set(i, this.parser.getDependency('bufferView', im.bufferView)
      .then((b) => createImageBitmap(new Blob([b], { type: im.mimeType }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))
      .then((bmp) => { const x = new THREE.Texture(bmp), s = j.samplers?.[t.sampler] || {}; x.flipY = false; x.name = im.name || ''; x.wrapS = ENROULE[s.wrapS] ?? THREE.RepeatWrapping; x.wrapT = ENROULE[s.wrapT] ?? THREE.RepeatWrapping; x.needsUpdate = true; this.parser.associations.set(x, { textures: i }); return x; }));
    return this.cache.get(i);
  }
}
let chargeur = null;
export function chargeurGLB() {
  if (!chargeur) { chargeur = new GLTFLoader(); chargeur.setMeshoptDecoder(MeshoptDecoder); chargeur.register((p) => new ImagesDirectes(p)); chargeur.pluginCallbacks.unshift(chargeur.pluginCallbacks.pop()); }
  return chargeur;
}
const cache = new Map();
/** Charge un .glb (url relative à la page, ex. 'assets/vehicules/citadine.glb'). Renvoie le gltf ; cloner la scène avant usage multiple. */
export function chargeGLB(url) { if (!cache.has(url)) cache.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(url + ' : ' + r.status); return r.arrayBuffer(); }).then((b) => chargeurGLB().parseAsync(b, ''))); return cache.get(url); }
export async function chargeGLBTampon(buf) { return chargeurGLB().parseAsync(buf, ''); }
