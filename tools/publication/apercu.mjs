// Aperçu publiable sur claude.ai : 256 fichiers au plus, 20 Mo par fichier, 64 Mo par envoi. Ne garde que les secteurs demandés.
//   node tools/publication/apercu.mjs [Imin Imax Jmin Jmax]   (par défaut : le centre, 0 4 0 5) -> dist-apercu/ et dist-apercu/envois.json
import { readdirSync, statSync, mkdirSync, rmSync, copyFileSync, writeFileSync, readFileSync, existsSync } from 'node:fs'; import path from 'node:path'; import { assemble, RAC, DIST } from '../../build.mjs';
const [I0, I1, J0, J1] = process.argv.slice(2).length === 4 ? process.argv.slice(2).map(Number) : [0, 4, 0, 5], OUT = path.join(RAC, 'dist-apercu');
if (!process.argv.includes('--tel-quel')) await assemble({ minify: true });
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
const L = []; (function va(d) { for (const f of readdirSync(d)) { const p = path.join(d, f), s = statSync(p); if (s.isDirectory()) va(p); else L.push([path.relative(DIST, p).replaceAll(path.sep, '/'), s.size]); } })(DIST);
const hors = (f) => { const m = f.match(/_(-?\d+)_(-?\d+)\.(pk|glb|json)$/); return m && f.startsWith('ville/') && !(+m[1] >= I0 && +m[1] <= I1 && +m[2] >= J0 && +m[2] <= J1); };
const G = L.filter(([f]) => !hors(f) && !/^_headers$|^robots\.txt$/.test(f));
for (const [f] of G) { const b = path.join(OUT, f); mkdirSync(path.dirname(b), { recursive: true }); copyFileSync(path.join(DIST, f), b); }
const ix = path.join(OUT, 'ville/index.json'); if (existsSync(ix)) { const d = JSON.parse(readFileSync(ix, 'utf8')); for (const c in d.couches) for (const k in d.couches[c]) { const [I, J] = k.split('_').map(Number); if (I < I0 || I > I1 || J < J0 || J > J1) delete d.couches[c][k]; } writeFileSync(ix, JSON.stringify(d)); }
const envois = [[]]; let o = 0; for (const [f, s] of G.sort((a, b) => (a[0] === 'index.html' ? -1 : b[0] === 'index.html' ? 1 : b[1] - a[1]))) { if (o + s > 58e6 || envois.at(-1).length >= 250) { envois.push([]); o = 0; } envois.at(-1).push({ as: f, path: path.join(OUT, f) }); o += s; }
writeFileSync(path.join(OUT, 'envois.json'), JSON.stringify(envois));
const parts = {}; for (const [f, s] of G) { const k = f.split('/').slice(0, 2).join('/'); (parts[k] ??= [0, 0])[0]++; parts[k][1] += s; } for (const k of Object.keys(parts).sort()) console.log(k.padEnd(28), String(parts[k][0]).padStart(4), (parts[k][1] / 1e6).toFixed(1).padStart(7), 'Mo');
console.log(`${G.length} fichiers, ${(G.reduce((s, x) => s + x[1], 0) / 1e6).toFixed(1)} Mo, ${envois.length} envoi(s)`); if (G.length > 256) console.error('TROP DE FICHIERS pour un aperçu (256)'); const gros = G.filter((x) => x[1] > 20e6); if (gros.length) console.error('TROP GROS', gros);
