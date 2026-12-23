// Ouvrier du sol : décompresse et décode les tuiles hors du fil principal.
import { decode, deplie, tampons } from './decode_v2.js';
let R = null;
self.onmessage = async (e) => {
  const { n, brut, d, i, j, pal, regle } = e.data; if (regle) { R = regle; return; }
  try { const o = decode(d, await deplie(brut), i, j, pal, R.indices, R.teintes); self.postMessage({ n, o }, tampons(o)); } catch (x) { self.postMessage({ n, erreur: x.message }); }
};
