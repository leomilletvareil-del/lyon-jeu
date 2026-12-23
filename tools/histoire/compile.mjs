// Scènes écrites (docs/histoire/scenes/*.txt) -> répliques du jeu (src/histoire/repliques/*.json).
//   node tools/histoire/compile.mjs [h01 h02…]      sans argument : tout.   --verifie : n'écrit rien, signale.
// Une scène :
//   == bloc [genre] | contexte (lieu, situation, une phrase)
//   12 zef (intention) : Texte.            numéro stable ; absent = attribué ici et réécrit dans le fichier
//   13 fine~Une voix (intention) : Texte.  nom affiché différent du vrai
// genre : rien (dialogue) | route (bavardage interruptible) | tel:cle (appel) | sms:cle | variantes (une au hasard) | fond (ambiance, dans le désordre) | dehors (scène entendue derrière une façade)
// Clé d'une réplique : <fichier>_<numéro>_<qui>. Elle ne change plus jamais, même si le texte est retouché.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
export const RAC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), SRC = path.join(RAC, 'docs/histoire/scenes'), DST = path.join(RAC, 'src/histoire/repliques');
export const typo = (t) => t.trim().replace(/\.\.\./g, '…').replace(/'/g, '’').replace(/"([^"]*)"/g, '« $1 »').replace(/ ([;:!?»])/g, '\u00a0$1').replace(/« /g, '«\u00a0').replace(/\s{2,}/g, ' ');
const GENRES = /^(route|tel|sms|variantes|fond|dehors)(:(\w+))?$/;
export function lis(nom, texte) {
  const L = texte.split('\n'), rep = [], blocs = new Map(), fautes = []; let bloc = null, max = 0; const vus = new Set();
  for (const l of L) { const m = l.match(/^(\d+)\s+[a-z_]+/); if (m) max = Math.max(max, +m[1]); }
  L.forEach((l, i) => {
    const s = l.trim(); if (!s || s.startsWith('#') || s.startsWith('@')) return;
    let m = s.match(/^==\s*(\w+)\s*(?:\[([^\]]+)\])?\s*(?:\|\s*(.*))?$/); if (m) { const g = (m[2] || '').trim(), q = g ? g.match(GENRES) : null; if (g && !q) fautes.push(`${nom}:${i + 1} genre inconnu « ${g} »`); if (blocs.has(m[1])) fautes.push(`${nom}:${i + 1} bloc répété « ${m[1]} »`); bloc = { cle: m[1], genre: q ? q[1] : '', avec: q ? q[3] || null : null, contexte: typo(m[3] || '') }; blocs.set(m[1], bloc); return; }
    m = s.match(/^(?:(\d+)\s+)?([a-z_][a-z0-9_]*)(?:~([^(:]+?))?\s*(?:\(([^)]*)\))?\s*:\s*(.+)$/); if (!m) { fautes.push(`${nom}:${i + 1} illisible : ${s.slice(0, 80)}`); return; } if (!bloc) { fautes.push(`${nom}:${i + 1} réplique hors bloc`); return; }
    let n = m[1] ? +m[1] : 0; if (!n) { n = ++max; L[i] = `${n} ${s}`; } if (vus.has(n)) fautes.push(`${nom}:${i + 1} numéro répété ${n}`); vus.add(n);
    if (/[()]/.test(m[5])) fautes.push(`${nom}:${i + 1} parenthèses dans une réplique (à mettre dans l’intention ou à couper) : ${m[5].slice(0, 60)}`); if (m[5].split(/\s+/).length > 34 && !/^radio/.test(nom)) fautes.push(`${nom}:${i + 1} réplique trop longue (${m[5].split(/\s+/).length} mots) : ${m[5].slice(0, 60)}`);
    const r = { cle: `${nom}_${String(n).padStart(2, '0')}_${m[2]}`, qui: m[2], texte: typo(m[5]), jeu: typo(m[4] || ''), contexte: bloc.contexte, bloc: bloc.cle }; if (m[3]) r.nom = typo(m[3]); if (bloc.genre) r.genre = bloc.genre; if (bloc.avec) r.avec = bloc.avec; rep.push(r);
  });
  return { rep, blocs, fautes, texte: L.join('\n') };
}
/** l'intention écrite entre parenthèses donne un geste (noms de docs/equipes/gens.md) et un silence avant la réplique */
export const gesteDe = (j) => { const t = (j || '').toLowerCase(); return /\brit\b|rire|éclate|ravi|hilare|amusée?\b|sourit|sourire/.test(t) ? 'rit' : /hausse/.test(t) ? 'hausse' : /hurle|crie|tonitru|furieu|colère|explose/.test(t) ? 'fache' : /proteste|vexée?|indign/.test(t) ? 'proteste' : /s’incline|salue|ôte sa casquette/.test(t) ? 'salue' : /applaudit/.test(t) ? 'applaudit' : /boit|trinque/.test(t) ? 'boit' : /montre|tend |désigne|explique/.test(t) ? 'parle2' : ''; };
export const silenceDe = (j) => { const t = (j || '').toLowerCase(); return /longtemps après/.test(t) ? 5 : /longtemps/.test(t) ? 2.2 : /un silence|un temps|après un temps/.test(t) ? 1.4 : /tout s’est arrêté/.test(t) ? 1.8 : 0; };
/** version légère pour le jeu : { fichier: { bloc: [genre, avec, [[n, qui, texte, nom, geste, silence], …]] } } */
function paquet() {
  const D = { histoire: {}, ambiance: {}, radio: {} }; for (const f of readdirSync(DST).filter((x) => x.endsWith('.json')).sort()) { const n = f.slice(0, -5), a = n.startsWith('ambiance') ? 'ambiance' : n.startsWith('radio') ? 'radio' : 'histoire', o = (D[a][a === 'histoire' ? n : n.replace(/^[a-z]+_?/, '') || 'tous'] = {}); for (const r of JSON.parse(readFileSync(path.join(DST, f), 'utf8'))) { const b = (o[r.bloc] ||= [r.genre || '', r.avec || '', []]), l = [+r.cle.split('_').at(-2) || +r.cle.match(/_(\d+)_/)[1], r.qui, r.texte, r.nom || 0, gesteDe(r.jeu) || 0, silenceDe(r.jeu)]; while (l.length > 3 && !l[l.length - 1]) l.pop(); b[2].push(l); } }
  for (const [k, nom] of [['histoire', 'PACK'], ['ambiance', 'AMBIANCE'], ['radio', 'RADIO']]) { const j = `// Fabriqué par tools/histoire/compile.mjs : ne pas modifier à la main.\nexport const ${nom} = {\n${Object.entries(D[k]).map(([f, o]) => `  ${JSON.stringify(f)}: {\n${Object.entries(o).map(([b, v]) => `    ${JSON.stringify(b)}: ${JSON.stringify(v)},`).join('\n')}\n  },`).join('\n')}\n};\n`, d = path.join(DST, k === 'histoire' ? 'pack.js' : k + '.js'); if (!existsSync(d) || readFileSync(d, 'utf8') !== j) writeFileSync(d, j); }
}
export function compile(noms = null, ecrit = true) {
  mkdirSync(DST, { recursive: true }); const F = readdirSync(SRC).filter((f) => f.endsWith('.txt')).map((f) => f.slice(0, -4)).filter((n) => !noms?.length || noms.includes(n)).sort(), fautes = []; let total = 0, mots = 0;
  for (const n of F) { const p = path.join(SRC, n + '.txt'), t = readFileSync(p, 'utf8'), r = lis(n, t); fautes.push(...r.fautes); total += r.rep.length; mots += r.rep.reduce((s, q) => s + q.texte.split(/\s+/).length, 0); if (ecrit) { if (r.texte !== t) writeFileSync(p, r.texte); const j = '[\n' + r.rep.map((q) => JSON.stringify(q)).join(',\n') + '\n]\n', d = path.join(DST, n + '.json'); if (!existsSync(d) || readFileSync(d, 'utf8') !== j) writeFileSync(d, j); } console.log(`${n.padEnd(22)} ${String(r.rep.length).padStart(4)} répliques, ${r.blocs.size} blocs`); }
  if (ecrit) paquet(); console.log(`total ${total} répliques, ${mots} mots`); for (const f of fautes) console.error('FAUTE', f); return fautes;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { const a = process.argv.slice(2), v = a.includes('--verifie'); process.exit(compile(a.filter((x) => !x.startsWith('--')), !v).length ? 1 : 0); }
