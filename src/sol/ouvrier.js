// Ouvrier du sol : décompresse et décode les tuiles hors du fil principal.
import { decode, deplie } from './decode.js';
let reglage = null;
self.onmessage = async (e) => {
  const { n, brut, d, i, j, regle } = e.data; if (regle) { reglage = regle; return; }
  try {
    const o = decode(d, await deplie(brut), i, j, reglage.indices, reglage.teintes), T = [];
    for (const g of [o.base, o.grille, ...(o.marques || []).map((m) => m[1])]) if (g) for (const k in g) if (g[k].buffer) T.push(g[k].buffer);
    self.postMessage({ n, o }, T);
  } catch (x) { self.postMessage({ n, erreur: x.message }); }
};
