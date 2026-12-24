// Comment chaque arme se tient : lu par l'équipe MOUVEMENT (src/gens/prises.js). Données pures, tirées des modèles (points « main_g », « epaule ») et du catalogue.
//   tenue, gauche : paume gauche dans le repère de l'arme ; epaule : point de la crosse contre l'épaule ; recharge : durée (s) ; recul { arriere, monte } relatif ;
//   chargeur : où la main gauche va chercher le chargeur ; longueur : de la paume à la bouche (m)
import { ARMES } from './catalogue.js';
import POINTS from './points.js';
const RECUL = { pistolet: [2.1, 8.0], gros_pistolet: [3.4, 14.5], revolver: [3.4, 16.5], impulsion: [0.4, 1.2], pm: [0.8, 1.1], pompe: [6.4, 11.0], assaut: [1.3, 1.5], carabine: [2.9, 4.6], precision: [6.0, 8.5], mitrailleuse: [1.1, 0.8], lance_grenades: [4.2, 5.0], lance_roquettes: [2.4, 2.0] }; // filmé image par image (lab/armes_film.js) : en dessous, le geste ne se voit pas à trois mètres
// secousse de la caméra au départ du coup (rad/s, amortie par MOUVEMENT) : le poids de l'arme se sent aussi à l'image
const CAMERA = { pistolet: 0.45, gros_pistolet: 1.05, revolver: 1.1, impulsion: 0.1, pm: 0.28, pompe: 1.6, assaut: 0.34, carabine: 0.75, precision: 1.9, mitrailleuse: 0.42, lance_grenades: 1.0, lance_roquettes: 1.7 };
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
  if (r) PRISES[cle].recul = { arriere: r[0], monte: r[1], camera: CAMERA[cle] ?? 0.55 }; if (b) PRISES[cle].longueur = b[1][2];
}
export default PRISES;
