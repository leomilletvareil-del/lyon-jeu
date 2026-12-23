// Contrôle du studio : la marche actuelle du joueur.
import { studio } from '../studio.mjs';
const S = await studio({ L: 260, Ht: 330 }); const m = S.G.marcheur({}); m.place(0, 0, 0); const t0 = performance.now();
for (let i = 0; i < 90; i++) { m.maj(1 / 30, { avance: i > 8 && i < 70 ? 1 : 0, course: 0 }, null); S.camera([m.x + 3, 1.3, m.z + 1.2], [m.x, 0.9, m.z]); S.pas(1 / 30); if (i % 5 === 0) { S.poses(); await S.case({ cam: { de: [m.x + 3.4, 1.25, m.z + 1.4], vers: [m.x, 0.92, m.z], fov: 34 }, texte: `t ${(i / 30).toFixed(2)} v ${m.v.toFixed(1)} ${m.e.nom}` }); } }
await S.planche('premier', 6); console.log(Math.round(performance.now() - t0), 'ms');
