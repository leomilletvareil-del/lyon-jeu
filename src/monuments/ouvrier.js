// Ouvrier des monuments : décode les modèles et compresse leurs images hors du fil principal. Demande { n, t, … } -> { n, r } ou { n, erreur } ; travaux : travaux.js
import { travail } from './travaux.js';
let file = Promise.resolve();
self.onmessage = (e) => { const d = e.data; file = file.then(async () => { try { const [r, tr] = await travail(d); self.postMessage({ n: d.n, r }, tr); } catch (x) { self.postMessage({ n: d.n, erreur: String(x.stack || x) }); } }); };
