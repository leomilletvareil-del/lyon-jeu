// Fabrique des véhicules sur une machine de la ferme (GitHub : 4 cœurs, 16 Go) et les photographie dans la page d'essai, sans charger notre serveur. Une machine par modèle, 4 à 10 minutes en tout.
//   tools/ferme/images.sh atelier shots/atelier '[{"outil":"tools/vehicules/ferme.mjs","args":["berline"],"garde":"shots/atelier"},{"outil":"tools/vehicules/ferme.mjs","args":["suv","--vues","avant,portes"],"garde":"shots/atelier"}]'
//   node tools/vehicules/ferme.mjs --installe shots/atelier berline suv      après avoir REGARDÉ les images : met les .glb et les fiches dans le jeu (les anciens sont gardés dans raw/eq_vehicules/avant)
import { spawnSync } from 'node:child_process'; import { mkdirSync, copyFileSync, existsSync, writeFileSync, readFileSync, renameSync } from 'node:fs';
const FICHES = 'src/vehicules/fiches.js', DOS = 'public/assets/vehicules/', RET = 'shots/atelier', a = process.argv.slice(2), lit = () => JSON.parse(readFileSync(FICHES, 'utf8').split('/*json*/')[1]);
const fait = (c, l, o = {}) => { console.log('>', c, l.join(' ').slice(0, 200)); const r = spawnSync(c, l, { stdio: 'inherit', ...o }); if (r.status) throw new Error(`${c} ${l[0]} : ${r.status ?? r.signal}`); };
if (a[0] === '--installe') {
  const [, de, ...L] = a, F = lit(), G = '/home/claude/raw/eq_vehicules/avant/'; mkdirSync(G, { recursive: true });
  for (const n of L) { const s = `${de}/${n}.glb`, d = DOS + n + '.glb'; if (!existsSync(s)) { console.log('absent :', s); continue; } if (existsSync(d) && !existsSync(G + n + '.glb')) { copyFileSync(d, G + n + '.glb'); writeFileSync(G + n + '.json', JSON.stringify(F[n] || null)); } copyFileSync(s, DOS + '.' + n + '.tmp'); renameSync(DOS + '.' + n + '.tmp', d); F[n] = JSON.parse(readFileSync(`${de}/fiche_${n}.json`, 'utf8')); console.log('installé :', n, JSON.stringify(F[n].tri)); }
  const t = readFileSync(FICHES, 'utf8').split('/*json*/'); writeFileSync(FICHES + '.tmp', t[0] + '/*json*/' + JSON.stringify(F) + '/*json*/' + t[2]); renameSync(FICHES + '.tmp', FICHES);
} else {
  if (!process.env.CI) { console.log('Cet outil fabrique sur la ferme ; ici : tools/vehicules/tout.sh'); process.exit(2); }
  const v = a.indexOf('--vues'), vues = v >= 0 ? a[v + 1].split(',') : ['avant', 'arriere', 'portes'], noms = a.filter((x, i) => v < 0 || (i !== v && i !== v + 1)); mkdirSync(RET, { recursive: true });
  fait('bash', ['-c', 'sudo mkdir -p /home/claude/raw/eq_vehicules/atelier && sudo chown -R "$(id -un)" /home/claude && python3 -m venv /tmp/py && /tmp/py/bin/pip install -q numpy==2.5.3 numba==0.68.1 scipy==1.18.1 scikit-image==0.26.0 embreex==4.4.0.post1 fast-simplification==0.2.0 pillow==13.0.0']);
  for (const n of noms) { fait('/tmp/py/bin/python3', ['-W', 'ignore', 'tools/vehicules/fabrique.py', n]); fait(process.execPath, ['tools/vehicules/compresse.mjs', n]); copyFileSync(DOS + n + '.glb', `${RET}/${n}.glb`); writeFileSync(`${RET}/fiche_${n}.json`, JSON.stringify(lit()[n])); }
  if (vues[0]) for (const n of noms) try { fait(process.execPath, ['tools/photo.mjs', 'lab/voitures.js', vues.map((q) => (q.includes(':') ? q.slice(1) : `${n}_${q}`)).join(','), '--p', 'm=' + n, '--t', '960x540', '--n', '3', '--out', RET, '--attente', '600']); } catch (e) { console.log('photos :', e.message); }
}
