// Déplacements : scénarios de commandes, mesures (glissement, temps de réponse, sauts de pose) et planches.
//   tools/gens/essai.sh marche [scenario,scenario] [film]      ralenti : DE=3.4 A=4.6 PAS=2 tools/gens/essai.sh marche sprint film
import { studio } from '../studio.mjs'; import { creer } from '../../../src/gens/systeme.js';
const S = await studio({ L: 190, Ht: 250 }), sys = await creer(S.jeu), A = S.jeu.acteurs, film = process.argv.includes('film'), detail = process.argv.includes('detail'); S.camera([4, 1.4, 4], [0, 1, 0]);
// [durée, vitesse, cap de la commande (degrés), cap du corps imposé (visée) ou null, options]
const SC = {
  lent: [[0.5, 0, 0], [4.2, 0.6, 0], [1.4, 0, 0]], flane: [[0.5, 0, 0], [4, 0.95, 0], [1.4, 0, 0]],
  marche: [[0.6, 0, 0], [2.4, 1.5, 0], [1.2, 0, 0]], trot: [[0.5, 0, 0], [2.6, 3.3, 0], [1.3, 0, 0]], sprint: [[0.5, 0, 0], [3, 6, 0], [1.6, 0, 0]], virage: [[0.4, 0, 0], [1.5, 1.5, 0], [1.6, 1.5, 90], [1.6, 1.5, -30], [0.8, 0, 0]], virage_course: [[0.4, 0, 0], [1.6, 3.6, 0], [1.6, 3.6, 90], [1.6, 3.6, 0], [1, 0, 0]],
  demitour: [[0.4, 0, 0], [1.6, 1.5, 0], [1.8, 1.5, 180], [0.8, 0, 0]], demitour_course: [[0.4, 0, 0], [1.6, 4, 0], [2, 4, 180], [1, 0, 0]], cercle: [[0.4, 0, 0], ...Array.from({ length: 24 }, (_, i) => [0.15, 3.2, i * 15]), [0.8, 0, 0]], surplace: [[0.6, 0, 0], [1.4, 0, 0, 90], [1.4, 0, 0, -45], [0.6, 0, 0, -45]],
  vise: [[0.5, 0, 0, 0, { arme: 1 }], [1.6, 1.4, 0, 0], [1.6, 1.4, 90, 0], [1.6, 1.4, 180, 0], [1.6, 1.4, -90, 0], [0.8, 0, 0, 0]], accroupi: [[0.5, 0, 0, null, { acc: 1 }], [2, 1.2, 0], [1.6, 1.2, 90], [1, 0, 0]], boite: [[0.5, 0, 0, null, { boite: 99 }], [3, 0.8, 0], [1, 0, 0]], hesite: [[0.4, 0, 0], ...Array.from({ length: 12 }, (_, i) => [0.35, i % 3 ? 1.5 : 3.4, [0, 80, 200, -40, 150, 20][i % 6]]), [0.8, 0, 0]],
};
const choix = process.argv[2] && !['film', 'detail'].includes(process.argv[2]) ? process.argv[2].split(',') : Object.keys(SC), DT = 1 / 60, rad = (d) => (d * Math.PI) / 180;
console.log('scénario          glisse médiane / 95 % (cm par appui)   réponse (ms)   sauts de pose (° max par image)  accél. angulaire 99 %  sauts/s  coût µs');
for (const n of choix) {
  const a = A.cree({ avatar: 'male-adult-12', habits: { manteau: false }, x: 0, z: 0, cap: 0, echelle: 1 }); let u = [0, 0, null]; a.agit = (dt) => { a.commande = [u[0], u[1]]; a.deplace(dt, u[0], u[1], u[2]); };
  const G = [[], []], rep = []; let ou = '', t = 0, prec = null, pq = null, pv = null, saut = 0, acc = [], s0 = 0, ms = 0, im = 0, img = 0, change = null, der = [null, null]; const cle = ['x', 'z'];
  for (let i = 0; i < 40; i++) { sys.maj(DT); S.pas(DT); } s0 = a.al?.sauts || 0;
  for (const [d, v, c, corps = null, o] of SC[n]) {
    if (o?.arme) { a.arme = 'fusil'; a.vise({ x: 0, y: 1.4, z: 60 }); a.sansCap = true; } if (o?.acc) a.posture = 'accroupi'; if (o?.boite) a.boite = o.boite;
    const nu = [Math.sin(rad(c)) * v, Math.cos(rad(c)) * v, corps === null ? null : rad(corps)]; if (Math.hypot(nu[0] - u[0], nu[1] - u[1]) > 0.9) change = { t, vx: a.vx, vz: a.vz, dx: nu[0] - a.vx, dz: nu[1] - a.vz }; u = nu;
    for (let k = 0; k < d * 60; k++) {
      if (film && im % +(process.env.PAS || 9) === 0 && t >= +(process.env.DE || 0) && t <= +(process.env.A || 99)) { S.poses(); await S.case({ cam: { de: [a.x + 3.4, 1.35, a.z + 1.5], vers: [a.x, 0.86, a.z], fov: 32 }, texte: `${n} ${t.toFixed(2)} ${a.v.toFixed(1)} ${a.e.nom === 'allures' ? a.al.clip.nom.replace('m_', '') + (a.al.m ? "'" : '') : a.e.nom}` }); img++; }
      const t0 = performance.now(); sys.maj(DT); ms += performance.now() - t0; S.pas(DT); im++; t += DT;
      if (change) { const l = Math.hypot(change.dx, change.dz), p = ((a.vx - change.vx) * change.dx + (a.vz - change.vz) * change.dz) / (l * l); if (p > 0.10) { rep.push((t - change.t) * 1000); change = null; } }
      // pieds affichés : glissement pendant que la pointe touche le sol
      for (let j = 0; j < 2; j++) { const p = a.os(j ? 21 : 13), h = p[1], q = der[j]; const bas = h < 0.016; if (bas && q) { const e = Math.hypot(p[0] - q[0], p[2] - q[1]); (q[2] ? 0 : 0); der[j] = [p[0], p[2], q[2] + e, q[3], q[4]]; } else if (bas) der[j] = [p[0], p[2], 0, t, '']; else if (q) { G[j].push(q[2] * 100); if (detail && q[2] > 0.05) console.log(`   glisse ${(q[2] * 100).toFixed(0)} cm pied ${j ? 'D' : 'G'} de ${q[3].toFixed(2)} à ${t.toFixed(2)} v ${a.v.toFixed(1)} ${a.e.nom === 'allures' ? a.al.clip.nom : a.e.nom} ${q[4]}`); der[j] = null; } if (der[j] && detail) { der[j][4] = (der[j][4] || '') + (a.P[j].pas > 0 ? 'p' : a.P[j].pose ? 'x' : a.P[j].refus ? 'r' : '.'); } }
      // continuité : angle de chaque os d'une image à l'autre (rotations dans le monde)
      const f = a.fig, o0 = f.ligne * 57 * 12, P = S.F.poses, R = []; for (let b = 0; b < 22; b++) R.push(P.slice(o0 + b * 12, o0 + b * 12 + 11)); if (pq) { const V = R.map((m, b) => { const q = pq[b]; let tr = 0; for (const k of [0, 1, 2, 4, 5, 6, 8, 9, 10]) tr += m[k] * q[k]; return Math.acos(Math.max(-1, Math.min(1, (tr - 1) / 2))) * 57.3; }); if (process.argv.includes('sauts')) { const w = V.map((v, b) => [v, b]).filter((q) => q[0] > 21); if (w.length) console.log('   saut', t.toFixed(3), a.e.nom === 'allures' ? a.al.clip.nom + (a.al.m ? "'" : '') + ' ' + (a.al.i - a.al.clip.d).toFixed(1) : a.e.nom, w.map((q) => q[1] + ':' + q[0].toFixed(0)).join(' '), a.P.map((p) => (p.pose ? 'P' : '-') + (p.pas > 0 ? 'p' : '') + (p.refus > 0 ? 'r' : '') + ` o ${p.ox.toFixed(2)},${p.oz.toFixed(2)} h${(p.leve || 0).toFixed(2)}`).join(' | '), 'bassin', a.bassin.toFixed(3), 'D', a.D.map((v) => v.toFixed(2)).join(','), 'v', a.v.toFixed(1)); } for (let b = 0; b < 22; b++) if (V[b] > saut) { saut = V[b]; ou = `os ${b} t ${t.toFixed(2)} ${a.e.nom === 'allures' ? a.al.clip.nom : a.e.nom}`; } if (pv) for (let b = 0; b < 22; b++) acc.push(Math.abs(V[b] - pv[b])); pv = V; } pq = R; void prec; void cle;
    }
  }
  const g = [...G[0], ...G[1]].sort((x, y) => x - y), qn = (l, p) => (l.length ? l[Math.min(l.length - 1, Math.floor(l.length * p))] : 0); acc.sort((x, y) => x - y); console.log(`${n.padEnd(17)} ${qn(g, 0.5).toFixed(1)} / ${qn(g, 0.95).toFixed(1)}  (${g.length} appuis)`.padEnd(58), rep.map((r) => Math.round(r)).join(' ').padEnd(16), saut.toFixed(1).padEnd(10), qn(acc, 0.99).toFixed(2).padEnd(10), (((a.al?.sauts || 0) - s0) / t).toFixed(1).padEnd(6), ((ms / im) * 1000).toFixed(0), ou);
  a.retire(); if (film) await S.planche('marche_' + n, 14);
}
