// Serveur de développement : reconstruit dist/ à chaque modification et le sert sur http://localhost:8000 (npm run dev)
import http from 'node:http'; import { readFileSync, existsSync, statSync, watch } from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { assemble, RAC, DIST } from '../build.mjs';
export const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.wasm': 'application/wasm' };
/** petit serveur de fichiers : le dossier assemblé d'abord, puis public/ (les données récentes n'ont pas besoin d'être recopiées) */
export function serveur({ avant = () => null, dossier = DIST } = {}) {
  return http.createServer((q, r) => {
    const u = decodeURIComponent(new URL(q.url, 'http://x').pathname), a = avant(u); r.setHeader('cache-control', 'no-store'); if (a !== null && a !== undefined) return r.end(a); const chemin = u === '/' ? '/index.html' : u;
    for (const b of [dossier, path.join(RAC, 'public')]) { const f = path.join(b, chemin); if (f.startsWith(b) && existsSync(f) && statSync(f).isFile()) { r.setHeader('content-type', TYPES[path.extname(f)] || 'application/octet-stream'); let c = readFileSync(f); if (chemin === '/index.html') c = String(c).replace('</body>', (avant('html') || '') + '</body>'); return r.end(c); } }
    r.statusCode = 404; r.end('absent');
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const PORT = Number(process.env.PORT) || 8000; let version = 0, occupe = false, encore = false;
  const refais = async () => { if (occupe) { encore = true; return; } occupe = true; const t = Date.now(); try { const r = await assemble({ minify: false, publie: false }); version++; console.log(`[dev] reconstruit en ${Date.now() - t} ms (version ${version}, ${(r.js / 1024).toFixed(0)} Ko)`); } catch (e) { console.error('[dev] erreur de construction :', e.message); } occupe = false; if (encore) { encore = false; refais(); } };
  await refais(); let t = null; for (const p of ['src', 'index.html']) watch(path.join(RAC, p), { recursive: true }, () => { clearTimeout(t); t = setTimeout(refais, 150); });
  const recharge = "<script>(()=>{let v=null;setInterval(async()=>{try{const n=await(await fetch('/__version')).text();if(v!==null&&n!==v)location.reload();v=n}catch{}},900)})()</script>";
  serveur({ avant: (u) => (u === '/__version' ? String(version) : u === 'html' ? recharge : null) }).listen(PORT, () => console.log(`[dev] jeu disponible sur http://localhost:${PORT}`)); void fileURLToPath;
}
