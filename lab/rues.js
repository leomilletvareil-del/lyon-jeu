// Page d'essai de l'équipe rues : node tools/photo.mjs lab/rues.js [vues] ; paramètres : --p "facades=1&veg=0&mob=0&boites=0&sol=1"  (sol=1 : ancien sol, secours)
//   vue libre : --p "x=-60&z=-500&cap=200&tang=-8&h=1.65&fov=60" (vue « libre »)
import { labo, THREE } from './commun.js';
import { chargeRelief } from '../src/core/relief.js';
import { chargeIndex } from '../src/core/index_ville.js';
import { Flux } from '../src/coeur/flux.js';
labo({}, async (L) => {
  const t0 = performance.now(), dit = (n) => console.log(`${n} ${Math.round(performance.now() - t0)} ms`), index = await chargeIndex('/'), flux = new Flux(); setInterval(() => flux.maj(0), 5); const monde = await chargeRelief('/ville/', { index, flux }), ctx = { THREE, R: L.R, scene: L.scene, camera: L.camera, mat: L.mat, niveau: L.R.niveau, monde, base: '/', index, flux };
  const mods = {}; if (L.params.get('sol') === '1') mods.sol = await (await import('../src/sol/index.js')).creer(ctx); else mods.sol = await (await import('../src/sol/ville.js')).creerVille(ctx);
  dit('sol'); const anc = L.params.get('anc') === '1'; if (L.params.get('veg') !== '0') mods.vegetation = anc ? await (await import('../src/vegetation/index.js')).creer(ctx) : await (await import('../src/vegetation/ville.js')).creerVille(ctx);
  dit('végétation'); if (L.params.get('mob') !== '0') mods.mobilier = anc ? await (await import('../src/mobilier/index.js')).creer(ctx) : await (await import('../src/mobilier/ville.js')).creerVille(ctx);
  dit('mobilier'); if (L.params.get('facades') === '1') { try { mods.facades = await (await import('../src/facades/index.js')).creer(ctx); } catch (e) { console.warn('façades', e.message); } }
  else if (L.params.get('boites') !== '0') { const { boites } = await import('./rues_boites.js').catch(() => ({})); if (boites) await boites(ctx); }
  const V = (nom, x, z, cap, tang = -4, h = 1.65, fov = 60, amb = null) => { // cap en degrés : 0 = nord, 90 = est
    const a = (cap * Math.PI) / 180, t = (tang * Math.PI) / 180, y = monde.hAt(x, z) + h;
    L.vue(nom, [x, y, z], [x + Math.sin(a) * Math.cos(t) * 20, y + Math.sin(t) * 20, z - Math.cos(a) * Math.cos(t) * 20], fov, amb, async () => { await monde.relief?.prepare?.(x, z, 300); for (const [n, m] of Object.entries(mods)) { if (m.pret) await m.pret(x, z); else await m.force?.(new THREE.Vector3(x, y, z)); dit(nom + ' ' + n + ' ' + JSON.stringify(m.etat?.() || {})); } });
  };
  V('republique', 280, -470, 2); V('bellecour', -95, -75, 118); V('saint_antoine', -52, -400, 200); V('carrefour', -62, -392, 200, -8); V('voiture', -66, -372, 205, -3, 1.25, 65);
  V('grande_cote', -72, -1560, 355); V('saint_jean', -393, -384, 12); V('bas_port', -108, -420, 200); V('quai_rhone', 440, -250, 0); V('fourviere', -700, -440, 100, -12, 6, 55);
  V('croix_rousse', -20, -1852, 100, -5); V('terreaux', 45, -1090, 95); V('potelets', 55, -330, 40); V('dessus', -40, -330, 0, -50, 70, 60); V('dessus2', 40, 60, 330, -35, 60, 60);
  V('jacobins', 95, -340, 160, -6); V('platanes', -30, -520, 13, 2); V('saint_jean3', -366, -480, 16, -5); V('tronc', -37, -512, 60, 4, 1.65, 50); V('troncs', -34, -545, 200, 6, 1.65, 62); V('quai_celestins', -35, -300, 215, -5); V('sol_quai', -24, -520, 190, -38, 1.65, 55); V('sol_jacobins', 100, -290, 45, -30, 1.65, 60); V('merciere', 38, -470, 200, -10); V('marches_quai', -88, -330, 200, -12); V('haut_jacobins', 60, -330, 45, -40, 45, 60);
  V('bellecour_est', 70, 25, 285, -5); V('bellecour_parking', -108, -78, 140, -14, 1.7); V('statue', 30, -20, 230, -4); V('hotel_ville', 200, -1082, 90, -3); V('saint_jean2', -340, -560, 200, -6);
  const q = L.params; if (q.has('x')) V('libre', +q.get('x'), +q.get('z'), +(q.get('cap') || 0), +(q.get('tang') || -4), +(q.get('h') || 1.65), +(q.get('fov') || 60));
  if (q.get('bavard')) console.log('modules', JSON.stringify(mods.sol.etat?.() || {}));
  return async (dt, cam) => { flux.maj(0); for (const m of Object.values(mods)) m.maj(dt, cam); };
});
