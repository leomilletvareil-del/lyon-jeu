// Essai sans écran : traverse Lyon sur 8 km et vérifie que rien ne s'accumule (objets, géométries, couches d'images, numéros d'immeubles, mémoire).
//   tools/verrou.sh node --expose-gc tools/kit-facades/trajet.mjs [--v 30] [--km 8] [--q haute] [--secteurs 2_3,2_4] [--racine /autre/copie]
// Les vrais fichiers, le vrai ouvrier (dans le même fil), une fausse carte graphique.
import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { monte } from './navigateur.mjs';
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; }, ICI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), RAC = arg('racine', ICI), V = +arg('v', 30), KM = +arg('km', 8), niveau = arg('q', 'haute');
const { F, cam, flux, compte } = await monte({ racine: RAC, niveau, secteurs: arg('secteurs', '') ? arg('secteurs').split(',') : undefined, etc: process.argv.includes('--etc') });
// Bellecour, République, Part-Dieu, Gerland, Confluence, Vieux Lyon, Vaise… en boucle si besoin
const P = [[60, 90], [270, -500], [600, -950], [1600, -350], [2100, 300], [1500, 1700], [600, 2300], [-300, 1200], [-420, -300], [-500, -1400], [-900, -2300], [300, -1700], [60, 90]]; const L = P.map((p, i) => (i ? Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0)); const total = L.reduce((a, b) => a + b, 0);
const ou = (s) => { s %= total; for (let i = 1; i < P.length; i++) { if (s <= L[i]) { const k = s / L[i]; return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k]; } s -= L[i]; } return P[0]; };
const dt = 1 / 15, releve = []; let lent = 0, pas = 0; const t0 = Date.now(); cam.position.set(P[0][0], 6, P[0][1]); cam.updateMatrixWorld(); await F.force(cam.position); console.log('départ', JSON.stringify(F.bilan()), 'géométries', compte.vivantes, ((Date.now() - t0) / 1000).toFixed(1), 's');
for (let s = 0; s < KM * 1000; s += V * dt) {
  const [x, z] = ou(s); cam.position.set(x, 6, z); cam.updateMatrixWorld(); flux.place(x, z); const t = performance.now(); F.maj(dt, cam); flux.maj(6); lent = Math.max(lent, performance.now() - t); pas++;
  for (const fin = performance.now() + 45; ;) { await new Promise((ok) => setImmediate(ok)); if (!F.X.atelier.attente || performance.now() > fin) break; } if (pas % 8 === 0) await new Promise((ok) => setTimeout(ok, 4));                                     // l'ouvrier travaille dans le même fil : on lui laisse le temps qu'il aurait sur son propre cœur
  if (Math.floor(s / 1000) > releve.length - 1) { globalThis.gc?.(); const m = process.memoryUsage(), b = F.bilan(); releve.push({ km: releve.length, ...b, geometries: compte.vivantes, Mo: Math.round((m.heapUsed + m.external + m.arrayBuffers) / 1e6) }); console.log(JSON.stringify(releve.at(-1)), 'à', Math.round(x), Math.round(z), ((Date.now() - t0) / 1000).toFixed(0), 's'); }
}
console.log('nées', compte.nees, 'vivantes', compte.vivantes, 'image la plus longue', lent.toFixed(1), 'ms (fil unique, processeur seul)');
const a = releve.slice(1, 1 + Math.ceil((releve.length - 1) / 2)), b = releve.slice(1 + Math.ceil((releve.length - 1) / 2)), max = (l, k) => Math.max(...l.map((q) => q[k])); let ko = 0;
for (const k of ['objets', 'geometries', 'Mo', 'secteurs', 'immeubles', 'solides']) { const u = max(a, k), v = max(b, k), bon = !b.length || v <= u * 1.25 + 4; if (!bon) ko++; console.log(`${bon ? 'stable' : 'ACCUMULE'} ${k} : première moitié ${u}, seconde ${v}`); }
console.log(`tampons partagés : ${compte.partages}, vidés ${compte.vides}`); if (compte.vides) ko++;
F.dispose(); globalThis.gc?.(); if (compte.vivantes) { ko++; console.log('géométries oubliées après dispose :', compte.vivantes); } console.log(ko ? 'ÉCHEC' : 'RÉUSSI'); process.exit(ko ? 1 : 0);
