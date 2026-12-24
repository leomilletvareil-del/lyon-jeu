// Page d'essai de l'équipe rues : node tools/photo.mjs lab/rues.js [vues] ; paramètres : --p "facades=1&veg=0&mob=0&boites=0&sol=1"  (sol=1 : ancien sol, secours)
//   vue libre : --p "x=-60&z=-500&cap=200&tang=-8&h=1.65&fov=60" (vue « libre »)
import { labo, THREE } from './commun.js';
import { chargeRelief } from '../src/core/relief.js';
import { chargeIndex } from '../src/core/index_ville.js';
import { Flux } from '../src/coeur/flux.js';
labo({}, async (L) => {
  const t0 = performance.now(), dit = (n) => console.log(`${n} ${Math.round(performance.now() - t0)} ms`), index = await chargeIndex('/'), flux = new Flux(); setInterval(() => flux.maj(0), 5); const monde = await chargeRelief('/ville/', { index, flux }); monde.relief = monde; const ctx = { THREE, R: L.R, scene: L.scene, camera: L.camera, mat: L.mat, niveau: L.R.niveau, monde, base: '/', index, flux };
  const mods = {}; if (L.params.get('sol') === '1') mods.sol = await (await import('../src/sol/index.js')).creer(ctx); else mods.sol = await (await import('../src/sol/ville.js')).creerVille(ctx);
  dit('sol'); const anc = L.params.get('anc') === '1'; if (L.params.get('veg') !== '0') mods.vegetation = anc ? await (await import('../src/vegetation/index.js')).creer(ctx) : await (await import('../src/vegetation/ville.js')).creerVille(ctx);
  dit('végétation'); if (L.params.get('mob') !== '0') mods.mobilier = anc ? await (await import('../src/mobilier/index.js')).creer(ctx) : await (await import('../src/mobilier/ville.js')).creerVille(ctx);
  dit('mobilier'); if (L.params.get('facades') === '1') { try { mods.facades = await (await import('../src/facades/index.js')).creer(ctx); } catch (e) { console.warn('façades', e.message); } }
  else if (L.params.get('boites') !== '0') { const { boites } = await import('./rues_boites.js').catch(() => ({})); if (boites) await boites(ctx); }
  const V = (nom, x, z, cap, tang = -4, h = 1.65, fov = 60, amb = null) => { // cap en degrés : 0 = nord, 90 = est
    const a = (cap * Math.PI) / 180, t = (tang * Math.PI) / 180, y = monde.hAt(x, z) + h;
    L.vue(nom, [x, y, z], [x + Math.sin(a) * Math.cos(t) * 20, y + Math.sin(t) * 20, z - Math.cos(a) * Math.cos(t) * 20], fov, amb, async () => { await monde.relief?.prepare?.(x, z, 300); for (const [n, m] of Object.entries(mods)) { if (typeof m.pret === 'function') await m.pret(x, z); else await m.force?.(new THREE.Vector3(x, y, z), undefined, { tout: true }); dit(nom + ' ' + n + ' ' + JSON.stringify(m.etat?.() || {})); } });
  };
  V('republique', 280, -470, 2); V('bellecour', -95, -75, 118); V('saint_antoine', -52, -400, 200); V('carrefour', -62, -392, 200, -8); V('voiture', -66, -372, 205, -3, 1.25, 65);
  V('grande_cote', -72, -1560, 355); V('saint_jean', -393, -384, 12); V('bas_port', -108, -420, 200); V('quai_rhone', 440, -250, 0); V('fourviere', -700, -440, 100, -12, 6, 55);
  V('croix_rousse', -20, -1852, 100, -5); V('terreaux', 45, -1090, 95); V('potelets', 55, -330, 40); V('dessus', -40, -330, 0, -50, 70, 60); V('dessus2', 40, 60, 330, -35, 60, 60);
  V('jacobins', 95, -340, 160, -6); V('platanes', -30, -520, 13, 2); V('saint_jean3', -366, -480, 16, -5); V('tronc', -37, -512, 60, 4, 1.65, 50); V('troncs', -34, -545, 200, 6, 1.65, 62); V('quai_celestins', -35, -300, 215, -5); V('sol_quai', -24, -520, 190, -38, 1.65, 55); V('sol_jacobins', 100, -290, 45, -30, 1.65, 60); V('merciere', 38, -470, 200, -10); V('marches_quai', -88, -330, 200, -12); V('haut_jacobins', 60, -330, 45, -40, 45, 60);
  V('bellecour_est', 70, 25, 285, -5); V('bellecour_parking', -108, -78, 140, -14, 1.7); V('statue', 30, -20, 230, -4); V('hotel_ville', 200, -1082, 90, -3); V('saint_jean2', -340, -560, 200, -6);
  // mêmes places que les vraies photos de rue de shots/compare/vrai_<nom>.jpg : vues « v_<nom> »
  const VRAIES = {rue_victor_hugo: [-70.8, 197.4, -49.3, 141.3], rue_merciere: [11.8, -741.7, 24.1, -683.0], rue_saint_jean: [-252.2, -547.8, -272.8, -491.4], rue_president_edouard_herriot: [142.4, -37.4, 149.2, -97.0], rue_de_brest: [98.4, -388.6, 101.2, -328.7], quai_saint_antoine: [-15.9, -592.3, -17.8, -532.4], place_des_terreaux: [90.9, -1057.0, 32.0, -1045.4], rue_emile_zola: [40.0, -105.0, 27.2, -46.3], rue_de_la_barre: [345.6, 42.8, 286.9, 30.3], montee_de_la_grande_cote: [-47.0, -1303.0, -64.7, -1360.3], rue_du_buf: [-450.7, -452.1, -493.1, -409.7], rue_de_la_republique: [286.9, -1064.8, 287.9, -1124.8], rue_gasparin: [100.8, -267.4, 95.6, -207.6], place_des_jacobins: [147.9, -324.0, 87.9, -324.0], rue_auguste_comte: [-10.7, 167.5, 23.2, 118.0], rue_de_la_bourse: [356.7, -726.3, 357.5, -786.3]};
  for (const [n, [a, b, c, d]] of Object.entries(VRAIES)) V('v_' + n, a, b, (Math.atan2(c - a, b - d) * 180) / Math.PI, 0, 2.45, 62);
  // trémies du quai Courmont et tunnel de la Croix-Rousse : hauteurs absolues
  const T = (nom, p, c, fov = 62) => L.vue(nom, p, c, fov, null, async () => { await monde.relief.prepare(p[0], p[2], 300); for (const m of Object.values(mods)) { if (typeof m.pret === 'function') await m.pret(p[0], p[2]); else await m.force?.(new THREE.Vector3(...p), undefined, { tout: true }); } });
  T('vaise', [-2088.1, 2.2, -1880.7], [-2054.6, 1.8, -1855.9]); T('gerland', [192.6, 2.2, 2929.8], [207.9, 1.8, 2890.7]); V('monplaisir', 2886.8, 1412.6, 108.3, 0, 2.3, 62); V('plateau', -37.7, -2286, 179, 0, 2.3, 62); V('perrache', -330, 905, 150, 0, 2.3, 62); V('saint_clair', 440, -1700, 0, 0, 2.3, 62); T('part_dieu', [2005.7, 2.2, -389.9], [2012.0, 1.8, -350.6]); T('quai_justice', [-172, 5.5, -388], [-290, 4, -428]); T('lafayette', [482, 2.4, -639], [524, 1.0, -654]); T('blandan', [-262, 2.2, -1201], [-300, 1.2, -1187]); T('tremie', [343.5, -1.6, 126], [362, -1.9, 73]); T('tremie_dedans', [362, -1.9, 72], [376, -2.1, 32]); T('tunnel_cr', [356, 2.4, -1662], [325, 2.6, -1664]); T('tunnel_cr_dedans', [280, 2.2, -1667], [220, 2.2, -1672]);
  const q = L.params; if (q.has('x')) V('libre', +q.get('x'), +q.get('z'), +(q.get('cap') || 0), +(q.get('tang') || -4), +(q.get('h') || 1.65), +(q.get('fov') || 60));
  if (q.get('bavard')) console.log('modules', JSON.stringify(mods.sol.etat?.() || {}));
  /** appels de dessin et triangles par matière et par module (ombres comprises) : photo.mjs … --js "__compte()" */
  window.__compte = async (n = 4) => {
    const r = L.R.renderer, i = r.info.render, c = new THREE.Vector3(), m = async () => { let a = 0, t = 0; L.camera.getWorldDirection(c).multiplyScalar(20).add(L.camera.position); for (let k = 0; k < n; k++) { L.R.maj(1 / 60, c); L.R.rend(); a += i.calls; t += i.triangles; } return [a / n, t / n]; }, P = new Map(), haut = (o) => { while (o.parent && o.parent !== L.scene) o = o.parent; return o.name || o.type; };
    await m(); const t0 = await m(), o = { tout: t0.map(Math.round) }; L.scene.traverseVisible((x) => { for (const q of x.material ? [x.material].flat() : []) { const k = haut(x) + ' / ' + (q.name || q.type); if (!P.has(k)) P.set(k, new Set()); P.get(k).add(q); } });
    for (const [k, l] of P) { const v = [...l].filter((q) => q.visible); if (!v.length) continue; for (const q of v) q.visible = false; const a = await m(); for (const q of v) q.visible = true; o[k] = [Math.round(t0[0] - a[0]), Math.round(t0[1] - a[1])]; } return o;
  };
  return async (dt, cam) => { flux.maj(0); for (const m of Object.values(mods)) m.maj(dt, cam); };
});
