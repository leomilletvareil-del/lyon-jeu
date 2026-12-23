// Ouvrier du sol : tout ce qui est long se fait hors du fil principal (tuiles, cartes de teinte, fond lointain).
import { decode, deplie, maille, tampons, teintes } from './decode_v2.js';
let R = null;
self.onmessage = async (e) => {
  const m = e.data, { n } = m; if (m.regle) { R = m.regle; return; }
  try { const o = m.genre === 'teinte' ? await teintes(m) : m.genre === 'loin' ? maille(m) : decode(m.d, await deplie(m.brut), m.i, m.j, m.pal, R.indices, R.teintes, m.pres); self.postMessage({ n, o }, tampons(o)); } catch (x) { self.postMessage({ n, erreur: x.message }); }
};
