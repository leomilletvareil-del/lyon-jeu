// Comment chaque arme se tient : lu par l'équipe MOUVEMENT (src/gens/prises.js). Données pures, tirées des modèles (points « main_g », « epaule ») et du catalogue.
//   tenue, gauche : paume gauche dans le repère de l'arme ; epaule : point de la crosse contre l'épaule ; recharge : durée (s) ; recul { arriere, monte } relatif ;
//   chargeur : où la main gauche va chercher le chargeur ; longueur : de la paume à la bouche (m)
import { ARMES } from './catalogue.js';
import POINTS from './points.js';
const RECUL = { pistolet: [1, 2.2], gros_pistolet: [1.6, 4.4], revolver: [1.6, 4.8], impulsion: [0.2, 0.4], pm: [0.7, 0.7], pompe: [2.6, 2.6], assaut: [1.0, 0.8], carabine: [1.5, 1.5], precision: [3.0, 2.8], mitrailleuse: [0.9, 0.5], lance_grenades: [2.2, 1.6], lance_roquettes: [1.2, 0.8] };
// pose de recharge (repère du buste) : p paume droite, z canon, y haut de l'arme ; l'arme reste devant la poitrine, basculée vers la main gauche
const CHARGE = { poing2: { p: [-0.05, -0.02, 0.33], z: [0.30, 0.42, 0.86], y: [-0.42, 0.84, -0.30] }, epaule: { p: [-0.13, -0.15, 0.22], z: [0.34, 0.30, 0.89], y: [-0.46, 0.84, -0.18] }, hanche: { p: [-0.18, -0.26, 0.20], z: [0.34, 0.06, 0.94], y: [-0.30, 0.94, 0.0] }, roquette: { p: [-0.14, -0.10, 0.22], z: [0.26, 0.40, 0.88], y: [-0.25, 0.90, -0.35] } };
// où la main gauche tient le chargeur quand il entre dans l'arme (sinon : le point « main_chargeur » du modèle, ou le pivot du chargeur)
const MAIN = { pistolet: [0.004, -0.095, -0.030], gros_pistolet: [0.004, -0.100, -0.026], revolver: [0.045, 0.045, 0.040], pm: [0.004, -0.085, 0.112], assaut: [0.004, -0.075, 0.125], carabine: [0.004, -0.045, 0.096], precision: [0.004, -0.020, 0.090], mitrailleuse: [0.030, -0.060, 0.080], lance_grenades: [0.045, 0.040, 0.120] };
export const PRISES = {};
for (const [cle, a] of Object.entries(ARMES)) {
  if (!a.tenue) continue; const p = POINTS[cle]?.points || {}, r = RECUL[cle], b = POINTS[cle]?.boite;
  PRISES[cle] = { tenue: a.tenue, recharge: a.parCoup ? a.recharge : a.rechargeVide || a.recharge || 0 };
  if (p.main_g) PRISES[cle].gauche = p.main_g; if (p.epaule) PRISES[cle].epaule = p.epaule; { const m = MAIN[cle] || p.main_chargeur || POINTS[cle]?.pivots?.chargeur; if (m) PRISES[cle].chargeur = m; }
  if (CHARGE[a.tenue]) PRISES[cle].charge = CHARGE[a.tenue]; if (p.visee) PRISES[cle].visee = p.visee;
  if (r) PRISES[cle].recul = { arriere: r[0], monte: r[1] }; if (b) PRISES[cle].longueur = b[1][2];
}
export default PRISES;
