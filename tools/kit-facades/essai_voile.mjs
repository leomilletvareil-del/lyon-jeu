// Le voile (src/facades/voile.js) ne cache-t-il que ce qui est vraiment caché ? On vise des points des immeubles écartés : un mur doit arrêter le rayon avant. Donne aussi la part de triangles évitée.
//   node tools/kit-facades/essai_voile.mjs [--racine /autre/copie] [--secteurs 2_3,3_3,2_4,3_4] [--q haute]
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { monte } from './navigateur.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; }, RAC = arg('racine', path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'));
const { F, cam, flux, scene } = await monte({ racine: RAC, niveau: arg('q', 'haute'), secteurs: arg('secteurs', '2_3,3_3,2_4,3_4').split(',') }), X = F.X;
//        x, y, z, vise x, z
const P = [[277, 1.5, -470, 279, -650], [146, 1.6, -330, 139, -349], [40, 1.7, -569, 42, -530], [37.2, .8, -98.6, 32, -69], [60, 1.7, 90, 250, 60], [128, 25, -262, 100, -330], [300, 1.6, -300, 300, -200]];
let faux = 0, vises = 0; for (const [x, y, z, a, c] of P) {
  cam.position.set(x, y, z); cam.fov = 62; cam.aspect = 16 / 9; cam.near = .1; cam.far = 9000; cam.updateProjectionMatrix(); cam.lookAt(a, y, c); cam.updateMatrixWorld(true); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); flux.place(x, z);
  await F.force(cam.position, undefined, { tout: false }); for (let k = 0; k < 6; k++) { F.maj(.3, cam); flux.maj(20); await new Promise((ok) => setTimeout(ok, 5)); }
  const V = X.voile, compte = () => { let n = 0; scene.traverseVisible((o) => { if (!o.isBatchedMesh || !o.octetsIndice) return; o.onBeforeRender({}, scene, cam, o.geometry, o.material); for (let i = 0; i < o._multiDrawCount; i++) n += o._multiDrawCounts[i] / 3; }); return n; };
  V.actif = false; V.maj(cam.position); const sans = compte(); V.actif = true; V.maj(cam.position); const avec = compte(); let caches = 0, tous = 0; const ex = [];
  for (const s of X.secteurs.S.values()) for (const b of s.bats) { if (b.cache) continue; tous++; const q = b.bb; if (!V.cache(q[0] - 1.5, q[2] - 1.5, q[3] + 1.5, q[5] + 1.5, q[4] + 6)) continue; caches++;
    for (let i = 0; i < 6; i++) { const u = (i * .618034) % 1, v = (i * .754877) % 1, px = q[0] + (q[3] - q[0]) * u, pz = q[2] + (q[5] - q[2]) * v, h = F.toitA(px, pz); if (h === null) continue; const dx = px - x, dy = h + .3 - y, dz = pz - z, L = Math.hypot(dx, dy, dz); vises++; const r = F.rayon({ x, y, z }, { x: dx / L, y: dy / L, z: dz / L }, L - .5); if (!r) { faux++; if (ex.length < 3) ex.push(b.id + ' à ' + L.toFixed(0) + ' m'); } } }
  const t0 = performance.now(); for (let i = 0; i < 200; i++) V.maj({ x: x + i * .001, y, z }); const ms = (performance.now() - t0) / 200; console.log(`(${x}, ${z}) : ${V.nW} murs, ${ms.toFixed(2)} ms ; ${caches} immeubles cachés sur ${tous} ; triangles ${(sans / 1e3) | 0} k -> ${(avec / 1e3) | 0} k`, ex.join(' ; ')); }
console.log(`${vises} points visés, ${faux} visibles à tort`, faux ? 'ÉCHEC' : 'RÉUSSI'); process.exit(faux ? 1 : 0);
