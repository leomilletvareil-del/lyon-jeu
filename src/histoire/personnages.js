// Distribution de l'histoire : données pures, aucune dépendance. Bible : docs/histoire/bible.md.
//   avatar : corps disponible aujourd'hui (docs/equipes/gens.md) ; ideal : corps demandé, utilisé dès qu'il existe
//   habits : { manteau, echarpe, bonnet, sacados, sac, telephone, parapluie : 0|1, motif 0..5, longueur 0..1, couleurs { haut, bas, manteau, echarpe, divers } }
//   voix   : ce que l'équipe SON doit viser : genre h|f, âge, hauteur -3..3 (0 = milieu du genre), debit 0,8..1,25, timbre en mots
//   camp   : 'joueur' | 'civil' | 'police' | clé de clans.js ; relations : { cle: 'nature du lien' }
const P = (nom, complet, age, metier, couleur, avatar, voix, o = {}) => ({ nom, complet, age, metier, couleur, avatar, voix, habits: {}, camp: 'civil', relations: {}, ...o });
const V = (genre, age, hauteur, debit, timbre) => ({ genre, age, hauteur, debit, timbre });

export const PERSONNAGES = {
  // ---------- les jouables
  zef: P('Zef', 'Joseph Passot', 33, 'coursier', '#e0a458', 'male-adult-04', V('h', 33, 0, 1.14, 'médium, chaud, sourire dans la voix, finit ses phrases à côté'), {
    camp: 'joueur', jouable: true, lieu: 'bellevue', habits: { bonnet: 1, couleurs: { haut: 0x202124, bas: 0x3a3b36, divers: 0x2b2d31 } }, vehicule: { modele: 'utilitaire', couleur: '#e9e6dc', nom: 'Gisèle' },
    competence: 'debaroule', faiblesse: 'souterrain', relations: { mado: 'mère', lucien: 'père', fine: 'demi-sœur', jo: 'demi-sœur (il l’ignore)', durance: 'ancienne histoire', paulo: 'ami', karim: 'voix amie' } }),
  fine: P('Fine', 'Joséphine Passot', 33, 'accordeuse de pianos', '#7fa8c9', 'female-adult-07', V('f', 33, -1, 0.98, 'alto, posée, sèche, articule tout, ne crie jamais'), {
    camp: 'joueur', jouable: true, lieu: 'atelier', habits: { sac: 1, couleurs: { haut: 0x4a3026, bas: 0x4f5763, divers: 0x1a1a1c } },
    competence: 'oreille', faiblesse: 'vide', relations: { helene: 'mère', lucien: 'père', zef: 'demi-frère', jo: 'demi-sœur (elle l’ignore)', ines: 'à suivre' } }),
  jo: P('Capitaine Vallon', 'Josépha Vallon', 36, 'capitaine à la Sûreté', '#a9b4a2', 'business-female-01', V('f', 36, -2, 0.9, 'grave, basse, lente, laisse des silences'), {
    camp: 'police', jouable: true, cachee: true, lieu: 'surete', habits: { couleurs: { haut: 0x1b1c20, bas: 0x17181b } },
    competence: 'regard', faiblesse: 'seule', relations: { lucien: 'père', colette: 'mère', mouton: 'équipier', valfleury: 'la tient' } }),
  lucien: P('Lucien', 'Lucien Passot, dit la Navette', 69, 'représentant en mercerie, officiellement', '#c8bfae', 'male-adult-03', V('h', 69, -1, 0.92, 'grave, douce, amusée, un souffle en montant les marches'), {
    camp: 'joueur', lieu: 'bouchon', habits: { manteau: 1, echarpe: 1, longueur: 0.5, couleurs: { manteau: 0x2b2a2c, echarpe: 0x8c2f2a, haut: 0x6a5f52, bas: 0x24252a } }, vehicule: { modele: 'ancienne', couleur: '#17181b', nom: 'Colette' },
    relations: { mado: 'épouse', helene: 'épouse aussi', colette: 'la première', zef: 'fils', fine: 'fille', jo: 'fille', leon: 'ami de toujours', valfleury: 'ami d’enfance' } }),

  // ---------- la famille
  mado: P('Mado', 'Madeleine Passot, née Berthet', 62, 'patronne de bouchon', '#c4675a', 'female-adult-02', V('f', 62, -2, 1.05, 'rauque, forte, chaude, rire de fumeuse qui a arrêté'), { ideal: 'female-agee-02', jouable: 'h25', lieu: 'bouchon', habits: { couleurs: { haut: 0x7a3a34, bas: 0x2b2d33 } }, relations: { zef: 'fils', lucien: 'mari', helene: 'l’autre, puis l’amie' } }),
  helene: P('Hélène', 'Hélène de Saint-Rambert, dite Passot', 64, 'professeure de piano', '#8f86a8', 'business-female-02', V('f', 64, 1, 0.94, 'claire, haute, ciselée, vieille bourgeoisie, imparfait du subjonctif'), { ideal: 'female-agee-03', jouable: 'h25', lieu: 'helene', habits: { manteau: 1, echarpe: 1, couleurs: { manteau: 0x34343c, echarpe: 0x8d8c92, haut: 0x4a3a4e, bas: 0x1d1d22 } }, relations: { fine: 'fille', lucien: 'croyait l’avoir épousé', mado: 'l’autre, puis l’amie' } }),
  leon: P('Monsieur Léon', 'Léon Fayolle', 74, 'facteur retraité', '#7b86a0', 'business-male-07', V('h', 74, 1, 0.9, 'mince, polie, un peu cassée, vouvoie'), { ideal: 'security-male-01', lieu: 'leon', habits: { sac: 1, manteau: 1, couleurs: { manteau: 0x2f3a4c, haut: 0x4d5a6e, bas: 0x23262d } }, relations: { lucien: 'meilleur ami', jo: 'sait tout d’elle' } }),
  colette: P('Colette', 'Colette Vallon (1961-2007)', 46, 'projectionniste', '#d9b451', 'female-adult-05', V('f', 38, 0, 1, 'rire dans le noir'), { ideal: 'female-party-02', lieu: 'lanterne', habits: { echarpe: 1, couleurs: { echarpe: 0xd0a63c } }, relations: { lucien: 'la première', jo: 'fille' } }),

  // ---------- la fine équipe
  aime: P('Aimé', 'Aimé Vignal', 58, 'régisseur de théâtre', '#9a8c98', 'male-adult-13', V('h', 58, 0, 0.92, 'chuchotée de coulisse, précise, superstitieuse'), { ideal: 'business-male-04', lieu: 'ficelle', habits: { couleurs: { manteau: 0x17181a, bas: 0x17181a } }, relations: { valfleury: 'lui doit son théâtre' } }),
  paulo: P('Paulo', 'Paul Teyssier', 56, 'garagiste', '#6f9a86', 'male-adult-05', V('h', 56, -1, 0.95, 'grasse, hésitante, phrases jamais finies'), { ideal: 'wood-male-01', lieu: 'garage_paulo', habits: { couleurs: { haut: 0x35506b, bas: 0x2c3440 } }, relations: { zef: 'ami' } }),
  ondine: P('Ondine', 'Ondine Perrussel', 27, 'conceptrice d’applications, repentie', '#8fb8b0', 'female-adult-08', V('f', 27, 0, 0.93, 'plate, épuisée, ironie sans intonation'), { ideal: 'female-adult-12', lieu: 'lac', habits: { sacados: 1, couleurs: { manteau: 0x33363d } }, relations: { come: 'ancien patron' } }),
  grenaille: P('La Mère Grenaille', 'Marguerite Grenaille', 71, 'quincaillière, armurière, cuisinière', '#c98f5a', 'female-adult-09', V('f', 71, -1, 1.04, 'gouailleuse, gourmande, roule les mots en bouche'), { ideal: 'female-agee-09', lieu: 'grenaille', habits: { couleurs: { haut: 0x7b6a58, bas: 0x2a2b2e } }, relations: { mado: 'école de cuisine' } }),
  pinchard: P('Maître Pinchard', 'Sauveur Pinchard', 46, 'avocat', '#a06fb0', 'business-male-05', V('h', 46, 0, 1.12, 'plaideur, grand débit, tout est facturé'), { lieu: 'palais', habits: { sac: 1, couleurs: { haut: 0x5b2f6b } } }),
  grandclement: P('Maître Grandclément', 'Edmée Grandclément', 68, 'notaire', '#a8a29a', 'female-adult-13', V('f', 68, 0, 0.9, 'sèche, exacte, subordonnées en cascade'), { lieu: 'notaire', habits: { manteau: 1, longueur: 0.3, couleurs: { manteau: 0x3a3b42 } }, relations: { lucien: 'client de trente ans' } }),
  karim: P('Karim', 'Karim, « Allô la Colline »', 41, 'central des taxis', '#7d97b8', 'male-adult-12', V('h', 41, -1, 0.95, 'radio, velours, bulletins amoureux'), { lieu: 'central', habits: { couleurs: { haut: 0x3a4a5e } }, relations: { zef: 'ne l’a jamais vu' } }),
  ines: P('Inès', 'Inès Carle', 36, 'photographe, éditrice', '#6fa0c8', 'female-adult-05', V('f', 36, 0, 1.08, 'vive, souriante, regarde avant de parler'), { lieu: 'contrejour', habits: { sac: 1, couleurs: { haut: 0x8a4a4e, bas: 0x2e3f58 } }, relations: { fine: 'à suivre' } }),
  ben: P('Ben', 'Ben, « BenDérape »', 26, 'vidéaste', '#58a8a0', 'male-adult-10', V('h', 26, 1, 1.22, 'surexcitée, s’adresse à sa caméra'), { ideal: 'male-adult-10', lieu: 'ben', habits: { telephone: 1 } }),
  zelie: P('Zélie', 'Zélie Brossard', 87, 'dernière canuse', '#d3b38a', 'female-adult-13', V('f', 87, 1, 1, 'crie parce qu’elle est sourde, tendresse au burin'), { lieu: 'zelie', habits: { longueur: 0.2, couleurs: { manteau: 0x5b6a7a } }, relations: { lucien: 'l’a vu naître', valfleury: 'l’a mouché' } }),

  // ---------- les Soyeux
  hortense: P('Hortense Aubépin', 'Hortense Aubépin', 79, 'douairière', '#b7a4c4', 'female-adult-13', V('f', 79, 1, 0.84, 'fil de soie, jamais plus haut qu’une tasse'), { camp: 'soyeux', lieu: 'aubepin', habits: { manteau: 1, echarpe: 1, longueur: 0.6, couleurs: { manteau: 0xb08d57, echarpe: 0x5b3a62 } }, relations: { edmond: 'majordome', foulques: 'petit-fils' } }),
  edmond: P('Edmond', 'Edmond Sève', 58, 'majordome', '#8c8f9c', 'male-adult-13', V('h', 58, -2, 0.88, 'feutre, conditionnel, imparfait du subjonctif'), { camp: 'soyeux', ideal: 'business-male-03', lieu: 'aubepin', habits: { parapluie: 0, couleurs: { manteau: 0x141518, bas: 0x141518 } }, relations: { hortense: 'sert et tue pour elle' } }),
  foulques: P('Foulques', 'Foulques Aubépin', 28, 'héritier', '#b89c72', 'male-adult-02', V('h', 28, 1, 1.05, 'nasale, molle, anglicismes ratés'), { camp: 'soyeux', lieu: 'aubepin', habits: { couleurs: { haut: 0xcfc3a8, bas: 0x2a2a30 } } }),

  // ---------- la Mutuelle
  solene: P('Solène', 'Solène Courajod', 45, 'présidente de séance', '#5f86b8', 'female-adult-14', V('f', 45, 0, 0.98, 'posée, pédagogue, implacable'), { camp: 'mutuelle', lieu: 'voraces', habits: { couleurs: { haut: 0x33507a, bas: 0x2a2f3a } } }),
  bebert: P('Bébert', 'Norbert Chanay, « la Motion »', 39, 'déposeur de motions', '#c25a4a', 'delivery-male-01', V('h', 39, -2, 1.06, 'tonitruante, boisée'), { camp: 'mutuelle', lieu: 'voraces', habits: {}, relations: { solene: 'amendements' } }),
  basile: P('Basile', 'Basile Mermet', 24, 'secrétaire de séance, voleur', '#8fae7c', 'male-adult-06', V('h', 24, 1, 1.08, 'essoufflée, sifflante, contrite'), { camp: 'mutuelle', lieu: 'voraces', habits: { sacados: 1, couleurs: { manteau: 0x33507a } }, relations: { fine: 'terreur et admiration' } }),
  ludivine: P('Ludivine', 'Ludivine, la trésorière', 50, 'trésorière', '#9b7a5a', 'female-adult-04', V('f', 50, -1, 1.1, 'sèche, additionne en parlant'), { camp: 'mutuelle', lieu: 'voraces' }),
  claudius: P('Le Grand Claudius', 'Claudius, dit le Grand', 71, 'géologue amateur', '#8a8f80', 'business-male-07', V('h', 71, -2, 0.82, 'lente, minérale'), { camp: 'mutuelle', lieu: 'gros_caillou', habits: { echarpe: 1 } }),
  ferlay: P('Madame Ferlay', 'Yvonne Ferlay', 66, 'retraitée', '#b08f7a', 'female-adult-02', V('f', 66, 0, 1.12, 'pressée, pratique'), { ideal: 'female-agee-02', camp: 'mutuelle', lieu: 'chardonnet', habits: { manteau: 1 } }),

  // ---------- les Mariniers
  gaston: P('Gaston Ravat', 'Gaston Ravat', 68, 'patron de La Revanche', '#4f8f9a', 'business-male-07', V('h', 68, -3, 0.96, 'tonnerre, fleuve, bon vivant'), { camp: 'mariniers', lieu: 'peniche', habits: { bonnet: 0, manteau: 1, couleurs: { manteau: 0xc9a227, haut: 0x24384f, bas: 0x20242c } }, relations: { loire: 'fille', isere: 'fille', durance: 'fille' } }),
  loire: P('Loire', 'Loire Ravat', 41, 'l’aînée', '#5a94a0', 'female-adult-09', V('f', 41, -1, 0.8, 'traînante, imprévisible'), { camp: 'mariniers', lieu: 'peniche', habits: { manteau: 1, couleurs: { manteau: 0xc9a227 } } }),
  isere: P('Isère', 'Isère Ravat', 37, 'les comptes', '#6aa3b5', 'female-adult-11', V('f', 37, 0, 1, 'glacée'), { camp: 'mariniers', lieu: 'peniche', habits: { manteau: 1, couleurs: { manteau: 0xc9a227 } } }),
  durance: P('Durance', 'Durance Ravat', 32, 'la crue', '#e07b4f', 'female-adult-04', V('f', 32, -1, 1.1, 'rauque, coupante, amusée malgré elle'), { camp: 'mariniers', lieu: 'peniche', habits: { couleurs: { haut: 0x4a2d22, bas: 0x4d5240 } }, relations: { zef: 'lui doit une coque' } }),

  // ---------- Bienveillance
  come: P('Côme', 'Côme Altier', 36, 'fondateur de Bienveillance', '#79c2a0', 'male-adult-07', V('h', 36, 1, 0.95, 'tiède, tutoyante, sourire audible'), { camp: 'bienveillance', ideal: 'male-adult-08', lieu: 'tour', habits: {} }),
  clarisse: P('Clarisse', 'Clarisse Doucet', 31, 'directrice du Bonheur', '#a3d0b6', 'female-adult-07', V('f', 31, 1, 0.9, 'suave, parle au corps des gens'), { camp: 'bienveillance', ideal: 'female-adult-17', lieu: 'tour', habits: { couleurs: { haut: 0xd8d6cf, bas: 0x2a2c31 } } }),
  loic: P('Loïc', 'Loïc Pépin', 22, 'stagiaire', '#b5cfa0', 'male-adult-02', V('h', 22, 2, 1.12, 'timide, pressée, bonne volonté'), { camp: 'bienveillance', ideal: 'male-adult-16', lieu: 'tour', habits: { sacados: 1, couleurs: { haut: 0xd8d6cf } } }),

  // ---------- l'homme du haut et les siens
  valfleury: P('Anthelme Valfleury', 'Anthelme Valfleury', 69, 'promoteur, mécène', '#d6c08a', 'male-adult-05', V('h', 69, -1, 0.86, 'ronde, gourmande, lente, savoure les voyelles'), { camp: 'ravaleurs', lieu: 'carriere', habits: { manteau: 1, echarpe: 1, longueur: 0.6, couleurs: { manteau: 0x6e5a44, echarpe: 0xe2dccb } }, relations: { lucien: 'ami d’enfance', leon: 'fils de sa concierge' } }),
  crepi: P('Le Crépi', 'Blaise Corneloup, dit le Crépi', 44, 'façadier cordiste', '#cfcfca', 'male-adult-12', V('h', 44, -3, 0.85, 'sourde, rare'), { camp: 'ravaleurs', ideal: 'construction-male-02', lieu: 'carriere', habits: { couleurs: { haut: 0xe8e6e0, bas: 0xe8e6e0 } } }),
  clappier: P('Florimond Clappier', 'Florimond Clappier', 48, 'adjoint aux Perspectives', '#c4b27a', 'business-male-02', V('h', 48, 0, 1.02, 'tribune, inaugure même en parlant'), { ideal: 'business-male-03', lieu: 'terreaux' }),

  // ---------- la Sûreté
  mouton: P('Brigadier Mouton', 'Régis Mouton', 53, 'brigadier-chef', '#8f9bb0', 'male-adult-13', V('h', 53, -1, 0.82, 'lente, placide, la bouche un peu pleine'), { camp: 'police', ideal: 'male-adult-14', lieu: 'surete', habits: { couleurs: { manteau: 0x2a3342 } }, relations: { jo: 'sait, et se tait' } }),

  // ---------- les originaux
  vialle: P('Madame Vialle', 'Odile Vialle', 61, 'la voix des arrêts, remplacée', '#6fae8f', 'female-adult-02', V('f', 61, 0, 0.9, 'claire, posée, placée ; quand elle dit un arrêt, c’est la voix des quais : nette, égale, un sourire au bout'), { ideal: 'female-agee-09', lieu: 'ampere', habits: { manteau: 1, sac: 1, longueur: 0.6, couleurs: { manteau: 0x2f6b4c, bas: 0x2a2c33 } } }),
  hippolyte: P('Gnafron', 'Hippolyte, et surtout Gnafron', 66, 'marionnettiste muet', '#b5533c', 'business-male-07', V('h', 66, 2, 1.1, 'celle de la marionnette : avinée, insolente'), { lieu: 'ficelle' }),
  sidoine: P('Sidoine', 'Sidoine Mercurol', 35, 'guide de la Lyon mystérieuse', '#8d7ab8', 'male-adult-02', V('h', 35, -1, 0.9, 'mystique de bazar'), { ideal: 'male-adult-09', lieu: 'saint_jean', habits: { echarpe: 1, manteau: 1 } }),
  ambroise: P('Chef Cardon', 'Ambroise Cardon', 51, 'deux étoiles', '#d8d2c4', 'business-male-06', V('h', 51, 0, 1.05, 'tragique'), { lieu: 'cardon' }),
  philomene: P('Philomène', 'Philomène Decombles', 42, 'chasseuse d’appartements', '#d08aa0', 'female-adult-05', V('f', 42, 1, 1.18, 'enthousiaste, inoxydable'), { ideal: 'business-female-04', lieu: 'philomene' }),
  dede: P('Dédé', 'André Montagnon, « le Douzième »', 60, 'supporter', '#c0504a', 'male-adult-05', V('h', 60, -2, 1, 'cassée d’avoir chanté'), { lieu: 'stade', habits: { echarpe: 1 } }),
  gontran: P('Gontran', 'Gontran Peyrache', 57, 'homme du vent', '#d9a066', 'male-adult-13', V('h', 57, 1, 1.02, 'inquiète, ensoleillée'), { lieu: 'gontran' }),

  // ---------- voix sans visage
  passant: P('Un passant', '', 40, '', '#737a84', 'homme', V('h', 40, 0, 1, 'variable')),
  inconnu: P('Numéro masqué', '', 40, '', '#737a84', 'homme', V('h', 40, 0, 1, 'variable')),
  passante: P('Une passante', '', 40, '', '#737a84', 'femme', V('f', 40, 0, 1, 'variable')),
  ravaleur: P('Un ravaleur', '', 38, 'façadier', '#cfcfca', 'male-adult-18 male-adult-12 delivery-male-01', V('h', 38, -1, 0.95, 'brève'), { camp: 'ravaleurs', ideal: 'construction-male-02', habits: { couleurs: { haut: 0xe8e6e0, bas: 0xe8e6e0 } } }),
  marinier: P('Un marinier', '', 40, 'marinier', '#4f8f9a', 'delivery-male-01 male-adult-05 male-adult-12', V('h', 40, -2, 1, 'forte'), { camp: 'mariniers', habits: { manteau: 1, couleurs: { manteau: 0xc9a227 } } }),
  mariniere: P('Une batelière', '', 42, 'batelière', '#4f8f9a', 'female-adult-09 female-adult-11 female-adult-14 female-adult-04', V('f', 42, -1, 1, 'forte'), { camp: 'mariniers', habits: { manteau: 1, couleurs: { manteau: 0xc9a227 } } }),
  mutualiste: P('Un sociétaire', '', 35, 'sociétaire', '#5f86b8', 'male-adult-06 female-adult-14 delivery-male-01 male-adult-10', V('h', 35, 0, 1.05, 'argumentée'), { camp: 'mutuelle', habits: { couleurs: { manteau: 0x33507a } } }),
  collaborateur: P('Un collaborateur', '', 30, 'référent Sérénité', '#79c2a0', 'male-adult-07 male-adult-02 male-adult-10 female-adult-08', V('h', 30, 1, 1, 'positive'), { camp: 'bienveillance' }),
  portegant: P('Un homme en gants', '', 45, 'gens de maison', '#8c8f9c', 'business-male-05 business-male-02 male-adult-07', V('h', 45, -1, 0.92, 'feutrée'), { camp: 'soyeux', habits: { manteau: 1, longueur: 0.55, couleurs: { manteau: 0xb08d57 } } }),
  agent: P('Un agent', '', 34, 'agent de police', '#6f86c0', 'police', V('h', 34, 0, 1.05, 'réglementaire'), { camp: 'police' }),
  agente: P('Une agente', '', 32, 'agente de police', '#6f86c0', 'agent', V('f', 32, 0, 1.05, 'réglementaire'), { camp: 'police' }),
  // ---------- les voix des radios (docs/histoire/radios.md)
  josiane: P('Josiane Gongon', 'Josiane Gongon', 61, 'animatrice de Radio Gongon', '#b0634f', 'femme', V('f', 61, -2, 1.08, 'rocailleuse, lasse, imbattable, sourire derrière la cigarette éteinte')),
  mika: P('Mika', 'Mika, de Radio Traboule', 29, 'animateur de nuit', '#7a4f9e', 'homme', V('h', 29, -1, 0.86, 'chuchotée du début à la fin, chaude, amusée')),
  priscilla: P('Priscilla', 'Priscilla, de Saône FM', 36, 'animatrice', '#c2543d', 'femme', V('f', 36, 2, 1.2, 'solaire, vissée sur le sourire, coupante')),
  jeando: P('Jean-Do', 'Jean-Do, de Saône FM', 38, 'animateur', '#c2543d', 'homme', V('h', 38, 1, 1.16, 'enjouée, un peu mouillée')),
  raymond: P('Monsieur Raymond', 'Monsieur Raymond, de Bouchon Swing', 74, 'animateur, ancien accordéoniste', '#b98032', 'homme', V('h', 74, -2, 0.88, 'velours usé, gourmande, digressive')),
  q4: P('Q4', 'Q4, de Quatre Heures', 38, 'programme', '#3f6fc4', 'homme', V('h', 38, 0, 0.96, 'parfaite, trop parfaite, chaleur imitée, silences au mauvais endroit')),
  anselme: P('Anselme', 'Anselme, d’Onde Fourvière', 55, 'veilleur', '#3b7f6c', 'homme', V('h', 55, -2, 0.74, 'très basse, très lente, presque endormie')),
  auditeur: P('Un auditeur', '', 58, '', '#737a84', 'homme', V('h', 58, 0, 1.05, 'au téléphone')),
  auditrice: P('Une auditrice', '', 63, '', '#737a84', 'femme', V('f', 63, 0, 1.02, 'au téléphone')),
  pub: P('La réclame', '', 35, '', '#8a8f98', 'homme', V('h', 35, 1, 1.25, 'publicitaire, dents blanches')),
  greffe: P('La radio', '', 40, '', '#6e6a78', 'femme', V('f', 40, 0, 1.05, 'radio')),
};
for (const k in PERSONNAGES) PERSONNAGES[k].cle = k;

/** ordre de la roue des personnages : gauche, droite, et la case du milieu (vide jusqu'à l'acte III) */
export const ROUE = ['zef', 'fine', 'jo'];

/** ce que le moteur des récits attend de chacun : { nom, couleur, avatar, habits, voix } ; corps(id) dit si un avatar existe */
export function gensDuJeu(corps = () => false) {
  const o = {}; for (const k in PERSONNAGES) { const p = PERSONNAGES[k]; o[k] = { nom: p.nom, couleur: p.couleur, avatar: p.ideal && corps(p.ideal) ? p.ideal : p.avatar, habits: p.habits, voix: k, camp: p.camp === 'joueur' ? 'joueur' : p.camp }; } return o;
}

/** les gens d'un clan ne s'habillent pas chez le même tailleur : même famille de couleurs, jamais deux fois la même veste */
const VESTIAIRE = {
  mutualiste: { manteau: [0x33507a, 0x2b4468, 0x4a6183, 0x55646e, 0x3f4a3a, 0x6b4a34, 0x787d84], haut: [0x2f3b4e, 0x7a2d2a, 0x8a8478, 0x3c4a3f, 0xb9b2a2], bas: [0x3a3d42, 0x2b3442, 0x4a4238], k: { bonnet: 0.4, echarpe: 0.25, sacados: 0.2, manteau: 0.55 } },
  marinier: { manteau: [0xc9a227, 0xd0ac3a, 0x24384f, 0x2d4a55, 0xb8901f], haut: [0x24384f, 0x39434c, 0x7c7463], bas: [0x20242c, 0x2f3a44], k: { bonnet: 0.55, echarpe: 0.1, manteau: 0.8 } },
  mariniere: { manteau: [0xc9a227, 0xd0ac3a, 0xb8901f, 0x24384f], haut: [0x24384f, 0x39434c, 0x7c7463], bas: [0x20242c, 0x2f3a44], k: { bonnet: 0.3, echarpe: 0.2, manteau: 0.9 } },
  portegant: { manteau: [0xb08d57, 0xa07c48, 0x2a2a2e, 0x4a4034, 0x7a6448], haut: [0x24242a, 0x3a3238], echarpe: [0x5b3a62, 0x6a2430, 0x2c3a4c], bas: [0x24242a, 0x1c1c20], k: { echarpe: 0.6, manteau: 1 } },
  collaborateur: { haut: [0xd8d6cf, 0xc3cfc6, 0xaebfb4, 0x9fb0a8, 0xe6e4dc], bas: [0x2a2c31, 0x4a5458, 0x8b8f90], divers: [0x79c2a0], k: { sacados: 0.35 } },
};
export function varie(cle, habits, r = Math.random) { const V = VESTIAIRE[cle]; if (!V) return habits; const o = { ...habits, motif: Math.floor(r() * 6), couleurs: { ...habits?.couleurs } }; for (const p in V) if (p !== 'k') o.couleurs[p] = V[p][Math.floor(r() * V[p].length)]; for (const p in V.k) o[p] = r() < V.k[p] ? 1 : 0; return o; }
