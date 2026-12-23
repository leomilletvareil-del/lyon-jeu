// Compression ETC1 (lue partout où l'ETC2 l'est : iPhone, iPad, Android) : 8 fois moins de mémoire vidéo que du RGBA. Pendant du BC1 pour les appareils sans S3TC.
//   genre(gl)            -> 's3tc' | 'etc' | null : ce que cet appareil sait lire (couleurs sRGB comprises)
//   etc1(d, w, h)        -> Uint8Array : octets RGBA -> blocs, à envoyer tels quels par compressedTexSubImage3D(…, FORMAT_SRGB, …) ou dans un THREE.CompressedArrayTexture de format THREE.RGB_ETC2_Format
// Pur calcul : utilisable dans un ouvrier et sous Node. Moins de 200 ms pour une page de 1024 x 1024 et ses réductions sur un téléphone récent.
export const FORMAT_SRGB = 0x9275, FORMAT = 0x9274;               // COMPRESSED_SRGB8_ETC2, COMPRESSED_RGB8_ETC2 (extension WEBGL_compressed_texture_etc)
export function genre(gl) { if (gl.getExtension('WEBGL_compressed_texture_s3tc') && gl.getExtension('WEBGL_compressed_texture_s3tc_srgb')) return 's3tc'; return gl.getExtension('WEBGL_compressed_texture_etc') ? 'etc' : null; }
const TA = [2, 5, 9, 13, 18, 24, 33, 47], TB = [8, 17, 29, 42, 60, 80, 106, 183], P = new Int32Array(48), L = new Float64Array(16), Q = new Int32Array(24);
// rangs (x * 4 + y) des huit pixels de chaque moitié : flip 0 = gauche, droite ; flip 1 = haut, bas
const MOITIE = [[[0, 1, 2, 3, 4, 5, 6, 7], [8, 9, 10, 11, 12, 13, 14, 15]], [[0, 1, 4, 5, 8, 9, 12, 13], [2, 3, 6, 7, 10, 11, 14, 15]]].map((f) => f.map((m) => Uint8Array.from(m)));
let msb = 0, lsb = 0, erreur = 0;
/** meilleure table pour une moitié, autour de la couleur (r, g, b) ; range les choix dans msb et lsb */
function moitie(I, r, g, b) {
  let haut = 0; const s = r + g + b; for (let i = 0; i < 8; i++) { const p = I[i] * 3, l = (P[p] + P[p + 1] + P[p + 2] - s) / 3; L[i] = l; const a = l < 0 ? -l : l; if (a > haut) haut = a; }
  let k0 = 0; while (k0 < 7 && TB[k0] < haut * 0.72) k0++; let mieux = 1e12, t = k0; for (let k = k0 > 0 ? k0 - 1 : 0; k <= k0 + 1 && k < 8; k++) { const a = TA[k], c = TB[k]; let e = 0; for (let i = 0; i < 8; i++) { const v = L[i] < 0 ? -L[i] : L[i], u = v < (a + c) / 2 ? v - a : v - c; e += u * u; } if (e < mieux) { mieux = e; t = k; } }
  const m = (TA[t] + TB[t]) / 2; for (let i = 0; i < 8; i++) { const l = L[i], q = 1 << I[i]; if (l < 0) msb |= q; if ((l < 0 ? -l : l) >= m) lsb |= q; } erreur += mieux; return t;
}
/** couleur de base sur 5 bits par canal : parmi les arrondis voisins, celui qui garde la teinte (l'écart commun aux trois canaux se rattrape avec les modificateurs, l'écart de teinte jamais) */
const PLAT = Float64Array.from({ length: 41 }, (_, i) => Math.min(...[...TA, ...TB].map((m) => (Math.abs(i - 20) - m) ** 2))), CH = new Int32Array(3);
function base5(r, g, b, uni) {
  let e0 = 1e12; const w = uni ? 1 : 0.12; for (let s = -9; s <= 9; s++) { const R = m5(r + s), G = m5(g + s), B = m5(b + s), x = ((R << 3) | (R >> 2)) - r, y = ((G << 3) | (G >> 2)) - g, z = ((B << 3) | (B >> 2)) - b, c = (x + y + z) / 3, e = (x - c) * (x - c) + (y - c) * (y - c) * 1.6 + (z - c) * (z - c) * 0.7 + 3 * w * PLAT[c < -20 ? 0 : c > 20 ? 40 : Math.round(c) + 20]; if (e < e0) { e0 = e; CH[0] = R; CH[1] = G; CH[2] = B; } }
}
const m5 = (v) => (v < 0 ? 0 : v > 255 ? 31 : (v * 31 / 255 + 0.5) | 0), m4 = (v) => (v < 0 ? 0 : v > 255 ? 15 : Math.round(v * 15 / 255));
export function etc1(d, w, h) {
  const bw = Math.max(1, (w + 3) >> 2), bh = Math.max(1, (h + 3) >> 2), O = new Uint8Array(bw * bh * 8); let o = 0;
  for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++, o += 8) {
    let n = 0; for (let x = 0; x < 4; x++) { const X = Math.min(bx * 4 + x, w - 1); for (let y = 0; y < 4; y++, n += 3) { const s = (Math.min(by * 4 + y, h - 1) * w + X) * 4; P[n] = d[s]; P[n + 1] = d[s + 1]; P[n + 2] = d[s + 2]; } }
    // moyennes des quarts, puis des moitiés dans les deux sens ; on coupe dans le sens où les moitiés diffèrent le plus
    Q.fill(0); for (let i = 0; i < 16; i++) { const q = ((i >> 3) * 2 + ((i >> 1) & 1)) * 3; Q[q] += P[i * 3]; Q[q + 1] += P[i * 3 + 1]; Q[q + 2] += P[i * 3 + 2]; }
    let dg = 0, dh = 0; for (let c = 0; c < 3; c++) { const a = Q[c] + Q[3 + c] - Q[6 + c] - Q[9 + c], b = Q[c] + Q[6 + c] - Q[3 + c] - Q[9 + c]; dg += a * a; dh += b * b; }
    const flip = dh > dg ? 1 : 0, u = flip ? 6 : 3, v = flip ? 3 : 6, r1 = (Q[0] + Q[u]) / 8, g1 = (Q[1] + Q[u + 1]) / 8, b1 = (Q[2] + Q[u + 2]) / 8, r2 = (Q[v] + Q[9]) / 8, g2 = (Q[v + 1] + Q[10]) / 8, b2 = (Q[v + 2] + Q[11]) / 8;
    let bas = 765, haut = 0; for (let i = 0; i < 48; i += 3) { const l = P[i] + P[i + 1] + P[i + 2]; if (l < bas) bas = l; if (l > haut) haut = l; } const uni = haut - bas < 36; base5(r1, g1, b1, uni); const R = CH[0], G = CH[1], B = CH[2]; base5(r2, g2, b2, uni); const dr = CH[0] - R, dgr = CH[1] - G, db = CH[2] - B; msb = lsb = 0; let t1, t2;
    if (dr >= -4 && dr < 4 && dgr >= -4 && dgr < 4 && db >= -4 && db < 4) {
      const R2 = R + dr, G2 = G + dgr, B2 = B + db; t1 = moitie(MOITIE[flip][0], (R << 3) | (R >> 2), (G << 3) | (G >> 2), (B << 3) | (B >> 2)); t2 = moitie(MOITIE[flip][1], (R2 << 3) | (R2 >> 2), (G2 << 3) | (G2 >> 2), (B2 << 3) | (B2 >> 2));
      O[o] = (R << 3) | (dr & 7); O[o + 1] = (G << 3) | (dgr & 7); O[o + 2] = (B << 3) | (db & 7); O[o + 3] = (t1 << 5) | (t2 << 2) | 2 | flip;
    } else {
      const a = m4(r1), b = m4(g1), c = m4(b1), e = m4(r2), f = m4(g2), g = m4(b2); t1 = moitie(MOITIE[flip][0], a * 17, b * 17, c * 17); t2 = moitie(MOITIE[flip][1], e * 17, f * 17, g * 17); O[o] = (a << 4) | e; O[o + 1] = (b << 4) | f; O[o + 2] = (c << 4) | g; O[o + 3] = (t1 << 5) | (t2 << 2) | flip;
    }
    O[o + 4] = msb >> 8; O[o + 5] = msb & 255; O[o + 6] = lsb >> 8; O[o + 7] = lsb & 255;
  } return O;
}
/** l'inverse, pour les essais et pour un appareil sans aucune compression */
export function lisEtc1(O, w, h) {
  const d = new Uint8Array(w * h * 4), bw = Math.max(1, (w + 3) >> 2); for (let o = 0, k = 0; o < O.length; o += 8, k++) {
    const bx = k % bw, by = (k / bw) | 0, f = O[o + 3], diff = f & 2, flip = f & 1, C = [0, 0, 0, 0, 0, 0]; for (let c = 0; c < 3; c++) { const v = O[o + c]; if (diff) { const a = v >> 3, q = v & 7, b = a + (q > 3 ? q - 8 : q); C[c] = (a << 3) | (a >> 2); C[3 + c] = (b << 3) | (b >> 2); } else { C[c] = (v >> 4) * 17; C[3 + c] = (v & 15) * 17; } }
    const M = (O[o + 4] << 8) | O[o + 5], N = (O[o + 6] << 8) | O[o + 7]; for (let i = 0; i < 16; i++) { const x = i >> 2, y = i & 3, X = bx * 4 + x, Y = by * 4 + y; if (X >= w || Y >= h) continue; const m = flip ? y >> 1 : x >> 1, t = (f >> (m ? 2 : 5)) & 7, q = (N >> i) & 1 ? TB[t] : TA[t], s = (M >> i) & 1 ? -q : q, p = (Y * w + X) * 4; for (let c = 0; c < 3; c++) { const v = C[m * 3 + c] + s; d[p + c] = v < 0 ? 0 : v > 255 ? 255 : v; } d[p + 3] = 255; }
  } return d;
}
