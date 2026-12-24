// Le film, lancé sur une machine de la ferme : { "outil": "tools/activites/film_ferme.mjs", "args": ["rue", "--fois", "2"], "garde": "shots/gens/film" }
import { spawnSync } from 'node:child_process'; import { mkdirSync, writeFileSync } from 'node:fs';
const r = spawnSync('bash', ['tools/activites/film.sh', ...process.argv.slice(2)], { encoding: 'utf8', maxBuffer: 1 << 26 }); mkdirSync('shots/gens/film', { recursive: true }); writeFileSync(`shots/gens/film/journal_${process.argv[2]}.txt`, (r.stdout || '') + (r.stderr || '')); console.log(r.stdout, r.stderr); process.exit(r.status ?? 1);
