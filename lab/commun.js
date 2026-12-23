// Base commune des pages d'essai : mêmes lumières et mêmes matériaux que le jeu.
// Usage dans lab/<equipe>.js :
//   import { labo } from './commun.js';
//   labo({ niveau, ambiance }, async (L) => { L.scene.add(...); L.vue('nom', [x,y,z], [cx,cy,cz], fov?, ambiance?, avant?); return (dt) => {...}; });
// Les photos se prennent avec : node tools/photo.mjs lab/<equipe>.js [vue1,vue2] [--q haute|moyenne|legere] [--t 1280x720] [--amb nuit]
import * as THREE from 'three';
import { creerRendu } from '../src/rendu/index.js';
export { THREE };
export async function labo(opts, construit) {
  const q = new URLSearchParams(location.search);
  const canvas = document.createElement('canvas'); document.body.style.cssText = 'margin:0;background:#000;overflow:hidden'; document.body.append(canvas);
  const R = await creerRendu({ canvas, niveau: q.get('q') || opts.niveau || 'haute', ambiance: q.get('amb') || opts.ambiance || 'apresmidi' });
  const [W, H] = (q.get('t') || '1280x720').split('x').map(Number);
  R.taille(W, H);
  const vues = {};
  const L = { ...R, R, THREE, scene: R.scene, camera: R.camera, mat: R.mat, base: '/', params: q,
    vue(nom, pos, cible, fov = 55, ambiance = null, avant = null) { vues[nom] = { pos, cible, fov, ambiance, avant }; },
    solLab(cote = 60, nom = 'asphalte') { const m = new THREE.Mesh(new THREE.PlaneGeometry(cote, cote).rotateX(-Math.PI / 2), R.mat.get(nom)); const uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * cote, uv.getY(i) * cote); m.receiveShadow = true; R.scene.add(m); return m; } };
  const maj = (await construit(L)) || (() => {});
  window.__vues = Object.keys(vues);
  window.__photo = async (nom, images = 3) => {
    const v = vues[nom]; const c = new THREE.Vector3(...v.cible);
    if (v.ambiance) await R.regle(v.ambiance, 0);
    R.camera.fov = v.fov; R.camera.position.set(...v.pos); R.camera.lookAt(c); R.camera.updateProjectionMatrix();
    if (v.avant) await v.avant(L);
    for (let i = 0; i < images; i++) { await maj(1 / 60, R.camera); R.maj(1 / 60, c); R.rend(); }
    const i = R.renderer.info.render;
    return { url: canvas.toDataURL('image/jpeg', 0.92), triangles: i.triangles, appels: i.calls };
  };
  window.__L = L;
  window.__pret = true;
  if (!q.has('photo')) { // ouverture à la main dans un navigateur
    const n = Object.keys(vues)[0]; if (n) await window.__photo(n, 1);
    let t0 = performance.now(); const { OrbitControls } = await import('three/examples/jsm/controls/OrbitControls.js');
    const oc = new OrbitControls(R.camera, canvas); if (n) oc.target.set(...vues[n].cible);
    R.renderer.setAnimationLoop(() => { const t = performance.now(), dt = Math.min(0.05, (t - t0) / 1000); t0 = t; oc.update(); maj(dt, R.camera); R.maj(dt, oc.target); R.rend(); });
  }
}
