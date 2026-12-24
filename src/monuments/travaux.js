// Travaux des monuments hors du fil principal : les mêmes dans l'ouvrier et, s'il manque, sur la page.
//   modele  { buf }                    -> { mailles }                        (niveaux lointain et moyen)
//   image   { buf, options }           -> { image: { cote, L } }             (petites images, tous leurs niveaux)
//   pres    { buf, options, cle }      -> { mailles, image: { cote, depart, L } } ; l'image reste ouverte sous `cle` pour ses grands niveaux
//   net     { buf, options, cle }      -> pareil pour une image seule (téléphone)
//   bande   { cle, k, y, h }           -> { a }                              (lignes y à y + h du niveau k)
//   ferme   { cle }
//   volume  { cle, buf }               -> volume de collisions monté (arbre et rebords compris), à poser par Volumes.pose
import { litGLB, litImage, ouvreImage, bande } from './lecture.js';
import { Volume } from './collisions.js';
const ouvertes = new Map(), tampons = (mailles, L) => { const tr = L.map((a) => a.buffer); for (const q of mailles) { for (const k in q.attributs) tr.push(q.attributs[k].t.buffer); tr.push(q.indices.buffer); } return [...new Set(tr)]; };
const garde = async (blob, d) => { const o = await ouvreImage(blob, d.options); if (o.depart) ouvertes.set(d.cle, o); return { cote: o.cote, depart: o.depart, L: o.L }; };
/** maille trop lourde pour partir d'un coup à la carte graphique (4 Mo par image au plus) : coupée en morceaux de 40 000 triangles, chacun avec ses seuls sommets */
const coupe = (q, max = 120000) => {
  if (q.indices.length <= max * 1.15) return [q]; const O = [], nv = q.attributs.position.nombre;
  for (let d = 0; d < q.indices.length; d += max) {
    const I = q.indices.subarray(d, d + max), R = new Int32Array(nv).fill(-1), L = [], J = new Uint32Array(I.length); for (let i = 0; i < I.length; i++) { let v = R[I[i]]; if (v < 0) { v = R[I[i]] = L.length; L.push(I[i]); } J[i] = v; }
    const at = {}; for (const k in q.attributs) { const a = q.attributs[k], t = new a.t.constructor(L.length * a.pas); for (let i = 0; i < L.length; i++) for (let e = 0; e < a.pas; e++) t[i * a.pas + e] = a.t[L[i] * a.pas + e]; at[k] = { ...a, t, nombre: L.length }; }
    O.push({ ...q, attributs: at, indices: L.length < 65536 ? new Uint16Array(J) : J });
  } return O;
};
const T = {
  async modele(d) { const m = await litGLB(d.buf); return [{ mailles: m.mailles }, tampons(m.mailles, [])]; },
  async image(d) { const im = await litImage(new Blob([d.buf], { type: 'image/webp' }), d.options); return [{ image: im }, tampons([], im.L)]; },
  async pres(d) { const m = await litGLB(d.buf), im = m.image ? await garde(m.image, d) : null; m.mailles = m.mailles.flatMap((q) => coupe(q)); return [{ mailles: m.mailles, image: im }, tampons(m.mailles, im ? im.L : [])]; },
  async net(d) { const im = await garde(new Blob([d.buf], { type: 'image/webp' }), d); return [{ mailles: [], image: im }, tampons([], im.L)]; },
  async bande(d) { const o = ouvertes.get(d.cle); if (!o) throw new Error('image refermée'); const a = bande(o, d.k, d.y, d.h); return [{ a }, [a.buffer]]; },
  async volume(d) { const v = new Volume(d.cle, d.buf), o = { cle: v.cle, n: v.n, I: v.I.slice(), M: v.M.slice(), P: v.P, N: v.N, T: v.T, B: v.B, D: v.D, min: v.min, max: v.max, R: v.aretes() }; return [o, [o.I, o.M, o.P, o.N, o.T, o.B, o.D].map((a) => a.buffer)]; },
  async ferme(d) { ouvertes.get(d.cle)?.im?.close(); ouvertes.delete(d.cle); return [{}, []]; },
};
export const travail = (d) => T[d.t](d);
