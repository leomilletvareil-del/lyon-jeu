// Toutes les missions sous Node, sans navigateur : node tools/sims/missions.mjs [id,id…]
import { readFileSync } from 'node:fs'; import path from 'node:path'; import { RAC } from './noyau.mjs'; import { jeuSansImage } from './jeu.mjs';
const { Pilote } = await import('../../src/jeu/conduite.js'), jeu = await jeuSansImage(); globalThis.__outils = { Pilote }; if (process.argv[2]) globalThis.__seules = process.argv[2].split(',');
globalThis.__game = { jeu, game: jeu.partie, J: jeu.J, player: jeu.V, W: jeu.W, tp: jeu.tp }; const r = await (0, eval)(readFileSync(path.join(RAC, 'tools/sims/missions.js'), 'utf8')); console.log(JSON.stringify(r, null, 1).replace(/\n\s{3,}/g, ' ')); process.exit(r.echecs.length ? 1 : 0);
