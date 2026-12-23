// Un lot de la ferme (une machine GitHub) : LOT = JSON. Résultats dans sortie/.
//   images     : { page, vues, t, n, q, p, js, amb }                         -> tools/photo.mjs
//   essai joué : { fumee: ["--mobile", "--iphone", "--q", "legere"], etapes: [ … ] } ou { fumee: ["--joue", "h00,h01"] } -> tools/smoke.mjs
//   outil      : { outil: "tools/histoire/photo.mjs", args: [ … ], garde: "shots/histoire" }  (un outil du projet ; garde = dossier à renvoyer)
import { spawnSync } from 'node:child_process'; import { cpSync, existsSync, mkdirSync } from 'node:fs';
const L = JSON.parse(process.env.LOT), node = (a) => { console.log('lot :', a.join(' ').slice(0, 500)); return spawnSync(process.execPath, a, { stdio: 'inherit' }).status ?? 1; }, garde = (d) => { if (existsSync(d)) cpSync(d, 'sortie', { recursive: true }); };
mkdirSync('sortie', { recursive: true }); let code;
if (L.fumee) { code = node(['tools/smoke.mjs', ...L.fumee, ...(L.etapes ? ['--etapes', JSON.stringify(L.etapes)] : [])]); garde('shots/smoke'); if (existsSync('/tmp/lyon-memoire.txt')) cpSync('/tmp/lyon-memoire.txt', 'sortie/memoire.txt'); }
else if (L.outil && /^tools\/[\w./-]+\.mjs$/.test(L.outil) && !L.outil.includes('..')) { code = node([L.outil, ...(L.args || [])]); if (L.garde && !/\.\.|^\//.test(L.garde)) garde(L.garde); }
else { const a = ['tools/photo.mjs', L.page || 'lab/jeu.js']; if (L.vues) a.push(L.vues); a.push('--t', L.t || '1280x720', '--n', String(L.n || 3), '--out', 'sortie', '--attente', '900'); for (const k of ['q', 'p', 'js', 'amb']) if (L[k]) a.push('--' + k, L[k]); code = node(a); }
process.exit(code);
