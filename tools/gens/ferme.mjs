// Essais sans navigateur de MOUVEMENT, à lancer sur la ferme GitHub (4 cœurs, pas de file d'attente) :
//   tools/ferme/images.sh mvt-essais shots/gens/ferme_essais '[{"outil":"tools/gens/ferme.mjs","args":["vraijeu devant","vraijeu foule"],"garde":"shots/gens/film"}]'
// Chaque argument est une ligne de commande de tools/gens/essai.sh ; planches et textes reviennent ensemble.
import { spawnSync } from 'node:child_process'; import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('shots/gens/film', { recursive: true }); let faute = 0;
for (const a of process.argv.slice(2)) { const t = Date.now(), r = spawnSync('tools/gens/essai.sh', a.split(' '), { encoding: 'utf8', maxBuffer: 1e8 }); writeFileSync(`shots/gens/film/_${a.replace(/[^\w]+/g, '_')}.txt`, (r.stdout || '') + (r.stderr || '')); console.log(a, ':', r.status, ((Date.now() - t) / 1000).toFixed(0), 's'); if (r.status) faute = 1; }
process.exit(faute);
