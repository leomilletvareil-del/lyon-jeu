// Allège les niveaux « loin » (|l) à 1 500 triangles au plus et les niveaux « moyen » (|m) à 10 000.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(process.argv[2]); let av = 0, ap = 0;
for (const n of doc.getRoot().listNodes()) {
  const [cle, niv] = n.getName().split('|'), max = niv === 'l' ? 1500 : 10000;
  for (const p of n.getMesh().listPrimitives()) {
    const idx = p.getIndices(), a = new Uint32Array(idx.getArray()), pos = p.getAttribute('POSITION'), P = new Float32Array(pos.getCount() * 3), t = [0, 0, 0];
    av += a.length / 3;
    for (let i = 0; i < pos.getCount(); i++) { pos.getElement(i, t); P.set(t, i * 3); }
    let r = a;
    if (a.length / 3 > max) {
      const N = p.getAttribute('NORMAL'), U = p.getAttribute('TEXCOORD_0'), at = new Float32Array(pos.getCount() * 5);
      for (let i = 0; i < pos.getCount(); i++) { N.getElement(i, t); at.set(t, i * 5); U.getElement(i, t); at[i * 5 + 3] = t[0]; at[i * 5 + 4] = t[1]; }
      r = MeshoptSimplifier.simplifyWithAttributes(a, P, 3, at, 5, [.3, .3, .3, 4, 4], null, max * 3, .05, ['Prune'])[0];
      if (r.length / 3 > max * 1.2) r = MeshoptSimplifier.simplifySloppy(a, P, 3, null, max * 3, .1)[0];
    }
    ap += r.length / 3;
    // resserre les sommets
    const re = new Map(), ni = new Uint32Array(r.length); let k = 0; for (let i = 0; i < r.length; i++) { let v = re.get(r[i]); if (v === undefined) re.set(r[i], v = k++); ni[i] = v; }
    for (const s of p.listSemantics()) { const A = p.getAttribute(s), src = A.getArray(), e = A.getElementSize(), B = new src.constructor(k * e); for (const [o, v] of re) for (let j = 0; j < e; j++) B[v * e + j] = src[o * e + j]; const C = A.clone().setArray(B); p.setAttribute(s, C); }
    p.setIndices(idx.clone().setArray(k < 65535 ? new Uint16Array(ni) : ni));
  }
}
const { prune } = await import('@gltf-transform/functions'); await doc.transform(prune({ keepAttributes: true }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
await io.write(process.argv[3], doc); console.log(`simplifie : ${av} -> ${ap} triangles`);
