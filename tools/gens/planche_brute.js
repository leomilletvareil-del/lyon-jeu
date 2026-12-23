// Planches de choix : tous les avatars bruts, en pied et en portrait (page de travail, pas utilisée par le jeu).
//   node tools/photo.mjs tools/gens/planche_brute.js --out shots/gens/choix
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { chargeurGLB } from '../../src/core/glb.js';
const cand = (await (await fetch('/tools/gens/_brut/cand.txt')).text()).trim().split('\n');
const W = 300, H = 560, N = 6, cv = document.createElement('canvas'); cv.width = W * N; cv.height = H + 300;
const g2 = cv.getContext('2d'), r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x9aa3ab); scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55;
const s = new THREE.DirectionalLight(0xfff1dc, 2.6); s.position.set(2, 3, 3); scene.add(s);
window.__vues = Array.from({ length: Math.ceil(cand.length / N) }, (_, i) => 'c' + i);
window.__photo = async (nom) => {
  const k = +nom.slice(1); g2.fillStyle = '#fff'; g2.fillRect(0, 0, cv.width, cv.height);
  for (let i = 0; i < N; i++) {
    const id = cand[k * N + i]; if (!id) break;
    const g = await chargeurGLB().parseAsync(await (await fetch('/tools/gens/_brut/avatars/' + id + '.glb')).arrayBuffer(), '');
    const b = {}; g.scene.traverse((o) => { if (o.isBone) b[o.name.replace(/\s/g, '_')] = o; if (o.isMesh) o.frustumCulled = false; });
    for (const [n, a] of [['Bip01_L_UpperArm', 0.75], ['Bip01_R_UpperArm', 0.75]]) if (b[n]) b[n].rotateY(n.includes('_L_') ? a : -a);
    scene.add(g.scene); g.scene.updateMatrixWorld(true);
    const t = new THREE.Vector3(); (b.Bip01_Head || g.scene).getWorldPosition(t);
    for (const [w, h, y0, cam] of [[W, H, 0, [new THREE.PerspectiveCamera(26, W / H, 0.1, 50), [1.3, 1.3, 4.2], [0, 0.9, 0]]], [W, 300, H, [new THREE.PerspectiveCamera(20, 1, 0.1, 50), [t.x + 0.35, t.y + 0.1, t.z + 1.25], [t.x, t.y + 0.04, t.z]]]]) {
      r.setSize(w, h, false); cam[0].position.set(...cam[1]); cam[0].lookAt(...cam[2]); r.render(scene, cam[0]); g2.drawImage(r.domElement, i * W, y0);
    }
    g2.fillStyle = '#000'; g2.font = '16px sans-serif'; g2.fillText(id, i * W + 6, 18);
    scene.remove(g.scene); g.scene.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); for (const v of Object.values(o.material)) if (v?.isTexture) { v.image?.close?.(); v.dispose(); } o.material.dispose(); } });
  }
  return { url: cv.toDataURL('image/jpeg', 0.9), triangles: 0, appels: 0 };
};
window.__pret = true;
