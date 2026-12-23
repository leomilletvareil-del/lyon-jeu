// Le vrai jeu (jeu.js) sous Node, sans image : modules de secours, rendu factice. Sert à jouer les missions vite, sans navigateur.
import { RAC } from './noyau.mjs'; void RAC;
globalThis.requestAnimationFrame ||= (f) => setTimeout(() => f(performance.now()), 16);
export async function jeuSansImage({ niveau = 'legere', save, ville = false } = {}) {
  const THREE = await import('three'), { creerJeu } = await import('../../src/jeu/jeu.js'), mats = new Map(), mat = { get: (n) => { if (!mats.has(n)) mats.set(n, new THREE.MeshStandardMaterial({ name: n })); return mats.get(n); }, variante: (n, p) => { const m = mat.get(n).clone(); m.setValues(p); return m; }, prepare: (m) => m };
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 5000), R = { renderer: { info: { render: { triangles: 0, calls: 0 }, memory: {} }, domElement: { width: 1280, height: 720 } }, scene: new THREE.Scene(), camera, mat, niveau, ambiance: { nom: 'apresmidi', nuit: 0, mouille: 0, pluie: 0, soleil: new THREE.Vector3(0, 1, 0) }, regle(n) { R.ambiance.nom = n; R.ambiance.nuit = n === 'nuit' ? 1 : 0; R.ambiance.pluie = R.ambiance.mouille = n === 'pluie' ? 1 : 0; }, maj() {}, rend() {}, taille() {} };
  return creerJeu({ R, base: '', niveau, ville, save: save || { money: 0, runs: 0 }, choix: { sol: false, eau: false, facades: false, monuments: false, boutiques: false, vegetation: false, mobilier: false, vehicules: 'secours', gens: 'secours', 'systeme:rendu': false } });
}
