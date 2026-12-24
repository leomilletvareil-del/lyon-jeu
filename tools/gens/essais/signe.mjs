// Sens des inclinaisons : visée haute et basse, essoufflement, accroupi, regard. Avant positif, haut positif. tools/gens/essai.sh signe
import { studio } from '../studio.mjs'; import { creer } from '../../../src/gens/systeme.js';
const S = await studio({ L: 230, Ht: 260 }), sys = await creer(S.jeu), A = S.jeu.acteurs, D = 57.3; S.camera([2, 1.4, 2], [0, 1, 0]);
const voir = async (nom, f) => { const a = A.cree({ avatar: 'male-adult-12', x: 0, z: 0, cap: 0, habits: {}, arme: f.arme || null }); a.fig.actif = true; for (let i = 0; i < 70; i++) { f.f(a); sys.maj(1 / 30); S.pas(1 / 30); } S.poses(); const b = a.os(0), n = a.os(4), o = a.fig.ligne * 57 * 12 + 60; console.log(nom.padEnd(16), 'buste en avant', (Math.atan2(n[2] - b[2], n[1] - b[1]) * D).toFixed(0), 'tête', (Math.asin(S.F.poses[o + 6]) * D).toFixed(0)); await S.case({ cam: { de: [3, 1.3, 0.2], vers: [0, 1.0, 0.1], fov: 34 }, texte: nom }); a.retire(); };
await voir('repos', { f() {} }); await voir('regarde haut', { f(a) { a.regarde({ x: 0, y: 3.0, z: 3 }); } }); await voir('regarde bas', { f(a) { a.regarde({ x: 0, y: 0.2, z: 3 }); } });
await voir('vise devant', { arme: 'pistolet', f(a) { a.vise({ x: 0, y: 1.45, z: 6 }); } }); await voir('vise haut', { arme: 'pistolet', f(a) { a.vise({ x: 0, y: 6, z: 6 }); } }); await voir('vise bas', { arme: 'pistolet', f(a) { a.vise({ x: 0, y: -1.8, z: 6 }); } });
await voir('essoufflé', { f(a) { a.fatigue = 1; } }); await voir('accroupi', { f(a) { a.posture = 'accroupi'; } });
await S.planche('signe', 8);
