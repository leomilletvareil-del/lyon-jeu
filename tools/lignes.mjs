// Garde-fou : un commentaire « // » au milieu d'une longue ligne avale la suite du code (panne vue quatre fois). Ce contrôle les trouve.
//   node tools/lignes.mjs [dossiers]      sans argument : src et lab ; code de sortie 1 s'il y en a
import { parse } from 'acorn'; import { readFileSync, readdirSync, statSync } from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const CODE = /(^|[\s;)}])(if|for|while|return|const|let|var|else|switch|await|throw|new)\b\s*[\s({\[a-zA-Z_$]|=>|[\w$\])]\s*=\s*[^=\s]|[\w$]\([^)]*\)\s*;|\}\s*$/;
function* fichiers(d) { for (const n of readdirSync(d)) { const p = path.join(d, n); if (statSync(p).isDirectory()) { if (n !== 'node_modules') yield* fichiers(p); } else if (/\.m?js$/.test(n)) yield p; } }
export function controle(racine, dossiers = ['src', 'lab']) {
  const fautes = [];
  for (const d of dossiers) for (const f of fichiers(path.join(racine, d))) { const t = readFileSync(f, 'utf8'); let com = [], tok = []; try { parse(t, { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true, onComment: com, onToken: (k) => { if (k.type.label === 'template' || k.type.label === 'string') tok.push(k); } }); } catch { continue; /* l'assemblage dira la faute */ }
    // nuanceurs écrits dans des textes : même piège, « // » au milieu d'une ligne de GLSL avale la suite
    for (const k of tok) { const x = typeof k.value === 'string' ? k.value : t.slice(k.start, k.end); if (!/\b(vec[234]|float|gl_|uniform|varying)\b/.test(x)) continue; const n0 = t.slice(0, k.start).split('\n').length; x.split('\n').forEach((l, i) => { const m = l.match(/^(.*\S.*?)(?<!:)\/\/(.*)$/); if (m && m[2].trim().length > 12 && /[\w.\])]\s*[-+*]?=\s*[^=;]*[(*.+][^;]*;|\bif\s*\([^;]*;|\breturn\b[^;]*;/.test(m[2])) fautes.push({ f: path.relative(racine, f), ligne: n0 + i, texte: '(nuanceur) ' + m[2].trim().slice(0, 150) }); }); }
    for (const c of com) { if (c.type !== 'Line') continue; const deb = t.lastIndexOf('\n', c.start - 1) + 1; if (!t.slice(deb, c.start).trim()) continue; /* commentaire seul sur sa ligne */ const x = c.value.trim(); if (x.length < 25) continue;
      const pts = (x.match(/;/g) || []).length, crochets = (x.match(/[{}()\[\]=]/g) || []).length; if (CODE.test(x) && (pts >= 2 || crochets >= 8 || /^\S.*\bif \(.*\).*;/.test(x))) fautes.push({ f: path.relative(racine, f), ligne: t.slice(0, c.start).split('\n').length, texte: x.slice(0, 160) }); } }
  return fautes;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { const r = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), F = controle(r, process.argv.length > 2 ? process.argv.slice(2) : undefined); for (const x of F) console.log(`${x.f}:${x.ligne}  // ${x.texte}`); console.log(F.length ? `${F.length} commentaire(s) qui avale(nt) du code` : 'aucun commentaire au milieu du code'); process.exit(F.length ? 1 : 0); }
