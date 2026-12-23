// Lit un modèle libre (.glb, meshopt compris), l'allège et l'écrit en binaire simple pour Python : node importe.mjs entrée.glb sortie triangles
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer'; import { writeFileSync } from 'node:fs';
await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const [, , e, s, nt] = process.argv, doc = await io.read(e), P = [], I = []; const t = [0, 0, 0];
for (const n of doc.getRoot().listNodes()) { const m = n.getMesh(); if (!m) continue; const w = n.getWorldMatrix();
  for (const p of m.listPrimitives()) { const a = p.getAttribute('POSITION'), b = P.length / 3; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, t); P.push(w[0] * t[0] + w[4] * t[1] + w[8] * t[2] + w[12], w[1] * t[0] + w[5] * t[1] + w[9] * t[2] + w[13], w[2] * t[0] + w[6] * t[1] + w[10] * t[2] + w[14]); } for (const i of p.getIndices().getArray()) I.push(i + b); } }
// soudure par position
const M = new Map(), re = new Uint32Array(P.length / 3), Q = []; for (let i = 0; i < re.length; i++) { const k = [0, 1, 2].map((j) => Math.round(P[i * 3 + j] * 2e4)).join(); let v = M.get(k); if (v === undefined) { v = Q.length / 3; M.set(k, v); Q.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); } re[i] = v; }
const J = new Uint32Array(I.map((i) => re[i])).filter(() => true), V = new Float32Array(Q); const [R, err] = MeshoptSimplifier.simplify(J, V, 3, +nt * 3, 1, []);
const T = new Float32Array(R.length * 3); R.forEach((i, k) => T.set(V.subarray(i * 3, i * 3 + 3), k * 3)); writeFileSync(s, Buffer.from(T.buffer)); console.log(J.length / 3, '->', R.length / 3, 'erreur', err);
