// Modèles proposés au jeu : fichier de carrosserie, livrée, accessoires, couleurs courantes, usage. Aucune marque : tous les noms sont des genres.
//   usage : « courant » (circulation, stationnement, garage), « deux_roues », ou un service (« taxi », « police », « secours », « ville », « transport », « eau », « air », « rail »)
//   poids : fréquence dans la rue ; hasard : { option: probabilité } ; options : toujours présentes ; age : usure maximale (rouille, vernis passé) ; teintes : couleurs propres au modèle
//   physique : 'voiture' (défaut) | 'moto' | 'velo' | 'camion' | 'articule' | 'bateau' | 'helico'… (src/vehicules/physique/)
const VIVES = ['#a3171c', '#c7a019', '#0f1012', '#e7e7e4', '#1f3557', '#d9560f', '#3d4a3d', '#5b5f64'], NOIRES = ['#0f1012', '#1c1e22', '#5b5f64', '#1f3557', '#3a1418'], PASSEES = ['#7d8f94', '#a08a63', '#8c2f28', '#c9c4b4', '#4f6b52', '#3b5673', '#b9a26a', '#6b4a35'];
const MOTOS = ['#0f1012', '#a3171c', '#1f3557', '#e7e7e4', '#5b5f64', '#3d4a3d', '#d9560f', '#c7a019'], VELOS = ['#0f1012', '#3d4a3d', '#38618f', '#a3171c', '#c9c4b4', '#5b5f64', '#1f3557', '#c7a019'];
const BUS = [{ couleur: '#ecece8', couleur2: '#b0181d', motif: 'toit' }, { couleur: '#ecece8', couleur2: '#b0181d', motif: 'toit' }, { couleur: '#ecece8', couleur2: '#6d7377', motif: 'toit' }, { couleur: '#b0181d', couleur2: '#ecece8', motif: 'toit' }];
const RAIL = [{ couleur: '#ecece8', couleur2: '#5f666c', motif: 'toit' }], METRO = [{ couleur: '#ecebe6', couleur2: '#c8501a', motif: 'toit' }], FUNI = [{ couleur: '#ecece8', couleur2: '#a3171c', motif: 'toit' }], TRAIN = [{ couleur: '#e6e8ea', couleur2: '#1d4a80', motif: 'toit' }, { couleur: '#e6e8ea', couleur2: '#3f4a52', motif: 'toit' }];
export const MODELES = {
  compacte: { fichier: 'compacte', jouable: true, titre: 'Compacte', usage: 'courant', poids: 5, hasard: { barres: .1, autocollants: .12, coffre_toit: .04 } },
  berline: { fichier: 'berline', jouable: true, titre: 'Berline', usage: 'courant', poids: 3, hasard: { autocollants: .05 } },
  citadine: { fichier: 'citadine', jouable: true, titre: 'Citadine', usage: 'courant', poids: 5, hasard: { autocollants: .16 } },
  suv: { fichier: 'suv', jouable: true, titre: 'SUV', usage: 'courant', poids: 4, hasard: { coffre_toit: .08, barres: .6 } },
  suv_grand: { fichier: 'suv_grand', jouable: true, titre: 'Franchisseur', usage: 'courant', poids: 1, hasard: { galerie: .3 } },
  pickup: { fichier: 'pickup', jouable: true, titre: 'Pick-up', usage: 'courant', poids: .5, hasard: { bache: .3 } },
  utilitaire: { fichier: 'utilitaire', jouable: true, titre: 'Utilitaire', couleur: '#e9e9e6', usage: 'courant', poids: 2.2, hasard: { galerie: .3 }, age: .35 },
  artisan: { fichier: 'utilitaire', livree: 9, jouable: true, titre: 'Fourgon d’artisan', couleur: '#e9e9e6', usage: 'courant', poids: 1.2, options: ['galerie'] },
  livraison: { fichier: 'utilitaire', livree: 4, jouable: true, titre: 'Fourgon de livraison', couleur: '#e9e9e6', usage: 'courant', poids: 1 },
  marche: { fichier: 'marche', jouable: true, titre: 'Camionnette de marché', couleur: '#e4dfd0', usage: 'courant', poids: .4, age: .5 },
  break: { fichier: 'break', jouable: true, titre: 'Break', usage: 'courant', poids: 3, hasard: { coffre_toit: .10, barres: .85 } },
  ancienne: { fichier: 'ancienne', jouable: true, titre: 'Petite ancienne', usage: 'courant', poids: .7, age: .8, teintes: PASSEES },
  populaire: { fichier: 'populaire', jouable: true, titre: 'Populaire des années 80', usage: 'courant', poids: 1.6, age: .95, teintes: PASSEES, jantes: 'populaire' },
  limousine: { fichier: 'limousine', jouable: true, titre: 'Grande berline', usage: 'courant', poids: .5, teintes: NOIRES, jantes: 'chic' },
  sportive: { fichier: 'sportive', jouable: true, titre: 'Coupé sportif', usage: 'courant', poids: .15, teintes: VIVES, jantes: 'sport' },
  gt: { fichier: 'gt', jouable: true, titre: 'Grand tourisme', usage: 'courant', poids: .3, teintes: VIVES, jantes: 'sport' },
  bolide: { fichier: 'bolide', jouable: true, titre: 'Bolide', usage: 'courant', poids: .06, teintes: VIVES, jantes: 'sport', hasard: { aileron: .5 } },
  cabriolet: { fichier: 'cabriolet', jouable: true, titre: 'Cabriolet', usage: 'courant', poids: .35, teintes: VIVES, jantes: 'sport' },
  moto: { fichier: 'moto', deuxRoues: true, jouable: true, titre: 'Roadster', usage: 'deux_roues', poids: 1.2, teintes: MOTOS, physique: 'moto', jantes: 'aucune' },
  moto_sport: { fichier: 'moto_sport', deuxRoues: true, jouable: true, titre: 'Moto sportive', usage: 'deux_roues', poids: .6, teintes: MOTOS, physique: 'moto', jantes: 'aucune' },
  moto_trail: { fichier: 'moto_trail', deuxRoues: true, jouable: true, titre: 'Grande routière', usage: 'deux_roues', poids: .8, teintes: MOTOS, physique: 'moto', jantes: 'aucune', hasard: { galerie: .5 } },
  scooter: { fichier: 'scooter', deuxRoues: true, jouable: true, titre: 'Scooter', usage: 'deux_roues', poids: 1.6, teintes: ['#4a6f73', '#e4dfd0', '#a3171c', '#0f1012', '#9db0a5', '#c7a019'], physique: 'moto', jantes: 'aucune', hasard: { galerie: .5 } },
  scooter_gt: { fichier: 'scooter_gt', deuxRoues: true, jouable: true, titre: 'Grand scooter', usage: 'deux_roues', poids: 1.4, teintes: ['#0f1012', '#e7e7e4', '#5b5f64', '#1f3557'], physique: 'moto', jantes: 'aucune', hasard: { coffre_toit: .45 } },
  trottinette: { fichier: 'trottinette', deuxRoues: true, jouable: true, titre: 'Trottinette électrique', usage: 'deux_roues', poids: 1, teintes: ['#0f1012', '#a3171c', '#5b5f64', '#38618f'], physique: 'velo', jantes: 'aucune' },
  velo: { fichier: 'velo', deuxRoues: true, jouable: true, titre: 'Vélo de ville', usage: 'deux_roues', poids: 2, teintes: VELOS, physique: 'velo', jantes: 'aucune' },
  velo_libre: { fichier: 'velo_libre', fixe: true, deuxRoues: true, jouable: true, titre: 'Vélo en libre-service', couleur: '#b4161c', teintes: ['#b4161c'], usage: 'deux_roues', poids: 1.8, physique: 'velo', jantes: 'aucune' },
  velo_course: { fichier: 'velo_course', deuxRoues: true, jouable: true, titre: 'Vélo de course', usage: 'deux_roues', poids: .7, teintes: VELOS, physique: 'velo', jantes: 'aucune' },
  taxi: { fichier: 'berline', livree: 2, toit: 'lumineux', couleur: '#101114', jouable: true, titre: 'Taxi', usage: 'taxi' },
  police: { fichier: 'suv', livree: 1, toit: 'rampe', couleur: '#eceef0', jouable: true, titre: 'Voiture de police', usage: 'police', options: [] },
  police_berline: { fichier: 'break', livree: 1, toit: 'rampe', couleur: '#eceef0', jouable: true, titre: 'Break de police', usage: 'secours', options: [] },
  police_moto: { fichier: 'moto_trail', deuxRoues: true, livree: 1, couleur: '#eceef0', jouable: true, titre: 'Moto de police', usage: 'secours', options: ['galerie'], physique: 'moto', jantes: 'aucune' },
  fourgon_police: { fichier: 'fourgon_secours', livree: 1, couleur: '#eceef0', jouable: true, titre: 'Fourgon de police', usage: 'secours' },
  intervention: { fichier: 'intervention', livree: 8, couleur: '#1a2230', jouable: true, titre: 'Véhicule d’intervention', usage: 'secours', physique: 'camion' },
  ambulance: { fichier: 'fourgon_secours', livree: 5, couleur: '#f1f1ee', jouable: true, titre: 'Ambulance', usage: 'secours' },
  pompiers: { fichier: 'fourgon_secours', livree: 6, couleur: '#b30f12', jouable: true, titre: 'Fourgon de pompiers', usage: 'secours' },
  pompiers_echelle: { fichier: 'echelle', livree: 6, couleur: '#b30f12', jouable: true, titre: 'Grande échelle', usage: 'secours', physique: 'camion' },
  marche: { fichier: 'marche', jouable: true, titre: 'Camion de marché', usage: 'marche', physique: 'camion', teintes: [{ couleur: '#ece7da', couleur2: '#2f5d3a', motif: 'toit' }, { couleur: '#f0eee6', couleur2: '#a3171c', motif: 'toit' }] },
  camion: { fichier: 'camion', jouable: true, titre: 'Camion', couleur: '#e9e9e6', usage: 'ville', physique: 'camion' },
  benne: { fichier: 'benne', livree: 7, couleur: '#3c7a45', jouable: true, titre: 'Benne à ordures', usage: 'ville', physique: 'camion' },
  bus: { fichier: 'bus', teintes: BUS, jantes: 'aucune', jouable: true, titre: 'Bus', usage: 'transport', physique: 'camion' },
  zodiac: { fichier: 'zodiac', jouable: true, titre: 'Semi-rigide', usage: 'eau', teintes: ['#5b5f64', '#a3171c', '#0f1012', '#d9560f'], physique: 'bateau', jantes: 'aucune' },
  vedette: { fichier: 'vedette', jouable: true, titre: 'Vedette', usage: 'eau', teintes: ['#6b2a1c', '#1f3557', '#e7e7e4', '#0f1012'], physique: 'bateau', jantes: 'aucune' },
  police_vedette: { fichier: 'zodiac', fixe: true, jouable: true, titre: 'Semi-rigide de la police', couleur: '#1a2230', usage: 'eau', physique: 'bateau', jantes: 'aucune' },
  barque: { fichier: 'barque', jouable: true, titre: 'Barque', usage: 'eau', teintes: ['#2f5d3a', '#8c2f28', '#38618f', '#c9c4b4'], physique: 'bateau', jantes: 'aucune', hasard: { rames: 1 } },
  aviron: { fichier: 'aviron', jouable: true, titre: 'Skiff d’aviron', usage: 'eau', teintes: ['#a3171c', '#1f3557', '#c7a019'], physique: 'bateau', jantes: 'aucune' },
  peniche: { fichier: 'peniche', jouable: true, titre: 'Péniche', usage: 'eau', teintes: ['#1d3b2c', '#1f2f4a', '#3a1418', '#1c1e22'], physique: 'bateau', jantes: 'aucune' },
  peniche_fete: { fichier: 'peniche_fete', fixe: true, jouable: true, titre: 'Péniche dansante', usage: 'eau', couleur: '#101114', physique: 'bateau', jantes: 'aucune' },
  helico: { fichier: 'helico', jouable: true, titre: 'Hélicoptère', usage: 'air', teintes: ['#a3171c', '#e7e7e4', '#1f3557', '#c7a019'], physique: 'helico', jantes: 'aucune' },
  helico_police: { fichier: 'helico', livree: 8, couleur: '#1a2f66', jouable: true, titre: 'Hélicoptère de police', usage: 'air', physique: 'helico', jantes: 'aucune' },
  montgolfiere: { fichier: 'montgolfiere', titre: 'Montgolfière', usage: 'air', teintes: [{ couleur: '#a3171c', couleur2: '#e4dfd0', motif: 'toit' }, { couleur: '#1f3557', couleur2: '#c7a019', motif: 'toit' }, { couleur: '#2f5d3a', couleur2: '#e4dfd0', motif: 'toit' }], physique: 'ballon', jantes: 'aucune' },
  trolleybus: { fichier: 'trolleybus', teintes: BUS, jouable: true, titre: 'Trolleybus articulé', usage: 'ville', physique: 'articule', suite: ['trolleybus_ar'], jantes: 'aucune' },
  trolleybus_ar: { fichier: 'trolleybus_ar', cache: true, titre: 'Trolleybus, seconde caisse', usage: 'suite', jantes: 'aucune' },
  // matériel roulant : posé sur les voies par rails.js, jamais tiré au sort ni volé
  tram_tete: { fichier: 'tram_tete', cache: true, titre: 'Tram', usage: 'rail', teintes: RAIL, physique: 'rail', jantes: 'aucune' }, tram_nacelle: { fichier: 'tram_nacelle', cache: true, titre: 'Tram', usage: 'rail', teintes: RAIL, physique: 'rail', jantes: 'aucune' }, tram_bogie: { fichier: 'tram_bogie', cache: true, titre: 'Tram', usage: 'rail', teintes: RAIL, physique: 'rail', jantes: 'aucune' },
  train_tete: { fichier: 'train_tete', cache: true, titre: 'Train régional', usage: 'rail', teintes: TRAIN, physique: 'rail', jantes: 'aucune' },
  train_inter: { fichier: 'train_inter', cache: true, titre: 'Train régional', usage: 'rail', teintes: TRAIN, physique: 'rail', jantes: 'aucune' },
  metro: { fichier: 'metro', cache: true, titre: 'Métro', usage: 'rail', teintes: METRO, physique: 'rail', jantes: 'aucune' }, metro_inter: { fichier: 'metro_inter', cache: true, titre: 'Métro', usage: 'rail', teintes: METRO, physique: 'rail', jantes: 'aucune' }, funiculaire: { fichier: 'funiculaire', cache: true, titre: 'Funiculaire', usage: 'rail', teintes: FUNI, physique: 'rail', jantes: 'aucune' },
};
/** jantes interchangeables, par genre de véhicule */
export const JANTES = { voiture: ['sport', 'multi', 'turbine', 'etoile', 'classique', 'enjoliveur', 'lames', 'aero'], sport: ['sport', 'gt', 'multi', 'lames', 'etoile'], chic: ['batons', 'multi', 'turbine', 'classique'], populaire: ['retro', 'tole', 'enjoliveur'], utilitaire: ['utilitaire', 'tole'], aucune: [] };
// parc automobile français : gris 25 %, blanc 24 %, noir 22 %, bleu 12 %, rouge 7 %, divers. m : 1 = métallisé.
export const PEINTURES = [
  ['#e7e7e4', 0, 22], ['#8b8e92', 1, 12], ['#5b5f64', 1, 9], ['#c3c5c7', 1, 7], ['#0f1012', 0, 12], ['#1c1e22', 1, 9], ['#1f3557', 1, 8], ['#38618f', 1, 4], ['#6d1218', 1, 4], ['#a3171c', 0, 3], ['#cbbfa7', 1, 2], ['#3d4a3d', 1, 2], ['#7a4a2a', 1, 1], ['#c7a019', 0, 1], ['#4a6f73', 1, 2],
];
export function peintureAuHasard(r) { const t = PEINTURES.reduce((a, p) => a + p[2], 0); let x = r * t; for (const p of PEINTURES) { x -= p[2]; if (x <= 0) return p; } return PEINTURES[0]; }
/** Une peinture est métallisée si elle est dans la liste comme telle, sinon d'après sa saturation. */
export function metallise(hex) { const p = PEINTURES.find((q) => q[0] === hex); if (p) return p[1]; const a = rvb(hex).map((x) => x * 255), mx = Math.max(...a), mn = Math.min(...a); return mx > 225 && mx - mn < 25 ? 0 : mx < 30 ? 0 : mx - mn > 110 ? 0 : 1; }
/** couleur réellement portée : les livrées et les modèles « fixe » gardent la leur ; un modèle à deux tons tire l'une de ses paires si le jeu ne demande qu'une couleur simple */
export function teinteDe(d, couleur, graine = 0) { if (d.couleur && (d.livree || d.fixe)) return d.couleur; const t = d.teintes; if (t?.length && typeof t[0] === 'object' && typeof couleur !== 'object') return t[Math.floor(((graine * 7919) % 1) * t.length)]; return couleur || d.couleur || (t && t[Math.floor(((graine * 7919) % 1) * t.length)]) || '#8b8e92'; }
const rvb = (h) => { const n = parseInt(String(h).replace('#', ''), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((x) => x / 255); }, lin = (x) => (x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4);
export const lineaire = (h) => rvb(h).map(lin);
/** peinture complète : couleur '#rrggbb' ou { couleur, finition: 'laque'|'metal'|'nacre'|'mat', couleur2, motif } */
export function finition(p) { const o = typeof p === 'object' && p ? p : { couleur: p }; const c = o.couleur || '#8b8e92', f = { laque: 0, metal: 1, nacre: 2, mat: 3 }[o.finition]; return { hex: c, c: lineaire(c), fin: f ?? metallise(c), c2: o.couleur2 ? lineaire(o.couleur2) : [.01, .01, .011], motif: { aucun: 0, toit: 1, bandes: 2, bas: 3, flanc: 4 }[o.motif] ?? (o.couleur2 ? 1 : 0), couleur2: o.couleur2, nomMotif: o.motif }; }
export function metsPeinture(reg, l, v) { const p = v.peinture; reg.met(l, 0, p.c[0], p.c[1], p.c[2], p.fin); reg.met(l, 1, p.c2[0], p.c2[1], p.c2[2], p.motif); }
let connu = () => true, pret = () => true, demande = () => {};
/** posé par index.js : (fichier) => fabriqué ? ; chargé ? ; à charger pour plus tard */
const LISTES = new Map(); // modèles et poids, une fois pour toutes par usage, quartier et moment : à l'arrivée dans un lieu, cent tirages se suivent
export const reglesConnus = (f, p, d) => { connu = f; LISTES.clear(); if (p) pret = p; if (d) demande = d; };
const HORS = { roule: (m) => m.usage === 'courant', gare: (m) => m.usage === 'courant', deux_roues: (m) => m.usage === 'deux_roues' };
/** Tire un véhicule au sort : usage 'roule' (dont 14 % de deux-roues), 'gare' ou 'deux_roues' ; r = nombre ou fonction de hasard 0..1, c = { route (classe de voie), quartier, heure, postures }.
 *  postures : à mettre à true quand le jeu sait asseoir quelqu'un d'après fiche.conducteur.posture. Sans cela, seulement un vélo et un scooter simples : les autres deux-roues faisaient lever une exception au moment d'asseoir leur conducteur. */
export function tireVehicule(usage = 'roule', r = Math.random, c = {}) {
  const h = typeof r === 'function' ? r : ((s) => () => { s = (s * 16807 + .5) % 1; return s; })(r), nuit = c.heure !== undefined && (c.heure > 22 || c.heure < 6), cle = `${usage}|${c.quartier}|${nuit}|${!!c.postures}`; let L = LISTES.get(cle);
  if (!L) LISTES.set(cle, (L = Object.entries(MODELES).filter(([, m]) => (HORS[usage] || HORS.roule)(m) && connu(m.fichier)).filter(([k]) => usage !== 'deux_roues' || c.postures || k === 'velo' || k === 'scooter').map(([k, m]) => [k, (m.poids || 1) * (m.quartier?.[c.quartier] ?? 1) * (nuit && m.nuit !== undefined ? m.nuit : 1)])));
  if (usage === 'roule' && !c.sansDeuxRoues && h() < .14) return tireVehicule('deux_roues', h, c);
  const pioche = (l) => { let x = h() * l.reduce((a, q) => a + q[1], 0); for (const [k, p] of l) { x -= p; if (x <= 0) return k; } return l[0][0]; };
  // un modèle absent est demandé pour la suite, et la rue montre un de ceux qui sont là
  let nom = pioche(L); if (!pret(MODELES[nom].fichier)) { demande(MODELES[nom].fichier); const P = L.filter(([k]) => pret(MODELES[k].fichier)); if (P.length) nom = pioche(P); } const m = MODELES[nom]; return { modele: nom, couleur: m.teintes ? m.teintes[Math.floor(h() * m.teintes.length)] : m.couleur && h() < .7 ? m.couleur : peintureAuHasard(h())[0], options: undefined };
}
