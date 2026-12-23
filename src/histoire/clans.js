// Les quatre clans et les hommes de Valfleury : territoires, véhicules, tenues, armes, réactions. Données pures, plus trois fonctions. Bible : § 7.
//   clanA(x, z) -> clé ou null    membre(cle, r) -> fiche d'acteur prête pour m.acteur / jeu.acteurs.cree    relation(save, cle, delta?) -> -100..100
// zones : polygones [[x, z], …] en repère du jeu ; rives : bandes le long d'une ligne (les quais) { ligne, large }.
const C = (o) => o;
export const CLANS = {
  soyeux: C({
    nom: 'Les Soyeux', maison: 'Maison Aubépin et Fils', depuis: 1774, couleur: '#b7a4c4', chef: 'hortense', seconds: ['edmond', 'foulques'], affaire: 'Prêts, viagers, ventes aux enchères, soie trop ancienne pour être vraie', methode: 'La lettre recommandée. Puis Edmond.', craint: 'Le scandale',
    zones: [[[-262, 70], [120, 95], [330, 60], [335, 300], [210, 600], [-60, 660], [-330, 640], [-545, 560], [-452, 380], [-330, 190]]], coeur: [-409, 447],
    vehicules: [['ancienne', '#17181b'], ['berline', '#17181b'], ['berline', '#2a2230'], ['break', '#1d1d22']], membres: ['portegant'], avatars: 'business-male-05 business-male-02 business-male-06 business-male-07', tenue: { manteau: 1, echarpe: 1, longueur: 0.55, couleurs: { manteau: 0xb08d57, echarpe: 0x5b3a62, bas: 0x24242a } },
    armes: [['revolver', 5], ['pistolet', 4], ['carabine', 1]], gros: ['carabine', 'precision'], vie: 75, precision: 0.5, humeur: { patience: 9, appelle: true, poursuit: 60, police: 'jamais' }, salut: 'menace', heures: [8, 22],
  }),
  mutuelle: C({
    nom: 'La Mutuelle', maison: 'Société de secours mutuels des Pentes', depuis: 1828, couleur: '#5f86b8', chef: 'solene', seconds: ['bebert', 'basile'], affaire: 'Cambriolages redistributifs, alambics, caves à champignons', methode: 'Le vote à main levée.', craint: 'L’absence de quorum',
    zones: [[[-60, -1240], [150, -1190], [300, -1230], [430, -1420], [470, -1700], [440, -1960], [250, -2330], [-190, -2330], [-420, -1980], [-430, -1640], [-330, -1370], [-190, -1260]]], coeur: [165, -1600],
    vehicules: [['utilitaire', '#6f7f92'], ['utilitaire', '#8a8f86'], ['velo', '#2c5b9a'], ['scooter', '#45505c'], ['break', '#6d3a34']], membres: ['mutualiste'], avatars: 'male-adult-06 female-adult-14 delivery-male-01 male-adult-10 female-adult-08', tenue: { bonnet: 1, manteau: 1, couleurs: { manteau: 0x33507a, haut: 0x2f3b4e, bas: 0x3a3d42 } },
    armes: [['batte', 4], ['cle', 3], ['pistolet', 2], ['pompe', 1]], gros: ['cocktail', 'pompe'], vie: 70, precision: 0.3, humeur: { patience: 14, appelle: true, poursuit: 45, police: 'jamais' }, salut: 'menace', heures: [0, 24],
  }),
  mariniers: C({
    nom: 'Les Mariniers', maison: 'Compagnie Ravat', depuis: 'toujours', couleur: '#4f8f9a', chef: 'gaston', seconds: ['loire', 'isere', 'durance'], affaire: 'Ce qui passe par l’eau : truffes, civelles, voitures en conteneur', methode: 'La mise à l’eau.', craint: 'Les crues',
    rives: [{ ligne: [[-120, -1130], [-60, -860], [-28, -560], [-90, -330], [-230, -130], [-330, 110], [-455, 330], [-572, 560], [-700, 900]], large: 34 }, { ligne: [[500, -1900], [470, -1500], [520, -1150], [540, -800], [480, -420], [410, -60], [360, 260], [250, 640]], large: 36 }], zones: [[[-1250, 1550], [-1000, 1500], [-960, 1900], [-1230, 1930]], [[150, 3300], [900, 3300], [900, 4900], [150, 4900]]], coeur: [-560, 560],
    vehicules: [['utilitaire', '#24384f'], ['suv', '#2c4a4e'], ['utilitaire', '#c9a227']], membres: ['marinier'], avatars: 'delivery-male-01 male-adult-05 male-adult-12 male-adult-18', tenue: { manteau: 1, bonnet: 1, couleurs: { manteau: 0xc9a227, haut: 0x24384f, bas: 0x20242c } },
    armes: [['pompe', 4], ['batte', 3], ['pistolet', 2]], gros: ['pompe', 'lance_grenades'], vie: 95, precision: 0.34, humeur: { patience: 6, appelle: true, poursuit: 70, police: 'jamais' }, salut: 'menace', heures: [0, 24],
  }),
  bienveillance: C({
    nom: 'Bienveillance', maison: '« Et si on prenait soin de vous ? »', depuis: 2021, couleur: '#79c2a0', chef: 'come', seconds: ['clarisse', 'loic'], affaire: 'Le racket par abonnement', methode: 'L’écoute active.', craint: 'Les avis à une étoile',
    zones: [[[900, -1500], [1700, -1650], [2250, -1300], [2250, 80], [1150, 60], [880, -420]], [[1000, -2300], [1900, -2300], [1900, -3000], [1000, -3000]]], coeur: [1680, -401],
    vehicules: [['suv', '#f2f2ee'], ['scooter', '#f2f2ee'], ['compacte', '#f2f2ee']], membres: ['collaborateur'], avatars: 'male-adult-07 male-adult-02 male-adult-10 female-adult-08 female-adult-07', tenue: { couleurs: { haut: 0xd8d6cf, bas: 0x2a2c31, divers: 0x79c2a0 } },
    armes: [['impulsion', 4], ['pm', 3], ['matraque', 2]], gros: ['pm', 'assaut'], vie: 65, precision: 0.38, humeur: { patience: 18, appelle: true, poursuit: 90, police: 'parfois' }, salut: 'menace', heures: [7, 23],
  }),
  /** pas un clan : les façadiers de Valfleury. Ils regardent. On ne les remarque pas, au début. */
  ravaleurs: C({ nom: 'Les Ravaleurs', maison: 'Groupe Valfleury', couleur: '#cfcfca', chef: 'valfleury', seconds: ['crepi'], cache: true, zones: [], coeur: [-2180, -2480], vehicules: [['utilitaire', '#f4f3ee']], membres: ['ravaleur'], avatars: 'male-adult-18 male-adult-12 delivery-male-01', tenue: { couleurs: { haut: 0xe8e6e0, bas: 0xe8e6e0 } }, armes: [['pistolet', 3], ['pied_de_biche', 2]], gros: ['precision', 'assaut'], vie: 90, precision: 0.55, humeur: { patience: 3, appelle: false, poursuit: 120, police: 'jamais' }, salut: 'menace', heures: [0, 24] }),
};
for (const k in CLANS) CLANS[k].cle = k;

const dansPoly = (P, x, z) => { let d = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) d = !d; } return d; };
const aLigne = (L, x, z) => { let b = 1e9; for (let i = 1; i < L.length; i++) { const [ax, az] = L[i - 1], ex = L[i][0] - ax, ez = L[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))); b = Math.min(b, Math.hypot(x - ax - ex * t, z - az - ez * t)); } return b; };
/** à qui est ce trottoir ? les quais d'abord, puis les quartiers */
export function clanA(x, z) { for (const k of ['mariniers', 'soyeux', 'mutuelle', 'bienveillance']) { const c = CLANS[k]; if (c.rives?.some((r) => aLigne(r.ligne, x, z) < r.large)) return k; } for (const k of ['soyeux', 'mutuelle', 'bienveillance', 'mariniers']) if (CLANS[k].zones.some((P) => dansPoly(P, x, z))) return k; return null; }
const pese = (l, r) => { const t = l.reduce((s, q) => s + q[1], 0); let u = r() * t; for (const [k, p] of l) if ((u -= p) <= 0) return k; return l[0][0]; };
/** fiche d'un membre ordinaire */
export function membre(cle, r = Math.random, o = {}) { const c = CLANS[cle], a = c.avatars.split(' '); return { qui: c.membres[0], camp: cle, avatar: a[Math.floor(r() * a.length)], habits: c.tenue, vie: c.vie, precision: c.precision, arme: pese(c.armes, r), ...o }; }
export const vehiculeDe = (cle, r = Math.random) => { const l = CLANS[cle].vehicules, [modele, couleur] = l[Math.floor(r() * l.length)]; return { modele, couleur }; };

/** ce que chaque maison pense de nous ; certaines décisions de l'histoire pèsent dès le départ */
export function relation(save, cle, delta = 0, raison = '') { const R = (save.relations ||= { soyeux: 0, mutuelle: 5, mariniers: -10, bienveillance: -15, ravaleurs: 0 }); if (delta) { R[cle] = Math.max(-100, Math.min(100, (R[cle] || 0) + delta)); void raison; } return R[cle] || 0; }
export const HUMEUR = (n) => (n <= -60 ? 'ennemi' : n <= -25 ? 'hostile' : n < 25 ? 'mefiant' : n < 60 ? 'cordial' : 'ami');
/** ce que changent les missions et les choix : [clan, points] */
export const EFFETS = { h02: [], h04: [['soyeux', 12]], h05: [['mutuelle', 25]], h06: [['bienveillance', -30]], h07: [['soyeux', -15]], h11d: [['soyeux', -35]], h12: [['mariniers', -20]] };
