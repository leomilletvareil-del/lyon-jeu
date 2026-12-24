// Niveaux de détail : simplifie chaque partie (corps, tête, cheveux, manteau, accessoires) sans toucher aux sommets.
//   node tools/gens/lod.mjs   (lit etape/<id>.lodin.json + .lodin.bin, écrit etape/<id>.lod1.bin / .lod2.bin : listes d'indices)
import { MeshoptSimplifier as Q } from 'meshoptimizer'; import fs from 'node:fs';
await Q.ready; const D = '/home/claude/raw/eq_gens/etape/';
const CIBLE = { // triangles visés : [moyen, loin] ; clé « page/option »
  '0/0': [1350, 480], '1/0': [760, 440], '2/0': [900, 260], '3/0': [120, 40], '4': [760, 270], '5': [760, 270], '6': [760, 270], '3/2': [330, 90], '3/3': [130, 110], '3/4': [330, 90], '3/5': [230, 70], '3/6': [36, 0], '3/7': [170, 70] };
const ids = process.argv.slice(2).length ? process.argv.slice(2) : fs.readFileSync(new URL('./choisis.txt', import.meta.url), 'utf8').trim().split('\n'); let bilan = [0, 0]; const grossiers = {};
for (const id of ids) {
  const j = JSON.parse(fs.readFileSync(D + id + '.lodin.json')), b = fs.readFileSync(D + id + '.lodin.bin'), ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
  const P = new Float32Array(ab, 0, j.n * 3), A = new Float32Array(ab, j.n * 12, j.n * 5); let o = j.n * 32;
  const sorties = [[], []];
  for (const g of j.groupes) {
    const I = new Uint32Array(ab, o, g.m * 3); o += g.m * 12; const c = j.raide && g.page === 2 ? [560, 210] : CIBLE[g.page + '/' + g.opt] ?? CIBLE[g.page]; let prec = I;
    for (const k of [0, 1]) {
      const cible = Math.min(g.m, c[k]) * 3; if (!cible) continue;
      if (g.page === 2 && !j.raide) { // cheveux : des centaines de mèches détachées ; jamais de regroupement grossier (il reliait des mèches éloignées et montrait des morceaux de peau), on raccourcit les mèches puis on garde les plus grandes
        let [r] = Q.simplifyWithAttributes(I, P, 3, A, 5, [0.2, 0.2, 0.2, 1.2, 1.2], null, cible, k ? 0.06 : 0.02, []); if (r.length > cible) { const T = []; for (let i = 0; i < r.length; i += 3) { const a = r[i] * 3, b = r[i + 1] * 3, d = r[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[a], vy = P[d + 1] - P[a + 1], vz = P[d + 2] - P[a + 2]; T.push([Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx), i]); } T.sort((x, y) => y[0] - x[0]); const q = new Uint32Array(cible); T.slice(0, cible / 3).forEach(([, i], n) => { q[n * 3] = r[i]; q[n * 3 + 1] = r[i + 1]; q[n * 3 + 2] = r[i + 2]; }); r = q; }
        sorties[k].push(...r); continue;
      }
      let [r] = Q.simplifyWithAttributes(prec, P, 3, A, 5, [0.35, 0.35, 0.35, 0.8, 0.8], null, cible, 0.25, []);
      if (r.length > cible * 1.25 && g.page < 2) { const [s] = Q.simplifyWithAttributes(prec, P, 3, A, 5, [0.1, 0.1, 0.1, 0.35, 0.35], null, cible, 1, []); if (s.length < r.length) r = s; } // tête, corps : plutôt un peu plus de triangles que des morceaux d'image mélangés
      if (r.length > cible * (g.page < 2 ? 2.2 : 1.25)) { console.log(id, 'page', g.page, 'option', g.opt, k ? 'loin' : 'moyen', r.length / 3, 'pour', cible / 3); const [s] = Q.simplifySloppy(prec, P, 3, null, cible, 0.6); if (s.length > cible * .3) { r = s; grossiers[g.page] = (grossiers[g.page] || 0) + 1; } }
      sorties[k].push(...r); prec = r;
    }
  }
  sorties.forEach((s, k) => { fs.writeFileSync(D + id + `.lod${k + 1}.bin`, Buffer.from(new Uint32Array(s).buffer)); bilan[k] += s.length / 3; });
}
console.log('triangles moyens par avatar, toutes options :', bilan.map((x) => Math.round(x / ids.length)));
console.log('parties simplifiées grossièrement, par page :', JSON.stringify(grossiers));
