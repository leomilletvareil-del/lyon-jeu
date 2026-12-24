// Images d'un vrai intérieur, préparées hors du fil du jeu : décodées, mises à la taille, réduites, compressées. La carte ne reçoit que des octets (une image donnée telle quelle arrête Safari de 40 à 220 ms).
//   { n, url | octets, cote?, retourne?, reduit?, serre? : 'bc1' | 'etc1' } -> { n, l, h, N: [octets de chaque niveau] }
import { moitie, niveaux } from '../boutiques/serre.js';
self.onmessage = async ({ data: d }) => {
  try {
    const b = d.octets ? new Blob([d.octets], { type: 'image/webp' }) : await fetch(d.url).then((r) => { if (!r.ok) throw new Error(d.url + ' : ' + r.status); return r.blob(); }), im = await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), l = d.cote || im.width, h = d.cote || im.height, x = new OffscreenCanvas(l, h).getContext('2d', { willReadFrequently: true });
    x.imageSmoothingQuality = 'high'; if (d.retourne) { x.translate(0, h); x.scale(1, -1); } x.drawImage(im, 0, 0, l, h); im.close(); let o = new Uint8Array(x.getImageData(0, 0, l, h).data.buffer), N = null;
    if (d.serre) { N = niveaux(o, 1, l, h, d.serre).map((q) => q.data); if (!d.reduit) N.length = 1; } else { N = [o]; if (d.reduit) for (let w = l, q = h; Math.min(w, q) > 4;) { o = moitie(o, w, q); w >>= 1; q >>= 1; N.push(o); } }
    self.postMessage({ n: d.n, l, h, N }, N.map((q) => q.buffer));
  } catch (e) { self.postMessage({ n: d.n, erreur: String(e?.message || e) }); }
};
