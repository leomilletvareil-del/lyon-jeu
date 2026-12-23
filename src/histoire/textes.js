// Toutes les répliques écrites, par fichier et par bloc. Source : docs/histoire/scenes/*.txt, compilées par tools/histoire/compile.mjs.
//   bloc('h01', 'depart') -> { cle, genre, avec, l: [{ cle, qui, texte, nom, geste, silence }] }
// La clé d'une réplique (h01_12_mado) est aussi le nom de son fichier de voix (équipe SON).
import { PACK } from './repliques/pack.js';

const cache = new Map(), parTexte = new Map();
export const FICHIERS = Object.keys(PACK);

const ouvre = (source, f, b) => {
  const q = source[f]?.[b]; if (!q) return null;
  return { cle: b, fichier: f, genre: q[0], avec: q[1] || null, l: q[2].map(([n, qui, texte, nom, geste, silence]) => ({ cle: `${f}_${String(n).padStart(2, '0')}_${qui}`, n, qui, texte, nom: nom || null, geste: geste || null, silence: silence || 0 })) };
};
/** un bloc de répliques ; null s'il n'existe pas (signalé une fois) */
export function bloc(f, b) {
  const k = f + '/' + b; let q = cache.get(k); if (q === undefined) { q = ouvre(PACK, f, b); if (!q) console.warn(`[histoire] bloc de répliques inconnu : ${k}`); cache.set(k, q); } return q;
}
export const existe = (f, b) => !!PACK[f]?.[b];
export const blocs = (f) => Object.keys(PACK[f] || {});

/** retrouve la clé d'une réplique à partir de son texte (équipe SON : quel fichier jouer) */
export function cleDe(qui, texte) {
  if (!parTexte.size) for (const f of FICHIERS) for (const b in PACK[f]) for (const [n, q, t] of PACK[f][b][2]) { const c = `${f}_${String(n).padStart(2, '0')}_${q}`; parTexte.set(q + '|' + t, c); if (!parTexte.has(t)) parTexte.set(t, c); }
  return parTexte.get(qui + '|' + texte) || parTexte.get(texte) || null;
}
