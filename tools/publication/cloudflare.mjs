// Prépare dist/ pour Cloudflare et vérifie les limites de l'offre gratuite. Lancé par « npm run build ».
//   20 000 fichiers au plus, 25 Mio par fichier ; premier écran jouable visé : moins de 45 Mo téléchargés.
import { writeFileSync, readdirSync, statSync, existsSync } from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { donnees } from './donnees.mjs'; await donnees();   // sur la machine de mise en ligne, la ville vient de la branche « donnees »
const { assemble, RAC, DIST } = await import('../../build.mjs');
try { execFileSync('python3', [path.join(RAC, 'tools/index_ville.py')], { stdio: 'ignore' }); } catch { /* pas de Python sur la machine de mise en ligne : le sommaire du dépôt sert */ }
const r = await assemble({ minify: true });
writeFileSync(path.join(DIST, '_headers'), ['/ville/*', '  Cache-Control: public, max-age=600, must-revalidate', '/assets/*', '  Cache-Control: public, max-age=600, must-revalidate', '/*', '  X-Content-Type-Options: nosniff', '  Referrer-Policy: no-referrer', ''].join('\n'));
writeFileSync(path.join(DIST, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
const L = []; (function va(d) { for (const f of readdirSync(d)) { const p = path.join(d, f), s = statSync(p); if (s.isDirectory()) va(p); else L.push([path.relative(DIST, p).replaceAll(path.sep, '/'), s.size]); } })(DIST);
const total = L.reduce((s, x) => s + x[1], 0), gros = L.filter((x) => x[1] > 25 * 1048576), parts = {}; for (const [f, o] of L) { const k = f.split('/').slice(0, 2).join('/').replace(/^[^/]+\.\w+$/, '(racine)'); (parts[k] ??= [0, 0])[0]++; parts[k][1] += o; }
for (const k of Object.keys(parts).sort()) console.log(k.padEnd(26), String(parts[k][0]).padStart(5), 'fichiers', (parts[k][1] / 1048576).toFixed(1).padStart(8), 'Mio');
console.log(`total : ${L.length} fichiers, ${(total / 1048576).toFixed(1)} Mio`);
let ko = 0; if (L.length > 20000) { console.error('TROP DE FICHIERS (20 000 au plus)'); ko = 1; } if (gros.length) { console.error('FICHIERS DE PLUS DE 25 Mio :', gros); ko = 1; } if (!existsSync(path.join(DIST, 'index.html'))) { console.error('index.html manque'); ko = 1; }
process.exit(ko);
