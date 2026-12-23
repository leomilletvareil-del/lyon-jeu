// Sort les maillages bruts des avatars (.glb Rocketbox) en fichiers simples lisibles par numpy.
//   node tools/gens/exporte.mjs [id…]   -> /home/claude/raw/eq_gens/brut/<id>.json + .bin
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder } from 'meshoptimizer'; import fs from 'node:fs';
await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const D = '/home/claude/raw/eq_gens/'; fs.mkdirSync(D + 'brut', { recursive: true });
const ids = process.argv.slice(2).length ? process.argv.slice(2) : [...fs.readFileSync(new URL('./choisis.txt', import.meta.url), 'utf8').trim().split('\n').filter((i) => !/agee/.test(i)), 'police-male-06' /* son gilet */];
const MORPHES = /AK_(\d+_)?(MouthSmile(Left|Right)|EyeBlink(Left|Right)|JawOpen|BrowInnerUp|BrowOuterUp(Left|Right)|CheekSquint(Left|Right)|EyeSquint(Left|Right))$/i;
for (const id of ids) {
  const d = await io.read(D + 'avatars/' + id + '.glb'), r = d.getRoot(), skin = r.listSkins()[0], joints = skin.listJoints(), ib = skin.getInverseBindMatrices();
  const rac = joints[0].getParentNode();
  const out = { id, rac: rac.getWorldMatrix(), os: joints.map((j) => ({ n: j.getName(), p: joints.indexOf(j.getParentNode()), t: j.getTranslation(), q: j.getRotation() })), ib: joints.map((_, i) => ib.getElement(i, [])), prims: [] }, bufs = []; let off = 0;
  const met = (nom, arr) => { const b = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); const o = { off, n: arr.length, t: arr.constructor.name }; bufs.push(b); off += b.length; return o; };
  const lit = (a, T) => { const n = a.getElementSize(), c = a.getCount(), x = new T(n * c), e = []; for (let i = 0; i < c; i++) { a.getElement(i, e); for (let k = 0; k < n; k++) x[i * n + k] = e[k]; } return x; };
  for (const n of r.listNodes()) if (n.getMesh()) for (const p of n.getMesh().listPrimitives()) {
    const noms = n.getMesh().getExtras().targetNames || [];
    const o = { mat: p.getMaterial().getName(), noeud: n.getWorldMatrix(), idx: met('i', new Uint32Array(p.getIndices().getArray())), pos: met('p', lit(p.getAttribute('POSITION'), Float32Array)), nor: met('n', lit(p.getAttribute('NORMAL'), Float32Array)), uv: met('u', lit(p.getAttribute('TEXCOORD_0'), Float32Array)), jo: met('j', lit(p.getAttribute('JOINTS_0'), Uint16Array)), we: met('w', lit(p.getAttribute('WEIGHTS_0'), Float32Array)), morphes: {} };
    p.listTargets().forEach((t, i) => { const nm = noms[i] || t.getName(); if (MORPHES.test(nm) && t.getAttribute('POSITION')) o.morphes[nm] = met('m', lit(t.getAttribute('POSITION'), Float32Array)); });
    out.prims.push(o); out.noms ??= noms;
  }
  fs.writeFileSync(D + 'brut/' + id + '.json', JSON.stringify(out)); fs.writeFileSync(D + 'brut/' + id + '.bin', Buffer.concat(bufs));
  if (ids.length < 3) console.log(id, out.noms.filter((n) => /AK/i.test(n)).slice(0, 70).join(' '), out.prims.map((p) => p.mat + ' ' + Object.keys(p.morphes).length));
}
