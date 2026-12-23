// Montre les actions capturées (ensemble G de mouvements.pk) telles que le jeu les lit : tools/gens/essai.sh gestes nom,nom|- [images] [planche] [miroir]
import { studio } from '../studio.mjs';
const S = await studio({ L: 170, Ht: 210 }), b = S.F.mvt, G = b.clips.filter((c) => c.e === 'G'), noms = process.argv[2] && process.argv[2] !== '-' ? process.argv[2].split(',') : G.map((c) => c.nom), N = +(process.argv[3] || 9), mi = +(process.argv[5] || 0);
const f = S.F.cree({ avatar: 'male-adult-04', habits: { manteau: false } }), r = [0, 0, 0]; const tab = b.tables[f.sq.nom][mi];
for (const n of noms) {
  const c = G.find((q) => q.nom === n); if (!c) { console.log('absent', n); continue; } b.racine(c, c.n - 1, r); let mn = 9, mx = -9, hb = 9; const pt = b.orteils; for (let i = 0; i < c.n; i++) { hb = Math.min(hb, b.B[(c.d + i) * 3 + 1]); for (let j = 0; j < 2; j++) { mn = Math.min(mn, pt[(c.d + i) * 6 + j * 3 + 1]); mx = Math.max(mx, pt[(c.d + i) * 6 + j * 3 + 1]); } }
  console.log(n.padEnd(16), (c.n / 30).toFixed(2) + ' s', 'racine fin', r.map((v) => v.toFixed(2)).join(' '), 'orteils', mn.toFixed(2), mx.toFixed(2), 'bassin bas', hb.toFixed(2));
  for (let k = 0; k < N; k++) { const i = Math.min(c.n - 1.01, (k / Math.max(1, N - (c.b ? 0 : 1))) * (c.n - 1)); b.racine(c, Math.floor(i), r); f.x = (mi ? -1 : 1) * r[0]; f.z = r[1]; f.cap = 0; f.etat.source = { nom: n, lit(Q, T, nb) { b.lit(c.d + i, tab, Q, T, nb, 1); } }; f.etat.P = null; f.etat.tours = 0; S.poses(); const a = b.A[c.d + Math.floor(i)]; await S.case({ cam: { de: [f.x + 3.6, 1.4, f.z + 2.2], vers: [f.x, 0.85, f.z], fov: 34 }, texte: `${n} ${(i / 30).toFixed(2)} ${a & 1 ? 'G' : '-'}${a & 2 ? 'D' : '-'}` }); }
}
await S.planche(process.argv[4] || 'gestes', N);
