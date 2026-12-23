// Ouvrier des armes : fabrique les sons hors du fil principal (assemblé en w/armes.js par build.mjs).
import { fabrique } from './synthese.js';
if (typeof document === 'undefined' && typeof self !== 'undefined') self.onmessage = (e) => { const { k, cle, sr } = e.data; try { const d = fabrique(cle, sr); self.postMessage({ k, d }, [d.buffer]); } catch (x) { self.postMessage({ k, erreur: x.message }); } };
