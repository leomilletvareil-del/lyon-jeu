// Compression BC1 (S3TC) dans l'ouvrier : 8 fois moins de mémoire vidéo que du RGBA. Une page de 2048 x 2048 et ses réductions : ≈ 2,7 Mo.
/** Réductions successives. Les pixels noirs (vides de l'atlas) ne comptent pas dans les moyennes : pas de liseré noir au loin. */
export function reductions(d, w, h, n) {
  const L = [{ d, w, h }];
  let p = new Uint8Array(w * h); for (let i = 0, k = 0; i < p.length; i++, k += 4) p[i] = d[k] + d[k + 1] + d[k + 2] > 14 ? 255 : 1;
  while (L.length < n && w > 4 && h > 4) {
    const W = w >> 1, H = h >> 1, o = new Uint8ClampedArray(W * H * 4), q = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const a = 2 * y * w + 2 * x, b = a + w, wa = p[a], wb = p[a + 1], wc = p[b], wd = p[b + 1], s = wa + wb + wc + wd, i = y * W + x, k = i * 4;
      for (let c = 0; c < 3; c++) o[k + c] = (d[a * 4 + c] * wa + d[a * 4 + 4 + c] * wb + d[b * 4 + c] * wc + d[b * 4 + 4 + c] * wd) / s;
      o[k + 3] = 255; q[i] = Math.max(1, s >> 2);
    }
    d = o; p = q; w = W; h = H; L.push({ d, w, h });
  }
  return L;
}
const p565 = (r, g, b) => ((r * 31 + 127) / 255 | 0) << 11 | ((g * 63 + 127) / 255 | 0) << 5 | ((b * 31 + 127) / 255 | 0);
export function bc1(d, w, h) {
  const bw = (w + 3) >> 2, bh = (h + 3) >> 2, out = new Uint8Array(bw * bh * 8), S = new Uint8Array(48);
  let o = 0;
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++, o += 8) {
    let r0 = 255, g0 = 255, b0 = 255, r1 = 0, g1 = 0, b1 = 0, k = 0, mr = 0, mg = 0, mb = 0;
    for (let y = 0; y < 4; y++) { let i = (Math.min(h - 1, by * 4 + y) * w + bx * 4) * 4; for (let x = 0; x < 4; x++, i += 4, k += 3) {
      const r = S[k] = d[i], g = S[k + 1] = d[i + 1], b = S[k + 2] = d[i + 2]; mr += r; mg += g; mb += b;
      if (r < r0) r0 = r; if (r > r1) r1 = r; if (g < g0) g0 = g; if (g > g1) g1 = g; if (b < b0) b0 = b; if (b > b1) b1 = b; } }
    mr >>= 4; mg >>= 4; mb >>= 4;
    let crg = 0, cbg = 0; for (k = 0; k < 48; k += 3) { const g = S[k + 1] - mg; crg += (S[k] - mr) * g; cbg += (S[k + 2] - mb) * g; }
    const er = (r1 - r0) >> 4, eg = (g1 - g0) >> 4, eb = (b1 - b0) >> 4; r0 += er; r1 -= er; g0 += eg; g1 -= eg; b0 += eb; b1 -= eb;   // resserre un peu : moins d'erreur
    if (crg < 0) { const t = r0; r0 = r1; r1 = t; } if (cbg < 0) { const t = b0; b0 = b1; b1 = t; }
    let c1 = p565(r1, g1, b1), c0 = p565(r0, g0, b0);
    if (c1 === c0) { out[o] = c1 & 255; out[o + 1] = c1 >> 8; out[o + 2] = c0 & 255; out[o + 3] = c0 >> 8; continue; }
    if (c1 < c0) { let t = c0; c0 = c1; c1 = t; t = r0; r0 = r1; r1 = t; t = g0; g0 = g1; g1 = t; t = b0; b0 = b1; b1 = t; }
    const vr = r1 - r0, vg = g1 - g0, vb = b1 - b0, n = 3 / Math.max(1, vr * vr + vg * vg + vb * vb); let bits = 0;
    for (let j = 15; j >= 0; j--) { const q = j * 3; let t = ((S[q] - r0) * vr + (S[q + 1] - g0) * vg + (S[q + 2] - b0) * vb) * n + .5 | 0; t = t < 0 ? 0 : t > 3 ? 3 : t; bits = bits << 2 | (t === 3 ? 0 : t === 0 ? 1 : t === 2 ? 2 : 3); }
    out[o] = c1 & 255; out[o + 1] = c1 >> 8; out[o + 2] = c0 & 255; out[o + 3] = c0 >> 8; out[o + 4] = bits & 255; out[o + 5] = bits >> 8 & 255; out[o + 6] = bits >> 16 & 255; out[o + 7] = bits >>> 24;
  }
  return out;
}
