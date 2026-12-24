# Journal de l'équipe JEU

## 24 décembre, 7 h 42 (reprise de 6 h 32)
**Toute la ville est ouverte** (`TOUTE_LA_VILLE` dans `src/jeu/index.js`, décision du CHEF à 7 h 33), et peut l'être au téléphone : `jeu-villem-072533` y roule dans huit quartiers (24 s de départ, 73 Mo, 73 à 96 appels ; seules erreurs, quatre demandes de façade arrivées après la fermeture d'un secteur, écrites à FAÇADES-3D). Second passage ici, avec quatre dessous de ponts : `/tmp/jeu/s13.log`, en file.

**Voitures noyées dans les trémies** (LASER, 7 h 45, touche la version en ligne) : `surEau` écarte maintenant la terre ferme plus basse que le fleuve (`public/ville/relief/sec.json`), posé à 7 h 51.

**Vert** : h00, h01 (téléphone), h02 (niveau haut), h03, h05, jeu libre 2, huit quartiers roulés au niveau moyen (0 erreur, 441 Mo, 250 à 331 appels de dessin), départ complet au téléphone à 7 h 38 (0 erreur, 414 Mo, 90 appels).

**Figements** (`src/coeur/lots.js`, `?lots=0` pour l'ôter) : les tableaux des lots ne sont plus réécrits dans une texture dont la carte se sert encore ; comparé dans le vrai jeu sur quatre vues, même image. Mac, 2 h 20 puis 6 h 58, Chrome : République 5 puis 25 images/s, Terreaux 6 puis 35, conduite 19 puis 37 ; Safari : 4 puis 5, 0,6 puis 8, 13 puis 16. Ces mesures sont d'avant les lots : la suivante est `mac/jeu-lots` (`/tmp/jeu/mac_lots.log`, dossier `shots/mac_lots/`). Reste sous Safari : les images données en `ImageBitmap` (demande de 7 h 31).

**Rues hors du centre** (`rues_sol.mjs 0.35 6 --ville`, `/tmp/jeu/rsv.log`) : 842 km, 279 marches de plus de 35 cm, presque toutes parce que le sol dessiné a posé un pont de chemin de fer en travers de la rue. LASER a corrigé le relief (7 h 11), RUES refait les secteurs. En attendant, un garde-fou (`plat`, `bouche`) garderait la voiture à l'étage de la rue : il est **seulement dans ma copie** `/tmp/jeu/garde/src/jeu/monde.js`, parce que son premier essai créait des marches ailleurs (279 devenues 467). Contrôle de la version stricte : `/tmp/jeu/rsc3.log` (centre), `ponts3.log`, `rsv3.log` (ville), à comparer à l'état commun `rsc_base.log`, `ponts_base.log`. Ne le poser que si le centre ne bouge pas ; inutile dès que RUES a refait les secteurs.

**Aussi** : joueur tombé sous le sol remis sur la rue la plus proche (`repeche`) ; voiture plus lancée en l'air par une marche (`conduite.js`) ; circulation : carrefours débloqués, plus de voitures qui se traversent (Bellecour 94 chevauchements en 90 s, puis 2), feux de 27 s, bus qui repartent ; nage dans le lac de la Tête d'Or ; image titre neuve et textes « tout Lyon ».

**À faire ensuite** : refaire `reseau.pk` quand `/tmp/sol_suite.log` dit « suite finie » (`tools/verrou.sh --fond python3 src/jeu/donnees/reseau_ville.py`) ; `circulation.mjs` et `police.mjs` à rejouer ; tour de Fourvière comptée deux fois (ACTIVITÉS, 7 h 31) ; tunnel de la rue Terme (axe de LASER 5,6 m trop haut en bas, 13 m trop bas en haut, sol non dessiné) ; étape 5.

## 24 décembre, 2 h 40 (reprise de 1 h 28)
**La version en ligne (1 h 24) arrête le joueur** : avec le nouveau sol, 8 ponts sur 13 et 171 escaliers sur 482 ne se passent pas. Réparé dans l'état commun (`src/jeu/monde.js`, `solDessine`, `fente`, `rampeCulee`, `mondeAPied`) : 480 escaliers sur 482 (`node tools/sims/escaliers.mjs`), 13 ponts (`node tools/sims/ponts.mjs`), 13 marches de plus de 35 cm sur 87 km de rues (`node tools/sims/rues_sol.mjs`).

**Figements sur Mac** (`shots/mac2` à `mac4`, mesures de la version en ligne) :
- nuanceurs : LUMIÈRE (`src/rendu/doux.js`), rien n'est dessiné avant d'être prêt ;
- chargement : images envoyées une à une avec la barre qui avance (`chauffe.js`), puis le jeu se dessine derrière l'écran jusqu'à ce que rien ne manque (`src/jeu/index.js`) ;
- fondus au noir : `jeu.arrive()` attend façades et nuanceurs ;
- en jeu : `src/coeur/envois.js` compte les octets envoyés à la carte ; la file s'arrête à 4 Mo par image (3 au téléphone) et saute une image après un gros envoi ;
- encore ouvert : `gl.getError` de MONUMENTS (jusqu'à 1,3 s par modèle, demande de 2 h 16) ; cinq secondes d'arrêt de la carte à République, sous Chrome seulement, cause inconnue (l'appel qui attend est la palette des squelettes, 428 Ko).

**Mémoire de la carte au niveau haut : 2 400 Mo au départ** (`--memoire`). Plafond par équipe dans `demandes.md` (2 h 34), but 1 200 Mo. Avant de jouer, 127 à 137 Mo téléchargés, pour un but de 45.

**Aussi** : perrons des 54 monuments montables (`W.perrons`) ; accroches carte et téléphone ; `voileTout` ; reprise seule après une perte d'image sur ordinateur ; le son ne plante plus quand SON remplace une nappe.

**Contrôles** : départ au niveau haut sans erreur, trois fois (2 h 07 deux fois sur la ferme, 2 h 17 ici). Contrôle complet au téléphone en file locale (`/tmp/jeu/s10.log`). Sur la ferme : `jeu-022949` (h05, jeu libre 2, traversées, vues de l'écran titre `accueil2` à `accueil6`) : `tools/ferme/reprend.sh jeu-022949 /tmp/jeu/n3`.

**Reste** : image de l'écran titre à choisir ; ouvrir toute la ville quand RUES a refait ses 234 secteurs ; étape 5.

## 23 décembre, 21 h 40 (reprise de 20 h 28)
**En attente pour publier** : `src/gens/marcheur.js` ligne 75 (à MOUVEMENT), un commentaire avale la fin de la ligne et la caméra à pied plante depuis 21 h 31. Dès que c'est corrigé, relancer `node tools/smoke.mjs --mobile --iphone --q legere --etapes /tmp/jeu/trem.json --libre 7,120` ; si « OK », publier.

**Fait depuis 20 h 28**
- **Première heure** : on nage au lieu de marcher sur l'eau (`mondeAPied`) ; plus de trou au bout du pont de la Guillotière (`joint`) ; les ressauts du relief en travers des rues deviennent des pentes (`lisseTroncon`, 17 -> 10 marches de plus de 30 cm) ; près d'un but de mission à pied, le décor ne propose plus « Entrer » ; nom de rue au-dessus de la mini-carte ; titre de mission après le carton de date ; boutons de combat cachés dans l'eau ; voitures qui ne volent plus là où le viaduc n'est pas dessiné.
- **Nouveau sol de RUES** : `W.h` lit la hauteur exacte ; parapets, murets et garde-corps arrêtent voitures, passants et balles (`parapets.js`) ; tunnels et trémies ouverts (`souterrains.js`).
- **Toute la ville** (`?ville`) : essayée dans le navigateur, ordinateur et iPhone, 0 erreur : Part-Dieu, Vaise, Gerland, Croix-Rousse, Montchat, Confluence, Monplaisir, Cité internationale, itinéraire de 5,3 km ; 517 Mo de mémoire vidéo sur la ferme (environ 370 sur l'iPhone). Traversée de 43 km à 200 km/h sous Node : 2,3 ms par pas, 158 Mo, 25 secteurs au plus. Pour l'ouvrir à tous : `TOUTE_LA_VILLE = true` dans `src/jeu/index.js`, **quand le sol de RUES couvre les 234 secteurs** (199 à 21 h 40) sur le relief définitif de LASER.
- **Vitesse au niveau haut**, mesurée par passe (`__passes()`) : 2,9 à 3,8 millions de triangles et 259 à 435 appels par image en marche normale (les 6 à 9 millions d'avant comptaient la première image d'un saut, dessinée deux fois), avant même les façades allégées de 21 h 30. `regulateur.js` allège la ville si l'image reste sous 50 par seconde.
- **Essais** : jeu libre au hasard (`--libre`), 12 minutes sur iPhone simulé, 12 sur le moteur de Safari, 12 en qualité moyenne : 0 erreur, défauts trouvés corrigés. h04 réussie au vrai rythme sur le nouveau sol ; h02 : le pilote d'essai traversait les murs, corrigé, à rejouer.

**À récolter** : envoi de la ferme `jeu-211322` (h02, h03, h05, jeu libre 1, 2, 3, 5 ; code de 21 h 13) : `gh run list --branch images/jeu-211322`, puis `gh run download`. **Reste** : rejouer h02, h03, h05 avec `--vrai` ; le réseau de la ville est refait avec les tunnels du centre (`reseau_ville.py`, en file à 21 h 40) ; files des trémies ; perrons des monuments ; étape 5.

## État pour la publication (23 décembre, 17 h)
**Publiable maintenant (17 h 06).** Dernier contrôle dans le navigateur à 17 h 05 (téléphone, six rues) : 0 erreur ; h00, h01 et h02 rejouées sans image à 17 h 06 ; assemblage compressé complet, aucune équipe écartée.

**Vérifié dans le navigateur aujourd'hui, 0 erreur** (Chromium et **moteur de Safari**, téléphone et ordinateur, version compressée comprise) : démarrage (19 à 31 s sans carte graphique, 57 Mo sur téléphone) ; marcher, courir ; forcer une portière ou sortir le conducteur, conduire, descendre en roulant ; roue des armes, viser, tirer ; témoins ; police, reddition, arrestation, mort et hôpital ; **h00 et h01 du début à la fin, au rythme d'un vrai joueur** (513 et 549 s de jeu, 88 et 144 répliques) ; **page rechargée : partie reprise à l'identique** ; tout le jeu au doigt, couché et droit.
**Mémoire de l'iPhone** : 575 Mo de carte graphique mesurés sur la ferme, qui n'a pas l'ETC ; environ 405 sur l'iPhone (façades 21 au lieu de 171, monuments 3 au lieu de 24), 255 Mo côté processeur : autour de 660 Mo. Si l'iPhone ferme quand même la page, le jeu le remarque et repart allégé (`lyon-vivant`, `NIV.economie`).

**Nouveau depuis 16 h 05**
- **Rues garées** : vraies places (véhicules vus sur la photo de RUES, OpenStreetMap entre eux), 89 % remplies jusqu'à 165 m (95 sur téléphone) : 97 voitures autour de la rue Gasparin, 76 rue Mercière, 63 quai Saint-Antoine. Les files et les itinéraires passent entre elles ; carrefours et virages dégagés.
- **Passants** : 148 au niveau haut, 84 en moyenne, 34 sur téléphone l'après-midi dans une rue marchande, moins la nuit et loin des boutiques. À MOUVEMENT de les placer devant la caméra (demande de 16 h 35).
- **Police** : elle prend les sens interdits et n'abandonne plus avant d'être arrivée (panne trouvée : seule la première recherche attendait les voitures).
- Nuit noire dans l'histoire, caméra juste dans les pièces, itinéraires à pied qui coupent, invites et sous-titres qui ne se chevauchent plus, neuf deux-roues, image d'accueil.

**Reste faible** : passants groupés au loin ; sols lointains flous et pierre au soleil trop orange (LUMIÈRE) ; perrons des monuments pas encore montables ; 6 à 9 millions de triangles au niveau haut (façades lointaines) ; pic de 70 à 97 ms à la première arme en main (ARMES).

## Où on en est (23 décembre, 10 h 25)
Étapes 1 et 3 écrites et essayées sous Node ; essais dans le navigateur en cours (`/tmp/jeu/tour1.json`). Étape 2 : reste les images.
- `jeu.js` : assemblage et boucle seulement. Le reste : `joueur.js` (au volant, à pied, monter, descendre, chute d'un deux-roues), `vehicules.js` (registre, dégâts ; la casse détaillée est à VÉHICULES, objet `v.casse`), `pilotes.js` (véhicules dirigés, vraie physique), `rayon.js`, `invites.js` (touche E), `temps.js`, `obstacles.js`, `systemes.js` (équipes, `rendu` en tête), `dialogues.js`, `objets.js`, `combats.js`, `civils.js` (conducteurs éjectés, en colère, propriétaires), `sante.js` (mort, hôpital, arrestation), `loi/` (loi, témoins, forces, barrages, hélicoptère), `recit/` (moteur, verbes, scènes), `interface/` (trousse, épreuves, téléphone…), `secours/`.
- Traité ce matin : demandes de LUMIÈRE (table), HISTOIRE (touches `personnage` et `competence`, `cle` dans `parle` et `sms`, `m.tais`, lèvres du joueur, messagerie et réseaux du téléphone), BOUTIQUES (`W.salle` partout, `m.interieur` guide jusqu'à la porte, réveil à l'hôpital et en cellule), MOUVEMENT, VÉHICULES (casse, parties, identité, tirage au sort).

## Commandes
`node tools/sims/missions.mjs [ids]` (13 s), `rayon.mjs`, `recit.mjs`, `police.mjs`, `bousculade.mjs 4 240`, `circulation.mjs 40` : par `tools/verrou.sh` au-delà de 10 s. `node tools/smoke.mjs [--sim interface|trousse|marche] [--etapes fichier.json]` prend le verrou tout seul.

## Prochain pas
1. Photos de la trousse et de l'interface, vues du centre. 2. Brancher ARMES et HISTOIRE dès que leurs `systeme.js` s'assemblent, jouer h00 et h01. 3. `docs/ARCHITECTURE.md`, `docs/TESTS.md`. 4. Étape 4 : tout Lyon.

## Pièges
- **Relief par secteur** (depuis 4 h 35) : `monde.js` charge le relief fin de toute la zone jouable avant de calculer les rues (`raccorde`), sinon les rues sont barrées de faux ressauts. Étape 4 : refaire ce calcul par secteur.
- `neuf()` (vehicules.js) donne tous les champs d'un véhicule : ne pas en ajouter ailleurs. `v.casse` = objet de VÉHICULES ou null ; `v.enfonce` = tôle pliée en secours.
- `vehicules.joueur` = véhicule attaché au joueur, même descendu ; `J.vehicule` = conduit en ce moment ou null ; `J.auto` = alias du premier.
- Remettre une voiture en état (`regle`, `repare`) éteint le feu, sinon elle explose dix secondes plus tard.
- Jamais de `//` au milieu d'une longue ligne.
