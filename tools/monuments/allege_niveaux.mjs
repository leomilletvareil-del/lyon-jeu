// Allège un niveau de détail en gardant ses attributs : node allege_niveaux.mjs entrée sortie triangles [erreur [erreur du niveau]]   (erreur en mètres : on s'arrête là, même s'il reste plus de triangles que demandé)
// Format brut : u32 longueur de l'en-tête | en-tête JSON { nom: [type, composantes, nombre] … } | tableaux à la suite
import { MeshoptSimplifier } from 'meshoptimizer'; import { readFileSync, writeFileSync } from 'node:fs'; await MeshoptSimplifier.ready;
const [, , e, s, max, err, niv] = process.argv, T = { f4: Float32Array, u1: Uint8Array, u4: Uint32Array }, b = readFileSync(e), n = b.readUInt32LE(0), H = JSON.parse(b.subarray(4, 4 + n).toString()), A = {}; let o = 4 + n;
for (const [k, [t, c, m]] of Object.entries(H)) { const l = T[t].BYTES_PER_ELEMENT * c * m; A[k] = new T[t](b.buffer.slice(b.byteOffset + o, b.byteOffset + o + l)); o += l; }
const I = A.idx, P = A.POSITION, nv = P.length / 3; let R = I;
if (+err) {
  const at = new Float32Array(nv * 5); for (let i = 0; i < nv; i++) { for (let j = 0; j < 3; j++) at[i * 5 + j] = A.NORMAL[i * 3 + j]; at[i * 5 + 3] = A.TEXCOORD_0[i * 2]; at[i * 5 + 4] = A.TEXCOORD_0[i * 2 + 1]; }
  R = MeshoptSimplifier.simplifyWithAttributes(I, P, 3, at, 5, [.03, .03, .03, 90, 90], null, +max * 3, +err, ['ErrorAbsolute'])[0];
}
if (niv) { // vues moyenne et lointaine : erreur visible à leur distance (mètres), photo respectée ; on ne desserre que si le compte dépasse nettement le but. Jamais de simplification aveugle (elle étirait les photos en stries)
  const at = new Float32Array(nv * 5); for (let i = 0; i < nv; i++) { for (let j = 0; j < 3; j++) at[i * 5 + j] = A.NORMAL[i * 3 + j]; at[i * 5 + 3] = A.TEXCOORD_0[i * 2]; at[i * 5 + 4] = A.TEXCOORD_0[i * 2 + 1]; }
  const uv = +niv < 0.3 ? 60 : 30, lim = +niv < 0.3 ? 0.4 : 2.6; let e = +niv; for (;;) { R = MeshoptSimplifier.simplifyWithAttributes(I, P, 3, at, 5, [e * 0.3, e * 0.3, e * 0.3, uv, uv], null, 0, e, ['ErrorAbsolute', 'Prune'])[0]; if (R.length / 3 <= +max * 1.15 || e * 1.4 > lim) break; e *= 1.4; }
  if (+niv >= 0.3 && R.length / 3 > +max * 1.5) { // maquettes toutes en coutures (ponts de chemin de fer, viaducs) : au loin, les coutures de la photo peuvent se refermer
    let m = R; for (e = +niv; e <= 3.2; e *= 1.4) { m = MeshoptSimplifier.simplifyWithAttributes(I, P, 3, at, 5, [e * 0.2, e * 0.2, e * 0.2, 8, 8], null, +max * 3, e, ['ErrorAbsolute', 'Prune', 'Permissive'])[0]; if (m.length / 3 <= +max * 1.3) break; }
    if (m.length && m.length < R.length) R = m;
    if (process.env.SLOPPY && R.length / 3 > +max * 1.7) { const r = MeshoptSimplifier.simplifySloppy(R, P, 3, null, Math.round(+max * 1.3) * 3, 1)[0]; if (r.length > 300) R = r; } // dernier recours, pour les ponts au loin seulement : regroupement par cases (il étire les photos)
  }
}
const re = new Map(), N = new Uint32Array(R.length); let k = 0; for (let i = 0; i < R.length; i++) { let v = re.get(R[i]); if (v === undefined) re.set(R[i], (v = k++)); N[i] = v; }
const out = {}, bufs = []; for (const [nom, [t, c]] of Object.entries(H)) { if (nom === 'idx') { out.idx = ['u4', 1, N.length]; bufs.push(Buffer.from(N.buffer)); continue; } const src = A[nom], B = new T[t](k * c); for (const [a, v] of re) for (let j = 0; j < c; j++) B[v * c + j] = src[a * c + j]; out[nom] = [t, c, k]; bufs.push(Buffer.from(B.buffer)); }
const h = Buffer.from(JSON.stringify(out)), l = Buffer.alloc(4); l.writeUInt32LE(h.length); writeFileSync(s, Buffer.concat([l, h, ...bufs])); console.log(I.length / 3, '->', R.length / 3);
