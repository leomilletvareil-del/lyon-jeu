// Page d'essai de l'équipe monuments, avec le vrai sol, les arbres et le mobilier de la ville :
//   node tools/photo.mjs lab/monuments.js [vues] [--amb nuit] [--p "facades=1&veg=0"]
// Vues nommées : tools/monuments/lab/vues.js. Vues libres : --p "tours=cle,azimut,distance,oeil,hauteur visée,fov,ambiance;…" ou --p "vues=nom,x,y,z,cx,cy,cz,fov,ambiance;…&rel=1" (rel : y au-dessus du sol)
import { labo, THREE } from './commun.js';
import { chargeRelief } from '../src/core/relief.js';
import { chargeIndex } from '../src/core/index_ville.js';
import { Flux } from '../src/coeur/flux.js';
const rad = Math.PI / 180;
labo({}, async (L) => {
  const { scene, R } = L, P = L.params, index = await chargeIndex('/'), flux = new Flux(), relief = await chargeRelief('/ville/', { flux, index }), ouvrier = (c) => new Worker('/__w/' + c, { type: 'module' });
  const monde = { ...relief, relief }, ctx = { THREE, R, renderer: R.renderer, scene, camera: L.camera, mat: L.mat, niveau: R.niveau, monde, base: '/', ouvrier, flux, index }, mods = {};
  const pompe = setInterval(() => flux.maj(12), 6); void pompe;
  const monte = async (nom, f, c = ctx) => { try { mods[nom] = await f(c); } catch (e) { console.warn(nom, ':', e.message); } };
  if (P.get('sol') !== '0') await monte('sol', (await import('../src/sol/index.js')).creer); else L.solLab(400, 'dalle_granit');
  if (P.get('veg') === '1') await monte('vegetation', (await import('../src/vegetation/index.js')).creer);
  if (P.get('mob') === '1') await monte('mobilier', (await import('../src/mobilier/index.js')).creer);
  if (P.get('facades') === '1') await monte('facades', (await import('../src/facades/index.js')).creer);
  await monte('monuments', (await import('../src/monuments/index.js')).creer); const mod = mods.monuments, E = mod?.monuments || {}; window.__mods = mods;
  const v = (nom, pos, cible, fov = 55, amb = null) => L.vue(nom, pos, cible, fov, amb, async () => { const p = new THREE.Vector3(...pos); flux.place(p.x, p.z); await relief.prepare?.(p.x, p.z, 300); for (const m of Object.values(mods)) { if (m.force) await m.force(p); else await m.pret?.(p.x, p.z); m.ambiance?.(R.ambiance); } R.voute?.maj?.(1, L.camera, true); });
  const tour = (cle, az, dist, h, hc = null, fov = 55, amb = null, nom = null) => { const e = E[cle]; if (!e) return; const cx = (e.min[0] + e.max[0]) / 2, cz = (e.min[2] + e.max[2]) / 2, x = cx + Math.sin(az * rad) * dist, z = cz - Math.cos(az * rad) * dist, H = e.max[1] - e.min[1]; v(nom || `${cle}_${az}`, [x, relief.hAt(x, z) + h, z], [cx, e.min[1] + (hc ?? H * 0.45), cz], fov, amb); };
  for (const q of (P.get('tours') || '').split(';')) if (q) { const [c, az, d, h, hc, fov, amb] = q.split(','); tour(c, +az, +d, +h, hc ? +hc : null, fov ? +fov : 55, amb || null); }
  for (const q of (P.get('vues') || '').split(';')) if (q) { const [n, ...a] = q.split(','), b = a.map(Number), pos = b.slice(0, 3); if (P.has('rel')) pos[1] += relief.hAt(pos[0], pos[2]); v(n, pos, b.slice(3, 6), b[6] || 55, a[7] || null); }
  if (!P.get('tours') && !P.get('vues')) (await import('../tools/monuments/lab/vues.js')).default({ v, tour, E, solAt: relief.solAt, hAt: relief.hAt });
  return (dt, cam) => { for (const m of Object.values(mods)) m.maj?.(dt, cam); };
});
