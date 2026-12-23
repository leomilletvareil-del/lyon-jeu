// Acteurs : marche, visée, tir, accroupi, mains en l'air, chute. Planches image par image.
import { studio } from '../studio.mjs'; import { creer } from '../../../src/gens/systeme.js';
const S = await studio({ L: 250, Ht: 320 }), sys = await creer(S.jeu), A = S.jeu.acteurs; const quoi = process.argv.slice(2);
const pas = (n, f) => { for (let i = 0; i < n; i++) { f?.(i); sys.maj(1 / 30); S.pas(1 / 30); } };
const voir = async (a, texte, o = {}) => { S.poses(); const d = o.d || 3.6, an = o.an ?? 0.9; await S.case({ cam: { de: [a.x + Math.sin(a.cap + an) * d, a.y + (o.h || 1.35), a.z + Math.cos(a.cap + an) * d], vers: [a.x, a.y + (o.v || 0.92), a.z], fov: o.fov || 32 }, texte, objets: o.objets || [] }); };
const arme = (a, l = 0.22, dz = 0.05) => ({ M: a.attache('mainD'), l: 0.028, h: 0.035, p: l, dy: 0.055, dz, coul: [0.12, 0.12, 0.13] }), poignee = (a) => ({ M: a.attache('mainD'), l: 0.026, h: 0.10, p: 0.045, dy: -0.01, dz: 0, coul: [0.2, 0.16, 0.12] });
S.camera([4, 1.4, 4], [0, 1, 0]);
if (!quoi.length || quoi.includes('poses')) {
  for (const [arm, l, dz] of [['pistolet', 0.19, 0.06], ['fusil', 0.80, 0.16]]) for (const [an, n] of [[0.9, 'biais'], [Math.PI / 2, 'côté'], [0, 'face'], [Math.PI, 'dos']]) { const a = A.cree({ avatar: 'male-adult-04', habits: {}, x: 0, z: 0, cap: 0, arme: arm, echelle: 1 }); pas(20); a.vise({ x: 0, y: 1.4, z: 10 }); pas(16); await voir(a, arm + ' ' + n, { an, d: 2.6, v: 1.15, h: 1.5, objets: [arme(a, l, dz), poignee(a)] }); a.retire(); }
  for (const [arm, l, dz] of [['pistolet', 0.19, 0.06], ['fusil', 0.80, 0.16]]) for (const [an, n] of [[0.9, 'biais'], [Math.PI / 2, 'côté'], [0, 'face']]) { const a = A.cree({ avatar: 'male-adult-04', habits: {}, x: 0, z: 0, cap: 0, arme: arm, echelle: 1 }); pas(24); await voir(a, arm + ' repos ' + n, { an, d: 2.6, v: 1.0, h: 1.4, objets: [arme(a, l, dz), poignee(a)] }); a.retire(); }
  await S.planche('visee', 7);
  for (const p of ['accroupi', 'mains_en_l_air', 'assis']) for (const an of [0.9, Math.PI / 2]) { const a = A.cree({ avatar: 'police-male-03', x: 0, z: 0, cap: 0 }); a.posture = p; pas(40); await voir(a, p, { an }); a.retire(); }
  await S.planche('postures', 6);
}
if (!quoi.length || quoi.includes('chute')) {
  for (const [n, c] of [['torse face', { y: 1.3, dz: -1, force: 3 }], ['tete', { y: 1.65, dz: -1, force: 3, partie: 'tete' }], ['dos', { y: 1.25, dz: 1, force: 4 }], ['jambe', { y: 0.5, dx: 1, force: 3 }]]) { const a = A.cree({ avatar: 'male-adult-07', x: 0, z: 0, cap: 0, vie: 10 }); pas(10); const E = a.entite; S.jeu.entites.frappe(E, { type: 'balle', degats: 50, x: 0, z: 0.1, dx: 0, dy: 0, dz: 0, partie: 'torse', ...c }); const o = { x: 0, y: 0, z: 0, cap: 0 }; for (let i = 0; i < 8; i++) { await voir(o, `${n} ${(i * 0.2).toFixed(1)}s`, { an: 1.2, d: 4.2, h: 1.6, v: 0.6, fov: 36 }); pas(6); } a.retire(); }
  await S.planche('chutes', 8);
}
