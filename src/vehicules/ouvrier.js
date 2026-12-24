// Décodage des modèles hors de la boucle du jeu : un modèle qui arrive en route ne fait plus sauter d'image.
// Reçoit { n, buf, details } ; rend { n, M: { nom du maillage: tableaux } } prêts à ranger dans une Reserve (mêmes tableaux que tableaux() de charge.js).
import { litGLB } from './decode.js';
self.onmessage = async ({ data: { n, buf, details } }) => { try { const M = await litGLB(buf, details ? (k) => k.startsWith('H') : (k) => !k.startsWith('H')), t = []; for (const m of Object.values(M)) for (const a of Object.values(m)) if (a?.buffer) t.push(a.buffer); self.postMessage({ n, M }, [...new Set(t)]); } catch (e) { self.postMessage({ n, erreur: e.message }); } };
