// Réseau à pied, places de stationnement et arrêts, secteur par secteur : public/ville/sol/p_I_J.pk (tools/sol/pietons_secteur.py).
// Même forme que les clés `pietons`, `stationnements` et `arrets` de reseau.json. Pur : tourne aussi sous Node.
import { chargePaquet } from '../core/paquet.js';
import { TX0, TZ0, COTE_SECTEUR as CS } from '../core/const.js';
/** { pietons: { noeuds: [[x, z]], aretes: [{ a, b, points, largeur, type, feu? }] }, stationnements: [[x, z, cap, type]], arrets } ou null si le secteur n'existe pas */
export async function chargePietons(I, J, { base = '', flux = null, index = null } = {}) {
  if (index && !index.a('sol/p', I, J)) return null; const x0 = TX0 + I * CS, z0 = TZ0 + J * CS, pk = await chargePaquet(`${base}ville/sol/p_${I}_${J}.pk`, flux, { x: x0 + 256, z: z0 + 256, garde: false }), m = await pk.json('meta'), N = [];
  for (let i = 0; i < m.noeuds.length; i += 2) N.push([x0 + m.noeuds[i] / 100, z0 + m.noeuds[i + 1] / 100]);
  const aretes = m.aretes.map(([a, b, t, l, d, feu]) => { const p = [N[a]]; let x = N[a][0], z = N[a][1]; for (let i = 0; i < d.length; i += 2) p.push([(x += d[i] / 100), (z += d[i + 1] / 100)]); p.push(N[b]); const e = { a, b, points: p, largeur: l / 10, type: m.types[t] }; if (feu) e.feux = true; return e; });
  return { I, J, pietons: { noeuds: N, aretes }, stationnements: m.stationnements.map(([x, z, c, t]) => [x0 + x / 100, z0 + z / 100, c, t]), arrets: m.arrets };
}
/** réunit plusieurs secteurs en un seul graphe : les nœuds du bord, à la même place dans les deux secteurs, n'en font plus qu'un */
export function reunit(L) {
  const cle = new Map(), noeuds = [], aretes = [], stationnements = [], arrets = [];
  for (const s of L) { if (!s) continue; const n = s.pietons.noeuds.map((q) => { const k = Math.round(q[0] * 10) + '_' + Math.round(q[1] * 10); let i = cle.get(k); if (i === undefined) { i = noeuds.length; noeuds.push(q); cle.set(k, i); } return i; }); for (const e of s.pietons.aretes) aretes.push({ ...e, a: n[e.a], b: n[e.b] }); stationnements.push(...s.stationnements); arrets.push(...s.arrets); }
  return { pietons: { noeuds, aretes }, stationnements, arrets };
}
