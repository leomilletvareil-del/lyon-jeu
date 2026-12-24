// Les sociétés de La Corbeille : toutes inventées. `conseil` dit ce qui les fait bouger : la ville bouge, le cours aussi.
export const SOCIETES = [
  { cle: 'zou', sigle: 'ZOU', nom: 'Zou', base: 24, nerf: 0.020, metier: 'Des chauffeurs qui viennent. Souvent.', conseil: 'Monte quand les clients descendent contents.' },
  { cle: 'tole', sigle: 'TOLE', nom: 'Tôle & Tendresse', base: 46, nerf: 0.014, metier: 'Carrosserie. Quatorze ateliers, aucun jugement.', conseil: 'Monte quand ça cogne.' },
  { cle: 'vent', sigle: 'VENT', nom: 'Courant d’Air & Fils', base: 31, nerf: 0.015, metier: 'Vitriers depuis trois générations de cailloux.', conseil: 'Monte à chaque vitre cassée.' },
  { cle: 'bequille', sigle: 'BEQ', nom: 'Béquille', base: 9, nerf: 0.045, metier: 'Trottinettes en libre abandon.', conseil: 'Personne ne sait pourquoi ça bouge. Eux non plus.' },
  { cle: 'cochonnet', sigle: 'COCH', nom: 'Cochonnet Participations', base: 58, nerf: 0.009, metier: 'Boules, cochonnets et apéritif.', conseil: 'Monte les soirs de belle partie.' },
  { cle: 'soie', sigle: 'PSOI', nom: 'Presque Soie', base: 17, nerf: 0.018, metier: 'Foulards cent pour cent presque soie.', conseil: 'Monte quand le quartier s’habille.' },
  { cle: 'bocal', sigle: 'BOCA', nom: 'Brouillard en Bocal', base: 5, nerf: 0.060, metier: 'L’air de la Saône, à emporter.', conseil: 'Monte par temps gris. Ça arrive.' },
  { cle: 'pente', sigle: 'PENT', nom: 'Pente Douce Immobilier', base: 120, nerf: 0.008, metier: 'Des appartements avec vue sur l’escalier.', conseil: 'Monte quand quelqu’un achète un local.' },
];
/** ce qui se dit ; sens : 1 hausse, -1 baisse si c'est vrai (deux fois sur trois) ; oui et non : ce qu'on lit quand ça se confirme, ou pas */
export const RUMEURS = [
  { s: 'zou', sens: 1, t: 'Zou aurait trouvé un chauffeur qui connaît les sens uniques.', oui: 'Il existe. Il s’appelle Bernard.', non: 'Il connaissait celui de sa rue.' },
  { s: 'zou', sens: -1, t: 'Un client de Zou serait toujours à bord. Depuis mardi.', oui: 'On l’a retrouvé. Il a mis deux étoiles.', non: 'Il attendait juste la fin de la chanson.' },
  { s: 'tole', sens: 1, t: 'Du verglas annoncé montée de Choulans. Tôle & Tendresse rouvre deux ateliers.', oui: 'Onze voitures. Aucune blessée, toutes vexées.', non: 'Il a fait douze degrés.' },
  { s: 'tole', sens: -1, t: 'Une ligue de conducteurs prudents se réunirait en secret.', oui: 'Ils sont neuf. Ils roulent à trente.', non: 'Ils se sont rentrés dedans sur le parking.' },
  { s: 'vent', sens: 1, t: 'Un tournoi de boules se tiendrait devant une galerie de verre.', oui: 'Trois carreaux. Dans les deux sens du terme.', non: 'Le tournoi a été déplacé. Les gens vieillissent.' },
  { s: 'vent', sens: -1, t: 'Courant d’Air & Fils aurait livré une vitrine sans la vitre.', oui: 'Le client trouvait ça très propre.', non: 'C’était une porte ouverte.' },
  { s: 'bequille', sens: -1, t: 'On aurait repêché une flotte entière de Béquille sous un pont.', oui: 'Deux cent quatorze. L’entreprise parle de « stationnement profond ».', non: 'C’étaient des vélos. Autre entreprise, même pont.' },
  { s: 'bequille', sens: 1, t: 'Béquille lancerait une trottinette qui tient debout.', oui: 'Elle tient. Onze secondes.', non: 'Elle tenait contre un mur.' },
  { s: 'cochonnet', sens: 1, t: 'Cochonnet Participations préparerait un apéritif de huit heures.', oui: 'Le Code du travail a trinqué.', non: 'Il en a duré neuf. Personne n’a rien signé.' },
  { s: 'cochonnet', sens: -1, t: 'Un lot de cochonnets serait carré.', oui: 'Ils ne roulent pas. Ils réfléchissent.', non: 'C’étaient des dés.' },
  { s: 'soie', sens: 1, t: 'Presque Soie habillerait une vedette. Presque une vedette.', oui: 'Elle présente la météo. Très bien, d’ailleurs.', non: 'Elle a dit : « Ça gratte. »' },
  { s: 'soie', sens: -1, t: 'Un foulard Presque Soie aurait fondu devant un radiateur.', oui: 'Le radiateur va bien.', non: 'C’était du beurre. L’enquête continue.' },
  { s: 'bocal', sens: 1, t: 'Un critique aurait trouvé au brouillard « une belle longueur en bouche ».', oui: 'Rupture de stock. Le ciel fait ce qu’il peut.', non: 'Il parlait du bocal.' },
  { s: 'bocal', sens: -1, t: 'Un bocal ouvert serait vide.', oui: 'Tous, en fait. Depuis le début.', non: 'Il fallait regarder plus longtemps.' },
  { s: 'pente', sens: 1, t: 'Pente Douce vendrait un studio avec ascenseur.', oui: 'Un vrai. Il monte presque jusqu’en haut.', non: 'C’était un monte-plats.' },
  { s: 'pente', sens: -1, t: 'Un appartement Pente Douce aurait glissé d’un étage.', oui: 'Le voisin du dessous a maintenant une mezzanine.', non: 'C’était le moral du propriétaire.' },
];
