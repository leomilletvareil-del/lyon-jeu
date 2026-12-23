// Commerces de la carte et des missions : les vraies devantures (rd.lots des tuiles de façades), donc au même endroit et au même nom que dans la rue.
// Écrit public/assets/jeu/commerces.json. Relancé tout seul par build.mjs quand les façades changent : node src/jeu/donnees/commerces.mjs
import { readFileSync, writeFileSync, readdirSync, existsSync, statSync } from 'node:fs'; import { gunzipSync } from 'node:zlib'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const RAC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..'), DOS = path.join(RAC, 'public/ville/facades'), SORTIE = path.join(RAC, 'public/assets/jeu/commerces.json');
const FAM = { r: /^(restaurant|fast_food|food_court)$/, c: /^(cafe|bar|pub|biergarten|coffee|tea)$/, g: /^(bakery|pastry|chocolate|confectionery|ice_cream)$/, a: /^(deli|cheese|butcher|seafood|convenience|supermarket|grocery|greengrocer|marketplace|farm|food|alcohol|wine|beverages|organic|spices)$/, l: /^(books|newsagent|art|antiques|stationery|frame|collector|library|camera|photo|photo_studio)$/, k: /^(theatre|cinema|museum|arts_centre|music|musical_instrument)$/, p: /^(pharmacy|optician|post_office|bank|bureau_de_change)$/, h: /^(hotel|hostel)$/, f: /^florist$/ };
const HORS = /^(bureau|erotic|funeral|doctors|dentist|clinic|hospital|veterinary|school|college|kindergarten|university|police|townhall|religion|place_of_worship|community_centre|social|massage|tattoo|vacant|storage|money_lender|gold_buyer|e-cigarette)/;
export function commerces({ force = false } = {}) {
  if (!existsSync(DOS)) return 0; const F = readdirSync(DOS).filter((f) => /^s_\d+_\d+\.pk$/.test(f)).sort(); if (!F.length) return 0;
  const recent = Math.max(statSync(fileURLToPath(import.meta.url)).mtimeMs, ...F.map((f) => statSync(path.join(DOS, f)).mtimeMs)); if (!force && existsSync(SORTIE) && statSync(SORTIE).mtimeMs > recent) return -1;
  const out = [], secteurs = [], vus = new Map();
  for (const f of F) {
    const b = readFileSync(path.join(DOS, f)); if (b.toString('latin1', 0, 4) !== 'LYPK') continue; const n = b.readUInt32LE(4), idx = JSON.parse(b.toString('utf8', 8, 8 + n)), base = (8 + n + 3) & ~3; secteurs.push(f.slice(2, -3));
    for (const [k, [o, l, t]] of Object.entries(idx)) { if (!k.startsWith('t_')) continue; const d = b.subarray(base + o, base + o + l), T = JSON.parse(t.endsWith('.gz') ? gunzipSync(d) : d); for (const im of T.im) for (const fa of im.f) for (const q of fa.rd?.lots || []) {
      if (!q.nom || q.t !== 'boutique' || HORS.test(q.cat || '')) continue; const u = (q.u0 + q.u1) / 2, x = fa.o[0] + fa.d[0] * u, z = fa.o[1] + fa.d[1] * u, nx = -fa.d[1], nz = fa.d[0], p = vus.get(q.nom); if (p && p.some((a) => Math.hypot(a[0] - x, a[1] - z) < 40)) continue; (p || vus.set(q.nom, []).get(q.nom)).push([x, z]);
      const fam = Object.keys(FAM).find((c) => FAM[c].test(q.cat || '')) || (/clothes|shoes|jewelry|leather|watches|fashion|bag|perfumery|cosmetics/.test(q.cat || '') ? 'v' : 's'); out.push([fam, q.nom, +(x + nx * 1.4).toFixed(1), +(z + nz * 1.4).toFixed(1), (im.adr || '').split(';').find((a) => fa.r && a.includes(fa.r)) || fa.r || '', q.terrasse ? 1 : 0]); } }
  }
  writeFileSync(SORTIE, JSON.stringify({ secteurs, commerces: out }).replace(/\],\[/g, '],\n[')); return out.length;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) console.log(commerces({ force: true }), 'commerces ->', path.relative(RAC, SORTIE), (statSync(SORTIE).size / 1024).toFixed(0), 'Ko');
