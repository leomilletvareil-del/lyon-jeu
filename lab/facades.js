// Page d'essai des façades sur les vrais secteurs : node tools/photo.mjs lab/facades.js [vues] [--q haute] [--amb nuit] [--p secteurs=2_3,1_3&gris=1]
//   portée du lointain : --p floin=1250 (560 m par défaut dans les photos)
//   vues libres : --p "vues=nom,x,h,z,cx,ch,cz,fov;…"  (h = hauteur au-dessus du sol)
import { labo, THREE } from './commun.js';
import { chargeRelief } from '../src/core/relief.js';
import { creer } from '../src/facades/index.js';
const lib = [ // nom, x, hauteur, z, cible x, hauteur, z, champ, ambiance, secteurs
  ['herriot', 147.5, 1.65, -455, 150.5, 7.5, -540, 62, null, '2_3'],
  ['jacobins', 96, 1.65, -296, 128, 8, -341, 66, null, '2_3'],
  ['bellecour_est', 62, 1.65, 18, 134, 8, -52, 50, null, '2_3,2_4'],
  ['merciere', 39.5, 1.65, -569, 42.2, 7, -530, 66, null, '2_3'],
  ['saint_jean', -360.5, 1.65, -482, -345.5, 6.5, -520, 66, null, '1_3'],
  ['quai', -47, 1.65, -455, -262, 8, -520, 38, null, '1_3,2_3'],
  ['toits', -640, 62, -470, -60, 6, -540, 30, null, '1_3,2_3'],
  ['toits_pres', 60, 41, -610, 118, 20, -500, 55, null, '2_3'],
  ['gros_plan', 155.2, 6.1, -532.5, 158.7, 6.0, -531.2, 60, null, '2_3'],
  ['fenetre', 41.6, 5.4, -551, 44.6, 5.5, -549.6, 58, null, '2_3'],
  ['republique', 277, 1.65, -455, 268, 8, -540, 62, null, '2_3,3_3'],
  ['angle', 146.5, 1.65, -330, 139, 9, -349, 72, null, '2_3'],
  ['victor_hugo', -58, 1.65, 158, -83, 7, 222, 62, null, '2_4'],
  ['victor_hugo_nuit', -58, 1.65, 158, -83, 7, 222, 62, 'nuit', '2_4'],
  ['nuit', 147.5, 1.65, -455, 150.5, 7.5, -540, 62, 'nuit', '2_3'],
];
labo({}, async (L) => {
  const { scene, R, params: P } = L, relief = await chargeRelief('/ville/');
  let sol = null, eau = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3a4f45, roughness: .15 })); eau.position.y = -6; scene.add(eau);
  const terrain = (cx, cz, cote, pas) => { if (avec('sol')) return; if (sol) { scene.remove(sol); sol.geometry.dispose(); } const n = Math.round(cote / pas), g = new THREE.PlaneGeometry(cote, cote, n, n).rotateX(-Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + cx, z = p.getZ(i) + cz; const y = relief.solAt(x, z); p.setXYZ(i, x, y < -5.7 ? -8 : y, z); uv.setXY(i, x, z); } g.computeVertexNormals(); sol = new THREE.Mesh(g, L.mat.get(P.get('sol') || 'dalle_granit')); sol.receiveShadow = true; scene.add(sol); };
  const sans = P.get('secteurs'), V = []; for (const q of (P.get('vues') || '').split(';')) if (q) { const [n, ...a] = q.split(','), b = a.map(Number); V.push([n, ...b.slice(0, 6), b[6] || 55, a[7] || null, null]); } if (!V.length) V.push(...lib);
  // --p ville=1 : avec le vrai sol et les vraies boutiques
  const autres = []; if (P.has('ville')) for (const n of ['sol', 'boutiques']) try { const m = n === 'sol' ? await import('../src/sol/index.js') : await import('../src/boutiques/index.js'); autres.push([n, await m.creer({ ...L, monde: relief, base: '/', boutiques: true })]); } catch (e) { console.warn(n, e.message); }
  const avec = (n) => autres.some((a) => a[0] === n);
  const F = await creer({ ...L, monde: relief, secteurs: sans ? sans.split(',') : undefined, boutiques: avec('boutiques'), monuments: P.has('sans_monuments') }); window.__F = F;
  let t0 = performance.now();
  for (const [n, x, h, z, cx, ch, cz, fov, amb] of V) {
    const y = relief.hAt(x, z) + h; L.vue(n, [x, y, z], [cx, relief.hAt(cx, cz) + ch, cz], fov, amb, async () => {
      t0 = performance.now(); terrain(Math.round((x + cx) / 2), Math.round((z + cz) / 2), Math.max(260, Math.hypot(cx - x, cz - z) * 2.4), Math.hypot(cx - x, cz - z) > 300 ? 6 : 2);
      F.ambiance(R.ambiance); await F.force(new THREE.Vector3(x, y, z)); for (const [n, m] of autres) { m.ambiance?.(R.ambiance); await m.force?.(new THREE.Vector3(x, y, z)); } if (P.has('tout')) { let n = 0; for (const g of R.scene.children) if (g !== F.groupe && g.name !== 'ciel') n += F.voileTout(g); console.log('objets des autres équipes sous le voile :', n); } const n1 = [...F.X.proches.R.mur.L].flatMap((r) => [...r.E]).map((e) => e.v); console.log(`${n} : monté en ${((performance.now() - t0) / 1000).toFixed(1)} s, ${n1.length} immeubles proches, ${n1.reduce((s, g) => s + g.tri, 0) | 0} triangles proches, lointain ${JSON.stringify(F.stats)}`);
    });
  }
  // essai du chargement en marche : on avance dans la rue sans jamais attendre, puis on photographie en plein fondu ; durée des mises à jour dans la console
  L.vue('marche', [147.5, 1.1, -300], [150, 7, -400], 62, null, async () => {
    terrain(150, -380, 300, 2); F.ambiance(R.ambiance); await F.force(new THREE.Vector3(147.5, 1.1, -230)); const c = R.camera.clone(), T = []; const n = +(P.get('pas') || 90);
    for (let i = 0; i <= n; i++) { c.position.set(147.5, 1.1, -230 - 70 * i / n); c.updateMatrixWorld(); const t = performance.now(); F.maj(1 / 30, c); T.push(performance.now() - t); await new Promise((ok) => setTimeout(ok, 33)); }
    T.sort((a, b) => a - b); console.log(`marche : mise à jour médiane ${T[n >> 1].toFixed(2)} ms, 95 % ${T[n * .95 | 0].toFixed(2)} ms, maximum ${T[n].toFixed(2)} ms`);
  });
  return (dt, cam) => { for (const [, m] of autres) m.maj?.(dt, cam); };
});
