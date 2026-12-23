// Un lot de la ferme d'images : LOT = { page, vues, t, n, q, p, js, amb } -> sortie/<vue>.jpg (tools/photo.mjs fait le travail, sans la file d'attente locale)
import { spawnSync } from 'node:child_process';
const L = JSON.parse(process.env.LOT), a = ['tools/photo.mjs', L.page || 'lab/jeu.js']; if (L.vues) a.push(L.vues); a.push('--t', L.t || '1280x720', '--n', String(L.n || 3), '--out', 'sortie', '--attente', '900');
for (const k of ['q', 'p', 'js', 'amb']) if (L[k]) a.push('--' + k, L[k]);
console.log('lot', a.join(' ').slice(0, 400)); const r = spawnSync(process.execPath, a, { stdio: 'inherit' }); process.exit(r.status ?? 1);
