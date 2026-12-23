import { labo, THREE } from './commun.js';
labo({}, async (L) => { L.solLab(60); const m = new THREE.Mesh(new THREE.BoxGeometry(2, 3, 2), L.mat.get('pierre_doree')); m.position.y = 1.5; m.castShadow = true; L.scene.add(m); L.vue('cube', [6, 3, 7], [0, 1.5, 0]); });
