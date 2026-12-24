// Terrains de boules réels (OpenStreetMap, sport=boules, relevé du 23 décembre 2026) et joueurs inventés. (x, z) = milieu du jeu, cap = son axe, L x l = place utile en mètres.
export const TERRAINS = {
  tabareau: { nom: 'Boulodrome Tabareau', ou: 'place Tabareau, à la Croix-Rousse', x: -512.4, z: -1877.2, cap: 1.25, L: 17.5, l: 5.6, sol: 'gravier' },
  colbert: { nom: 'Les boules de la place Colbert', ou: 'place Colbert, dans les Pentes', x: 158.7, z: -1641, cap: 0.295, L: 18, l: 6.4, sol: 'gravier' },
  cote: { nom: 'Le jeu de la Grande-Côte', ou: 'esplanade de la Grande-Côte', x: 9, z: -1579.6, cap: 1.4555, L: 18, l: 7, sol: 'bitume' },
  bellecour: { nom: 'Pétanque à Bellecour', ou: 'place Bellecour, sur le gore rouge', x: -72, z: 42, cap: 1.68, L: 18, l: 9, sol: 'gore', libre: true },
};
/** adresse : pointe = écart de vitesse (part) et de direction (rad) ; tir : même chose au tir ; gout = part de tirs tentés ; hate = secondes de réflexion */
export const JOUEURS = {
  truche: {
    nom: 'Marcelle Truchet', court: 'Marcelle', titre: 'La Truche', terrain: 'tabareau', heure: [9, 20], mise: 20, avatar: 'female-agee-02 female-agee-09 female-agee-03 female-adult-13', pointe: [0.020, 0.010], tir: [0.055, 0.028], gout: 0.05, facons: [0, 1], hate: 1.6,
    presente: 'Trente ans de guichet, jamais un tir. Elle ne vise pas, elle range.',
    arrive: ['C’est vous le nouveau ? Les pieds dans le rond. Les deux.'], tour: ['Voyons voir.', 'Poussez votre ombre.', 'Je me concentre. C’est vite fait.'], point: ['Voilà. Elle est bien là où elle est.', 'Je vise pas, moi. Je range.', 'Celle-là, vous pouvez la photographier.'], rate: ['C’est le gravier. Il a bougé.', 'Elle est partie voir ailleurs. Je la comprends.'], tir_ok: ['Ah tiens. Ça marche aussi comme ça.'],
    bien: ['Pas mal. Ma mère faisait mieux, mais elle avait des boules en bois.', 'Oui, bon. Un point c’est un point.'], mal: ['C’est joli aussi, là-bas.', 'Vous me direz quand vous commencez.'], carreau: ['Ah. Vous, vous avez du temps libre.'], mesure: ['Sortez le mètre. Non, le mien : il est juste.'], attend: ['Prenez votre temps. Moi, j’ai que ça.'], gagne: ['Sans rancune. La prochaine fois, regardez le but, pas mes chaussures.'], perd: ['Bon. Je vais rentrer arroser quelque chose.'], fanny: ['Fanny ! On n’avait pas vu ça depuis le facteur. C’est vous qui payez le café.'], fanny_toi: ['Zéro. Vous direz à personne que c’était moi.'],
  },
  dede: {
    nom: 'André Pugnet', court: 'Dédé', titre: 'Dédé Carreau', terrain: 'cote', heure: [14, 22], mise: 30, avatar: 'business-male-07 male-adult-13 male-adult-18', pointe: [0.040, 0.018], tir: [0.022, 0.009], gout: 0.85, facons: [2, 1], hate: 0.8,
    presente: 'Il tire sur tout ce qui brille. C’est tout ce qu’il sait faire, et il le sait.',
    arrive: ['Je tire. Je te préviens, je sais rien faire d’autre.'], tour: ['Elle est mal placée, cette boule. Pour elle.', 'Bouge pas. Enfin, elle.', 'Regarde bien, ça va aller vite.'], point: ['Le point ? Par accident.', 'J’ai pointé. Dis-le à personne.'], rate: ['Elle a eu peur, elle s’est poussée.', 'J’ai tiré l’air. Faut bien que quelqu’un le fasse.'], tir_ok: ['Et paf. Change pas de trottoir.', 'Tu entends ? C’est du La.', 'Au suivant.'],
    bien: ['Elle est trop belle, ta boule. Ça m’agace.', 'Profites-en, elle va pas rester.'], mal: ['Ici ça roule, mon gars. Joue haut.', 'T’as visé la Saône ?'], carreau: ['Non. Non, non. Refais-le, pour voir.'], mesure: ['Mesure, mesure. De toute façon je râlerai.'], attend: ['T’attends le funiculaire ?'], gagne: ['Moitié talent, moitié bruit.'], perd: ['J’ai perdu, mais j’ai fait plus de bruit.'], fanny: ['Fanny ! Oh là là. Fanny ! T’as entendu, la rue ? Fanny !'], fanny_toi: ['Zéro. Bon. C’était un entraînement.'],
  },
  notaire: {
    nom: 'Maître Dussurgey', court: 'Dussurgey', titre: 'Notaire honoraire', terrain: 'bellecour', heure: [11, 21], mise: 40, avatar: 'business-male-06 business-male-05 business-male-02', pointe: [0.021, 0.010], tir: [0.034, 0.014], gout: 0.4, facons: [1, 0, 2], hate: 1.9,
    presente: 'Joue en gants. N’a jamais perdu, à ce qu’il fait écrire.',
    arrive: ['Sept points. Treize, c’est un repas ; sept, c’est un apéritif.'], tour: ['Permettez.', 'Un instant, je lis les petits caractères du terrain.', 'Je dépose une boule. Au sens notarial.'], point: ['Dont acte.', 'Lu et approuvé.'], rate: ['Vice caché. Le sol, naturellement.', 'Je me réserve le droit de contester cette boule.'], tir_ok: ['Expulsion. Sans préavis.'],
    bien: ['Tiens. Vous avez été à l’école quelque part.', 'C’est recevable.'], mal: ['La statue est par là. Elle est à cheval, on la voit bien.', 'Vous avez signé, on ne reprend pas.'], carreau: ['Cela ne se fait pas. Cela ne se fait pas du tout. Bravo.'], mesure: ['Un expert, je vous prie. Moi, par exemple.'], attend: ['Je facture à l’heure.'], gagne: ['Je vous fais grâce des frais de dossier.'], perd: ['Je n’ai pas perdu. J’ai cédé.'], fanny: ['Zéro. Je le ferai enregistrer, si vous n’y voyez pas d’inconvénient.'], fanny_toi: ['Vous n’avez rien vu. Je vous l’écris, si vous voulez.'],
  },
  yasmine: {
    nom: 'Yasmine Perrachon', court: 'Yasmine', titre: 'Ingénieure', terrain: 'colbert', heure: [8, 20], mise: 50, avatar: 'female-adult-05 female-adult-04 business-female-02', pointe: [0.015, 0.0075], tir: [0.022, 0.010], gout: 0.45, facons: [1, 0, 2], hate: 1.5,
    presente: 'Calcule à voix haute. Le pire, c’est qu’elle a raison.',
    arrive: ['Pente : {pente} vers {bas}. Vent nul. Vous êtes prêt ?'], tour: ['Trois rebonds, un soupir, et elle s’arrête.', 'Je corrige de deux centimètres.', 'Alors : la pente, le gravier, votre regard. J’ai tout.'], point: ['Conforme aux prévisions.', 'À {cm} du but. J’avais dit moins, je vérifie.'], rate: ['Erreur d’arrondi.', 'Un caillou. Je ne l’avais pas dans le modèle.'], tir_ok: ['Conservation de la quantité de mouvement.'],
    bien: ['Intéressant. Vous avez fait exprès ?', 'Je refais mes calculs.'], mal: ['Vous avez oublié la pente. Tout le monde oublie la pente.', 'C’est une donnée. Aberrante, mais une donnée.'], carreau: ['Statistiquement, vous n’avez pas le droit.'], mesure: ['Pas besoin de mètre. Bon, d’accord, le mètre.'], attend: ['Je peux vous donner l’angle, si vous voulez. Non ? Bon.'], gagne: ['C’était prévu à soixante-douze pour cent.'], perd: ['Il va falloir que je revoie le modèle.'], fanny: ['Zéro sur sept. Même au hasard, on fait mieux.'], fanny_toi: ['Zéro. Je garde les données. Pour moi.'],
  },
  muet: {
    nom: 'Le Muet', court: 'Le Muet', titre: 'Champion, dit-on', terrain: 'colbert', heure: [21, 5], mise: 150, avatar: 'male-adult-10 male-adult-07', pointe: [0.010, 0.0050], tir: [0.012, 0.0055], gout: 0.6, facons: [1, 2, 0], hate: 2.3, secret: true,
    presente: 'Il ne joue que la nuit. Il ne dit rien. Il gagne.',
    arrive: ['…'], tour: ['…'], point: ['Hm.'], rate: ['…'], tir_ok: ['Hm.'], bien: ['Hm.'], mal: ['…'], carreau: ['Pas mal.'], mesure: ['…'], attend: ['…'], gagne: ['Merci.'], perd: ['Bien joué. (C’est la phrase la plus longue qu’il ait dite depuis 1998.)'], fanny: ['…'], fanny_toi: ['…'],
  },
};
