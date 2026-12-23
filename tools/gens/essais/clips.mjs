// Montre des clips bruts écrits par tools/gens/mvt/recible.py (/tmp/essai_clips) : tools/gens/essai.sh clips [nom,nom] [images] [planche]
import fs from 'node:fs'; import { studio } from '../studio.mjs';
const J = JSON.parse(fs.readFileSync('/tmp/essai_clips.json')), b = fs.readFileSync('/tmp/essai_clips.bin'), D = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), NB = 52, L = NB * 4 + 3;
const S = await studio({ L: 220, Ht: 280 }), noms = process.argv[2] && process.argv[2] !== '-' ? process.argv[2].split(',') : Object.keys(J), N = +(process.argv[3] || 9), av = process.argv[5] || 'male-adult-12';
const f = S.F.cree({ avatar: av, habits: { manteau: false } });
for (const n of noms) {
  const c = J[n]; for (let k = 0; k < N; k++) { const i = Math.min(c.n - 1, Math.round((k / Math.max(1, N - 1)) * (c.n - 1))), o = c.off + i * L; f.etat.source = { nom: n, lit(Q, T, nb) { for (let q = 0; q < nb * 4; q++) Q[q] = D[o + q]; for (let q = 0; q < 3; q++) T[q] = D[o + NB * 4 + q]; } }; f.etat.P = null; f.etat.tours = 0; const x = D[o + NB * 4], z = D[o + NB * 4 + 2]; S.poses(); await S.case({ cam: { de: [x + 3.5, 1.5, z + 2.0], vers: [x, 0.85, z], fov: 34 }, texte: `${n} ${(i / c.ips).toFixed(2)}` + (c.appui[i] ? ' ' + (c.appui[i][0] ? 'G' : '-') + (c.appui[i][1] ? 'D' : '-') : '') }); }
}
await S.planche(process.argv[4] || 'clips', N);
