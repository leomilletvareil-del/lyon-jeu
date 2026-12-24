// Lecture des modèles de monuments (.glb meshopt) sans passer par GLTFLoader : marche dans un ouvrier comme sur la page.
//   litGLB(tampon) -> { mailles: [{ nom, attributs: { position: { t, n, norme } … }, indices, bornes, matrice: [sx, tx, ty, tz] }], image: Blob | null }
//   litImage : image -> niveaux compressés prêts pour la carte graphique ; ouvreImage + bande : petits niveaux tout de suite, grands niveaux ensuite, bande par bande
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { etc1 } from '../coeur/etc.js';
const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, COMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const NOMS = { POSITION: 'position', NORMAL: 'normal', TEXCOORD_0: 'uv', COLOR_0: 'color', _INFO: '_info' };

export async function litGLB(buf, imageSeule = false) {
  await MeshoptDecoder.ready; const dv = new DataView(buf), n = dv.getUint32(12, true), j = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 20, n))), base = 20 + n + 8, vues = new Map();
  const vue = (i) => {
    let v = vues.get(i); if (v) return v; const b = j.bufferViews[i], x = b.extensions?.EXT_meshopt_compression;
    if (x) { const o = new Uint8Array(x.count * x.byteStride); MeshoptDecoder.decodeGltfBuffer(o, x.count, x.byteStride, new Uint8Array(buf, base + (x.byteOffset || 0), x.byteLength), x.mode, x.filter); v = { d: o, pas: x.byteStride }; }
    else v = { d: new Uint8Array(buf, base + (b.byteOffset || 0), b.byteLength), pas: b.byteStride || 0 };
    vues.set(i, v); return v;
  };
  const acces = (i) => { // valeurs recopiées bout à bout, 4 octets d'alignement gardés (la carte graphique préfère)
    const a = j.accessors[i], T = TYPES[a.componentType], c = COMP[a.type], v = vue(a.bufferView), o = a.byteOffset || 0, l = T.BYTES_PER_ELEMENT * c, pas = v.pas || l, w = a.type === 'SCALAR' ? c : Math.ceil(l / 4) * 4 / T.BYTES_PER_ELEMENT, r = new T(a.count * w);
    const s = new T(v.d.buffer, v.d.byteOffset, Math.floor(v.d.byteLength / T.BYTES_PER_ELEMENT)), p = pas / T.BYTES_PER_ELEMENT, q = o / T.BYTES_PER_ELEMENT; for (let k = 0; k < a.count; k++) for (let e = 0; e < c; e++) r[k * w + e] = s[q + k * p + e];
    return { t: r, n: c, pas: w, nombre: a.count, norme: !!a.normalized };
  };
  const mailles = imageSeule ? [] : j.nodes.filter((d) => d.mesh !== undefined).map((d) => { const m = j.meshes[d.mesh], p = m.primitives[0], at = {}; for (const k in p.attributes) if (NOMS[k]) at[NOMS[k]] = acces(p.attributes[k]); const s = d.scale || [1, 1, 1], t = d.translation || [0, 0, 0]; return { nom: d.name || m.name, attributs: at, indices: acces(p.indices).t, bornes: bornes(at.position), matrice: [...s, ...t] }; });
  let image = null; if (j.images?.length) { const b = j.bufferViews[j.images[0].bufferView]; image = new Blob([new Uint8Array(buf, base + (b.byteOffset || 0), b.byteLength)], { type: j.images[0].mimeType }); }
  return { mailles, image };
}

/** boîte des positions, dans l'unité lue par la carte graphique ; calculée ici pour ne pas arrêter le jeu */
function bornes(a) {
  const e = a.norme ? { Int8Array: 127, Uint8Array: 255, Int16Array: 32767, Uint16Array: 65535 }[a.t.constructor.name] || 1 : 1, b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; const { t, pas, nombre } = a;
  for (let i = 0; i < nombre; i++) for (let k = 0; k < 3; k++) { const v = t[i * pas + k]; if (v < b[k]) b[k] = v; if (v > b[k + 3]) b[k + 3] = v; } return b.map((v) => (e === 1 ? v : Math.max(-1, v / e)));
}

const code = (d, w, h, bc) => (bc === 'etc' ? etc1(d, w, h) : bc ? bc1(d, w, h) : new Uint8Array(d.buffer.slice(0)));
/** image (Blob) -> { im, cote, depart, L } : niveaux à partir de `depart` (côté de 1 024 au plus, prêts en une fraction de seconde) ; l'image reste ouverte pour les grands niveaux, à demander par bande() puis à fermer */
export async function ouvreImage(blob, { max = 4096, bc = true, petit = 1024 } = {}) {
  const im = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), cote = Math.min(im.width, max), o = { im, cote, bc, depart: 0, L: [] }; let w = cote; while (w > petit) { w >>= 1; o.depart++; }
  const c = new OffscreenCanvas(w, w), g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, w, w); let d = g.getImageData(0, 0, w, w).data;
  for (;;) { o.L.push(code(d, w, w, bc)); if (w <= 4) break; d = moitie(d, w); w >>= 1; } if (!o.depart) { im.close(); o.im = null; } return o;
}
/** lignes y à y + h du niveau k d'une image ouverte, compressées */
export function bande(o, k, y, h) {
  const w = o.cote >> k, e = o.im.width / w; if (!o.toile || o.toile.width !== w || o.toile.height !== h) { o.toile = new OffscreenCanvas(w, h); o.g = o.toile.getContext('2d', { willReadFrequently: true }); o.g.imageSmoothingQuality = 'high'; }
  o.g.drawImage(o.im, 0, y * e, o.im.width, h * e, 0, 0, w, h); return code(o.g.getImageData(0, 0, w, h).data, w, h, o.bc);
}

/** image (Blob) -> { cote, L: [niveaux] } ; bc = 's3tc' (ou vrai) : BC1, 'etc' : ETC1, sinon RGBA. cote : réduit l'image si elle est plus grande */
export async function litImage(blob, { max = 4096, bc = true, niveaux = 0 } = {}) {
  const im = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), N = Math.min(im.width, max), c = new OffscreenCanvas(N, N), g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, N, N); im.close(); let d = g.getImageData(0, 0, N, N).data, w = N; const L = [], fin = niveaux || Math.log2(N) - 1;
  for (let k = 0; k < fin; k++) { L.push(bc === 'etc' ? etc1(d, w, w) : bc ? bc1(d, w, w) : new Uint8Array(d.buffer.slice(0))); if (w <= 4) break; d = moitie(d, w); w >>= 1; }
  return { cote: N, L };
}
function moitie(d, w) { const W = w >> 1, o = new Uint8ClampedArray(W * W * 4); for (let y = 0, k = 0; y < W; y++) for (let x = 0; x < W; x++, k += 4) { const a = (2 * y * w + 2 * x) * 4, b = a + w * 4; o[k] = (d[a] + d[a + 4] + d[b] + d[b + 4] + 2) >> 2; o[k + 1] = (d[a + 1] + d[a + 5] + d[b + 1] + d[b + 5] + 2) >> 2; o[k + 2] = (d[a + 2] + d[a + 6] + d[b + 2] + d[b + 6] + 2) >> 2; o[k + 3] = 255; } return o; }
/** BC1 par axe principal : une droite de couleurs par bloc de 4 x 4, affinée une fois par moindres carrés */
function bc1(d, w, h) {
  const bw = w >> 2, bh = h >> 2, out = new Uint8Array(bw * bh * 8), R = new Float32Array(16), G = new Float32Array(16), B = new Float32Array(16), I = new Uint8Array(16); let o = 0;
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++, o += 8) {
    let mr = 0, mg = 0, mb = 0; for (let y = 0, k = 0; y < 4; y++) { let i = ((by * 4 + y) * w + bx * 4) * 4; for (let x = 0; x < 4; x++, i += 4, k++) { mr += R[k] = d[i]; mg += G[k] = d[i + 1]; mb += B[k] = d[i + 2]; } } mr /= 16; mg /= 16; mb /= 16;
    let rr = 0, rg = 0, rb = 0, gg = 0, gb = 0, bb = 0; for (let k = 0; k < 16; k++) { const r = R[k] - mr, g = G[k] - mg, b = B[k] - mb; rr += r * r; rg += r * g; rb += r * b; gg += g * g; gb += g * b; bb += b * b; }
    let vr = 1, vg = 1, vb = 1; for (let n = 0; n < 3; n++) { const a = rr * vr + rg * vg + rb * vb, b = rg * vr + gg * vg + gb * vb, c = rb * vr + gb * vg + bb * vb, l = Math.max(Math.abs(a), Math.abs(b), Math.abs(c)) || 1; vr = a / l; vg = b / l; vb = c / l; }
    const q = vr * vr + vg * vg + vb * vb || 1; let t0 = 1e9, t1 = -1e9; for (let k = 0; k < 16; k++) { const t = ((R[k] - mr) * vr + (G[k] - mg) * vg + (B[k] - mb) * vb) / q; if (t < t0) t0 = t; if (t > t1) t1 = t; } const e = (t1 - t0) / 16; t0 += e; t1 -= e;
    let ar = mr + vr * t1, ag = mg + vg * t1, ab = mb + vb * t1, cr = mr + vr * t0, cg = mg + vg * t0, cb = mb + vb * t0, c0 = 0, c1 = 0;
    for (let tour = 0; tour < 2; tour++) {
      c0 = c565(ar, ag, ab); c1 = c565(cr, cg, cb); const r0 = (c0 >> 11) * 8.2258, g0 = ((c0 >> 5) & 63) * 4.0476, b0 = (c0 & 31) * 8.2258, r1 = (c1 >> 11) * 8.2258, g1 = ((c1 >> 5) & 63) * 4.0476, b1 = (c1 & 31) * 8.2258, dr = r0 - r1, dg = g0 - g1, db = b0 - b1, m = 3 / (dr * dr + dg * dg + db * db || 1);
      let aa = 0, ab2 = 0, bb2 = 0, x0 = 0, x1 = 0, x2 = 0, y0 = 0, y1 = 0, y2 = 0;
      for (let k = 0; k < 16; k++) { let t = Math.round(((R[k] - r1) * dr + (G[k] - g1) * dg + (B[k] - b1) * db) * m); t = t < 0 ? 0 : t > 3 ? 3 : t; I[k] = t; const a = t / 3, b = 1 - a; aa += a * a; ab2 += a * b; bb2 += b * b; x0 += a * R[k]; x1 += a * G[k]; x2 += a * B[k]; y0 += b * R[k]; y1 += b * G[k]; y2 += b * B[k]; }
      if (tour) break; const D = aa * bb2 - ab2 * ab2; if (Math.abs(D) < 1e-3) break; ar = (bb2 * x0 - ab2 * y0) / D; ag = (bb2 * x1 - ab2 * y1) / D; ab = (bb2 * x2 - ab2 * y2) / D; cr = (aa * y0 - ab2 * x0) / D; cg = (aa * y1 - ab2 * x1) / D; cb = (aa * y2 - ab2 * x2) / D;
    }
    let inv = false; if (c0 < c1) { const t = c0; c0 = c1; c1 = t; inv = true; } out[o] = c0 & 255; out[o + 1] = c0 >> 8; out[o + 2] = c1 & 255; out[o + 3] = c1 >> 8; if (c0 === c1) continue;
    for (let y = 0; y < 4; y++) { let v = 0; for (let x = 3; x >= 0; x--) { let t = I[y * 4 + x]; if (inv) t = 3 - t; v = (v << 2) | (t === 3 ? 0 : t === 0 ? 1 : t === 2 ? 2 : 3); } out[o + 4 + y] = v; }
  }
  return out;
}
const c565 = (r, g, b) => (Math.max(0, Math.min(31, Math.round((r * 31) / 255))) << 11) | (Math.max(0, Math.min(63, Math.round((g * 63) / 255))) << 5) | Math.max(0, Math.min(31, Math.round((b * 31) / 255)));
