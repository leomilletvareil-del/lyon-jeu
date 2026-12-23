// Le monde autour de l'histoire : fausses applications, astuces de chargement. Tout est inventé ; aucun nom de marque, d'élu ou de personne réelle.
// des / a : visible à partir de, et jusqu'à, tant de missions d'histoire faites.
const A = (nom, slogan, icone, l) => Object.assign(l, { nom, slogan, icone });
export const APPLIS = {
  bajafle: A('Bajafle', 'Dis-le à tout le quartier.', 'message', [
    { titre: 'Voisins des Pentes', sous: 'il y a 12 min', texte: 'Quelqu’un a encore klaxonné dans la Grande-Côte. C’est un escalier.' },
    { titre: 'Simone du 14', sous: 'il y a 1 h', texte: 'À la personne qui a pris mon pot de basilic : il est timide, parlez-lui.' },
    { titre: 'Riverains vigilants', sous: 'hier', texte: 'Individu suspect assis sur un banc. Il regardait la vue. Pendant vingt minutes.' },
    { titre: 'Marc-Antoine, fondateur', sous: 'hier', texte: 'J’ai quitté Paris pour vivre plus lentement. Quelqu’un connaît un endroit ouvert après vingt-deux heures ?' },
    { titre: 'Voisins des Pentes', sous: 'il y a 3 h', texte: 'La réunion sur le bruit s’est tenue hier soir jusqu’à une heure du matin. Merci à tous, c’était très animé.' },
    { titre: 'Allô la Colline', sous: 'en direct', texte: 'Pont Bonaparte : fluide. Tunnel : bouché. Moi : ça va, merci de demander.', des: 1 },
    { titre: 'Témoin anonyme', sous: 'vendredi 6', texte: 'Deux familles au même enterrement à Saint-Just. Il y avait à manger pour une seule.', des: 1, a: 6 },
    { titre: 'Mutuelle d’entraide', sous: 'compte rendu', texte: 'Quatorze pour, neuf contre, un qui dormait. Le toit fuit toujours.', des: 5 },
    { titre: 'Un gone de la Martinière', sous: 'mercredi 11', texte: 'Pétards rue du Griffon à dix-neuf heures. Pour un 11 novembre, c’était mou.', des: 7, a: 11 },
    { titre: 'Clappier — Perspectives', sous: 'officiel', texte: 'Un banc est né ce matin place des Terreaux. Bienvenue à lui. #Assise #Demain', des: 10 },
    { titre: 'Dame au chèque', sous: 'dimanche 15', texte: 'Service impeccable à la banque Aubépin malgré l’affluence. Le jeune homme au guichet portait un très joli masque. Cinq étoiles.', des: 14 },
    { titre: 'Radio Gongon', sous: 'à l’instant', texte: 'On cherche toujours la fine équipe. On ne sait pas pourquoi, on l’aime bien.', des: 15 },
  ]),
  debaroule: A('Débaroule', 'Une chute par jour.', 'photo', [
    { titre: 'BenDérape', sous: '3 411 vues', texte: 'JE DESCENDS LA CROIX-ROUSSE LES YEUX FERMÉS (j’ai ouvert à la fin)' }, { titre: 'BenDérape', sous: '812 vues', texte: 'JE M’EXCUSE auprès du kiosque à journaux' }, { titre: 'Zénitude et Cie', sous: '96 vues', texte: 'Respirer dans un couloir de métro : tutoriel en onze épisodes.' }, { titre: 'Tata Quenelle', sous: '18 004 vues', texte: 'Aujourd’hui, on rate une béchamel ensemble, et on n’a pas honte.' }, { titre: 'BenDérape', sous: '41 902 vues', texte: 'EN DIRECT D’UN CORBILLARD (vidéo retirée puis remise)', des: 14 },
  ]),
  pigeonnier: A('Pigeonnier', 'Votre prochain nid.', 'lieu', [
    { titre: 'Atypique, Pentes', sous: '9 m² · 780 € par mois', texte: 'Charmant volume en forme de placard. Hauteur sous plafond : une fois. Idéal pour personne seule et droite.' }, { titre: 'Canut traversant', sous: '412 000 €', texte: 'Quatre mètres sous poutres. Le métier à tisser reste, la grand-mère part en juin.' }, { titre: 'Pied-à-terre, Ainay', sous: 'prix sur demande', texte: 'La demande doit être faite par écrit, sur du bon papier.' }, { titre: 'Cave éclairée', sous: '1er · 95 000 €', texte: 'Accès direct à on ne sait pas quoi. Vendue en l’état. L’état est humide.' }, { titre: 'Entre-Deux', sous: 'Groupe Valfleury · livraison 2028', texte: 'Habitez entre les deux collines. 180 lots, une seule vue, la même pour tous.', des: 1 }, { titre: 'Façade seule', sous: '7e · 60 000 €', texte: 'Derrière, tout est à imaginer. Vraiment tout.', des: 5 },
  ]),
  fourchette: A('Fourchette et Fiel', 'On a mangé pour vous. On regrette.', 'couvert', [
    { titre: 'Chez Mado', sous: '★★★★★ · par Quelqu’un qui a faim', texte: 'J’ai demandé la carte. Elle m’a regardé. J’ai mangé ce qu’elle voulait. Elle avait raison.' }, { titre: 'Chez Mado', sous: '★ · par Référent Sérénité 14', texte: 'Accueil perfectible. J’ai reçu une poêle.', des: 6 }, { titre: 'Table Cardon', sous: '★★ · par Fiel', texte: 'Le chef vient expliquer chaque plat. On aimerait qu’il vienne expliquer l’addition.' }, { titre: 'Quincaillerie Grenaille', sous: '★★★★ · par Un habitué', texte: 'On y va pour des clous, on y reste pour le gratin. Ne pas demander le menu dégustation.', des: 7 }, { titre: 'Distributeur de quenelles', sous: '★★★ · quai de Saône', texte: 'Tiède. Honnête. Comme mon ex.' },
  ]),
  zou: A('Zou', 'On vous emmène. Vous verrez bien.', 'voiture', [
    { titre: 'Conditions générales, page 2', sous: 'mise à jour', texte: 'En montant, vous acceptez que le chauffeur ait un avis.' }, { titre: 'Majoration brouillard', sous: '× 2,4', texte: 'Le chauffeur ne voit rien non plus. C’est ce qu’on paie.' }, { titre: 'Note du passager', sous: '3,1 sur 5', texte: 'Vous avez soupiré au feu rouge. Deux fois.' },
  ]),
  serenite: A('Sérénité', 'Il ne vous arrivera rien.', 'coeur', [
    { titre: 'Offre découverte', sous: '30 jours gratuits', texte: 'Pendant trente jours, il n’arrive rien à vos vitres. Ensuite, on en parle.', des: 5 }, { titre: 'Comment s’est passée votre menace ?', sous: 'questionnaire', texte: 'Un : j’ai eu peur. Cinq : j’ai eu peur, mais je me suis senti accompagné.', des: 5 }, { titre: 'Respiration du jour', sous: 'avec Clarisse', texte: 'Inspirez. Pensez à ce que vous nous devez. Expirez.', des: 5 }, { titre: 'Conditions générales, page 40', sous: 'personne ne lit jusque-là', texte: '« Il pleut sur la Saône comme sur un compte bancaire. » O. P.', des: 6 },
  ]),
};
/** maximes de Lucien Passot, et deux ou trois conseils honnêtes */
export const ASTUCES = [
  'Une porte, ça s’apprend.', 'Jamais à l’heure. À l’heure, ça a l’air pressé.', 'On ne sort pas par la porte où l’on est entré. C’est une question de politesse.', 'Un discours, c’est quelqu’un qui cherche la sortie.', 'Le Rhône est pressé, la Saône prend son temps. Garez-vous en conséquence.', 'À Lyon, « cinq minutes » est une politesse, pas une durée.', 'Quand on ne sait pas quoi dire, on demande si la personne a mangé.',
  'Les traboules s’ouvrent avec E. Refermez doucement : des gens dorment au-dessus.', 'Un escalier est une route qui hésite. Zef le sait (X, au volant).', 'Fine entend battre les gens derrière les murs (X, à pied).', 'La touche K passe de l’un à l’autre. La troisième case de la roue est vide. Elle a toujours été vide.', 'Changer de vêtements, de voiture ou de plaque : la police cherche ce qu’elle a vu.', 'Chez Mado, on mange, et ça va mieux. C’est de la médecine.', 'Le dimanche, personne ne meurt. Article premier.', 'Un corbillard ne se fait jamais klaxonner.', 'Si un passant vous salue, saluez. C’est peut-être un témoin.', 'Le brouillard se lève vers onze heures. Vous aussi, donc.', 'On dit « traboule ». On ne dit pas « raccourci ».',
];
