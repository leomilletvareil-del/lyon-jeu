// Recettes de particules. Tout est en mètres, secondes, mètres par seconde.
//   planche : fumee | poussiere | feu | nom ajouté par R.particules.planche ; ou sprite : une vignette fixe de la planche « divers »
//   n : combien d'un coup ; vie, vitesse, taille0, taille1 : [min, max] ; cone : ouverture (rad) ; etale : rayon de départ
//   monte : poussée vers le haut (m/s²) ; gravite : part de la pesanteur ; frein : 1/s ; vent : part du vent suivie ; turb : remous (m/s²)
//   couleur : teinte (linéaire) ; alpha ; monteAlpha : part de la vie pour apparaître ; emission [début, fin] et chute ; additif 0..1
//   axe : 0 face caméra, 1 étiré selon la vitesse, 2 à plat au sol, 3 étiré selon la direction d'émission ; etire : allongement
//   sol : 0 rien, 1 s'étale (gaz), 2 s'écrase et disparaît, 3 rebondit ; trace : décalque laissé au sol (et sa probabilité)
const gaz = { planche: 'fumee', cone: .5, etale: .12, frein: 1, vent: 1, turb: .5, vrot: .35, sol: 1, doux: .5, monteAlpha: .10, joue: 1 };
const terre = (couleur, o = {}) => ({ ...gaz, planche: 'poussiere', n: 5, vie: [.7, 1.7], vitesse: [.6, 2.6], taille0: [.05, .12], taille1: [.5, 1.1], cone: .75, etale: .03, frein: 3.4, gravite: .03, monte: .12, couleur, alpha: .55, monteAlpha: .04, doux: .25, ...o });
const solide = (forme, couleur, o = {}) => ({ solide: forme, n: 7, vie: [5, 10], vitesse: [1.4, 5.2], cone: .85, etale: .03, gravite: 1, taille0: [.008, .032], couleur, rug: .9, metal: 0, rebond: .32, ...o });
export const RECETTES = {
  // --- gaz
  fumee:         { ...gaz, n: 3, vie: [2.2, 4.2], vitesse: [.5, 1.2], taille0: [.25, .45], taille1: [1.6, 2.6], monte: .55, couleur: [.40, .39, .38], alpha: .55 },
  fumee_noire:   { ...gaz, n: 3, vie: [3, 6], vitesse: [.7, 1.8], taille0: [.35, .7], taille1: [2.8, 5], monte: 1.1, turb: .8, couleur: [.030, .028, .027], alpha: .82 },
  fumee_blanche: { ...gaz, n: 1, vie: [.7, 1.4], vitesse: [.5, 1], taille0: [.05, .08], taille1: [.35, .7], frein: 2.4, monte: .15, couleur: [.80, .82, .85], alpha: .16, doux: .15 },
  fumee_pneu:    { ...gaz, n: 2, vie: [.9, 2.2], vitesse: [.3, 1.1], taille0: [.22, .4], taille1: [1.3, 2.4], etale: .10, monte: .22, couleur: [.72, .72, .74], alpha: .34 },
  fumee_bouche:  { ...gaz, n: 4, vie: [.45, 1.1], vitesse: [.8, 4.5], taille0: [.03, .06], taille1: [.25, .55], cone: .22, etale: .01, frein: 5.5, monte: .3, couleur: [.55, .55, .56], alpha: .28, doux: .12, monteAlpha: .02 },
  fumigene:      { ...gaz, n: 3, vie: [9, 16], vitesse: [.8, 2.2], taille0: [.4, .8], taille1: [4, 6.5], cone: 1.1, frein: 1.1, monte: .06, turb: .25, couleur: [.78, .79, .80], alpha: .86, monteAlpha: .05, doux: .9 },
  vapeur:        { ...gaz, n: 2, vie: [1.3, 2.8], vitesse: [.4, 1.1], taille0: [.15, .3], taille1: [1.1, 2], monte: .7, couleur: [.88, .90, .93], alpha: .22 },
  poussiere: terre([.52, .45, .36]), poussiere_pierre: terre([.66, .58, .44]), poussiere_enduit: terre([.76, .71, .62]), poussiere_brique: terre([.50, .24, .16]), poussiere_beton: terre([.50, .49, .46]), poussiere_terre: terre([.22, .155, .10], { gravite: .12 }), poussiere_bois: terre([.42, .30, .19], { n: 3, alpha: .4 }), poussiere_verre: terre([.75, .80, .82], { n: 2, alpha: .22 }),
  souffle:       terre([.50, .44, .36], { n: 16, max: 34, vie: [1.2, 2.8], vitesse: [8, 19], cone: 1.5, plat: 1, etale: .9, taille0: [.5, .9], taille1: [1.9, 3.3], frein: 4.2, alpha: .50, doux: .6 }),   // poussière chassée au ras du sol
  // --- feu
  feu:           { planche: 'feu', n: 2, vie: [.45, .95], vitesse: [.4, 1.2], taille0: [.35, .55], taille1: [.18, .30], cone: .35, etale: .16, monte: 3.2, frein: 1.2, vent: .6, turb: 1.2, vrot: .5, couleur: [.05, .045, .04], alpha: .85, monteAlpha: .15, emission: [9, 3], additif: .85, chaud: .8, doux: .3, joue: 1 },
  flamme_bouche: { sprite: ['flamme_a', 'flamme_b'], n: 2, vie: [.035, .055], vitesse: [.1, .3], taille0: [.05, .08], taille1: [.08, .13], cone: .04, etale: 0, axe: 3, etire: 1.5, couleur: [0, 0, 0], alpha: 1, monteAlpha: 0, emission: [26, 10], additif: 1, chaud: .95, doux: .05, nez: .02 },
  eclat_bouche:  { sprite: 'etoile', n: 1, vie: [.03, .045], vitesse: [0, 0], taille0: [.10, .16], taille1: [.16, .22], cone: 0, couleur: [0, 0, 0], alpha: 1, monteAlpha: 0, emission: [22, 8], additif: 1, chaud: .95, doux: .05, nez: .02 },
  // boule de feu : gonfle en un dixième de seconde, noyau blanc jaune, bords rouge sombre, puis suie
  boule_feu:     { ...gaz, planche: 'feu', n: 12, max: 26, vie: [.60, 1.20], vitesse: [4, 13], taille0: [1.0, 1.5], taille1: [1.8, 2.6], cone: 1.5, etale: .55, frein: 6, monte: 5.5, turb: 2, vrot: .8, couleur: [.050, .044, .040], alpha: .96, monteAlpha: .015, emission: [26, 5], chute: 1.5, additif: .12, chaud: .95 },
  colonne_noire: { ...gaz, n: 4, max: 24, vie: [3.8, 6.5], vitesse: [1.5, 3.4], taille0: [.8, 1.3], taille1: [2.6, 4.4], cone: .45, etale: .6, frein: .95, monte: 5.2, turb: 1.6, vrot: .5, couleur: [.045, .042, .040], alpha: .90, monteAlpha: .06 },
  // brandon : morceau enflammé projeté, qui laisse un sillage de feu et de fumée
  brandon:       { sprite: 'point', n: 6, max: 14, vie: [.9, 1.9], vitesse: [6, 15], taille0: [.05, .09], taille1: [.03, .05], cone: 1.15, etale: .3, gravite: 1, frein: .35, couleur: [0, 0, 0], alpha: 1, monteAlpha: 0, emission: [30, 12], additif: 1, sol: 3, rebond: .3, doux: .02, nez: .02, seme: ['sillage', 72] },
  sillage:       { ...gaz, planche: 'feu', n: 1, vie: [.30, .75], vitesse: [0, .4], taille0: [.12, .17], taille1: [.26, .46], cone: 3, etale: .02, frein: 2.5, monte: 1.4, couleur: [.05, .045, .04], alpha: .42, monteAlpha: .02, emission: [20, 0], chute: 2.4, additif: .35, sol: 0, doux: .1 },
  braises:       { sprite: 'point', n: 10, vie: [.8, 2.6], vitesse: [.8, 3.4], taille0: [.012, .024], taille1: [.004, .010], cone: .8, etale: .2, monte: 1.6, gravite: .12, frein: .9, vent: 1, turb: 3.2, couleur: [0, 0, 0], alpha: 1, monteAlpha: .02, emission: [14, 2], chute: 1.4, additif: 1, chaud: .55, sol: 2, doux: .02, nez: .02 },
  etincelles:    { sprite: 'trait', n: 12, vie: [.18, .75], vitesse: [3, 12], taille0: [.007, .013], taille1: [.003, .006], cone: .75, etale: .01, gravite: 1, frein: .7, axe: 1, etire: .034, couleur: [0, 0, 0], alpha: 1, monteAlpha: 0, emission: [42, 8], chute: 1.2, additif: 1, chaud: .75, sol: 3, rebond: .45, doux: .01, nez: .02 },
  // --- eau
  eau:           { sprite: ['goutte', 'goutte2'], n: 10, vie: [.5, 1.1], vitesse: [1.5, 4.5], taille0: [.010, .022], taille1: [.012, .026], cone: .5, etale: .05, gravite: 1, frein: .25, axe: 1, etire: .10, couleur: [.55, .60, .62], alpha: .55, monteAlpha: .02, sol: 2, doux: .03 },
  eclaboussure:  { sprite: ['gerbe', 'gerbe2'], n: 6, vie: [.35, .8], vitesse: [1.6, 4], taille0: [.10, .2], taille1: [.45, .9], cone: .55, etale: .12, gravite: .85, frein: .9, vrot: .4, couleur: [.70, .75, .78], alpha: .60, monteAlpha: .05, sol: 2, doux: .12 },
  ecume:         { sprite: 'ecume', n: 2, vie: [1.2, 3], vitesse: [.1, .6], taille0: [.3, .5], taille1: [1, 2.1], cone: 1.5, etale: .3, plat: 1, axe: 2, frein: 1.4, vrot: .12, couleur: [.66, .70, .70], alpha: .5, monteAlpha: .12, doux: .05 },
  embruns:       { ...gaz, n: 3, vie: [.6, 1.5], vitesse: [1, 3], taille0: [.2, .4], taille1: [1, 2], frein: 1.8, gravite: .25, couleur: [.80, .84, .88], alpha: .26 },
  // --- blessures
  sang:          { sprite: ['tache_a', 'tache_b', 'goutte'], n: 9, vie: [.28, .65], vitesse: [.8, 4], taille0: [.012, .04], taille1: [.04, .12], cone: .5, etale: .02, gravite: 1, frein: 1, axe: 1, etire: .05, vrot: 2, couleur: [.20, .005, .004], alpha: .95, monteAlpha: .02, sol: 2, trace: ['sang_gouttes', .35], doux: .02 },
  brume_sang:    { ...gaz, planche: 'poussiere', n: 2, vie: [.22, .5], vitesse: [.6, 2.4], taille0: [.05, .1], taille1: [.25, .5], cone: .4, etale: .02, frein: 5, monte: 0, couleur: [.26, .010, .008], alpha: .42, monteAlpha: .03, doux: .1 },
  // --- solides
  eclats_pierre: solide('caillou', [.58, .50, .37]), eclats_enduit: solide('caillou', [.72, .67, .58], { taille0: [.006, .036] }), eclats_brique: solide('caillou', [.46, .20, .13]), eclats_beton: solide('caillou', [.44, .43, .40]), eclats_terre: solide('caillou', [.17, .115, .07], { rebond: .12, n: 9 }), eclats_asphalte: solide('caillou', [.055, .055, .058]),
  eclats_bois:   solide('echarde', [.45, .30, .17], { n: 8, taille0: [.010, .045] }), eclats_verre: solide('tesson', [.32, .42, .40], { n: 12, taille0: [.008, .045], rug: .06, metal: .55, rebond: .28 }), eclats_metal: solide('tesson', [.42, .42, .43], { n: 4, taille0: [.005, .016], rug: .35, metal: 1 }), eclats_tuile: solide('tesson', [.42, .18, .11], { taille0: [.02, .07] }),
  douille:       solide('douille', [.72, .50, .18], { n: 1, vie: [18, 26], vitesse: [1.6, 2.6], cone: .16, etale: 0, taille0: [.0095, .0095], rug: .22, metal: 1, rebond: .42, tourne: 26 }),
  douille_fusil: solide('douille', [.72, .50, .18], { n: 1, vie: [18, 26], vitesse: [2, 3.2], cone: .16, etale: 0, taille0: [.018, .018], rug: .22, metal: 1, rebond: .40, tourne: 22 }),
  cartouche:     solide('douille', [.34, .012, .010], { n: 1, vie: [18, 26], vitesse: [1.2, 2], cone: .2, etale: 0, taille0: [.030, .030], rug: .45, metal: 0, rebond: .30, tourne: 14 }),
  feuilles:      solide('feuille', [.20, .15, .035], { n: 6, vie: [8, 16], vitesse: [.2, 1.4], cone: 1.4, etale: .8, taille0: [.045, .085], gravite: .16, frein: 1.9, vent: 1, flotte: 1, rebond: 0, varie: .5 }),
  papiers:       solide('papier', [.72, .72, .70], { n: 5, vie: [8, 16], vitesse: [.4, 2], cone: 1.2, etale: .3, taille0: [.09, .15], gravite: .14, frein: 1.7, vent: 1, flotte: 1, rebond: 0 }),
  billets:       solide('papier', [.38, .46, .34], { n: 10, vie: [10, 20], vitesse: [.6, 2.6], cone: 1, etale: .2, taille0: [.065, .07], gravite: .15, frein: 1.8, vent: 1, flotte: 1, rebond: 0, varie: .3 }),
  plumes:        solide('feuille', [.62, .62, .64], { n: 5, vie: [4, 9], vitesse: [.4, 1.6], cone: 1.3, etale: .15, taille0: [.03, .06], gravite: .05, frein: 2.6, vent: 1, flotte: 1.4, rebond: 0 }),
  confettis:     solide('papier', [.8, .8, .8], { n: 40, vie: [6, 12], vitesse: [2, 6.5], cone: .55, etale: .1, taille0: [.012, .02], gravite: .22, frein: 1.9, vent: 1, flotte: 1.2, rebond: 0, varie: 9 }),
  neige:         { sprite: 'flocon', n: 1, vie: [4, 8], vitesse: [.5, 1], taille0: [.008, .016], taille1: [.008, .016], cone: .4, etale: 6, gravite: .05, frein: 1.4, vent: 1, turb: .7, couleur: [.9, .92, .95], alpha: .9, monteAlpha: .1, sol: 2, doux: .02 },
};
/** Une explosion : [recette, réglages], avec y en mètres au-dessus du point et t0 = retard en secondes. Mesures pour un rayon de 5 m ; R.explosion met à l'échelle. */
export const EXPLOSION = [
  ['boule_feu', { y: .9 }], ['boule_feu', { y: 1.9, n: .45, taille: .85, force: .6, t0: .07 }], ['souffle', { y: .25 }], ['etincelles', { y: .9, n: 5, force: 1.8, taille: 1.6 }], ['brandon', { y: .8 }], ['braises', { y: 1, n: 3, force: 2.6, taille: 1.3 }], ['eclats_beton', { y: .3, n: 3, force: 2.7, taille: 2.2 }],
  // colonne de fumée noire : des bouffées rapprochées, de plus en plus petites, pendant trois secondes et demie
  ...[.14, .26, .42, .60, .80, 1.02, 1.26, 1.52, 1.8, 2.1, 2.45, 2.85, 3.3].map((t0, i) => ['colonne_noire', { y: 1.6 - i * .07, n: .62 - i * .025, taille: 1.08 - i * .038, force: 1.15 - i * .03, t0 }]),
];
/** ce que l'on voit quand une matière est frappée : [recette, multiplicateur de nombre, de force] */
export const IMPACTS = {
  pierre: [['poussiere_pierre', 1, 1], ['eclats_pierre', 1, 1], ['etincelles', .25, .7]], enduit: [['poussiere_enduit', 1.4, 1], ['eclats_enduit', 1.2, .8]], brique: [['poussiere_brique', 1.2, 1], ['eclats_brique', 1.1, 1], ['etincelles', .2, .6]], beton: [['poussiere_beton', 1.2, 1], ['eclats_beton', 1, 1], ['etincelles', .3, .8]],
  bois: [['poussiere_bois', 1, .7], ['eclats_bois', 1.2, .9]], metal: [['etincelles', 1.3, 1.1], ['fumee_bouche', .25, .3], ['eclats_metal', .5, 1]], tole: [['etincelles', 1, 1], ['eclats_metal', .5, .8]], verre: [['eclats_verre', 1.2, .8], ['poussiere_verre', 1, .8]],
  terre: [['poussiere_terre', 1.3, 1], ['eclats_terre', 1.3, 1]], herbe: [['poussiere_terre', .7, .8], ['eclats_terre', 1, .9], ['feuilles', .3, 1]], eau: [['eclaboussure', 1, 1], ['eau', 1.5, 1]], asphalte: [['poussiere_beton', .8, .8], ['eclats_asphalte', 1, 1], ['etincelles', .4, 1]], pave: [['poussiere_beton', .8, .8], ['eclats_beton', .7, 1], ['etincelles', .5, 1]],
  vegetal: [['feuilles', .8, 1.2]], tissu: [['poussiere_enduit', .5, .4], ['plumes', .4, .8]], chair: [['sang', 1, 1], ['brume_sang', 1, 1]], tuile: [['poussiere_brique', 1, 1], ['eclats_tuile', 1, 1]], neige: [['poussiere_verre', 2, .8]],
};
/** noms acceptés pour une matière : ceux du jeu, ceux de mat.noms, et quelques synonymes */
const REGLES = [[/verre|vitr|glace/, 'verre'], [/enduit|platre|crepi/, 'enduit'], [/brique/, 'brique'], [/moellon|pierre|marbre|quai|granit|bordure|dalle/, 'pierre'], [/pave/, 'pave'], [/asphalt|trottoir|bitume/, 'asphalte'], [/beton/, 'beton'], [/tole|carross/, 'tole'], [/metal|fonte|zinc|fer|acier|chrome|laiton/, 'metal'], [/tuile|ardoise/, 'tuile'], [/bois|porte/, 'bois'], [/herbe|gazon/, 'herbe'], [/terre|gravier|gore|sable/, 'terre'], [/eau|fleuve/, 'eau'], [/veget|feuill|haie|arbre/, 'vegetal'], [/tissu|toile|plastique|caoutchouc|pneu/, 'tissu'], [/chair|corps|peau|personne|passant/, 'chair'], [/neige/, 'neige']];
const cache = new Map();
export function matiereDe(nom) { if (!nom) return 'pierre'; let m = cache.get(nom); if (!m) { const n = String(nom).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); m = IMPACTS[n] ? n : REGLES.find((r) => r[0].test(n))?.[1] || 'pierre'; cache.set(nom, m); } return m; }
