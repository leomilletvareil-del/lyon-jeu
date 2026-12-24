// Fait rouler un pilote seul sur chaque circuit, à gauche, au milieu et à droite : chocs, blocages, temps. node tools/activites/circuits.mjs [cle,cle…]   À relancer quand le relief ou les rues changent.
import { monde } from '../sims/noyau.mjs';
import { Voiture, Pilote } from '../../src/jeu/conduite.js';
import { tracer, cote } from '../../src/activites/tracer.js';
import { CIRCUITS } from '../../src/activites/donnees/courses.js';
const W = await monde();
const L0 = process.argv[2] ? process.argv[2].split(',') : CIRCUITS.map((c) => c.cle);
for (const k of L0) { const C = CIRCUITS.find((c) => c.cle === k), T = tracer(W, C.points, { boucle: !C.ligne, pied: !!C.pied }); if (!T) { console.log(k, 'KO'); continue; } const [a, b] = C.parts || [-0.8, 0.8]; for (const part of [a, (a + b) / 2, b]) {
  const P0 = cote(W, T, 0, T.len * (C.ligne ? 1 : 1.03), part, { boucle: !C.ligne }), V = new Voiture(W, C.genre === 'velo' ? 'velo' : 'berline'); V.place(P0[0], P0[1], Math.atan2(P0[2] - P0[0], P0[3] - P0[1])); const P = new Pilote(V); P.nouvelle(P0); P.lat = C.lat; const L = []; let t = 0, arr = 0, n = 0; for (; t < 330 && P.reste > 6; t += 1 / 50) { P.entree(1 / 50, C.allure, false); V.pas(1 / 100, P.e); V.pas(1 / 100, P.e); if (V.choc > 3) { n++; if (L.length < 7) L.push(`choc ${V.choc.toFixed(1)} s=${P.i * 2} (${V.x.toFixed(0)}, ${V.z.toFixed(0)}) ${W.lieu(V.x, V.z).rue}`); } V.choc = 0; if (V.vitesse < 0.8) arr += 1 / 50; if (arr > 20) { L.push(`COINCÉ s=${P.i * 2} (${V.x.toFixed(0)}, ${V.z.toFixed(0)}) ${W.lieu(V.x, V.z).rue}`); break; } } console.log(k, part, `: ${t.toFixed(0)} s, ${T.len | 0} m, ${n} chocs, arrêté ${arr.toFixed(0)} s` + (L.length ? '\n    ' + L.join('\n    ') : '')); } }
