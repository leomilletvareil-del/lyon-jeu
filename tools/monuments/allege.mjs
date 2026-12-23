// Allège un maillage brut : node allege.mjs sommets.f4 triangles.u4 sortie.bin nombre_de_triangles  -> triangles (x,y,z)*3 en f4
import { MeshoptSimplifier } from 'meshoptimizer'; import { readFileSync, writeFileSync } from 'node:fs'; await MeshoptSimplifier.ready;
const [, , v, t, s, n] = process.argv, lit = (f, T) => { const b = readFileSync(f); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const P = lit(v, Float32Array), I = lit(t, Uint32Array), [R, e] = MeshoptSimplifier.simplify(I, P, 3, Math.min(+n * 3, I.length), 1, []);
const T = new Float32Array(R.length * 3); R.forEach((i, k) => T.set(P.subarray(i * 3, i * 3 + 3), k * 3)); writeFileSync(s, Buffer.from(T.buffer)); console.log(I.length / 3, '->', R.length / 3, e);
