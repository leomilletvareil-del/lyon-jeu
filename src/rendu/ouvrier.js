// Ouvrier de l'équipe lumière : photos des matières (couleur et hauteur) -> blocs BC3, une couche à la fois, à la demande.
//   reçoit { paquets: [ArrayBuffer], noms, cote, taille }, puis « suite » après chaque couche reçue ; rend { i, niveaux: [Uint8Array…] }, puis { fini: true }
import { Paquet } from '../core/paquet.js'; import { bc3, etages } from './bc3.js';
let reprend = null; const attend = () => new Promise((r) => { reprend = r; });
self.onmessage = async (e) => {
  if (e.data === 'suite') { reprend?.(); return; } const { paquets, noms, cote, taille } = e.data;
  try {
    const cv = () => { const c = new OffscreenCanvas(taille, taille).getContext('2d', { willReadFrequently: true, alpha: false }); c.imageSmoothingQuality = 'high'; c.setTransform(1, 0, 0, -1, 0, taille); return c; }, A = cv(), H = cv(), h = cote / 2;
    for (let k = 0; k < paquets.length; k++) { const pk = new Paquet(paquets[k]); for (const nom in pk.index) if (nom.endsWith('.c')) {
      const n = nom.slice(0, -2), [c, r] = await Promise.all([pk.image(n + '.c'), pk.image(n + '.r')]); A.drawImage(c, 0, 0, cote, cote, 0, 0, taille, taille); H.drawImage(r, 2 * h, 0, h, h, 0, 0, taille, taille); c.close(); r.close();
      const a = A.getImageData(0, 0, taille, taille).data, b = H.getImageData(0, 0, taille, taille).data; for (let i = 0; i < a.length; i += 4) a[i + 3] = b[i];
      const niveaux = etages(a, taille).map((x) => bc3(x.d, x.n, x.n)), suite = attend(); self.postMessage({ i: noms.indexOf(n), niveaux }, niveaux.map((x) => x.buffer)); await suite; } paquets[k] = null; }
    self.postMessage({ fini: true });
  } catch (x) { self.postMessage({ erreur: String(x.stack || x) }); }
};
