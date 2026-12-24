# Journal de l'équipe BOUTIQUES ET INTÉRIEURS

## 23 décembre, 4 h 15 : reprise
Lu : REPRISE, CONTRAT, CONTRAT2, VISION, IMMEUBLES, toutes les docs d'équipe utiles, tout src/boutiques, src/rendu, src/coeur, src/core, jeu.js, monde.js.
### Fait
1. **Liste des 57 lieux** : `docs/equipes/interieurs.md` (interface figée), `tools/interieurs/lieux.py` (fabrique `public/assets/interieurs/lieux.json`), `tools/interieurs/doc.py` (tableau). Données de travail : `/home/claude/raw/eq_boutiques/lieux/` (adresses.pkl, osm.pkl, im_leger.pkl, bati_leger_<arr>.pkl, passages.pkl = géométrie OSM des traboules).
### En cours
2. Rez-de-chaussée du centre : photos témoins dans `shots/boutiques/avant/`.
### Ensuite
3. Toute la ville (indices négatifs, flux, libération, vitres qui éclatent). 4. Intérieurs réels.
### Pièges
- Le serveur redémarre parfois : `/home/claude/demarre.sh`, puis relancer les calculs de fond.

## 23 décembre, 10 h 50
- **Exactitude (message de Léo, 10 h 15)** : mes 64 lieux inventés croisés avec OpenStreetMap et le registre officiel (`raw/eq_boutiques/lieux/controle.py`, `vides.py`, `libre.py`) ; 18 déplacés dans de vrais locaux vides (banque : cour du 8 rue de la Bourse ; quincaillerie : 9 rue du Griffon ; Mado : 21 rue René-Leynaud ; Fine : 7 rue Saint-Georges ; commissariat : 17 rue Jarente…). Garde-fou dans `insere` (ouvrier.js) : un commerce nommé garde toujours sa place.
- **Horaires** : `src/boutiques/horaires.js`, `tools/boutiques/horaires.py` (9 105 commerces relevés) ; rideau et lampes pilotés par l'heure du jeu (texture `uEtat`) ; `portes()` donne `ouvert`.
- **Relevé DEVANTURES** : format figé (docs/equipes/boutiques.md), lu par `ouvrier.js` (`releve`), dessin `mesuree` ; essayé avec une devanture fabriquée.
- Albédo des murs : fonction `enduit` de FAÇADES-3D appliquée.
- **Intérieurs** : `src/interieurs/` (plans.js, salle.js, secours.js, dessin.js, peuple.js, systeme.js) : les 64 lieux ont une pièce simple avec tous leurs points, vérifiée par `node tools/interieurs/verifie.mjs` (0 faute). Pas encore vu dans Chrome.
- En attente : première photo du vrai jeu (file longue), pièces de vitrine en fond (`pieces.log`).
### Ensuite
1. Regarder shots/boutiques/j1, corriger. 2. Chaîne de cuisson des vrais intérieurs (tools/interieurs/), planque d'abord.

## 23 décembre, 16 h 40
Reprise à 15 h 47 après l'arrêt du serveur (11 h 35 à 15 h 08). Images : ferme GitHub (`tools/ferme/images.sh`), page légère locale `lab/boutiques.js`.
### Fait
- **Porte cochère noire de la première image** : dans `nuanceurs.js`, un `//` au milieu d'une ligne avalait `pEmi = …` : l'intérieur de toutes les vitrines était noir depuis 11 h 15. Corrigé. Portes ouvertes : vrai passage en géométrie (`entrees.js`, `passage`), profondeur mesurée jusqu'à la façade arrière (`B.derriere`), code `DEDANS` (le jour y entre, la lanterne la nuit).
- **Vitrines** (`pieces.py`, `vitrines.pk`, `lisPiece`) : chaque pièce est coupée en deux calques (objets proches avec profondeur sans perte et silhouette ; fond rebouché). Plus de traînées ni de fragments, même en onze pas : c'était le défaut vu dans Safari. De jour, le fond est dix fois plus sombre que la rue, les cinquante premiers centimètres restent lisibles, reflet renforcé ; la nuit, l'inverse.
- Plus aucun texte sans vrai nom (`BUREAUX`), vitrines inconnues neutres (`inc`), plaques seulement relevées (`pl`, `co`), carotte (`tab`). Bannes sur presque tous les cafés et restaurants (une hauteur mal calculée les supprimait). Rideaux levés pendant la pause de l'après-midi.
- **Pièces simples** : lumière calculée d'avance (`lumieres.mjs`, 68 fichiers, 1,3 Mo), portes dessinées dans toutes les baies, vantaux qui s'ouvrent, personnel à l'hôpital et au commissariat.
- **Acte 2** : `carriere` (rue de 23 façades, six qui tombent), `chambre`, `opera` ; portail de tôle verte sur le quai.
- `hopital` et `meche_courte` déménagés dans de vrais locaux vides (`vides.json`). `tools/interieurs/portes.mjs` : chaque lieu trouve-t-il sa façade (14 attendent les secteurs pas encore faits).
### En cours
Essai Safari, huit rues de comparaison, douze intérieurs (ferme, envoyés à 16 h 36).
### Ensuite
Vrais intérieurs cuits (planque, Chez Mado, supérette, atelier de Fine, quincaillerie : scènes écrites, `tools/interieurs/*.py`), pièces de vitrine manquantes (16 métiers).
### Pièges
- Jamais de `//` au milieu d'une longue ligne de nuanceur. Toujours une photo dans Chrome après une retouche de `nuanceurs.js` (`grep -c "ERROR\|not valid"` sur le journal).
- `vides.json` donne un point 1,2 m devant la façade.

## 23 décembre, reprise à 20 h 30 (points à 21 h 15)
**Fait et vérifié en images**
- **Vitrines en plans découpés** : le tracé pas à pas (hachures, têtes en double, aplats sur téléphone) est remplacé. `pieces.py` rattache chaque objet proche à un plan (de face, horizontal, de côté ; quinze au plus) et note, sous chaque pixel, le plan caché derrière ; le nuanceur coupe le rayon avec ces plans. Au loin ou de profil : un seul plan moyen. `vitrines.pk` : 0,8 Mo. Images : `shots/boutiques/plans/`, `plans_h/`.
- **Vitrines de jour** : fond presque noir, marchandise de devant nette ; reflet de la façade d'en face calculé avec le vrai soleil (`uSol`).
- **Nuit** : `a.nuitE` était avalé par un commentaire depuis 16 h 17 (enseignes éteintes), réparé ; vitrines sans rideau allumées jusqu'à 1 h ; lueur au sol selon les lampes de chaque boutique, y compris sur téléphone (`shots/boutiques/nuit7/zola.jpg`, `shots/boutiques_n3/`).
- **Teinte** : `enduit` commun, clé `co` et `tv` (immeubles étalonnés).
- **Trous** : `trous.mjs` ; jours bouchés autour des portes, des allèges et au-dessus des bandeaux mesurés.
- **Devantures en vraie photo** : `photographiee`, atlas unique à trois zones (`photos.js`), lots cousus entre deux morceaux.
- **Marchés et kiosques** : `marches.js` ; 65 marchés (étals de fruits, fromages, pains, olives, fleurs, livres, vêtements) montés leur jour de 6 h 30 à 13 h 30, 32 kiosques.
- **Pièces simples meublées** : `src/interieurs/meubles.js` dessine un vrai meuble à la place de chaque bloc (chaises, tables servies à carreaux, lits, canapés, armoires, comptoirs, cuisines, métier Jacquard, billard, pianos, machines…), cadres, tapis, suspensions ; couleurs divisées par la moyenne de la matière (bois et tomette ne sont plus rouges) ; lumière rangée calculée sur les vrais triangles (`bvh.mjs`).
**En cours sur la ferme** : `lumieres-210100` (les 68 lumières ; ranger `shots/lum_ferme/*.pk` dans `public/assets/interieurs/lum/`), `interieurs-210552` (planque, Chez Mado, supérette, atelier de Fine, quincaillerie, et seize pièces de vitrine ; ranger avec `python3 tools/interieurs/recolte.py`, puis `python3 tools/boutiques/pieces.py`).
**Pièges**
- Deux fois aujourd'hui, un commentaire `//` ou `#` posé au milieu d'une longue ligne a avalé du code. Toujours en fin de ligne.
- `ecrit` (paquets) : le type est `json.gz`, pas `json`, pour ce que l'ouvrier décompresse.

### 23 décembre, 21 h 15 à 21 h 50
- **Photos à l'endroit** : l'image des devantures était lue à l'envers (`caseUv(c, vec2(aUv.x, 1. - aUv.y))` dans le sommet de la robe). Trois vraies façades de la rue Victor-Hugo vues de face, de biais et de près : vitrages percés justes, pièces derrière la glace, bandeau en relief. Blancs adoucis et couleurs ramenées de 10 % (consigne de LUMIÈRE : 0,5 au plus).
- **La planque, la vraie** : revenue de la ferme (1,5 Mo, 72 000 triangles : pierre dorée, mezzanine, métier à tisser, canapé, établi, vélo). Essai par `?reels=essai` (`reels_essai.json`) avant de la mettre dans `reels.json`.
- **Ferme** : les autres scènes échouaient faute de table des matières ambientCG et d'un dossier : `tools/interieurs/kit/index_acg.json`, `ferme.mjs` accepte plusieurs scènes (`superette+bouchon`), `matieres.py` fabrique ici les matières que les paquets réclament. Envoi en cours : `interieurs-213347` (quatre lieux, seize pièces de vitrine).
- **La Lanterne** (`cinema`) : le lieu demandé par HISTOIRE pour la mission 26 ; fauteuils, rideau, projecteur 35 mm, boîtes de films ; écran nommé.
- **Garages** : pont élévateur à deux colonnes, pneus, servante, fûts, compresseur.
- **Teintes des pièces** : parquet, brique, tomette et bois moins orangés.
- **Vitres** : cassables aussi en qualité légère.
**Si l'on s'arrête ici** : (1) `python3 -I /tmp/bq_prend.py` ou `gh run download` pour l'envoi `interieurs-213347`, puis `python3 tools/interieurs/recolte.py <dossier du lot>`, puis `python3 tools/boutiques/pieces.py` ; (2) `tools/verrou.sh node tools/interieurs/lumieres.mjs --manque` (lumière des pièces simples).

### 24 décembre, 1 h 25 à 2 h 15
- **Cinq vrais intérieurs en service** (`reels.json`, plus d'erreur 404) : planque, Chez Mado, supérette des Pentes, quincaillerie (armurerie cachée), atelier de Fine. Quatorze textures par programme au lieu de dix-sept (un Mac et un iPhone en lisent seize) : trois lumières et deux panoramas en deux tableaux de couches (`couches`, `reel.js`). Points gênés replacés tout seuls (`tools/interieurs/place.mjs`), toiles à carreaux refaites (`matieres.py`).
- **Lumières des 69 pièces simples** : rangées et contrôlées (empreintes justes). La Ficelle (castelet, marionnettes, fauteuils, rideau) et la cave (tonneaux, casier, trou de l'escalier bouché) refaites depuis.
- **38 pièces de vitrine** au lieu de 22 (`vitrines.pk`, 1,7 Mo) : primeur, tabac, antiquaire, galerie, hôtel, musique, jouets, atelier, décoration, caviste, chocolatier, cosmétique, mode vive, pizzeria, asiatique, banque.
- **Photos de DEVANTURES** : dessinées jusqu'à `photo.y1`, 3 cm devant le mur ; enseignes entières.
- **Nuit** : vitrines éclairées jusqu'à 300, 220 et 160 m (`lointaine`), lueur au sol de quatre mètres qui passe devant les bosses du trottoir (elle était cachée dessous), rideaux baissés cinq fois plus rares, vitrines fermées plus claires.
- **Figements** : réserve de formes à intervalles recollés (`Place`, `Lot`) : plus jamais rangée ni renvoyée en entier ; deux mégaoctets de formes par image au plus ; pages de photos découpées avant l'envoi, deux devantures par appel.
- **Ombres** : au-delà de la première cascade, seulement ce qui dépasse de la façade ; rien dans la plus grande.
- Le dossier `raw/eq_boutiques/glb` (266 Mo de modèles, retéléchargeables) a été vidé pour libérer le disque : une scène Blender relancée ici les reprend un à un.
- **Lueur au sol, deux causes** : elle était cachée sous le trottoir, et la part de lumière la nuit (`code`) manquait à la nouvelle version : `X.mat(T.LUEUR, …, { code: 255 })`, force `LUEURF` .14 dans `nuanceurs.js`. Elle est aussi posée près du joueur, plus faible, en plus des vraies lampes.
- **Vitrines éteintes sans rideau** : un relevé sans rideau (`dv.rideau` nul) gardait la règle « rideau baissé, donc éteinte » : `a.baisse` dit maintenant si le tablier est vraiment dessiné.
- **Correctif de FAÇADES-3D** posé sur les murs de près (`tools/kit-facades/pour_boutiques.diff`) : pierre et enduit plus unis à quelques pas, joints jamais noirs, grain fin à moins de 4 m.
- **Approche d'un vrai intérieur** : une texture par image du jeu (`souffle`, `reel.js`), tout d'un coup seulement derrière le fondu (`e.presse`).
- **Affiches qui disparaissaient** des murs mitoyens (`cachee`, `formes.js`) : seules les faces au ras du mur ou derrière lui sont retirées.
- **Meubles nouveaux** : bureau de ministre, bibliothèque de registres, cheminée à trumeau, tapis d'Orient, tentures (notaire, hôtel Aubépin, appartement, banque, commissariat), postes de travail, classeurs.
- Vus pour la première fois, et bons : le marché du quai Saint-Antoine (`/home/claude/raw/eq_boutiques/recu/fin8/lot-3/marche.jpg`), un kiosque (`kiosque.jpg`).
**Si l'on s'arrête ici** : (1) `node /tmp/bq_perim.mjs` ou `tools/verrou.sh node tools/interieurs/lumieres.mjs --manque` dit et refait les lumières périmées ; (2) images de contrôle en attente sur la ferme : `tools/ferme/reprend.sh boutiques-ok-023153 <dossier> boutiques-vraies-023324 <dossier>`.

### 24 décembre, 6 h 28 à 7 h 36
- **Pourquoi la nuit était éteinte** : choisir « Nuit » mettait l'horloge à 1 h 02 du matin, et mes vitrines s'éteignaient à 1 h. Elles restent maintenant allumées toute la nuit, et JEU a mis « Nuit » à 22 h. Vu en images aux niveaux `haute` et `moyenne` (`shots/boutiques/matin24/`), rue Victor-Hugo aussi en `legere`.
- **Tirets blancs au sol** : la lueur prenait la puissance d'un nombre négatif au bord ; borné (`clamp`).
- **Mémoire de la carte** : pièces, fonds et décors compressés au chargement (`serre.js`), étiquettes à part et exactes (`uEti`) : environ 125 Mo au lieu de 294.
- **Monuments** : plus aucun rez-de-chaussée devant un monument modélisé (`R.sans`) ; couleur du mur mesurée au rez-de-chaussée (`rd.tm`) lue dès qu'elle est là.
- **Deux lieux inventés étaient sur de vrais commerces** (TAG Heuer, et un commerce du 36 rue Paul-Bert) : la joaillerie est au 20 rue Gasparin, l'armurerie au 45 rue Paul-Bert, locaux vérifiés vides en 2026.
- **La planque était au niveau de la rue** : le terrain en pente la traversait (grande lame noire). Essayée au quatrième étage (18,8 m) : les murs arrière de l'immeuble réel, une aile de 4 à 5 m seulement, la traversaient à leur tour (vu en image à 7 h 44). Elle est maintenant juste au-dessus du vrai toit (30,2 m, `POSES`, `retouches.py`). Essai sans image : on entre, on sort ; h20a réussie.
- **Photo plus basse que le rez-de-chaussée** (87 devantures sur 1 775 depuis la version 12 des façades) : la photo était étirée et l'enseigne se répétait au-dessus d'elle-même ; elle s'arrête à sa vraie hauteur et le mur reprend (`court`, `photographiee`).
- **Hôpital** (`src/interieurs/hopital.js`) : lits médicalisés, gaines, potences, écrans, rideaux, mains courantes, chariot, brancard, fauteuil roulant, portes. **Bars** : vrai mur de bouteilles. **Étude de la notaire** : pièce du fond en boiserie sombre, vrai coffre. Le dos des horloges ne se voit plus de la pièce voisine (disque noir haché).
- **Tasses couchées** à côté des tables de Mado et de la planque (défaut du modèle du kit) : ôtées de la maille (`MAILLES`) ; vaisselle de la planque remontée de 9 cm, elle était enfoncée dans le plateau.
- **Pièces simples refaites** : traboules (voûtes d'ogives, galeries d'arcades, puits, lanternes), cour des Voraces, métro (quais, portillons, publicités, cabine), salle de sport, armurerie, porte de chambre forte de la banque. Lumières des 69 pièces justes, sauf la pièce de secours de la quincaillerie, qui ne sert plus.
- **Safari s'arrête à chaque image envoyée telle quelle** (mesure de JEU sur un vrai Mac) : photos des devantures et vrais intérieurs partent maintenant en octets, préparés et compressés dans un ouvrier (vu en image aux deux niveaux à 7 h 56, allumé pour tous ; `?octets=0` reprend l'ancien envoi).
- **Métiers** : environ 700 commerces de types rares (pompes funèbres, laboratoires, salles de sport, contrôles techniques, literies, jeux d'évasion…) recevaient par défaut une vitrine de vêtements. Tous classés (`met(…)`, `metiers.js`) ; un type inconnu donne maintenant une salle claire sans objet trompeur.
- **Enseignes plus hautes que le rez-de-chaussée** (832 depuis la version 12 des façades) : mon cordon de pierre passait en travers, il passe au-dessus ; photo et bandeau avancés devant la moulure des étages (`DEVANT`, 7,5 cm).
- **Clarté des pièces au niveau `legere`** : l'œil y estime la lumière sans relire l'image et brûlait les pièces claires (médiane 202 au lieu de 152) ; exposition ramenée à .62 (`allume`, `systeme.js`).
- **En préparation, pas encore en service** : `src/interieurs/formes_v2.js` (parquets lame par lame, point de Hongrie dans les beaux appartements, sols carrelés et dalles de marbre avec leurs joints, vitres transparentes). Il faut la lumière qui va avec : elle se calcule sur la ferme. Bascule d'un coup quand elle est là : copier `raw/eq_boutiques/sauve/v2/{formes,secours,dessin}.js` dans `src/interieurs/`, les `.pk` reçus dans `public/assets/interieurs/lum/`, supprimer `formes_v2.js`, puis `node tools/interieurs/essai.mjs`.
**Si l'on s'arrête ici** : (0) `tools/ferme/reprend.sh boutiques-lumv3-080843 <dossier>` puis la bascule ci-dessus. (1) une mesure sur Mac par JEU, puis supprimer l'ancien envoi (`src/boutiques/photos.js`). (2) Pièces des missions dans le vrai moteur : `boutiques-int1-071723`. (3) Planque au-dessus du toit et enseignes recalées sur les nouvelles façades : à revoir en image.
