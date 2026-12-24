// Compression BC3 (S3TC) : couleur en BC1 + un canal alpha lissé sur huit valeurs ; quatre fois moins de mémoire sur la carte que du RGBA. Pur calcul : ouvrier ou Node.
import { bc1 } from '../facades/bc1.js';
export function bc3(d, w, h) {
  const C = bc1(d, w, h), bw = (w + 3) >> 2, bh = (h + 3) >> 2, o = new Uint8Array(bw * bh * 16), V = new Uint8Array(16); let p = 0, q = 0;
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++, p += 16, q += 8) {
    let a = 255, b = 0; for (let y = 0, k = 0; y < 4; y++) { let i = (Math.min(h - 1, by * 4 + y) * w + bx * 4) * 4 + 3; for (let x = 0; x < 4; x++, i += 4, k++) { const v = (V[k] = d[i]); if (v < a) a = v; if (v > b) b = v; } }
    o[p] = b; o[p + 1] = a; // b > a : huit valeurs, b, a, puis six entre les deux
    if (b > a) { const f = 7 / (b - a); let bas = 0, haut = 0; for (let k = 0; k < 16; k++) { const t = ((V[k] - a) * f + .5) | 0, c = t === 7 ? 0 : t === 0 ? 1 : 8 - t; if (k < 8) bas |= c << (k * 3); else haut |= c << ((k - 8) * 3); }
      o[p + 2] = bas & 255; o[p + 3] = bas >> 8 & 255; o[p + 4] = bas >> 16 & 255; o[p + 5] = haut & 255; o[p + 6] = haut >> 8 & 255; o[p + 7] = haut >> 16 & 255; }
    for (let k = 0; k < 8; k++) o[p + 8 + k] = C[q + k];
  }
  return o;
}
const LIN = Float32Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }), SRGB = Uint8Array.from({ length: 4097 }, (_, i) => { const l = i / 4096; return Math.round(255 * (l <= .0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - .055)); });
/** étages réduits jusqu'à 4 points, couleurs moyennées en lumière (et non en valeurs d'écran, qui assombrissent au loin) */
export function etages(d, n) {
  const L = [{ d, n }]; while (n > 4) { const m = n >> 1, o = new Uint8ClampedArray(m * m * 4); for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { const a = (2 * y * n + 2 * x) * 4, b = a + n * 4, k = (y * m + x) * 4; for (let c = 0; c < 3; c++) o[k + c] = SRGB[((LIN[d[a + c]] + LIN[d[a + 4 + c]] + LIN[d[b + c]] + LIN[d[b + 4 + c]]) * 1024 + .5) | 0]; o[k + 3] = (d[a + 3] + d[a + 7] + d[b + 3] + d[b + 7] + 2) >> 2; } d = o; n = m; L.push({ d, n }); } return L;
}
