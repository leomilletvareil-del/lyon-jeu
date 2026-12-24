// Vues à caméra libre du vrai jeu, ajoutées aux vues de lab/jeu.js :
//   node tools/photo.mjs lab/jeu.js fourviere_or,quais_or --t 960x540 --n 3 --js "$(cat tools/rendu/vues.js)" --out shots/lumiere/jeu
// nom : { amb | heure + temps, sol: [x, z] (où l'on charge la ville), cam: [x, hauteur au-dessus du sol, z], vers: [x, y absolu, z], fov, autour: [[x, z]…] autres lieux à charger }
(() => {
  const VUES = {
    fourviere_or: { amb: 'heuredoree', sol: [-700, -520], cam: [-690, 26, -520], vers: [2133, 40, -345], fov: 46, autour: [[-330, -480], [60, -400], [200, 60]] },
    fourviere_alpes: { amb: 'heuredoree', sol: [-700, -520], cam: [-690, 26, -520], vers: [3000, 160, -330], fov: 19, autour: [[-330, -480], [60, -400]] },
    fourviere_matin: { amb: 'matin', sol: [-700, -520], cam: [-690, 26, -520], vers: [2133, 40, -345], fov: 46, autour: [[-330, -480], [60, -400]] },
    fourviere_jour: { amb: 'apresmidi', sol: [-700, -520], cam: [-690, 26, -520], vers: [2133, 40, -345], fov: 46, autour: [[-330, -480], [60, -400]] },
    fourviere_nuit: { amb: 'nuit', sol: [-700, -520], cam: [-690, 26, -520], vers: [2133, 40, -345], fov: 46, autour: [[-330, -480], [60, -400]] },
    fourviere_aube: { amb: 'aube', sol: [-700, -520], cam: [-690, 26, -520], vers: [2133, 40, -345], fov: 46, autour: [[-330, -480], [60, -400]] },
    quais_or: { amb: 'heuredoree', sol: [-60, -470], cam: [-66, 4, -380], vers: [-330, 40, -560], fov: 52, autour: [[-330, -480]] },
    toits_or: { amb: 'heuredoree', sol: [60, -200], cam: [40, 60, 40], vers: [-560, 90, -480], fov: 48, autour: [[-330, -480]] },
    toits_jour: { amb: 'apresmidi', sol: [60, -200], cam: [40, 60, 40], vers: [300, 20, -700], fov: 55, autour: [[200, -500]] },
    toits_nuit: { amb: 'nuit', sol: [60, -200], cam: [40, 60, 40], vers: [-560, 90, -480], fov: 48, autour: [[-330, -480]] },
  };
  // rue Gentil, en voiture : une explosion 14 m devant, à plusieurs instants ; et la même rue sans rien (occlusion sous la voiture)
  for (const [suf, amb] of [['jour', 'apresmidi'], ['nuit', 'nuit']]) for (const t of [.06, .2, .5, 1.2, 2.6]) VUES[`boum_${suf}_${String(t).replace('.', '')}`] = { amb, place: [330, -806, 218, -792], boum: 14, t };
  VUES.gentil = { amb: 'apresmidi', place: [330, -806, 218, -792], roule: 7 };
  const jeu = window.__jeu, R = jeu.R, avant = window.__photo;
  Object.assign(VUES, window.__vuesLibres || {});
  window.__photo = async (nom, images = 2) => {
    const v = VUES[nom]; if (!v) { jeu.libre = null; return avant(nom, images); }
    if (v.place) { // caméra de poursuite normale
      if (v.amb) jeu.regleAmbiance(v.amb, 0); jeu.libre = null; const [x, z, vx, vz] = v.place, cap = Math.atan2(vx - x, vz - z); await jeu.tp(x, z, cap, { pied: false }); jeu.cam.regle('poursuite'); jeu.circulation.vide(); await jeu.force(jeu.J); for (let i = 0; i < 20; i++) jeu.pas(1 / 30); jeu.cam.saut = true; jeu.rend();
      if (v.roule) { jeu.V.vx = Math.sin(cap) * v.roule; jeu.V.vz = Math.cos(cap) * v.roule; for (let i = 0; i < 12; i++) jeu.pas(1 / 30); jeu.rend(); jeu.pas(1 / 30); }
      if (v.boum) { const J = jeu.J, X = J.x + Math.sin(cap) * v.boum, Z = J.z + Math.cos(cap) * v.boum; R.explosion({ x: X, y: jeu.W.h(X, Z) + .4, z: Z, rayon: 5.5, force: 1 }); for (let t = 0; t < v.t - 1e-3; t += 1 / 60) jeu.pas(1 / 60); }
      let i; for (let k = 0; k < (v.boum ? 1 : images); k++) { if (k) jeu.pas(1 / 60); jeu.rend(); i = R.renderer.info.render; } return { url: R.renderer.domElement.toDataURL('image/jpeg', .92), triangles: i.triangles, appels: i.calls };
    }
    if (v.amb) jeu.regleAmbiance(v.amb, 0); if (v.heure != null) { R.ciel.E.heure = v.heure; } if (v.temps) R.ciel.meteo(v.temps, 0);
    for (const [x, z] of v.autour || []) await jeu.force({ x, y: 0, z }); await jeu.tp(v.sol[0], v.sol[1], 0, { pied: true }); await jeu.force(jeu.J);
    const h = jeu.W.h(v.cam[0], v.cam[2]); jeu.libre = [v.cam[0], h + v.cam[1], v.cam[2], v.vers[0], v.vers[1], v.vers[2], v.fov || 55]; for (let i = 0; i < 24; i++) jeu.pas(1 / 30); await jeu.force(jeu.J);
    let i; for (let k = 0; k < images; k++) { jeu.pas(1 / 60); jeu.rend(); i = R.renderer.info.render; } return { url: R.renderer.domElement.toDataURL('image/jpeg', .92), triangles: i.triangles, appels: i.calls };
  };
  /** bilan des programmes : textures vraiment lues par chacun (16 au plus sur un Mac), nombre de variantes, mémoire */
  window.__bilan = () => { const gl = R.renderer.getContext(), T = [], i = R.renderer.info; for (const p of i.programs) { const P = p.program, n = gl.getProgramParameter(P, gl.ACTIVE_UNIFORMS); let k = 0, q = []; for (let j = 0; j < n; j++) { const u = gl.getActiveUniform(P, j); if ([gl.SAMPLER_2D, gl.SAMPLER_CUBE, gl.SAMPLER_3D, gl.SAMPLER_2D_ARRAY, gl.SAMPLER_2D_SHADOW, gl.SAMPLER_2D_ARRAY_SHADOW, gl.SAMPLER_CUBE_SHADOW, gl.INT_SAMPLER_2D, gl.UNSIGNED_INT_SAMPLER_2D].includes(u.type)) { k += u.size; q.push(u.name); } } T.push([k, p.name || p.type, q.join(' ')]); } T.sort((a, b) => b[0] - a[0]);
    return { max: gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS), programmes: i.programs.length, geometries: i.memory.geometries, textures: i.memory.textures, pires: T.slice(0, 6), trop: T.filter((t) => t[0] > 16).length }; };
  const apres = window.__photo; window.__photo = async (n, k) => { const o = await apres(n, k); console.log('bilan ' + n + ' ' + JSON.stringify(window.__bilan()).slice(0, 1500)); return o; };
  return Object.keys(VUES).join(' ');
})()
