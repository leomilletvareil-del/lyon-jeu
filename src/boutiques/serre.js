// Images des boutiques compressées dans l'ouvrier, réductions comprises : huit fois moins de mémoire de la carte qu'en clair pour les couleurs (BC1, ou ETC1 sur téléphone), quatre fois avec une transparence (BC3).
import { bc1 } from '../facades/bc1.js';
import { etc1 } from '../coeur/etc.js';
/** moitié d'une image RVBA, transparence comprise */
export function moitie(d, w, h) { const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), o = new Uint8Array(W * H * 4); for (let y = 0; y < H; y++) { const a = Math.min(h - 1, 2 * y) * w, b = Math.min(h - 1, 2 * y + 1) * w; for (let x = 0; x < W; x++) { const u = Math.min(w - 1, 2 * x), v = Math.min(w - 1, 2 * x + 1), i = (y * W + x) * 4; for (let c = 0; c < 4; c++) o[i + c] = (d[(a + u) * 4 + c] + d[(a + v) * 4 + c] + d[(b + u) * 4 + c] + d[(b + v) * 4 + c] + 2) >> 2; } } return o; }
/** BC3 : couleur en BC1, transparence sur huit paliers par bloc de 4 x 4 */
export function bc3(d, w, h) {
  const C = bc1(d, w, h), bw = (w + 3) >> 2, bh = (h + 3) >> 2, out = new Uint8Array(bw * bh * 16), A = new Uint8Array(16); let o = 0;
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++, o += 16) {
    let a0 = 0, a1 = 255; for (let y = 0, k = 0; y < 4; y++) for (let x = 0; x < 4; x++, k++) { const v = (A[k] = d[(Math.min(h - 1, by * 4 + y) * w + Math.min(w - 1, bx * 4 + x)) * 4 + 3]); if (v > a0) a0 = v; if (v < a1) a1 = v; }
    out[o] = a0; out[o + 1] = a1; if (a0 > a1) { const q = 7 / (a0 - a1); let b = 0, n = 0, p = o + 2; for (let k = 0; k < 16; k++) { const t = ((a0 - A[k]) * q + .5) | 0; b |= (t === 0 ? 0 : t === 7 ? 1 : t + 1) << n; n += 3; while (n >= 8) { out[p++] = b & 255; b >>= 8; n -= 8; } } }
    out.set(C.subarray(o >> 1, (o >> 1) + 8), o + 8);
  }
  return out;
}
const SERRE = { bc1: [bc1, 8], etc1: [etc1, 8], bc3: [bc3, 16] };
/** n images l x h à la suite (RVBA) -> niveaux [{ data, width, height }], toutes les couches dans chaque niveau, au format d'une CompressedArrayTexture */
export function niveaux(out, n, l, h, format) {
  const [f, pas] = SERRE[format], N = []; for (let w = l, q = h; ; w = Math.max(1, w >> 1), q = Math.max(1, q >> 1)) { N.push({ data: new Uint8Array(((w + 3) >> 2) * ((q + 3) >> 2) * pas * n), width: w, height: q }); if (Math.min(w, q) <= 4) break; }
  for (let k = 0; k < n; k++) { let d = out.subarray(k * l * h * 4, (k + 1) * l * h * 4), w = l, q = h; N.forEach((m, i) => { if (i) { d = moitie(d, w, q); w = m.width; q = m.height; } m.data.set(f(d, w, q), (m.data.length / n) * k); }); } return N;
}
