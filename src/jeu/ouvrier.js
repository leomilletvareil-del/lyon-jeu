// Ouvrier du jeu : fabrique les sons hors du fil principal.
import * as S from './son/synthese.js';
export const RECETTES = {
  moteur: (sr, m, rpm, ch, g) => S.boucleMoteur(sr, S.MOTEURS[m], rpm, ch, g), rose: (sr) => S.rose(sr, 3), rumeur: (sr) => S.rumeur(sr, 11), pneus: (sr) => S.pneus(sr, 2.3), roulement: (sr) => S.roulement(sr, 2.7), pluie: (sr) => S.pluie(sr, 5), brouhaha: (sr) => S.brouhaha(sr, 9), choc: S.choc, pas: S.pas, cloche: S.cloche,
};
if (typeof document === 'undefined' && typeof self !== 'undefined') self.onmessage = (e) => { const { n, r, a } = e.data; try { const o = RECETTES[r](...a); self.postMessage({ n, o }, [o.buffer]); } catch (x) { self.postMessage({ n, erreur: x.message }); } };
