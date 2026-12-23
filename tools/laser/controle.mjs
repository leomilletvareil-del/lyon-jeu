// Contrôle du relief publié avec le vrai lecteur du jeu (src/core/relief.js) : tout se relit, les secteurs voisins se raccordent, les altitudes connues tombent juste.
// usage : node tools/laser/controle.mjs [dossier public]
import fs from 'node:fs'; import path from 'node:path';
const RAC = path.resolve(import.meta.dirname, '../..'), PUB = process.argv[2] || path.join(RAC, 'public');
globalThis.fetch = async (u) => { const f = path.join(PUB, String(u).replace(/^\/+/, '')); if (!fs.existsSync(f)) return { ok: false, status: 404 }; const b = fs.readFileSync(f); return { ok: true, status: 200, json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const { chargeRelief } = await import(path.join(RAC, 'src/core/relief.js')), { chargeIndex } = await import(path.join(RAC, 'src/core/index_ville.js')), { chargePaquet } = await import(path.join(RAC, 'src/core/paquet.js'));
const index = await chargeIndex(''), R = await chargeRelief('ville/', { index }), S = index.secteurs('relief/r'); console.log('relief par secteur :', R.parSecteur, ';', S.length, 'secteurs ; fond', R.meta.nx, 'x', R.meta.nz, 'au pas de', R.meta.pas, 'm');
let pire = 0, ou = '', octets = 0, ponts = 0, trottoirs = 0; const t0 = performance.now(), bords = new Map();
for (const [I, J] of S) {
  const pk = await chargePaquet(`ville/relief/r_${I}_${J}.pk`, null, { garde: false }), m = await pk.json('meta'), h = new Int16Array(await pk.bin('h')), n = m.n; octets += index.octets('relief/r', I, J); if (h.length !== n * n || m.I !== I || m.J !== J) throw new Error(`secteur ${I}_${J} : taille ou meta fausse`);
  if (pk.a('p')) { ponts++; if (new Int16Array(await pk.bin('p')).length !== n * n) throw new Error('p'); } if (pk.a('t')) { trottoirs++; if ((await pk.bin('t')).byteLength !== 513 * 513 || (await pk.bin('k')).byteLength !== n * n) throw new Error('t ou k'); }
  bords.set(I + '_' + J, { e: Array.from({ length: n }, (_, j) => h[j * n + n - 1]), o: Array.from({ length: n }, (_, j) => h[j * n]), n: h.slice(0, n), s: h.slice(n * (n - 1)) });
}
for (const [I, J] of S) for (const [a, b, c, d] of [['e', 'o', 1, 0], ['s', 'n', 0, 1]]) { const p = bords.get(I + '_' + J)[a], q = bords.get(I + c + '_' + (J + d))?.[b]; if (q) for (let i = 0; i < p.length; i++) { const v = Math.abs(p[i] - q[i]); if (v > pire) { pire = v; ou = `${I}_${J} -> ${I + c}_${J + d} (${i})`; } } }
console.log(S.length, 'secteurs relus en', Math.round(performance.now() - t0), 'ms,', (octets / 1e6).toFixed(1), 'Mo ;', ponts, 'avec des ponts,', trottoirs, 'avec trottoirs ; plus grand écart entre voisins', pire, 'cm', ou);
const f = path.join(RAC, 'tools/laser/altitudes.json'); let faux = 0;
if (fs.existsSync(f)) { const E = []; for (const a of JSON.parse(fs.readFileSync(f))) { const brut = R.solAt(a.x, a.z); await R.prepare(a.x, a.z, 5); const y = R.hAt(a.x, a.z), e = y + 168 - a.ngf, tol = a.tolerance || .5; E.push(e); if (Math.abs(e) > tol) faux++; console.log((Math.abs(e) > tol ? '  !! ' : '     ') + a.nom.padEnd(46), a.ngf.toFixed(2).padStart(7), 'jeu', (y + 168).toFixed(2).padStart(7), 'écart', e.toFixed(2).padStart(6), ' fond', (brut + 168).toFixed(1)); } E.sort((a, b) => Math.abs(a) - Math.abs(b)); console.log(E.length, 'altitudes connues : écart médian', Math.abs(E[E.length >> 1]).toFixed(2), 'm, le plus grand', Math.abs(E.at(-1)).toFixed(2), 'm ; hors tolérance', faux); }
process.exit(faux > 2 || pire > 0 ? 1 : 0);
