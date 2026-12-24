// Assemble le jeu dans dist/ : index.html, le code en modules ES séparés (js/), les ouvriers (w/<equipe>.js) et une copie de public/.
//   node build.mjs [--clair]      (--clair : sans compression du code, pour le développement)
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, statSync, existsSync, copyFileSync, utimesSync } from 'node:fs';
import path from 'node:path'; import { fileURLToPath } from 'node:url';
export const RAC = path.dirname(fileURLToPath(import.meta.url)), DIST = path.join(RAC, 'dist');
const echappe = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

/** polices et textes de crédits, intégrés au code */
export const greffons = [{ name: 'lyon', setup(b) {
  b.onLoad({ filter: /interface[\\/]style\.css$/ }, (a) => { const p = path.join(RAC, 'src/jeu/polices/'), d = (f) => 'data:font/woff2;base64,' + readFileSync(p + f).toString('base64'); return { contents: readFileSync(a.path, 'utf8').replace('__ARCHIVO__', d('archivo.woff2')).replace('__CORMORANT__', d('cormorant-italique.woff2')), loader: 'text' }; });
  // un import() vers un fichier d'équipe pas encore écrit échoue à l'exécution (l'équipe l'attrape) au lieu d'empêcher l'assemblage
  b.onResolve({ filter: /^\.\.?\// }, (a) => { if (a.kind !== 'dynamic-import' || !/[\\/]src[\\/]/.test(a.importer)) return null; const p = path.resolve(a.resolveDir, a.path); return existsSync(p) || existsSync(p + '.js') ? null : { path: path.relative(RAC, p), namespace: 'absent' }; });
  b.onLoad({ filter: /.*/, namespace: 'absent' }, (a) => ({ contents: `throw new Error(${JSON.stringify('Cannot find module (pas encore écrit) : ' + a.path)}); export default null;`, loader: 'js' }));
  b.onResolve({ filter: /^credits:jeu$/ }, () => ({ path: 'credits', namespace: 'credits' })); b.onLoad({ filter: /.*/, namespace: 'credits' }, () => ({ contents: 'export default ' + JSON.stringify(credits()), loader: 'js' }));
} }];
function credits() { // docs/credits/<equipe>.md : une ligne par ressource (tableau ou liste)
  const d = path.join(RAC, 'docs/credits'), l = []; if (existsSync(d)) for (const f of readdirSync(d).sort()) for (const s of readFileSync(path.join(d, f), 'utf8').split('\n')) { const t = s.trim(); if (!/^[-*|]/.test(t) || /^\|?[\s:|-]+$/.test(t)) continue; const c = t.replace(/^[-*]\s*/, '').split('|').map((x) => x.trim()).filter(Boolean); if (!c.length || /^(nom|ressource|fichier)\b/i.test(c[0])) continue; l.push('<li>' + echappe(c.join(' · ')).replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1').replace(/[*`_]{1,2}/g, '').slice(0, 420) + '</li>'); }
  return l.length ? `<h3>Ressources libres</h3><ul style="padding-left:18px;margin:0">${l.join('')}</ul>` : '';
}
/** ouvriers : src/<equipe>/ouvrier.js -> w/<equipe>.js ; ouvrier_x.js -> w/<equipe>_x.js */
export function ouvriers() { const o = {}; for (const e of readdirSync(path.join(RAC, 'src'))) { const d = path.join(RAC, 'src', e); if (statSync(d).isDirectory()) for (const f of readdirSync(d)) { const m = f.match(/^ouvrier(?:[_-]?(\w+))?\.js$/); if (m) o[e + (m[1] ? '_' + m[1] : '')] = path.join(d, f); } } return o; }
/** Un fichier d'équipe en cours d'écriture ne doit pas empêcher les autres d'assembler le jeu : les entrées fautives (systeme.js, index.js) sont remplacées par un module vide, avec un message.
 *  Renvoie { faute, greffon } ; tools/photo.mjs peut s'en servir : plugins: [(await tolerant()).greffon] */
export async function tolerant() {
  const src = path.join(RAC, 'src'), F = readdirSync(src).flatMap((e) => ['systeme.js', 'index.js'].map((f) => path.join(src, e, f))).filter((f) => existsSync(f) && !/src[\\/]jeu[\\/]/.test(f)), faute = new Map();
  await Promise.all(F.map(async (f) => { try { await build({ entryPoints: [f], bundle: true, write: false, format: 'esm', target: 'es2022', logLevel: 'silent', absWorkingDir: RAC, external: ['three', 'three/*'], loader: { '.glsl': 'text' }, plugins: greffons }); } catch (e) { const m = (e.errors || []).slice(0, 3).map((q) => `${q.location ? `${q.location.file}:${q.location.line} ` : ''}${q.text}`).join(' ; ') || e.message; faute.set(f, m); console.error(`[assemblage] ${path.relative(RAC, f)} écarté : ${m}`); } }));
  return { faute, greffon: { name: 'tolerant', setup(b) { if (faute.size) b.onLoad({ filter: /[\\/](systeme|index)\.js$/ }, (a) => (faute.has(a.path) ? { contents: `export const faute = ${JSON.stringify(faute.get(a.path))};`, loader: 'js' } : null)); } } };
}
const liste = (d, r = '') => (existsSync(d) ? readdirSync(d).flatMap((f) => { const p = path.join(d, f); return statSync(p).isDirectory() ? liste(p, r + f + '/') : [r + f]; }) : []);
function copie(sortie) {
  let n = 0, o = 0; const src = liste(path.join(RAC, 'public')), garde = new Set(src);
  for (const f of src) {
    const a = path.join(RAC, 'public', f), b = path.join(sortie, f), s = statSync(a); o += s.size; n++;
    if (existsSync(b)) { const t = statSync(b); if (t.size === s.size && Math.abs(t.mtimeMs - s.mtimeMs) < 5) continue; } mkdirSync(path.dirname(b), { recursive: true }); copyFileSync(a, b); utimesSync(b, s.atime, s.mtime);
  }
  for (const f of liste(sortie)) if (/^(assets|ville)\//.test(f) && !garde.has(f)) rmSync(path.join(sortie, f)); return { n, o };
}

/** sortie : dossier où écrire (dist/ par défaut ; les essais écrivent dans un dossier à eux, pour ne pas se gêner) ; publie : copier aussi public/ */
const controle_ = { fait: false };
export async function assemble({ minify = true, publie = true, sortie = DIST } = {}) {
  try { const n = (await import('./src/jeu/donnees/commerces.mjs')).commerces(); if (n > 0) console.log(`commerces : ${n} devantures relevées dans les façades`); } catch (e) { console.warn('commerces non mis à jour :', e.message); }
  try { const { controle } = await import('./tools/lignes.mjs'); for (const x of controle(RAC)) console.error(`[erreur] ${x.f}:${x.ligne} : un commentaire « // » avale la suite de la ligne : ${x.texte}`); } catch { /* acorn absent : tant pis */ }
  if (!controle_.fait) try { controle_.fait = true; const { controle } = await import('./tools/sims/noms.mjs'); for (const x of controle(RAC)) console.error(`[erreur] ${x.f}:${x.ligne} : « ${x.nom} » n’existe pas ici : ${x.texte}`); } catch { /* acorn absent : tant pis */ }
  mkdirSync(sortie, { recursive: true }); for (const d of ['js', 'w']) rmSync(path.join(sortie, d), { recursive: true, force: true });
  const commun = { bundle: true, minify, format: 'esm', target: 'es2022', legalComments: 'none', logLevel: 'error', define: { 'process.env.NODE_ENV': '"production"' }, loader: { '.glsl': 'text' }, absWorkingDir: RAC, metafile: true };
  const garde = await tolerant(), r = await build({ ...commun, entryPoints: { jeu: 'src/jeu/index.js' }, outdir: path.join(sortie, 'js'), splitting: false, plugins: [garde.greffon, ...greffons] });
  // ouvriers : un fautif n'arrête pas les autres
  const ou = ouvriers(), W = { ...commun, outdir: path.join(sortie, 'w'), metafile: false }, faits = [];
  if (Object.keys(ou).length) try { await build({ ...W, logLevel: 'silent', entryPoints: ou }); faits.push(...Object.keys(ou)); } catch { for (const k in ou) try { await build({ ...W, entryPoints: { [k]: ou[k] } }); faits.push(k); } catch { console.error(`[assemblage] ouvrier ${k} écarté`); } }
  writeFileSync(path.join(sortie, 'index.html'), readFileSync(path.join(RAC, 'index.html'), 'utf8').replace('<!--LYON_JS-->', '<script type="module" src="js/jeu.js"></script>'));
  const c = publie ? copie(sortie) : { n: 0, o: 0 }, f = liste(sortie), taille = (x) => statSync(path.join(sortie, x)).size;
  return { fichiers: f.length, octets: f.reduce((t, x) => t + taille(x), 0), js: taille('js/jeu.js'), ouvriers: faits, copie: c, gros: f.map((x) => [x, taille(x)]).filter((x) => x[1] > 20 * 1048576), meta: r.metafile, ecartes: [...garde.faute.keys()].map((x) => path.relative(RAC, x)) };
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { const r = await assemble({ minify: !process.argv.includes('--clair') }); console.log(`dist/ : ${r.fichiers} fichiers, ${(r.octets / 1048576).toFixed(1)} Mo, code ${(r.js / 1024).toFixed(0)} Ko, ouvriers ${r.ouvriers.join(', ') || 'aucun'}`); if (r.fichiers > 18000) console.warn('ATTENTION : bientôt 20 000 fichiers, la limite de Cloudflare'); if (r.gros.length) console.warn('ATTENTION : fichiers de plus de 20 Mo', r.gros); }
