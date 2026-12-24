// Essai de la compilation douce, sur la page du jeu ou celle de l'équipe lumière :
//   node tools/photo.mjs lab/lumiere.js rue_nuit --t 480x270 --n 2 --js "$(cat tools/rendu/programmes.js)" --out shots/lumiere/doux
// Compte les programmes fabriqués avant la partie, puis ceux qu'ajoutent l'heure, le temps, les effets et chaque lieu ; compare enfin l'image douce et l'image directe (rien ne doit manquer).
(async () => {
  const J = window.__jeu, R = (window.__L || J).R, r = R.renderer, vus = new Set(), S = [], attends = (ms) => new Promise((f) => setTimeout(f, ms)); let phase = '';
  const nom = (p) => { const k = p.cacheKey, i = k.lastIndexOf('ly:'); return (p.name && p.name !== 'ShaderMaterial' ? p.name : p.type) + (i > 0 ? '·' + k.slice(i + 3, i + 90).replace(/\s+/g, ' ') : ''); };
  const note = (quoi) => { const N = r.info.programs.filter((p) => !vus.has(p)); for (const p of N) vus.add(p); S.push([quoi, N.length]); if (N.length) console.log(`programmes, ${quoi} : +${N.length}, ${vus.size} en tout ; attente ${R.doux.attente}, remis ${R.doux.stats.remis}` + (phase ? ' ; ' + N.map(nom).join(' ; ').slice(0, 1300) : '')); };
  const image = (n = 3) => { for (let i = 0; i < n; i++) { if (J) { J.pas(1 / 30); J.rend(); } else { R.maj(1 / 30); R.rend(); } } };
  const lis = () => { const c = document.createElement('canvas'); c.width = 240; c.height = 135; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(r.domElement, 0, 0, 240, 135); return x.getImageData(0, 0, 240, 135).data; };
  const lent = []; { const rend = R.rend; R.rend = () => { const t = performance.now(); rend(); const d = performance.now() - t; if (phase && d > 40) lent.push(Math.round(d)); }; }
  const t0 = performance.now(); note('départ'); if (J) { await J.tp(277, -470, 3.1, { pied: true }); await J.force(J.J); for (let i = 0; i < 40; i++) J.pas(1 / 30); await J.force(J.J); note('la ville arrive'); } const t1 = performance.now(); await R.precompile(); note('précompilation'); console.log('précompilation : ' + Math.round(performance.now() - t1) + ' ms, ' + JSON.stringify(R.doux.stats)); phase = 'jeu';
  R.doux.actif = true; R.doux.retard = 4; const calme = async () => { for (let k = 0; k < 60; k++) { image(1); if (!R.doux.attente && k > 2) break; await attends(5); } };
  await calme(); note('premières images');
  const heure = (h) => { if (J) { J.heureFigee = false; J.regleHeure(h, 0); J.heureFigee = true; J.heure = h; } R.ciel.horloge(h); };
  for (const h of [6.4, 9, 13.7, 19.6, 20.6, 23.5]) { heure(h); await calme(); note('heure ' + h); }
  for (const m of ['pluie', 'orage', 'neige', 'brouillard', 'beau']) { R.ciel.meteo?.(m, 0); await calme(); note('temps ' + m); }
  const p = R.camera.position, d = R.camera.getWorldDirection(p.clone()), a = { x: p.x + d.x * 9, y: 1, z: p.z + d.z * 9 }; R.explosion({ ...a, rayon: 5, force: 1 }); R.impact?.('pierre', { ...a, nx: 0, ny: 1, nz: 0 }); await calme(); note('explosion et impact'); if (!R.legere) { R.vitesse = 20; await calme(); note('vitesse'); R.vitesse = 0; }
  if (J) for (const [n, x, z, vx, vz] of [['bellecour', 62, 86, -200, 60], ['republique', 277, -470, 279, -650], ['terreaux', 70, -1062, 200, -1098], ['jacobins', 128, -262, 100, -330], ['quai', -52, -520, -30, -640]]) { await J.tp(x, z, Math.atan2(vx - x, vz - z), { pied: true }); const a0 = R.doux.stats.remis; await calme(); const i0 = R.doux.stats.remis - a0; await J.force(J.J); await calme(); note(n + ' (' + i0 + ' dessins remis)'); }
  console.log('images de plus de 40 ms (dessin seul) : ' + lent.length + ', les pires ' + lent.sort((a, b) => b - a).slice(0, 12).join(' ') + ' ; carte ' + R.carte);
  if (R.doux.lourds.length) console.log('premiers dessins lourds [ms, matière, objet] : ' + JSON.stringify(R.doux.lourds));
  // rien ne manque : même image, douce puis directe
  const fige = (n) => { for (let i = 0; i < n; i++) { R.maj(0); if (J) J.rend(); else R.rend(); } }; image(3); fige(12); const A = lis(); R.doux.actif = false; fige(12); const B = lis(); R.doux.actif = true; let e = 0, pire = 0; for (let i = 0; i < A.length; i++) { const q = Math.abs(A[i] - B[i]); e += q; if (q > pire) pire = q; } console.log('écart entre image douce et image directe : moyenne ' + (e / A.length).toFixed(3) + ', pire ' + pire); R.doux.actif = false;
  return S.filter((s) => s[1]).map((s) => s.join(' +')).join(' | ');
})()
