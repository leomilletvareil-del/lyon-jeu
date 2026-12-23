// Ouvrier des monuments : décode les modèles et compresse leurs images hors du fil principal.
// Demande { n, t: 'modele'|'image', buf|blob, options } -> { n, r } ou { n, erreur }
import { litGLB, litImage } from './lecture.js';
const T = {
  async modele(d) { const m = await litGLB(d.buf), im = m.image ? await litImage(m.image, d.options) : null, tr = im ? im.L.map((a) => a.buffer) : []; for (const q of m.mailles) { for (const k in q.attributs) tr.push(q.attributs[k].t.buffer); tr.push(q.indices.buffer); } return [{ mailles: m.mailles, image: im }, [...new Set(tr)]]; },
  async image(d) { const im = await litImage(new Blob([d.buf], { type: 'image/webp' }), d.options); return [{ image: im }, im.L.map((a) => a.buffer)]; },
};
let file = Promise.resolve();
self.onmessage = (e) => { const d = e.data; file = file.then(async () => { try { const [r, tr] = await T[d.t](d); self.postMessage({ n: d.n, r }, tr); } catch (x) { self.postMessage({ n: d.n, erreur: String(x.stack || x) }); } }); };
