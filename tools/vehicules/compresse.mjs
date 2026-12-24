// Termine un véhicule : niveaux de détail (meshoptimizer), compression, fiche. Entrée : atelier/<nom>.glb (vehicule.py) ; sortie : public/assets/vehicules/<nom>.glb
//   node tools/vehicules/compresse.mjs compacte berline …      (« roues » : bibliothèque de roues, « accessoires » : ce qui se pose sur les toits)
// Maillages écrits : H, H_v (détaillé, sans roues) ; L0, L0_v (de près, sans roues) ; L1 (moyen, roues comprises) ; L2 (loin)
import { NodeIO, Document } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { meshopt } from '@gltf-transform/functions';
import { MeshoptSimplifier as S, MeshoptEncoder } from 'meshoptimizer'; import { statSync, mkdirSync, readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
await S.ready; await MeshoptEncoder.ready;
const RAC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), ENT = '/home/claude/raw/eq_vehicules/atelier/', SOR = path.join(RAC, 'public/assets/vehicules/'); mkdirSync(SOR, { recursive: true });
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const NOMS = ['POSITION', 'NORMAL', '_TEINTE', '_PBR', '_CANAL', 'TEXCOORD_0'], T = { POSITION: 3, NORMAL: 3, _TEINTE: 4, _PBR: 4, _CANAL: 4, TEXCOORD_0: 2 };
const lit = (m) => { const p = m.listPrimitives()[0], o = { F: new Uint32Array(p.getIndices().getArray()) }; for (const n of NOMS) { const a = p.getAttribute(n); if (a) o[n] = a.getArray(); } o.n = o.POSITION.length / 3; o.TEXCOORD_0 ??= new Float32Array(o.n * 2); return soude(o); };
/** Soude les sommets confondus (même place, même normale, même matière) : sans cela les découpes empêchent toute simplification. */
function soude(o) {
  const n = o.n, taille = 1 << Math.ceil(Math.log2(n * 2 + 2)), t = new Int32Array(taille).fill(-1), map = new Int32Array(n), K = new Int32Array(n * 10); const { POSITION: P, NORMAL: N, _TEINTE: C, _PBR: B, _CANAL: X, TEXCOORD_0: U } = o; let k = 0; const garde = new Int32Array(n), ao = new Float32Array(n), nb = new Uint16Array(n);
  for (let i = 0; i < n; i++) {
    const q = i * 10; for (let j = 0; j < 3; j++) { K[q + j] = Math.round(P[i * 3 + j] * 5e4); K[q + 3 + j] = Math.round(N[i * 3 + j] * 24); } K[q + 6] = C[i * 4] | C[i * 4 + 1] << 8 | C[i * 4 + 2] << 16 | C[i * 4 + 3] << 24; K[q + 7] = B[i * 4] | B[i * 4 + 1] << 8 | B[i * 4 + 2] << 16; K[q + 8] = X[i * 4] | X[i * 4 + 1] << 8 | X[i * 4 + 2] << 16 | X[i * 4 + 3] << 24; K[q + 9] = Math.round(U[i * 2] * 4096) * 40503 ^ Math.round(U[i * 2 + 1] * 4096);
    let h = 2166136261; for (let j = 0; j < 10; j++) h = Math.imul(h ^ K[q + j], 16777619); h = (h ^ h >>> 15) & (taille - 1);
    for (;;) { const e = t[h]; if (e < 0) { t[h] = i; map[i] = k; garde[k++] = i; break; } let ok = true; for (let j = 0; j < 10; j++) if (K[e * 10 + j] !== K[q + j]) { ok = false; break; } if (ok) { map[i] = map[e]; break; } h = (h + 1) & (taille - 1); }
    ao[map[i]] += B[i * 4 + 3]; nb[map[i]]++;
  }
  const r = { n: k }; for (const m of NOMS) { const w = T[m], a = o[m], b = new a.constructor(k * w); for (let i = 0; i < k; i++) for (let j = 0; j < w; j++) b[i * w + j] = a[garde[i] * w + j]; r[m] = b; } for (let i = 0; i < k; i++) r._PBR[i * 4 + 3] = Math.round(ao[i] / nb[i]);
  const F = []; for (let i = 0; i < o.F.length; i += 3) { const a = map[o.F[i]], b = map[o.F[i + 1]], c = map[o.F[i + 2]]; if (a !== b && b !== c && a !== c) F.push(a, b, c); } r.F = new Uint32Array(F); return r;
}
/** ne garde que les sommets utilisés par F */
function garde(o, F) {
  const map = new Int32Array(o.n).fill(-1); let k = 0; const G = new Uint32Array(F.length); for (let i = 0; i < F.length; i++) { if (map[F[i]] < 0) map[F[i]] = k++; G[i] = map[F[i]]; }
  const r = { F: G, n: k }; for (const n of NOMS) { const t = T[n], a = o[n], b = new a.constructor(k * t); for (let i = 0; i < o.n; i++) if (map[i] >= 0) for (let j = 0; j < t; j++) b[map[i] * t + j] = a[i * t + j]; r[n] = b; } return r;
}
/** Simplifie vers `cible` triangles, erreur absolue en mètres. */
function simplifie(o, cible, erreur, { normales = .35, perm = true, prune = true } = {}) {
  if (!o || !o.F.length || o.F.length / 3 <= cible) return o; const s = 14, A = new Float32Array(o.n * s);
  for (let i = 0; i < o.n; i++) { for (let j = 0; j < 3; j++) A[i * s + j] = o.NORMAL[i * 3 + j]; for (let j = 0; j < 4; j++) { A[i * s + 3 + j] = o._TEINTE[i * 4 + j] / 255; A[i * s + 7 + j] = o._PBR[i * 4 + j] / 255; } const c = o._CANAL[i * 4]; A[i * s + 11] = (c * 7 % 17) / 17; A[i * s + 12] = c ? 1 : 0; A[i * s + 13] = (o._CANAL[i * 4 + 2] * 5 % 16) / 16; }
  const w = [normales, normales, normales, 1, 1, 1, 1, .5, .6, .6, .12, 1.2, 1.2, 1.2], fl = ['ErrorAbsolute']; if (perm) fl.push('Permissive'); if (prune) fl.push('Prune');
  const [F, e] = S.simplifyWithAttributes(o.F, o.POSITION, 3, A, s, w.map((x) => x * .06), null, cible * 3, erreur, fl); return Object.assign(garde(o, F), { err: e });
}
function reunit(...L) {
  L = L.filter((x) => x && x.F.length); const n = L.reduce((a, x) => a + x.n, 0), f = L.reduce((a, x) => a + x.F.length, 0), r = { n, F: new Uint32Array(f) }; for (const k of NOMS) r[k] = new L[0][k].constructor(n * T[k]);
  let o = 0, q = 0; for (const x of L) { for (const k of NOMS) r[k].set(x[k], o * T[k]); for (let i = 0; i < x.F.length; i++) r.F[q + i] = x.F[i] + o; o += x.n; q += x.F.length; } return r;
}
/** Sépare la tôle peinte (à garder fine : ses reflets se voient) du reste. */
function separe(o) { const A = [], B = []; for (let i = 0; i < o.F.length; i += 3) (o._TEINTE[o.F[i] * 4 + 3] > 200 ? A : B).push(o.F[i], o.F[i + 1], o.F[i + 2]); return [garde(o, new Uint32Array(A)), garde(o, new Uint32Array(B))]; }
async function ecrit(nom, out) {
  const doc = new Document(); doc.getRoot().getAsset().generator = 'atelier vehicules Lyon'; const buf = doc.createBuffer(), sc = doc.createScene(), mat = doc.createMaterial('m');
  for (const [k, o] of Object.entries(out)) {
    if (!o || !o.F.length) continue; const p = doc.createPrimitive().setMaterial(mat).setIndices(doc.createAccessor().setType('SCALAR').setArray(o.n < 65535 ? new Uint16Array(o.F) : o.F).setBuffer(buf)), uv = o.TEXCOORD_0.some((v) => v !== 0);
    for (const n of NOMS) { if (n === 'TEXCOORD_0' && !uv) continue; const a = doc.createAccessor().setType('VEC' + T[n]).setArray(o[n]).setBuffer(buf); if (n === '_TEINTE' || n === '_PBR') a.setNormalized(true); p.setAttribute(n, a); } sc.addChild(doc.createNode(k).setMesh(doc.createMesh(k).addPrimitive(p)));
  }
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 15, quantizeNormal: 10, quantizeTexcoord: 13 })); const f = SOR + nom + '.glb'; await io.write(SOR + '.' + nom + '.tmp.glb', doc); renameSync(SOR + '.' + nom + '.tmp.glb', f); return statSync(f).size;
}
const fiche = path.join(RAC, 'src/vehicules/fiches.js'), fiches = existsSync(fiche) ? JSON.parse(readFileSync(fiche, 'utf8').split('/*json*/')[1]) : {};
for (const nom of process.argv.slice(2)) {
  const src = await io.read(ENT + nom + '.glb'), M = {}; for (const m of src.getRoot().listMeshes()) M[m.getName()] = lit(m); const x = src.getRoot().getAsset().extras || {};
  if (nom === 'roues' || nom === 'accessoires') { const t = await ecrit(nom, M); console.log(nom, Object.fromEntries(Object.entries(M).map(([k, o]) => [k, o.F.length / 3])), (t / 1e6).toFixed(2) + ' Mo'); if (nom === 'roues') fiches._roues = x; continue; }
  if (nom === 'voyageurs') { const o = {}; for (const k of Object.keys(M).filter((q) => q.endsWith('_corps')).map((q) => q.slice(0, -6))) { const c = garde(M[k + '_corps'], M[k + '_corps'].F), v = garde(M[k + '_tete'], M[k + '_tete'].F); /* le visage garde sa part de triangles : c'est lui qu'on regarde */ o[k + '_p'] = reunit(simplifie(c, 560, .03, { normales: .45 }), simplifie(v, 380, .012, { normales: .6 })); o[k + '_l'] = reunit(simplifie(c, 180, .10, { normales: .2 }), simplifie(v, 76, .05, { normales: .3 })); } const t = await ecrit(nom, o); console.log(nom, Object.fromEntries(Object.entries(o).map(([k, m]) => [k, m.F.length / 3])), (t / 1e6).toFixed(2) + ' Mo'); continue; }
  const [c0, cv, c1, c2, h, hv, ci] = x.cibles, out = {};
  if (M.H) { const [a, b] = separe(M.H), na = a.F.length / 3, nb = b.F.length / 3, qb = Math.min(nb, Math.round(h * .46)), A = simplifie(a, Math.min(na, h - qb), .0011, { perm: false, prune: false, normales: 1 }); out.H = reunit(A, simplifie(b, Math.max(qb, h - A.F.length / 3), .003, { perm: false, prune: true, normales: .6 })); if (M.H_v) out.H_v = simplifie(M.H_v, hv, .0012, { perm: false, prune: false, normales: 1.2 }); }
  out.L0 = reunit(simplifie(M.S0, c0, .012, { normales: .9 }), M.S0_int && simplifie(M.S0_int, ci, .03)); if (M.S0_v) out.L0_v = simplifie(M.S0_v, cv, .01); out.L1 = reunit(simplifie(M.S1, c1, .05), M.R1); out.L2 = reunit(simplifie(M.S1, c2, .5, { normales: .12 }), M.R0);
  const t = await ecrit(nom, out), tri = Object.fromEntries(Object.entries(out).map(([k, o]) => [k, o.F.length / 3])); const { cibles, ...f } = x; fiches[nom] = { ...f, tri }; console.log(nom, tri, (t / 1e6).toFixed(2) + ' Mo');
}
writeFileSync(fiche + '.tmp', '// Écrit par tools/vehicules/compresse.mjs : dimensions, roues, places, articulations et triangles de chaque modèle. Ne pas modifier à la main.\nexport default /*json*/' + JSON.stringify(fiches) + '/*json*/;\n'); renameSync(fiche + '.tmp', fiche);
