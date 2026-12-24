// Tous les lieux de l'histoire, en repère du jeu (x = est, z = sud, mètres depuis la statue de Louis XIV ; cap 0 = vers le sud).
// Points vérifiés sur la vraie carte par tools/histoire/verifie.mjs : hors immeuble, hors eau, joignables.
//   pied : [x, z, cap]   auto : [x, z, cap] (où l'on se gare)   Les intérieurs se nomment « cle:point » (docs/equipes/interieurs.md).
const L = (nom, rue, pied, auto = null, o = {}) => ({ nom, rue, x: pied[0], z: pied[1], cap: pied[2] ?? 0, auto, ...o });
/** portes des intérieurs de l'histoire (secours si l'équipe INTÉRIEURS n'est pas là) : [x, z, cap vers la rue] */
export const PORTES_INTERIEURS = {
  bouchon: [74.91, -1338.26, 0.234], canut_zef: [287.78, -1807.45, 1.013], canut_zelie: [311.28, -1940, 1.569], atelier_fine: [-510.43, -117.54, -1.694], hotel_aubepin: [-410.05, 449.1, 2.704], ficelle: [-309.75, -852.07, -1.493], notaire: [-305.65, 451.18, -2.031], quincaillerie: [300.33, -1230.48, -1.365],
  surete: [-260.75, 415.31, -0.406], garage_marguerite: [-138.98, -1736.63, -3.096], banque: [350.45, -832.6, 1.558], cour_voraces: [161.7, -1595.32, -2.776], cave: [-380.01, -805.12, -1.525], galerie: [-3.83, -1388.15, -2.944], carriere: [-879, -971.6, -2.74], opera: [312, -1096.1, 0.195], chambre: [62, -588, 0],
};
/** un lieu dont le point à pied est le trottoir devant la porte d'un intérieur, face à la porte */
const I = (nom, rue, interieur, auto) => { const [x, z, c] = PORTES_INTERIEURS[interieur]; return L(nom, rue, [x + Math.sin(c) * 2.3, z + Math.cos(c) * 2.3, c > 0 ? c - Math.PI : c + Math.PI], auto, { interieur }); };

export const LIEUX = {
  // ---------- pentes et plateau de la Croix-Rousse
  bouchon: I('Chez Mado', 'Rue René-Leynaud', 'bouchon', [95.7, -1341.4, 1.8]),
  thiaffait_bas: L('Passage Thiaffait, en bas', 'Rue René-Leynaud', [57.6, -1334.1, 3.1]),
  thiaffait_cour: L('Cour du passage Thiaffait', 'Passage Thiaffait', [52, -1350, 0.2]),
  cave_burdeau: I('La cave de Lucien', 'Rue Burdeau', 'galerie', [-9.6, -1391.6, -1.4]),
  rue_burdeau: L('Rue Burdeau', 'Rue Burdeau', [20, -1399, -1.4], [20, -1396.8, -1.4]),
  voraces: L('Cour des Voraces', 'Place Colbert', [165, -1600, 2.6], [175.5, -1609.7, 2.6], { interieur: 'cour_voraces' }),
  colbert: L('Place Colbert', 'Place Colbert', [190, -1618, -1.2], [194.4, -1621.5, -1.2]),
  chardonnet: L('Place Chardonnet', 'Place Chardonnet', [120, -1430, 0.6], [122, -1414.2, 1.6]),
  sathonay: L('Place Sathonay', 'Place Sathonay', [-158, -1250, 1.2], [-141.9, -1250.2, 0]),
  boules: L('Le terrain de boules', 'Place Sathonay', [-164, -1240, 1.4]),
  pharmacie: L('Une pharmacie des pentes', 'Rue Imbert-Colomès', [48, -1511.6, 0], null, { vrai: true }),
  terme: L('Rue Terme', 'Rue Terme', [-100.3, -1310.8, 0.2]),
  garage_paulo: I('Le garage de Paulo', 'Rue de Crimée', 'garage_marguerite', [-141.3, -1741, 1.6]),
  belvedere: L('Le belvédère du Gros Caillou', 'Boulevard de la Croix-Rousse', [212.6, -1858.5, 1.57]),
  bellevue: L('Place Bellevue', 'Place Bellevue', [240.9, -1827.7, 1.5], [244.5, -1826.6, 1.5]),
  canut_zef: I('Chez Zef', 'Rue Bodin', 'canut_zef', [300.7, -1795.2, -0.6]),
  zelie: I('Chez Zélie', 'Rue Lebrun', 'canut_zelie', [315.7, -1929.9, 0]),
  gros_caillou: L('Le Gros Caillou', 'Boulevard de la Croix-Rousse', [185.6, -1864.2, 2.71], [183, -1856.6, 1.6]),
  banc_rhone: L('Un banc, face au Rhône', 'Cours d’Herbouville', [480.4, -1786.6, 1.5], [473.4, -1784.6, 3.0]),
  banc_caillou: L('Le banc du Gros Caillou', 'Esplanade du Gros Caillou', [195, -1878, 1.6]),
  grenaille: I('Quincaillerie Grenaille', 'Rue du Griffon', 'quincaillerie', [238.6, -1282.5, 2.4]),
  plateau: L('Grande Rue de la Croix-Rousse', 'Grande Rue de la Croix-Rousse', [-42, -2183, 0]),

  jardin_aubepin: L('Un jardin d’Ainay', 'Derrière un mur', [-292, 354, 0.3], null, { cour: true }),
  carriere: I('La carrière', 'Quai Pierre-Scize', 'carriere', [-886.4, -987.5, 1.95]),

  // ---------- Presqu'île
  opera: I('L’Opéra, entrée des artistes', 'Rue Joseph-Serlin', 'opera', [291.6, -1086.2, 2.1]),
  opera_cote: L('Derrière l’Opéra', 'Rue Joseph-Serlin', [300, -1089, 2.1], [291.6, -1086.2, 2.1]),
  terreaux: L('Place des Terreaux', 'Place des Terreaux', [150, -1075, 1.5], [114.4, -1059.9, 1.6]),
  plaque_terreaux: L('La plaque des Terreaux', 'Place des Terreaux', [110, -1085, 1.5], [114.4, -1059.9, 1.6]),
  bourse: L('Rue de la Bourse, face à la banque', 'Rue de la Bourse', [361.6, -838, -1.5], [357.9, -839, 3.1], { interieur_vu: 'banque' }),
  bourse_service: L('L’entrée de service de la banque', 'Rue Neuve', [338, -844.6, 0.1], [357.9, -839.5, 3.1]),
  cave_neuve: L('La cave de la rue Neuve', 'Rue Neuve', [330, -843.5, 3.1], [357.9, -839.5, 3.1]),
  chantier: L('Le chantier des Cordeliers', 'Place des Cordeliers', [330, -652, 0.4], [331.2, -640.5, 1.6]),
  quai_antoine: L('Au bord de l’eau, quai Saint-Antoine', 'Quai Saint-Antoine', [-70.5, -498, -1.6], [-27.2, -496.7, 3.1]),
  marche: L('Le marché Saint-Antoine', 'Quai Saint-Antoine', [-52, -430, 0], [-46.2, -428.2, -0.3]),
  pecherie: L('Quai de la Pêcherie', 'Quai de la Pêcherie', [-62, -800, -1.6], [-54.6, -804.1, 3.1]),
  celestins: L('Place des Célestins', 'Place des Célestins', [-10, -185, -1.8], [-2.9, -192, 2.7]),
  porte_celestins: L('La petite porte', 'Rue de Pazzi', [-35.4, -176.7, -1.6]),
  gourju: L('Place Antonin-Gourju', 'Place Antonin-Gourju', [-172, -152, 0.8], [-186.2, -146.7, -2]),
  bellecour_ouest: L('Place Bellecour, côté Saône', 'Place Bellecour', [-108, -20, 1.6], [-135, -34, 2.8]),
  notaire: I('Étude Grandclément', 'Rue des Remparts-d’Ainay', 'notaire', [-302.3, 467, -2]),
  aubepin: I('L’hôtel Aubépin', 'Place d’Ainay', 'hotel_aubepin', [-400.5, 447.9, -2]),
  surete: I('La Sûreté', 'Rue Jarente', 'surete', [-262.8, 419.2, 1]),
  perrache_quai: L('Place Carnot, sous la gare', 'Place Carnot', [-262, 668, 0.4], [-298.4, 685.5, 1.2]),
  cote_bas: L('Le bas de la Grande-Côte', 'Montée de la Grande-Côte', [-61.6, -1331.9, 3.1]),
  cote_un: L('La montée de la Grande-Côte', 'Montée de la Grande-Côte', [-69, -1419.9, 3.1]),
  cote_deux: L('La montée de la Grande-Côte', 'Montée de la Grande-Côte', [-67.4, -1512.1, 3.1]),
  cote_haut: L('Le haut de la Grande-Côte', 'Montée de la Grande-Côte', [-64.8, -1545.7, 3.1]),
  crimee: L('Rue de Crimée', 'Rue de Crimée', [-365.2, -1728.2, 1.6]),
  austerlitz: L('Rue d’Austerlitz', 'Rue d’Austerlitz', [213.6, -1929.4, 1.2]),
  pont_guillotiere: L('Le pont de la Guillotière', 'Pont de la Guillotière', [424, 60, 1.2], [381.2, 45.3, 2.9], { pont: true }),
  ampere: L('Place Ampère', 'Place Ampère', [-201.3, 509.4, 0.4], [-198, 517.3, 1.2]),
  roi: L('Sous la queue du cheval', 'Place Bellecour', [3.5, 7, 0]),
  fresque: L('La fresque des Lyonnais', 'Quai Saint-Vincent', [-353, -1129.5, 2.6]),
  pont_bonaparte: L('Pont Bonaparte', 'Pont Bonaparte', [-240, -163, -1.9], null, { pont: true }),

  // ---------- Vieux Lyon, Fourvière
  saint_just: L('Le parvis de Saint-Just', 'Rue des Farges', [-922.5, 186.5, -2.57], [-921.5, 166.4, 2.2]),
  trois_maries: L('Place de la Baleine', 'Rue Saint-Jean', [-352, -520, 3.1]),
  longue_a: L('La Longue Traboule, côté rue Saint-Jean', 'Rue Saint-Jean', [-366.8, -462.4, -1.6]),
  longue_b: L('La Longue Traboule, côté rue du Bœuf', 'Rue du Bœuf', [-444, -488, -1.6]),
  cour_basile: L('Une cour en cul-de-sac', 'Rue du Bœuf', [-484, -520, 2.6], null, { cour: true }),
  atelier: I('L’atelier de Fine', 'Rue Saint-Georges', 'atelier_fine', [-471.1, -106.9, -0.3]),
  comtesse: L('Devant l’atelier', 'Rue Saint-Georges', [-512.4, -126, 0.1]),
  helene: L('Chez Hélène', 'Montée Saint-Barthélemy', [-492, -603, 0.4], [-491.3, -602.4, 0.2]),
  esplanade: L('L’esplanade, en haut de la colline', 'Place de Fourvière', [-724, -541, 1.75]),
  haut_chazeaux: L('En haut de la montée des Chazeaux', 'Montée Saint-Barthélemy', [-538, -540, 1.0], [-546.4, -524.7, 0.5]),
  bas_chazeaux: L('En bas de la montée des Chazeaux', 'Rue Tramassac', [-463, -462, -1.8]),
  ficelle: I('Le Théâtre de la Ficelle', 'Rue de l’Angile', 'ficelle', [-304.5, -844.5, 1.8]),
  peniche: L('La Revanche', 'Quai Maréchal-Joffre', [-560, 560, -1.2], [-557, 561.1, 0.6]),
  fourriere: L('La fourrière', 'Quai Fulchiron', [-740, 620, 0.6], [-747.3, 615.2, 0.6]),
  saint_jean: L('Place Saint-Jean', 'Place Saint-Jean', [-425, -345, 1.5]),
  quai_romain: L('La porte du quai Romain-Rolland', 'Quai Romain-Rolland', [-254.6, -690, -1.6], [-248.1, -690.3, -3.1]),
  palais: L('Le palais de justice', 'Quai Romain-Rolland', [-266.5, -395, 1.5], [-269.6, -395.4, 2.9]),

  // ---------- plus loin : acte II et suivants (coordonnées du répertoire, à confirmer quand les secteurs seront ouverts)
  gare_vaise: L('La gare de Vaise', 'Rue Laure-Diebold', [-2180, -2480, 0], null, { loin: true }),
  quai_arloing: L('Quai Arloing', 'Quai Arloing', [-1760, -1695, 0], null, { loin: true }),
  pointe: L('La pointe de la Confluence', 'Esplanade François-Mitterrand', [-985, 3205, 0], null, { loin: true }),
  darse: L('La darse de la Confluence', 'Quai Antoine-Riboud', [-1152, 1770, 0], null, { loin: true }),
  lac: L('Le lac de la Tête d’Or', 'Parc de la Tête d’Or', [1499, -2610, 0], null, { loin: true }),
  vingt_quatre: L('Les vingt-quatre colonnes', 'Quai Romain-Rolland', [-280, -440, 1.3], [-257.5, -437, 2.86]),
  passerelle_truche: L('La passerelle du palais', 'Passerelle Pierre-Truche', [-206, -418.3, -1.47], null, { pont: true }),
  mauvais_quai: L('Le bas-port, rive gauche', 'Quai Victor-Augagneur', [686, -455, 0.2], [702.5, -470, -0.05]),
  veillee: L('Une bâche, au bout du quai', 'Berges du Rhône', [653, -166, 0], null),
  embarcadere: L('L’embarcadère', 'Parc de la Tête d’Or', [1122, -2234, 0], null, { loin: true }),
  roseraie: L('La roseraie', 'Parc de la Tête d’Or', [1503, -2789, 0], null, { loin: true }),
  tour: L('La tour Bienveillance', 'Part-Dieu', [1680, -401, 0], null, { loin: true }),
  part_dieu: L('La gare de la Part-Dieu', 'Place Charles-Béraudier', [2049, -421, 0], null, { loin: true }),
  monplaisir: L('Rue du Premier-Film', 'Rue du Premier-Film', [2959, 1315, 0], null, { loin: true }),
  port: L('Le port Édouard-Herriot', 'Port Édouard-Herriot', [357, 4581, 0], null, { loin: true }),
  stade: L('Le stade de Gerland', 'Avenue Tony-Garnier', [103, 3780, 0], null, { loin: true }),
  ile_barbe: L('L’île Barbe', 'Île Barbe', [7, -4464, 0], null, { loin: true }),
};
for (const k in LIEUX) LIEUX[k].cle = k;

/** intérieurs demandés à l'équipe INTÉRIEURS, pas encore livrés : l'histoire se joue devant la porte en attendant (vide : tout est là) */
export const DEMANDES = new Set([]);

/** points d'intérieur dont l'histoire se sert, lieu par lieu (contrôlés par verifie.mjs contre lieux.json) */
export const INTERIEURS = {
  bouchon: ['comptoir', 'caisse', 'employe', 'table_1', 'table_2', 'table_3', 'table_4', 'table_5', 'table_6', 'table_7', 'table_8', 'table_patron', 'cuisine', 'cave', 'cadre', 'chambre_froide', 'telephone', 'client_1', 'client_2', 'client_3', 'couvert_1', 'couvert_2', 'couvert_3', 'sortie_secours'],
  canut_zelie: ['metier', 'banc_metier', 'bobines', 'fauteuil', 'lit', 'cuisine', 'table', 'fenetre', 'poele', 'cachette'],
  atelier_fine: ['piano_1', 'piano_2', 'piano_3', 'etabli', 'outils', 'tabouret', 'bureau', 'lit', 'fenetre', 'telephone'],
  hotel_aubepin: ['couloir', 'piano', 'canape', 'fauteuil_1', 'fauteuil_2', 'cheminee', 'bibliotheque', 'fenetre', 'office', 'bureau', 'coffre'],
  ficelle: ['guichet', 'rang_1', 'rang_2', 'rang_3', 'scene', 'castelet', 'coulisses', 'regie', 'loge', 'cintres', 'trappe', 'sortie_secours'],
  notaire: ['attente_1', 'attente_2', 'attente_3', 'secretaire', 'bureau', 'chaise_1', 'chaise_2', 'chaise_3', 'dossiers', 'coffre', 'fenetre'],
  carriere: ['entree', 'table', 'chaise_1', 'chaise_2', 'chaise_3', 'fourneau', 'porte_cochere', 'plaque', 'etai_1', 'etai_2', 'etai_3', 'etai_4', 'couvert_1', 'couvert_2', 'couvert_3', 'couvert_4', 'couvert_5', 'couvert_6', 'passerelle', 'fond'],
  opera: ['entree_artistes', 'coulisses_1', 'coulisses_2', 'coulisses_3', 'coulisses_4', 'monte_charge', 'foyer', 'cour', 'passerelle_1', 'passerelle_2', 'passerelle_3', 'loge_5', 'vestiaire', 'cloison', 'saluts'],
  chambre: ['entree_a', 'entree_b', 'lit', 'rechaud', 'radio', 'projecteur', 'etagere', 'pateres', 'pantoufles', 'table', 'porte_a', 'porte_b', 'couloir_a', 'couloir_b', 'porte_c', 'porte_d', 'escalier'],
  galerie: ['entree', 'grille_1', 'grille_2', 'champi', 'table_1', 'table_2', 'porte_fer', 'vanne', 'echelle'],
  quincaillerie: ['comptoir', 'employe', 'munitions', 'tiroirs', 'escalier', 'stand', 'cible_1', 'cible_2', 'cible_3', 'couvert_1', 'couvert_2'],
  surete: ['accueil', 'interrogatoire', 'chaise_suspect', 'chaise_policier', 'miroir', 'cellule', 'salle_des_preuves'],
  banque: ['sas', 'file', 'guichet_1', 'guichet_2', 'guichet_3', 'employe_1', 'employe_2', 'bureau_directeur', 'escalier', 'securite', 'grille', 'salle_des_coffres', 'porte_coffre', 'casier_1', 'casier_2', 'casier_3', 'mur_mitoyen', 'garde_1', 'garde_2', 'client_1', 'client_2', 'client_3', 'client_4', 'client_5', 'sortie_secours'],
};
export const lieu = (cle) => LIEUX[cle] || null;

/** Les quarante et une portes de la Grande Traboule : passages, cours et montées qui existent vraiment ; ce qu'il y a derrière est inventé.
 *  [nom, x, z, mot de Lucien]. La septième ouvre la cave de Mado ; la quarante et unième est au milieu. */
export const PORTES = [
  ['Passage Thiaffait', 52, -1356, 'La première. On n’oublie pas la première.'], ['Cour des Voraces', 164, -1601, 'Six étages d’escaliers. On m’a vu. On m’a toujours vu.'], ['Passage Mermet', 110, -1416, 'Attention à la tête. Pas la tienne, la mienne.'], ['Montée du Perron', 128, -1425, 'Un coude, une rampe, un chat.'], ['Impasse des Capucins', 41.6, -1265.3, 'Une impasse, c’est une porte timide.'],
  ['Rue Lorette', 326, -1303, 'Personne ne la connaît. Elle ne s’en plaint pas.'], ['La cave de Chez Mado', 75.4, -1335.8, 'Celle du mercredi matin.'], ['Rue Capponi', 1, -1501, 'Le numéro impair.'], ['Tables-Claudiennes', -120.1, -1488.7, 'Les Romains passaient déjà. En se plaignant.'], ['Montée de l’Amphithéâtre', -167, -1348, 'Ça sent la pierre mouillée et le lion.'],
  ['Passage de l’Abbaye', -187.3, -1214.8, 'Des dames très silencieuses. On s’entendait bien.'], ['Sous le Gros Caillou', 187.4, -1866.2, 'Sous ce qui ne bouge pas.'], ['Cour des Moirages', 311, -1337, 'On y pliait la soie. On y plie encore les gens.'], ['Montée Saint-Sébastien', 263, -1410, 'Trois paliers. Je compte pour toi.'], ['Montée de la Grande-Côte', -68, -1470, 'Par la porte que tout le monde voit.'],
  ['La cave de la rue Burdeau', -10, -1394, 'Le milieu des pentes. Pas encore le milieu.'], ['Passage des Terreaux', -5, -1034.7, 'Il fait un coude. Moi aussi.'], ['Passage Tolozan', 125, -902, 'Deux portes, un seul concierge, il dort.'], ['Le soupirail des Terreaux', 110, -1085, 'On entend les gens s’aimer au-dessus.'], ['Passage Ménestrier', 443, -858, 'Côté Rhône. L’autre pays.'],
  ['Rue Dubois', 2, -665, 'Une voûte. Un courant d’air. Rien d’autre, et c’est déjà bien.'], ['Passage des Imprimeurs', -8, -533, 'Ils travaillaient la nuit, eux aussi.'], ['Traboule du quai Saint-Antoine', 16, -525, 'Entre les poissons et les livres.'], ['Rue Thomassin', 35, -424, 'Elle ne mène nulle part. J’y vais souvent.'], ['Passage de l’Argue', 101, -373, 'La seule où je mets une cravate.'],
  ['Petit passage de l’Argue', 188.4, -390.9, 'La petite sœur.'], ['Cour des Archers', 176.3, -206.8, 'Trois marches de trop.'], ['La petite porte de la rue de Pazzi', -35.4, -176.7, 'Le mardi.'], ['Rue Moncharmont', -13, -170, 'Le théâtre est à côté. Personne n’a jamais demandé.'], ['Rue des Trois-Passages', 28, 525, 'Trois. Comme quoi, d’autres y ont pensé avant.'],
  ['Voûte d’Ainay', -456, 420, 'La plus chère. Elle le sait.'], ['Quai Romain-Rolland', -255.5, -690, 'Les pieds dans l’eau.'], ['Traboule du Gouverneur', -283, -660, 'Le gouverneur est mort. La porte ferme toujours mal.'], ['La Longue Traboule', -367, -462.4, 'La plus longue. J’y ai perdu un parapluie et une dispute.'], ['Rue du Bœuf', -443, -487, 'La même, dans l’autre sens. Ce n’est pas la même.'],
  ['Montée du Garillan', -466, -650, 'Quatre volées. Elle siffle quand il vente.'], ['Montée du Change', -441, -746, 'Un banc. Je t’y ai attendue, une fois.'], ['Montée des Chazeaux', -540, -536, 'Deux cent vingt-huit. Compte-les si tu ne me crois pas.'], ['Montée Nicolas-de-Lange', -743, -680, 'La dernière avant le ciel.'], ['Rue Saint-Georges', -512, -146, 'Celle de Joséphine. Elle ne le sait pas.'],
  ['La porte du milieu', null, null, ''],
].map(([nom, x, z, mot], i) => ({ n: i + 1, nom, x, z, mot }));

/** recale les lieux sur les vraies portes de l'équipe INTÉRIEURS, dès qu'elle est là */
export function recale(I) {
  if (!I?.lieu) return; for (const L of Object.values(LIEUX)) { const q = L.interieur && I.lieu(L.interieur); if (!q) continue; const c = q.cap || 0; L.x = q.x + Math.sin(c) * 2.3; L.z = q.z + Math.cos(c) * 2.3; L.cap = c > 0 ? c - Math.PI : c + Math.PI; }
  for (const k in PORTES_INTERIEURS) { const q = I.lieu(k); if (q) PORTES_INTERIEURS[k] = [q.x, q.z, q.cap || 0]; }
}
