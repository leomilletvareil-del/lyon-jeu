// Heure, temps qu'il fait et prise de vue. Les couleurs de la lumière viennent de l'atmosphère calculée (atmosphere.js) ; ici, seulement les choix.

/** Temps qu'il fait. aod : trouble de l'air (0,08 cristallin, 0,2 beau jour d'été, 0,5 brumeux) ; nuages : couverture de cumulus ; nappe : 0 tas séparés, 1 couche continue ;
 *  base, epais (m), dens, erosion ; cirrus, moutons : nappes d'altitude ; brume : [densité au sol par mètre, hauteur d'échelle m] ; brouillard 0..1 ; pluie, orage, neige 0..1 ; humide : sol mouillé au minimum ; vent (m/s) ; rais : poussière qui rend visibles les rais de soleil (1/m) */
export const TEMPS = {
  beau:      { aod: .17, rais: .0003, nuages: .33, nappe: 0, base: 1500, epais: 1300, dens: .040, erosion: .42, cirrus: .45, moutons: 0, brume: [.00017, 420], brouillard: 0, pluie: 0, orage: 0, neige: 0, humide: 0, vent: 3.2 },
  matin:     { aod: .20, rais: .0005, nuages: .31, nappe: 0, base: 1350, epais: 950, dens: .036, erosion: .44, cirrus: .70, moutons: 0, brume: [.00026, 260], brouillard: .05, pluie: 0, orage: 0, neige: 0, humide: .10, vent: 1.6 },
  soir:      { aod: .13, rais: .0005, nuages: .32, nappe: 0, base: 1800, epais: 1150, dens: .034, erosion: .42, cirrus: .95, moutons: 0, brume: [.00022, 300], brouillard: 0, pluie: 0, orage: 0, neige: 0, humide: 0, vent: 2.0 },
  nuit:      { aod: .15, rais: 0, nuages: .37, nappe: 0, base: 1500, epais: 1000, dens: .030, erosion: .38, cirrus: .25, moutons: 0, brume: [.00030, 220], brouillard: 0, pluie: 0, orage: 0, neige: 0, humide: .22, vent: 1.8 },
  pluie:     { aod: .30, rais: 0, nuages: .86, nappe: .85, base: 900, epais: 1500, dens: .030, erosion: .22, cirrus: 0, moutons: 0, brume: [.00085, 200], brouillard: .04, pluie: 1, orage: 0, neige: 0, humide: 1, vent: 5.5 },
  orage:     { aod: .30, rais: 0, nuages: .90, nappe: .80, base: 800, epais: 3600, dens: .040, erosion: .24, cirrus: 0, moutons: 0, brume: [.0011, 200], brouillard: .03, pluie: 1, orage: 1, neige: 0, humide: 1, vent: 10 },
  couvert:   { aod: .26, rais: 0, nuages: .82, nappe: .85, base: 1300, epais: 900, dens: .026, erosion: .26, cirrus: 0, moutons: 0, brume: [.00045, 260], brouillard: 0, pluie: 0, orage: 0, neige: 0, humide: 0, vent: 3 },
  brouillard:{ aod: .26, rais: .0028, nuages: .30, nappe: .3, base: 1200, epais: 700, dens: .026, erosion: .38, cirrus: .3, moutons: 0, brume: [.00060, 160], brouillard: .8, pluie: 0, orage: 0, neige: 0, humide: .35, vent: .6 },
  neige:     { aod: .24, rais: 0, nuages: .86, nappe: .9, base: 900, epais: 1200, dens: .026, erosion: .22, cirrus: 0, moutons: 0, brume: [.0012, 200], brouillard: .05, pluie: 0, orage: 0, neige: 1, humide: .3, vent: 1.6 },
};
/** Les préréglages connus de tout le jeu : une heure (légale) et un temps */
export const AMBIANCES = { matin: { heure: 9.0, temps: 'matin' }, apresmidi: { heure: 15.6, temps: 'beau' }, heuredoree: { heure: 19.62, temps: 'soir' }, nuit: { heure: 23.2, temps: 'nuit' }, pluie: { heure: 16.4, temps: 'pluie' },
  aube: { heure: 7.0, temps: 'brouillard' }, orage: { heure: 17.5, temps: 'orage' }, couvert: { heure: 14.5, temps: 'couvert' }, brouillard: { heure: 8.0, temps: 'brouillard' }, neige: { heure: 15.0, temps: 'neige' }, crepuscule: { heure: 20.75, temps: 'soir' } };

/** Développement selon la hauteur du soleil (degrés).
 *  cible : luminance d'un papier blanc à la lumière du moment   cle : luminance moyenne visée par l'exposition automatique   vu : tirage du ciel [clarté, gamma, saturation]
 *  expo, contraste, sat, blanc ; ombres / hautes : teintes partagées (1 = neutre) ; bal : balance des blancs ; halo ;
 *  local : force de l'exposition locale (retient les grandes plages claires, ouvre les sombres) ; monte : plafond de l'exposition automatique ; flou, etal : pénombre ; nuit : éclairage de la ville allumé */
export const JOUR = [
  { el: -12, cible: .12, cle: .075, vu: [1.0, .90, 1.0], expo: 1.34, contraste: 1.24, sat: 1.14, blanc: 1.0, ombres: [.95, .985, 1.08], hautes: [1.03, 1.0, .95], bal: [.93, 1.0, 1.08], halo: .10, local: .16, monte: 1.7, flou: .05, etal: .02, nuit: 1 },
  { el: -4, cible: .26, cle: .11, vu: [1.1, .86, 1.05], expo: 1.30, contraste: 1.28, sat: 1.18, blanc: 1.02, ombres: [.95, .985, 1.08], hautes: [1.04, 1.0, .94], bal: [.96, 1.0, 1.06], halo: .10, local: .20, monte: 1.6, flou: .04, etal: .016, nuit: .88 },
  { el: 0, cible: .56, cle: .15, vu: [.90, .90, 1.14], expo: 1.26, contraste: 1.34, sat: 1.18, blanc: 1.03, ombres: [.965, .995, 1.05], hautes: [1.04, 1.0, .93], bal: [.98, 1.0, 1.05], halo: .09, local: .26, monte: 1.5, flou: .03, etal: .013, nuit: .5 },
  { el: 7, cible: .98, cle: .20, vu: [.86, .92, 1.14], expo: 1.22, contraste: 1.42, sat: 1.20, blanc: 1.04, ombres: [.97, 1.0, 1.04], hautes: [1.035, 1.0, .945], bal: [.99, 1.0, 1.03], halo: .07, local: .32, monte: 1.45, flou: .020, etal: .0105, nuit: .12 },
  { el: 16, cible: 1.0, cle: .27, vu: [1.02, .84, 1.08], expo: 1.20, contraste: 1.48, sat: 1.21, blanc: 1.045, ombres: [.975, 1.0, 1.035], hautes: [1.03, 1.0, .955], bal: [1.0, 1.0, 1.01], halo: .045, local: .34, monte: 1.38, flou: .016, etal: .0095, nuit: 0 },
  { el: 45, cible: 1.0, cle: .30, vu: [1.04, .84, 1.08], expo: 1.20, contraste: 1.50, sat: 1.22, blanc: 1.05, ombres: [.98, 1.0, 1.03], hautes: [1.025, 1.0, .965], bal: [1.0, 1.0, 1.01], halo: .032, local: .34, monte: 1.36, flou: .014, etal: .0095, nuit: 0 },
];
/** retouches quand le ciel est couvert (part 0..1) */
export const COUVERT = { cible: .62, cle: .20, contraste: 1.34, sat: 1.10, blanc: 1.0, ombres: [.95, 1.0, 1.05], hautes: [1.0, 1.0, 1.0], bal: [1.02, 1.0, 1.0], halo: .085 };
