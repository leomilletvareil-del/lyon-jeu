// Photographie une page d'essai (ou le jeu) sans écran et sans carte graphique. À lancer via le verrou : il le prend tout seul.
//   node tools/photo.mjs lab/voitures.js                 toutes les vues  -> shots/voitures/<vue>.jpg
//   node tools/photo.mjs lab/voitures.js avant,nuit --t 1600x900 --q haute --amb nuit --n 3
//   --brut : garde aussi l'image HDR avant développement (<vue>.f16 + .json), pour régler la courbe hors ligne (tools/rendu/developpe.py)
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync, existsSync, statSync } from 'node:fs';
import http from 'node:http'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const RAC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
if (!process.env.LYON_VERROU) {
  const r = spawnSync(path.join(RAC, 'tools/verrou.sh'), [process.execPath, ...process.argv.slice(1)], { stdio: 'inherit', env: { ...process.env, LYON_VERROU: '1' } });
  process.exit(r.status ?? 1);
}
const args = process.argv.slice(2); const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const entree = args[0], liste = args[1] && !args[1].startsWith('--') ? args[1].split(',') : null;
const nom = path.basename(entree).replace(/\.\w+$/, ''), dossier = path.join(RAC, opt('out', 'shots/' + nom));
mkdirSync(dossier, { recursive: true });
const esbuild = await import('esbuild');
const out = path.join('/tmp', `labo-${nom}-${process.pid}.js`);
// une faute dans un dossier d'équipe ne bloque pas les photos des autres, quand build.mjs sait l'écarter ; un fichier en cours d'écriture : on réessaie quelques secondes plus tard
for (let essai = 1; ; essai++) {
  let greffons = []; try { const B = await import('../build.mjs'); greffons = [(await B.tolerant()).greffon, ...(B.greffons || [])]; } catch { /* sans greffon */ }
  try { await esbuild.build({ plugins: greffons, entryPoints: [path.join(RAC, entree)], bundle: true, format: 'esm', outfile: out, logLevel: essai < 5 ? 'silent' : 'warning', loader: { '.glsl': 'text' }, define: { 'process.env.NODE_ENV': '"production"' } }); break; } catch (e) { if (essai >= 5) throw e; console.log('assemblage en attente :', String(e.message).split('\n')[1]?.slice(0, 200)); await new Promise((r) => setTimeout(r, 4000)); }
}
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.wasm': 'application/wasm' };
const RESERVE = process.env.CI ? '/tmp/cache-nuages' : '/home/claude/raw/eq_lumiere/cache'; // panoramas de nuages déjà calculés (10 s chacun sans carte graphique) : partagés par toutes les photos
const srv = http.createServer(async (q, r) => {
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (u.startsWith('/__cache/')) { const f = path.join(RESERVE, path.basename(u)); if (q.method === 'POST') { const l = []; for await (const c of q) l.push(c); mkdirSync(RESERVE, { recursive: true }); writeFileSync(f + '.tmp' + process.pid, Buffer.concat(l)); (await import('node:fs')).renameSync(f + '.tmp' + process.pid, f); return r.end('ok'); } if (existsSync(f)) return r.end(readFileSync(f)); r.statusCode = 204; return r.end(); }
  if (u === '/') { r.setHeader('content-type', 'text/html'); return r.end('<!doctype html><meta charset=utf-8><body><script type=module src=/__labo.js></script>'); }
  if (u === '/__labo.js') { r.setHeader('content-type', 'text/javascript'); return r.end(readFileSync(out)); }
  if (u.startsWith('/__w/')) { // ouvriers (Web Workers) : /__w/src/facades/ouvrier.js est assemblé à la volée
    const o = await esbuild.build({ entryPoints: [path.join(RAC, u.slice(5))], bundle: true, format: 'esm', write: false, logLevel: 'warning' }); r.setHeader('content-type', 'text/javascript'); return r.end(o.outputFiles[0].text); }
  for (const b of ['public', '.']) { const f = path.join(RAC, b, u); if (f.startsWith(RAC) && existsSync(f) && statSync(f).isFile()) { r.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream'); return r.end(readFileSync(f)); } }
  r.statusCode = 404; r.end('absent');
});
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const { chromium } = await import('playwright');
const launch = process.env.CARTE ? { headless: false, args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu'] } /* vraie carte graphique : Mac de GitHub, tools/rendu/mac.sh */ : { headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] };
let br; try { br = await chromium.launch(launch); } catch { br = await chromium.launch({ ...launch, channel: 'chrome' }); } (await import('./priorite.mjs')).devant();
const pg = await br.newPage({ viewport: { width: 640, height: 360 } }); pg.setDefaultTimeout(+opt('attente', 420) * 1000);
let err = 0;
pg.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|SwiftShader|GL Driver Message/.test(m.text())) { console.log('  [page]', m.text().slice(0, 700)); if (m.type() === 'error') err++; } else if (m.type() === 'log') console.log('  [page]', m.text().slice(0, 1600)); });
pg.on('pageerror', (e) => { console.log('  [erreur JS]', e.stack?.slice(0, 900)); err++; });
const p = new URLSearchParams({ photo: '1', t: opt('t', '1280x720'), q: opt('q', 'haute') }); if (opt('amb')) p.set('amb', opt('amb')); if (opt('p')) for (const [k, v] of new URLSearchParams(opt('p'))) p.set(k, v);
const t0 = Date.now();
await pg.goto(`http://127.0.0.1:${srv.address().port}/?${p}`);
await pg.waitForFunction(() => window.__pret, null, {}).catch((e) => { console.log('PAGE PAS PRÊTE', e.message.slice(0, 200)); err++; });
console.log(`prêt en ${((Date.now() - t0) / 1000).toFixed(1)} s`);
if (opt('js')) console.log('js :', JSON.stringify(await pg.evaluate(opt('js'))));
for (const v of liste || (await pg.evaluate(() => window.__vues || []))) {
  const t = Date.now();
  try { const o = await pg.evaluate(([v, n]) => window.__photo(v, n), [v, +opt('n', 2)]); writeFileSync(path.join(dossier, v + '.jpg'), Buffer.from(o.url.split(',')[1], 'base64')); if (args.includes('--brut')) { const b = await pg.evaluate(() => (window.__L?.R || window.__jeu?.R)?.post.brut?.()); if (b) { writeFileSync(path.join(dossier, v + '.f16'), Buffer.from(b.b64, 'base64')); writeFileSync(path.join(dossier, v + '.json'), JSON.stringify({ w: b.w, h: b.h, expo: b.expo, image: b.image })); } } console.log(`${v} : ${o.triangles} triangles, ${o.appels} appels, ${((Date.now() - t) / 1000).toFixed(1)} s -> ${path.relative(RAC, path.join(dossier, v + '.jpg'))}`); }
  catch (e) { console.log(v, 'ÉCHEC', e.message.slice(0, 600)); err++; }
}
await br.close(); srv.close(); try { (await import('node:fs')).rmSync(out); } catch {} process.exit(err ? 1 : 0);
