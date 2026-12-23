// Essai de la physique : reprise, freinage, virage, dérapage, montées, trajet automatique. Lancer : node tools/sims/conduite.mjs
import { monde } from './noyau.mjs';
const { Voiture, Pilote, FICHES } = await import('../../src/jeu/conduite.js');
const t0 = Date.now(), W = await monde(); console.log('monde', Date.now() - t0, 'ms ;', W.edges.length, 'tronçons ;', W.immeubles.length, 'immeubles ;', W.murs.n, 'murs');
const plat = { ...W, h: () => 0, hAt: () => 0, surEau: () => false, murs: { autour() {}, s: [] }, obstacles: { autour() {}, s: [], meta: [] }, reseau: { proche: () => null }, minX: -1e6, maxX: 1e6, minZ: -1e6, maxZ: 1e6 };
const DT = 1 / 120;
for (const m of Object.keys(FICHES)) {
  const V = new Voiture(plat, m); V.place(0, 0, 0); let t = 0, t100 = 0; while (t < 30 && !t100) { V.pas(DT, { gaz: 1 }); t += DT; if (V.vf > 27.78) t100 = t; } const x100 = V.z; while (t < 60) { V.pas(DT, { gaz: 1 }); t += DT; } const vmax = V.vf * 3.6;
  V.place(0, 0, 0); V.vz = V.vf = 27.78; let z = 0, tf = 0; while (V.vf > 0.3 && tf < 10) { V.pas(DT, { frein: 1 }); tf += DT; } const fr = V.z;
  V.place(0, 0, 0); V.vz = 14; for (let i = 0; i < 360; i++) V.pas(DT, { gaz: V.vf < 14 ? 0.6 : 0.1, volant: 1 }); const g = (V.vitesse * V.w) / 9.81, r = V.vitesse / Math.abs(V.w), be = Math.atan2(V.vl, V.vf);
  V.place(0, 0, 0); V.vz = 17; let bm = 0, log = []; for (let i = 0; i < 420; i++) { V.pas(DT, { gaz: i > 50 ? 0.7 : 0, volant: i < 60 ? 1 : i < 90 ? 0.4 : i < 150 ? -0.5 : 0, main: i > 8 && i < 60 }); const b = Math.atan2(V.vl, V.vf); if (Math.abs(b) > Math.abs(bm)) bm = b; if (i % 60 === 0) log.push((b * 57.3).toFixed(0) + '°/' + V.vitesse.toFixed(0)); }
  console.log(m.padEnd(11), `0-100 ${t100.toFixed(1)} s (${x100.toFixed(0)} m), vmax ${vmax.toFixed(0)} km/h, freinage 100-0 ${fr.toFixed(0)} m en ${tf.toFixed(1)} s, virage à ${(V.vitesse * 3.6) | 0}: ${g.toFixed(2)} g rayon ${r.toFixed(0)} m dérive ${(be * 57.3).toFixed(1)}°, frein à main dérive max ${(bm * 57.3).toFixed(0)}° [${log}]`);
}
// trajets par les rues, relief réel
const trajet = (nom, a, b, modele = 'berline', vmax = 15) => {
  const V = new Voiture(W, modele), P = new Pilote(V), q = W.surRue(...a), p = [0, 0, 0, 0]; const { pointSur } = O; pointSur(q.e.pts, q.e.cum, q.s, p); W.gps.vise(...b); const r = W.gps.route(p[0], p[1]); if (!r) return console.log(nom, 'PAS DE ROUTE');
  V.place(p[0], p[1], Math.atan2(r.pts[4] - r.pts[2], r.pts[5] - r.pts[3])); P.nouvelle(r.pts); let t = 0, chocs = 0, dernier = 0, ymax = -99, sec = 0, secN = 0, tr = 0, eau = 0, bloque = 0;
  while (t < 500) { const e = P.entree(DT, vmax); const ev = V.pas(DT, e); if (ev === 'eau') eau++; if (ev === 'noye') { V.place(V.sur.x, V.sur.z, V.sur.cap); } t += DT; if (V.choc > 3 && t - dernier > 0.5) { chocs++; dernier = t; if (chocs < 5) console.log('   choc', V.choc.toFixed(1), 'à', V.x.toFixed(0), V.z.toFixed(0), W.lieu(V.x, V.z).rue); } V.choc = 0; if (V.secousse > 0.15) { secN++; } V.secousse = 0; ymax = Math.max(ymax, V.y); if (P.recule > 0 && !bloque) { bloque = 1; tr++; if (tr < 6) console.log('   bloqué à', V.x.toFixed(1), V.z.toFixed(1), W.lieu(V.x, V.z).rue, 'y', V.y.toFixed(1)); } if (P.recule <= 0) bloque = 0; if (P.reste < 5 && V.vitesse < 1.5) break; }
  console.log(`${nom} : ${r.len.toFixed(0)} m, ${t.toFixed(0)} s, ${chocs} chocs, ${tr} blocages, eau ${eau}, secousses ${secN}, y max ${ymax.toFixed(0)}, arrivé à ${Math.hypot(V.x - b[0], V.z - b[1]).toFixed(0)} m, NaN ${isNaN(V.x + V.y)}`);
};
console.log('rampes', W.rampes.length, W.rampes.slice(0, 12).map((r) => `${r.rue} (${r.x | 0},${r.z | 0}) ${(r.h1 - r.h0).toFixed(1)}/${r.L.toFixed(0)}m`).join(' ; '));
const O = await import('../../src/jeu/outils.js');
trajet('Bellecour -> Terreaux', [20, -118], [90, -1080]); trajet('Bellecour -> Fourvière', [20, -118], [-745, -525]); trajet('Terreaux -> Croix-Rousse', [90, -1080], [-45, -1890]); trajet('Croix-Rousse -> Saint-Jean', [-45, -1890], [-360, -260]); trajet('Fourvière -> Préfecture', [-745, -525], [720, -300], 'sportive', 20); trajet('Saint-Paul -> Ainay', [-400, -930], [-350, 480], 'utilitaire');
