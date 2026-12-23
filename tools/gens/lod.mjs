// Niveaux de détail : simplifie chaque partie (corps, tête, cheveux, manteau, accessoires) sans toucher aux sommets.
//   node tools/gens/lod.mjs   (lit etape/<id>.lodin.json + .lodin.bin, écrit etape/<id>.lod1.bin / .lod2.bin : listes d'indices)
import { MeshoptSimplifier as Q } from 'meshoptimizer'; import fs from 'node:fs';
await Q.ready; const D = '/home/claude/raw/eq_gens/etape/';
const CIBLE = { // triangles visés : [moyen, loin] ; clé « page/option »
  '0/0': [1350, 330], '1/0': [760, 170], '2/0': [330, 70], '3/0': [120, 40], '4': [760, 190], '5': [760, 190], '6': [760, 190], '3/2': [330, 90], '3/3': [130, 50], '3/4': [330, 90], '3/5': [230, 70], '3/6': [36, 0], '3/7': [170, 70] };
const ids = process.argv.slice(2).length ? process.argv.slice(2) : fs.readFileSync(new URL('./choisis.txt', import.meta.url), 'utf8').trim().split('\n'); let bilan = [0, 0];
for (const id of ids) {
  const j = JSON.parse(fs.readFileSync(D + id + '.lodin.json')), b = fs.readFileSync(D + id + '.lodin.bin'), ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
  const P = new Float32Array(ab, 0, j.n * 3), A = new Float32Array(ab, j.n * 12, j.n * 5); let o = j.n * 32;
  const sorties = [[], []];
  for (const g of j.groupes) {
    const I = new Uint32Array(ab, o, g.m * 3); o += g.m * 12; const c = j.raide && g.page === 2 ? [560, 130] : CIBLE[g.page + '/' + g.opt] ?? CIBLE[g.page]; let prec = I;
    for (const k of [0, 1]) {
      const cible = Math.min(g.m, c[k]) * 3; if (!cible) continue;
      let [r] = Q.simplifyWithAttributes(prec, P, 3, A, 5, [0.35, 0.35, 0.35, 0.8, 0.8], null, cible, 0.25, []);
      if (r.length > cible * 1.25) { const [s] = Q.simplifySloppy(prec, P, 3, null, cible, 0.6); if (s.length > cible * .3) r = s; }
      sorties[k].push(...r); prec = r;
    }
  }
  sorties.forEach((s, k) => { fs.writeFileSync(D + id + `.lod${k + 1}.bin`, Buffer.from(new Uint32Array(s).buffer)); bilan[k] += s.length / 3; });
}
console.log('triangles moyens par avatar, toutes options :', bilan.map((x) => Math.round(x / ids.length)));
