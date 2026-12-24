// Tenue debout de chaque geste : inclinaison du buste (bassin -> cou), genou le plus plié, tête en dehors des pieds. tools/gens/essai.sh tenue [clip,clip]
import { studio } from '../studio.mjs'; const S = await studio({ L: 60, Ht: 60 }), L = process.argv[2]?.split(',') || Object.keys(S.F.anims.clips); S.camera([0, 1.4, 3], [0, 1, 0]);
/* place d'un os dans le repère du corps : matrice rendue x place au repos */
const P = (f, b) => { const M = S.F.poses, o = f.ligne * 57 * 12 + b * 12, r = f.sq.rp, x = r[b * 3], y = r[b * 3 + 1], z = r[b * 3 + 2]; return [M[o] * x + M[o + 1] * y + M[o + 2] * z + M[o + 3], M[o + 4] * x + M[o + 5] * y + M[o + 6] * z + M[o + 7], M[o + 8] * x + M[o + 9] * y + M[o + 10] * z + M[o + 11]]; };
for (const id of ['male-adult-12', 'female-adult-07']) {
  const f = S.F.cree({ avatar: id, habits: {} }), T = [];
  for (const n of L) {
    const c = S.F.anims.clip(n, f.sq); if (!c) continue; let mx = 0, arr = 0, lat = 0, gen = 0, m = 0; const K = Math.max(12, Math.min(60, Math.ceil(c.duree * 3)));
    for (let i = 0; i < K; i++) {
      f.etat.joue(n, { fondu: 0, t: c.duree * i / K }); f.etat.ta = c.duree * i / K; f.etat.raccord = 0; f.etat.off = null; S.F.calcule(f, 56);
      const b = P(f, 0), n5 = P(f, 4), g = P(f, 18), h = P(f, 19), p = P(f, 20), dx = n5[0] - b[0], dy = n5[1] - b[1], dz = n5[2] - b[2], a = Math.atan2(Math.hypot(dx, dz), dy) * 57.3; m += a / K; if (a > mx) mx = a; arr = Math.min(arr, Math.atan2(dz, dy) * 57.3); lat = Math.max(lat, Math.abs(Math.atan2(dx, dy)) * 57.3);
      const u = [g[0] - h[0], g[1] - h[1], g[2] - h[2]], v = [p[0] - h[0], p[1] - h[1], p[2] - h[2]], q = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (Math.hypot(...u) * Math.hypot(...v)); gen = Math.max(gen, 180 - Math.acos(Math.max(-1, Math.min(1, q))) * 57.3);
    }
    T.push(`${n} ${m.toFixed(0)}/${mx.toFixed(0)} arr${arr.toFixed(0)} lat${lat.toFixed(0)} gen${gen.toFixed(0)}`);
  } console.log(id + '\n  ' + T.join('\n  '));
}
