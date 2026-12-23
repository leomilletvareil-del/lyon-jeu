// Le moteur des façades monté sous Node : vrais fichiers, vrai ouvrier (dans le même fil), fausse carte graphique. Sert à trajet.mjs (fuites) et appels.mjs (appels de dessin, mémoire).
//   const { F, cam, flux, scene, THREE, compte } = await monte({ racine, niveau, secteurs, etc })
import { readFileSync, existsSync } from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { build } from 'esbuild';
const ICI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export async function monte({ racine: RAC = ICI, niveau = 'haute', secteurs, etc = false } = {}) {
  const options = { bundle: true, preserveSymlinks: true, logLevel: 'warning', write: false, define: { 'process.env.NODE_ENV': '"production"' }, absWorkingDir: RAC };
  const texte = async (o) => (await build({ ...options, ...o })).outputFiles[0].text;
  const ouvrier = await texte({ entryPoints: [RAC + '/src/facades/ouvrier.js'], format: 'iife' });
  const page = await texte({ stdin: { contents: `export * as THREE from 'three'; export { creer } from './src/facades/index.js'; export { Flux } from './src/coeur/flux.js'; export { chargeIndex } from './src/core/index_ville.js';`, resolveDir: RAC, loader: 'js' }, format: 'esm' });
  // --- ce que le navigateur offre et pas Node
  globalThis.fetch = async (u) => { const f = path.join(ICI, 'public', decodeURIComponent(String(u)).replace(/^\//, '')); if (!existsSync(f)) return { ok: false, status: 404 }; const b = readFileSync(f); return { ok: true, status: 200, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), json: async () => JSON.parse(b.toString()) }; };
  globalThis.createImageBitmap = async () => ({ width: 2048, height: 2048, close() {} });
  globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext() { const c = this; return new Proxy({}, { get: (_, k) => (k === 'getImageData' ? (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4).fill(127) }) : k === 'canvas' ? c : () => {}), set: () => true }); } };
  class FauxOuvrier { constructor() { const moi = this, self = { postMessage: (d, tr = []) => { const c = structuredClone(d, { transfer: tr }); setImmediate(() => moi.onmessage?.({ data: c })); } }; new Function('self', ouvrier)(self); this.self = self; } postMessage(d, tr = []) { const c = structuredClone(d, { transfer: tr }); setImmediate(() => this.self?.onmessage({ data: c })); } terminate() { this.self = null; } }
  const gl = new Proxy({}, { get: (_, k) => (k === 'getExtension' ? (n) => (etc && /s3tc/.test(n) ? null : { COMPRESSED_SRGB_S3TC_DXT1_EXT: 1, COMPRESSED_SRGB8_ETC2: 1 }) : /^[A-Z0-9_]+$/.test(String(k)) ? 1 : () => {}) }), rendu = { getContext: () => gl, initTexture() {}, properties: { get: () => ({ __webglTexture: {} }) }, state: { activeTexture() {}, bindTexture() {} } };
  const { THREE, creer, Flux, chargeIndex } = await import('data:text/javascript;base64,' + Buffer.from(page).toString('base64'));
  const compte = { vivantes: 0, nees: 0, vides: 0, partages: 0 }; const dis = THREE.BufferGeometry.prototype.dispose, attr = THREE.BufferGeometry.prototype.setIndex; THREE.BufferGeometry.prototype.setIndex = function (i) { if (!this._n) { this._n = 1; compte.vivantes++; compte.nees++; } return attr.call(this, i); }; THREE.BufferGeometry.prototype.dispose = function () { if (this._n === 1) { this._n = 2; compte.vivantes--; } return dis.call(this); };
  const scene = new THREE.Scene(), flux = new Flux({ budget: 8 }), index = await chargeIndex(''), cam = new THREE.PerspectiveCamera(), mat = { prepare: (m) => m };
  // un autre module (les boutiques) demande le même fichier au même moment et reçoit le même tampon : personne ne doit l'avoir vidé
  const lit = flux.telecharge.bind(flux); flux.telecharge = (u, o) => { const p = lit(u, o); if (/\/s_/.test(u)) p.then((b) => { compte.partages++; setTimeout(() => { if (!b.byteLength) compte.vides++; }, 60); }, () => {}); return p; };
  const F = await creer({ THREE, scene, renderer: rendu, R: { renderer: rendu }, camera: cam, mat, niveau, base: '', ouvrier: () => new FauxOuvrier(), flux, index, monde: { hAt: () => 0 }, boutiques: true, secteurs });
  return { F, cam, flux, scene, THREE, compte };
}
