// Heure, temps qu'il fait et prise de vue. Les couleurs de la lumière viennent de l'atmosphère calculée (atmosphere.js) ; ici, seulement les choix.

/** Temps qu'il fait. aod : trouble de l'air (0,08 cristallin, 0,2 beau jour d'été, 0,5 brumeux) ; nuages : couverture de cumulus ; nappe : 0 tas séparés, 1 couche continue ;
 *  base, epais (m), dens, erosion ; cirrus, moutons : nappes d'altitude ; brume : [densité au sol par mètre, hauteur d'échelle m] ; brouillard 0..1 ; pluie, orage, neige 0..1 ; humide : sol mouillé au minimum ; vent (m/s) ; rais : poussière qui rend visibles les rais de soleil (1/m) */
export const TEMPS = {
  beau:      { aod: .17, rais: .0003, nuages: .33, nappe: 0, base: 1500, epais: 1300, dens: .040, erosion: .42, cirrus: .45, moutons: 0, brume: [.00012, 420], brouillard: 0, pluie: 0, orage: 0, neige: 0, humide: 0, vent: 3.2 },
  matin:     { aod: .20, rais: .0005, nuages: .31, nappe: 0, base: 1350, epais: 950, dens: .036, erosion: .44, cirrus: .70, moutons: 0, brume: [.00018, 280], brouillard: .05, pluie: 0, orage: 0, neige: 0, humide: .10, vent: 1.6 },
  soir:      { aod: .13, rais: .0005, nuages: .32, nappe: 0, base: 1800, epais: 1150, dens: .034, erosion: .42, cirrus: .95, moutons: 0, brume: [.00013, 340], brouillard: 0, pluie: 0, orage: 0, neige: 0, humide: 0, vent: 2.0 },
  nuit:      { aod: .15, rais: 0, nuages: .37, nappe: 0, base: 1500, epais: 1000, dens: .030, erosion: .38, cirrus: .25, moutons: 0, brume: [.00017, 260], brouillard: 0, pluie: 0, orage: 0, neige: 0, humide: .42, vent: 1.8 },
  pluie:     { aod: .30, rais: 0, nuages: .86, nappe: .85, base: 900, epais: 1500, dens: .030, erosion: .22, cirrus: 0, moutons: 0, brume: [.00085, 200], brouillard: .04, pluie: 1, orage: 0, neige: 0, humide: 1, vent: 5.5 },
  orage:     { aod: .30, rais: 0, nuages: .90, nappe: .80, base: 800, epais: 3600, dens: .040, erosion: .24, cirrus: 0, moutons: 0, brume: [.0011, 200], brouillard: .03, pluie: 1, orage: 1, neige: 0, humide: 1, vent: 10 },
  couvert:   { aod: .26, rais: 0, nuages: .82, nappe: .85, base: 1300, epais: 900, dens: .026, erosion: .26, cirrus: 0, moutons: 0, brume: [.00045, 260], brouillard: 0, pluie: 0, orage: 0, neige: 0, humide: 0, vent: 3 },
  brouillard:{ aod: .26, rais: .0028, nuages: .30, nappe: .3, base: 1200, epais: 700, dens: .026, erosion: .38, cirrus: .3, moutons: 0, brume: [.00050, 200], brouillard: .60, pluie: 0, orage: 0, neige: 0, humide: .35, vent: .6 },
  neige:     { aod: .24, rais: 0, nuages: .86, nappe: .9, base: 900, epais: 1200, dens: .026, erosion: .22, cirrus: 0, moutons: 0, brume: [.0012, 200], brouillard: .05, pluie: 0, orage: 0, neige: 1, humide: .3, vent: 1.6 },
};
/** Les préréglages connus de tout le jeu : une heure (légale) et un temps */
export const AMBIANCES = { matin: { heure: 9.0, temps: 'matin' }, apresmidi: { heure: 15.6, temps: 'beau' }, heuredoree: { heure: 19.62, temps: 'soir' }, nuit: { heure: 23.2, temps: 'nuit' }, pluie: { heure: 16.4, temps: 'pluie' },
  aube: { heure: 7.0, temps: 'brouillard' }, orage: { heure: 17.5, temps: 'orage' }, couvert: { heure: 14.5, temps: 'couvert' }, brouillard: { heure: 8.0, temps: 'brouillard' }, neige: { heure: 15.0, temps: 'neige' }, crepuscule: { heure: 20.75, temps: 'soir' } };

/** Développement selon la hauteur du soleil (degrés).
 *  cible : luminance d'un papier blanc à la lumière du moment   cle : clarté moyenne (logarithmique) de l'image pour laquelle l'exposition automatique ne fait rien ; en dessous l'oeil s'ouvre, au-dessus il se ferme, en douceur (puissance `vif` : 0,33 de jour, 0,5 la nuit, où l'écart entre une rue éclairée et une rue sombre est plus grand)   vu : tirage du ciel [clarté, gamma, saturation]
 *  Valeurs calées sur de vraies photos des mêmes rues (tools/rendu/etalonne.py) : refaire l'essai avant de les changer.
 *  expo, contraste (clairs), pied (ombres), sat, blanc ; ombres / hautes : teintes partagées (1 = neutre) ; bal : balance des blancs ; halo ;
 *  chaud, froid : part de leur couleur que gardent le soleil et la lumière diffuse du ciel (balance des blancs : l'oeil et l'appareil s'adaptent ; à midi une pierre reste neutre, au couchant tout dore)
 *  local : force de l'exposition locale (retient les grandes plages claires, ouvre les sombres) ; monte : plafond de l'exposition automatique ; flou, etal : pénombre ; nuit : éclairage de la ville allumé */
export const JOUR = [
  { el: -12, chaud: 1, froid: .55, cible: .12, cle: .052, vif: .50, vu: [1.0, .90, 1.0], expo: 1.24, contraste: 1.48, pied: 1.33, sat: 1.03, blanc: 1.11, ombres: [.975, .995, 1.04], hautes: [1.015, 1.0, .98], bal: [.94, 1.0, 1.12], halo: .10, local: .16, monte: 2.3, flou: .05, etal: .02, nuit: 1 },
  { el: -4, chaud: 1, froid: .58, cible: .21, cle: .062, vif: .45, vu: [1.1, .86, 1.05], expo: 1.22, contraste: 1.47, pied: 1.32, sat: 1.12, blanc: 1.12, ombres: [.975, .995, 1.04], hautes: [1.02, 1.0, .975], bal: [.965, 1.0, 1.06], halo: .10, local: .16, monte: 2.1, flou: .04, etal: .016, nuit: .88 },
  { el: 0, chaud: 1, froid: .60, cible: .46, cle: .080, vif: .38, vu: [.90, .90, 1.14], expo: 1.06, contraste: 1.49, pied: 1.37, sat: 1.19, blanc: 1.14, ombres: [.98, 1.0, 1.03], hautes: [1.03, 1.0, .96], bal: [.99, 1.0, 1.02], halo: .085, local: .14, monte: 1.8, flou: .03, etal: .013, nuit: .5 },
  { el: 7, chaud: .84, froid: .60, cible: .98, cle: .095, vif: .34, vu: [.86, .92, 1.14], expo: .92, contraste: 1.51, pied: 1.41, sat: 1.20, blanc: 1.15, ombres: [.99, 1.0, 1.015], hautes: [1.02, 1.0, .975], bal: [1.0, 1.0, 1.01], halo: .06, local: .13, monte: 1.6, flou: .020, etal: .0105, nuit: .12 },
  { el: 16, chaud: .62, froid: .46, cible: 1.0, cle: .093, vif: .33, vu: [1.02, .84, 1.08], expo: .83, contraste: 1.53, pied: 1.45, sat: 1.16, blanc: 1.15, ombres: [1.0, 1.0, 1.0], hautes: [1.01, 1.0, .99], bal: [1.0, 1.0, 1.0], halo: .042, local: .11, monte: 1.55, flou: .016, etal: .0095, nuit: 0 },
  { el: 45, chaud: .55, froid: .44, cible: 1.0, cle: .085, vif: .33, vu: [1.04, .84, 1.08], expo: .80, contraste: 1.54, pied: 1.46, sat: 1.15, blanc: 1.15, ombres: [1.0, 1.0, 1.0], hautes: [1.0, 1.0, 1.0], bal: [1.0, 1.0, 1.0], halo: .032, local: .10, monte: 1.5, flou: .014, etal: .0095, nuit: 0 },
];
/** retouches quand le ciel est couvert (part 0..1) */
export const COUVERT = { cible: .62, cle: .098, vif: .36, expo: 1.0, contraste: 1.48, pied: 1.36, sat: 1.15, blanc: 1.13, ombres: [.985, 1.0, 1.02], hautes: [1.0, 1.0, 1.0], bal: [1.01, 1.0, 1.0], halo: .07, monte: 2.0 };
