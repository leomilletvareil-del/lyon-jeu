// Compilation douce, sans écran : une fausse carte dont les programmes mettent `ms` à se faire, une horloge simulée. Vérifie que tout finit par être dessiné, combien de temps cela prend, et qu'aucune image n'attend.
//   node tools/rendu/essai_doux.mjs
import { build } from 'esbuild'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import os from 'node:os';
const RAC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), out = path.join(os.tmpdir(), `doux-${process.pid}.mjs`);
await build({ entryPoints: [path.join(RAC, 'src/rendu/doux.js')], bundle: true, format: 'esm', outfile: out, logLevel: 'error' }); const { creerDoux } = await import(pathToFileURL(out).href), THREE = await import('three');
let T = 0; performance.now = () => T; let faute = 0;
for (const [nom, prudent, ms, bloque] of [['Chrome, 200 ms', false, 200, false], ['Safari, 40 ms', true, 40, true], ['Safari, 180 ms', true, 180, true]]) {
  T = 0; const props = new Map(), file = [], dessins = new Map(); let libre = 0, attendu = 0;
  const R = { info: {}, properties: { get: (o) => { if (!props.has(o)) props.set(o, {}); return props.get(o); } }, renderBufferDirect(c, s, g, m, o) { dessins.set(o, (dessins.get(o) || 0) + 1); T += .05; },
    compile(p) { const m = p.material, d = bloque ? (libre = Math.max(libre, T) + ms) : T + ms * (.5 + Math.random()); R.properties.get(m).currentProgram = { usedTimes: 1, fin: d, isReady() { if (bloque && T < libre) { attendu = Math.max(attendu, libre - T); T = libre; } return T >= this.fin; } }; file.push(m); T += 1; } };
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(), D = creerDoux(R, scene, cam); D.actif = true; D.prudent = prudent;
  const objets = Array.from({ length: 40 }, (_, i) => new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ name: 'm' + (i % 24) }))); for (let i = 24; i < 40; i++) objets[i].material = objets[i - 24].material;
  let images = 0, pire = 0, complet = 0; while (images < 4000) { const t0 = T; D.image(); for (const o of objets) R.renderBufferDirect(cam, scene, o.geometry, o.material, o, null); const d = T - t0; pire = Math.max(pire, d); T = Math.max(T, t0 + 16.7); images++; if (dessins.size === objets.length && !D.attente && images > 3) { complet = T; break; } }
  const ok = dessins.size === objets.length && complet; if (!ok) faute = 1; console.log(`${ok ? 'OK ' : 'FAUTE'} ${nom} : 24 programmes neufs pour 40 objets, tout est là en ${(complet / 1000).toFixed(1)} s, image la plus longue ${pire.toFixed(0)} ms, plus longue attente d'une question ${attendu.toFixed(0)} ms`);
}
// la répétition du chargement : tout doit être fait et employé une fois, par petits paquets sous Safari, avec une barre qui avance
for (const [nom, prudent, ms, bloque] of [['répétition Chrome', false, 200, false], ['répétition Safari', true, 120, true]]) {
  T = 0; const props = new Map(), vus = new Set(); let libre = 0, attendu = 0, enVol = 0, plein = 0; const R = { properties: { get: (o) => { if (!props.has(o)) props.set(o, {}); return props.get(o); } }, renderBufferDirect(c, s, g, m) { vus.add(m); T += .05; },
    compile(p) { const d = bloque ? (libre = Math.max(libre, T) + ms) : T + ms * (.5 + Math.random()); plein = Math.max(plein, ++enVol); let compte = true; R.properties.get(p.material).currentProgram = { usedTimes: 1, isReady() { if (bloque && T < libre) { attendu = Math.max(attendu, libre - T); T = libre; } const oui = T >= d; if (oui && compte) { compte = false; enVol--; } return oui; } }; T += 1; } };
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(), D = creerDoux(R, scene, cam); D.prudent = prudent; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); for (let i = 0; i < 80; i++) scene.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial())); const enfants = scene.children, barre = [];
  const fini = await D.repete([(l) => { T += 16; for (const o of l) R.renderBufferDirect(cam, scene, o.geometry, o.material, o, null); }], (f) => barre.push(f), 1e6), monte = barre.every((f, i) => !i || f >= barre[i - 1] - 1e-9);
  const ok = fini && vus.size === 80 && monte && scene.children === enfants && g.drawRange.count === Infinity; if (!ok) faute = 1; console.log(`${ok ? 'OK ' : 'FAUTE'} ${nom} : ${vus.size} matières sur 80 en ${(T / 1000).toFixed(1)} s, au plus ${plein} programmes à la fois, plus longue attente ${attendu.toFixed(0)} ms, barre en ${barre.length} pas${monte ? '' : ' (recule)'}, scène ${scene.children === enfants ? 'intacte' : 'ABÎMÉE'}`);
}
process.exit(faute);
