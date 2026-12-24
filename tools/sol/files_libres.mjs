// Mobilier relevé contre files de circulation, dans toute la ville : liste (JSON) des objets durs trop près de l'axe d'une file, avec la file. Sert à tools/sol/files_libres.py, qui retire les bornes et recale les axes.
// node tools/sol/files_libres.mjs sortie.json [marge 0.95]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'; import { jeuSansImage } from '../sims/jeu.mjs';
const { Paquet } = await import('../../src/core/paquet.js'), { TX0, TZ0 } = await import('../../src/core/const.js'), { pointSur } = await import('../../src/jeu/outils.js');
const RAC = new URL('../../', import.meta.url).pathname, sortie = process.argv[2], marge = +(process.argv[3] || .95), src = readFileSync(RAC + 'src/mobilier/ville.js', 'utf8'), SOLIDE = (0, eval)('(' + src.match(/const SOLIDE = (\{[^;]*\});/)[1] + ')');
const jeu = await jeuSansImage({ niveau: 'moyenne' }), W = jeu.W, R = W.reseau, G = new Map(), cle = (x, z) => (Math.floor(x / 8) + 4096) * 16384 + Math.floor(z / 8) + 4096; let n = 0;
for (const nf of readdirSync(RAC + 'public/ville/sol/')) {
  const m = /^m_(-?\d+)_(-?\d+)\.pk$/.exec(nf); if (!m) continue; const I = +m[1], J = +m[2], b = readFileSync(RAC + 'public/ville/sol/' + nf), pk = new Paquet(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), meta = await pk.json('meta'), q = new Uint16Array(await pk.bin('inst'));
  for (let i = 0; i < q.length; i += 4) { const nom = meta.types[q[i + 3] & 255], s = SOLIDE[nom]; if (!s || s[1]) continue; const o = { I, J, i: i / 4, nom, r: s[0], x: TX0 + I * 512 + q[i] / 100, z: TZ0 + J * 512 + q[i + 1] / 100 }, k = cle(o.x, o.z); if (!G.has(k)) G.set(k, []); G.get(k).push(o); n++; }
}
const vus = new Map(), t = [0, 0, 0, 0]; let ie = 0, ne = 0;
for (const e of W.edges) {
  ie++; if (e.t > 6 || e.len < 6 || e.tunnel) continue; ne++;
  for (const dir of e.o ? [1] : [1, -1]) for (let k = 0; k < R.nbFiles(e); k++) {
    const F = R.file(e, dir, k);
    for (let s = 0; s < F.len; s += 1) { pointSur(F.pts, F.cum, s, t); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of G.get(cle(t[0] + i * 8, t[1] + j * 8)) || []) { const d = Math.hypot(o.x - t[0], o.z - t[1]) - o.r; if (d < marge && d < (vus.get(o)?.d ?? 9)) vus.set(o, { d, x: t[0], z: t[1], e: e.i ?? ie - 1, nom: e.name || '', larg: e.width }); } }
  }
}
const L = [...vus].map(([o, v]) => ({ ...o, d: +v.d.toFixed(3), fx: +v.x.toFixed(2), fz: +v.z.toFixed(2), arete: v.e, rue: v.nom, larg: v.larg })), C = {}; for (const o of L) C[o.nom] = (C[o.nom] || 0) + 1;
writeFileSync(sortie, JSON.stringify(L)); console.log(`${n} objets durs, ${ne} rues sur ${W.edges.length}, ${L.length} objets à moins de ${marge} m de l'axe d'une file :`, JSON.stringify(C)); process.exit(0);
