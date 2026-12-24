// Photos des vraies devantures : décodées, ramenées à la taille de leur case, réduites et compressées ici. La carte ne reçoit que des octets : donner l'image telle quelle arrête Safari de 40 à 220 ms à chaque envoi.
import { bc3, moitie } from './serre.js';
const M = 2, pages = new Map();                                    // marge de deux pixels répétés dans chaque case ; pages décodées, la plus ancienne cède sa place
async function page(d) {
  let p = pages.get(d.page); if (p) { pages.delete(d.page); pages.set(d.page, p); return p; } if (!d.octets) return null;
  const im = await createImageBitmap(new Blob([d.octets], { type: 'image/webp' }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); p = new OffscreenCanvas(im.width, im.height).getContext('2d', { willReadFrequently: true }); p.drawImage(im, 0, 0); im.close();
  pages.set(d.page, p); while (pages.size > d.garde) pages.delete(pages.keys().next().value); return p;
}
/** morceau l x h -> case L x H : première ligne en bas (comme une image rendue), bord répété, couleurs pesées par leur opacité */
export function ramene(s, l, h, L, H) {
  const o = new Uint8Array(L * H * 4), A = new Int32Array(L), B = new Int32Array(L), F = new Float32Array(L), borne = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  for (let x = 0; x < L; x++) { const u = borne((x + .5 - M) / (L - 2 * M)) * (l - 1), i = Math.min(l - 1, u | 0); A[x] = i * 4; B[x] = Math.min(l - 1, i + 1) * 4; F[x] = u - i; }
  for (let y = 0, k = 0; y < H; y++) {
    const v = (1 - borne((y + .5 - M) / (H - 2 * M))) * (h - 1), j = Math.min(h - 1, v | 0), g = v - j, P = j * l * 4, Q = Math.min(h - 1, j + 1) * l * 4;
    for (let x = 0; x < L; x++, k += 4) {
      const f = F[x], a = P + A[x], b = P + B[x], c = Q + A[x], d = Q + B[x]; let p = (1 - f) * (1 - g) * s[a + 3], q = f * (1 - g) * s[b + 3], r = (1 - f) * g * s[c + 3], t = f * g * s[d + 3]; const n = p + q + r + t; if (n < .5) continue;
      p /= n; q /= n; r /= n; t /= n; o[k] = p * s[a] + q * s[b] + r * s[c] + t * s[d] + .5; o[k + 1] = p * s[a + 1] + q * s[b + 1] + r * s[c + 1] + t * s[d + 1] + .5; o[k + 2] = p * s[a + 2] + q * s[b + 2] + r * s[c + 2] + t * s[d + 2] + .5; o[k + 3] = n + .5;
    }
  } return o;
}
/** sous les vitrages, tout à fait transparents, la couleur du cadre voisin : sinon du noir déborde dans les réductions et dans les blocs compressés */
export function comble(o, L, H) {
  const copie = (a, b) => { o[a] = o[b]; o[a + 1] = o[b + 1]; o[a + 2] = o[b + 2]; }, rang = (a, b) => { for (let x = 0; x < L; x++) copie((a * L + x) * 4, (b * L + x) * 4); }; let plein = -1;
  for (let y = 0; y < H; y++) {
    const r = y * L; let d = -1; for (let x = 0; x < L; x++) { if (!o[(r + x) * 4 + 3]) continue; if (x - d > 1) { const m = d < 0 ? -1 : (d + x) >> 1; for (let q = d + 1; q < x; q++) copie((r + q) * 4, (r + (q <= m ? d : x)) * 4); } d = x; }
    if (d >= 0) { for (let q = d + 1; q < L; q++) copie((r + q) * 4, (r + d) * 4); if (plein < 0) for (let z = 0; z < y; z++) rang(z, y); plein = y; } else if (plein >= 0) rang(y, plein);
  } return o;
}
/** une case et ses réductions, prêtes à envoyer */
export function cases(s, l, h, L, H, niveaux, serre) { while (l > 1.6 * L && h > 1.6 * H) { s = moitie(s, l, h); l >>= 1; h >>= 1; } let o = comble(ramene(s, l, h, L, H), L, H); const N = []; for (let i = 0, w = L, q = H; i < niveaux; i++) { if (i) { o = moitie(o, w, q); w >>= 1; q >>= 1; } N.push(serre ? bc3(o, w, q) : o); } return N; }
if (typeof self !== 'undefined' && typeof document === 'undefined' && 'postMessage' in self) self.onmessage = async ({ data: d }) => {
  try {
    const p = await page(d); if (!p) { self.postMessage({ n: d.n, manque: true }); return; }
    const r = d.cases.map((c) => { const [x, y, l, h] = c.map((v, i) => Math.max(i > 1 ? 2 : 0, Math.floor(v))); return cases(p.getImageData(x, y, l, h).data, l, h, d.l, d.h, d.niveaux, d.serre); }); self.postMessage({ n: d.n, r }, [...new Set(r.flat().map((q) => q.buffer))]);
  } catch (e) { self.postMessage({ n: d.n, erreur: String(e?.message || e) }); }
};
