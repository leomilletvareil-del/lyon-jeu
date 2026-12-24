// Ouvrier (Web Worker) des intérieurs : fabrique les formes d'une pièce simple hors du fil du jeu (jusqu'à 300 ms sur un téléphone).
import { planSimple } from './plans.js';
import { maille } from './formes.js';
self.onmessage = ({ data: { n, l, noms, graine } }) => {
  try { const g = maille(planSimple(l), noms, graine), G = [g, ...g.mobiles.map((m) => m.g)]; self.postMessage({ n, g }, G.flatMap((q) => ['P', 'N', 'U', 'C', 'A', 'I'].map((k) => q[k].buffer))); } catch (e) { self.postMessage({ n, erreur: e.stack || String(e) }); }
};
