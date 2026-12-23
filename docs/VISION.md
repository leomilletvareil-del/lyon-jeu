# Vision : « Lyon entre deux collines »

Demande de Léo (23 décembre 2026) : un jeu en monde ouvert **somptueux**, dans **tout Lyon**, qui offre **tout ce que permettent GTA 5 et GTA 6**, adapté à Lyon, jouable entièrement dans un navigateur et hébergé sur un Worker Cloudflare gratuit. Il laisse le temps qu'il faut et demande que chaque équipe prenne des initiatives : si tu te dis « je peux faire mieux », fais-le.

On s'inspire de l'éventail de possibilités de ces jeux, jamais de leur histoire, de leurs personnages, de leurs textes, de leurs noms, de leurs cartes, de leurs logos ni de leurs musiques. Tout est original. Les noms de ces jeux n'apparaissent nulle part dans le nôtre.

## Règles de contenu (fermes)
- C'est un jeu pour adultes : on peut voler, frapper, tirer, tuer passants, bandits et policiers ; il y a des conséquences (police, prison, hôpital, réputation). Du sang à l'impact, oui ; pas de démembrement, pas de torture, pas de complaisance.
- **Aucun enfant nulle part** (ni dans la foule, ni dans l'histoire comme victime). Retirer les deux avatars d'enfants.
- Pas de contenu sexuel. Pas de mode d'emploi réel (armes, explosifs, drogues, piratage) : on joue, on n'explique pas.
- Personne de réel, aucun parti, aucun gang réel, aucun fait divers ou attentat réel de Lyon (ni allusion). Les clans sont inventés et ne sont jamais définis par une origine, une religion ou une couleur de peau.
- Les **vraies boutiques** gardent leur vrai nom en décor ; tout ce qui est braqué, racketté, corrompu ou ridiculisé est **inventé**. Aucune marque réelle (voitures, armes, vêtements, réseaux). Les lieux de culte, écoles et hôpitaux ne sont jamais la cible d'une mission violente.
- La police et les services sont fictifs (mot POLICE simple, pas d'insigne réel).

## Ce que le joueur peut faire
Légende : (équipe) P1 = indispensable à la première version complète, P2 = ensuite, P3 = cerise.

### À pied (équipe MOUVEMENT, `src/gens/`)
P1 marcher, trotter, sprinter avec souffle ; s'accroupir, marcher sans bruit ; sauter, enjamber, grimper murets, grilles et rebords ; tomber (corps inerte réaliste), rouler ; nager, plonger, se noyer ; échelles ; coups de poing, coups de pied, esquive, saisie ; armes de mêlée ; viser, tirer, recharger, tirer à couvert contre un mur ou une voiture ; blessé, boiter, mourir ; être assis (banc, terrasse, bus) ; ouvrir une portière, éjecter un conducteur, casser une vitre, monter en passager ; deux-roues. P2 parachute, parapente ; ramasser et porter un objet ; danser, boire, fumer non. P3 gestes sociaux (saluer, provoquer, applaudir, selfie).

### Véhicules (équipe VÉHICULES, `src/vehicules/` ; physique auto : équipe JEU)
P1 tout véhicule croisé peut être volé et conduit : citadines, berlines, sportives, SUV, fourgons, taxis, bus, camions, bennes, ambulances, pompiers, police, motos, scooters, vélos, trottinettes. Tir depuis la voiture. Pneus qui éclatent, vitres qui se brisent, portes et capot arrachés, moteur qui fume, feu, explosion. Voitures garées verrouillées (alarme, démarrage aux fils). P1 bateaux (zodiac, vedette, péniche, aviron) sur la Saône et le Rhône ; hélicoptère. P2 tuning complet, voiture radiocommandée, montgolfière (née à Lyon en 1784 ou presque), petit hydravion. P2 passager du métro, du funiculaire, du tram et du trolleybus.

### Loi et crime (équipe JEU, `src/jeu/`)
P1 témoins qui appellent la police (on peut les en empêcher), signalement (visage, vêtements, voiture, plaque) qui se perd en changeant de tenue, de voiture, ou en repeignant ; 5 étoiles : patrouille, renforts à pied, barrages et herses, hélicoptère, groupe d'assaut fictif ; arrestation, cellule, amende, armes confisquées ; mort, hôpital. P1 braquage de supérettes et bijouteries inventées, vol à l'arraché, distributeurs, vols de voitures à la demande, cambriolages d'appartements la nuit. P2 primes, avocat véreux, pots-de-vin.

### Armes et combat (équipe ARMES, `src/armes/`)
P1 mains nues, couteau, batte, clé, matraque ; pistolets, revolver, pistolet mitrailleur, fusil à pompe, fusil d'assaut, fusil de précision, mitrailleuse, lance-grenades, lance-roquettes ; grenades, fumigène, cocktail, bombe collante ; pistolet à impulsions. Noms inventés. Armurerie, stand de tir, accessoires (lunette, silencieux, chargeur, lampe), munitions, gilets, armes gardées dans le coffre de la voiture. Roue des armes. Dégâts par partie du corps, pénétration, ricochets, impacts par matière, vitrines qui explosent, douilles, fumée, feu qui se propage. Ennemis qui se mettent à couvert, contournent, fuient, appellent à l'aide.

### Histoire (équipe HISTOIRE, `src/histoire/`)
P1 un ou deux personnages jouables (on passe de l'un à l'autre), une famille, des rivaux, trois ou quatre clans inventés, trois actes, 30 missions principales dont 4 grands braquages à préparer (choix de l'approche, de l'équipe, du matériel, repérages en photo), choix et fins. 25 missions secondaires avec des personnages hauts en couleur, 30 événements de rue, collections. Dialogues en français, sous-titrés et doublés. Le ton : polar lyonnais, humour sec, tendresse pour la ville.

### Vie et argent (équipe ACTIVITÉS, `src/activites/`)
P1 vêtements, coiffeur, tatoueur, armurerie, garage et tuning ; appartements et garages à acheter (canut à la Croix-Rousse, haussmannien, loft à Confluence, dernier étage à la Part-Dieu) ; commerces à racheter qui rapportent et qu'il faut défendre ; banque, bourse satirique. P1 activités : pétanque, fléchettes, courses de rue, course de vélo, aviron, parkour des traboules, saut en parachute depuis Fourvière et la Part-Dieu, stand de tir, salle de sport, bras de fer, casino inventé (jetons de jeu), rodéo de scooters, taxi, livreur, ambulancier, justicier. P2 guignol, cinéma, discothèque sur une péniche, tennis à Gerland, recette dans un bouchon, chasse aux murs peints, photographie.
P1 téléphone : contacts, messages, appels, carte, appareil photo et selfies, réseau social parodique avec vidéos courtes tirées de la partie, banque, VTC, météo, radio, faux sites.

### Intérieurs (équipe BOUTIQUES ET INTÉRIEURS, `src/interieurs/`)
P1 on entre sans rupture dans : la planque, les appartements achetés, supérettes, armurerie, magasins de vêtements, coiffeur, garage, bouchon, bar, hôpital, commissariat, banque inventée, casino, musée inventé, entrepôts, traboules, station de métro.

### Ville vivante (équipe VIE, `src/vie/`)
P1 passants avec emploi du temps, conversations, réactions (peur, colère, vidéo au téléphone, appel à l'aide) ; circulation variée par quartier ; bus et trolleybus sur leurs vraies lignes, trams, métro, funiculaires de Fourvière, trains à Perrache et à la Part-Dieu ; ambulances et pompiers qui interviennent vraiment ; éboueurs, livreurs, marchés du matin (Croix-Rousse, Saint-Antoine) ; bateaux ; pigeons, chiens, chats, cygnes, daims du parc de la Tête d'Or. Événements : agression, panne, dispute, course sauvage, portefeuille perdu. P2 Fête des Lumières, brocante des quais, match à Gerland, neige.

### Monde et image (équipes LUMIÈRE, RUES, FAÇADES, MONUMENTS, LASER)
P1 tout Lyon au vrai (9 arrondissements), jour et nuit, pluie, orage, brouillard de la Saône, heure dorée. Première et troisième personne. Mode photo, caméra cinéma, ralenti. P2 neige, éditeur de ralentis.

### Sons et voix (équipe SON, `src/son/`)
P1 vrais sons (moteurs, armes, pas par matière, foule, cloches, métro), réverbération des rues et traboules ; voix françaises de synthèse libres pour l'histoire, les passants et la police ; 6 radios avec animateurs, musiques originales et fausses publicités.

### En ligne (plus tard)
P3 se croiser à plusieurs dans la ville (Durable Objects du plan gratuit), classements des courses.
