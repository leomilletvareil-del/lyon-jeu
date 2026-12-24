# Journal de l'équipe LUMIÈRE

## 23 décembre, 3 h 55 : reprise
Lu : REPRISE, CONTRAT, CONTRAT2, VISION, tout src/rendu, tools/rendu, lab, cœur, jeu.js, docs des équipes voisines. Photos témoins « avant » dans `shots/lumiere/avant/`.
### Plan
1. Interface des effets écrite et figée dans `docs/equipes/lumiere.md`, « Effets » (fait). Code : `src/rendu/effets/` (eclairs, particules, decalques, filtres), puis `src/rendu/systeme.js` pour les liens avec le jeu (sol, bus).
2. Ciel en temps réel : atmosphère calculée sur la carte graphique, nuages volumétriques dans un panorama mis à jour par tranches, heure continue, ombre des nuages. Remplace les cinq ciels cuits (`ciels.pk`).
3. Développement : mesurer les images HDR du vrai jeu, régler la courbe hors ligne sur ces mesures.
4. Asphalte craquelé, coulures, sol terne.

## 23 décembre, 4 h 05 (serveur redémarré à 4 h)
### Fait
- Effets écrits : `src/rendu/effets/` (eclairs, recettes, particules, planches, decalques, filtres), branchés dans `index.js` et `image.js` (second dessin `R.apres` sur l'image réunie, par un framebuffer posé sur la même texture). Vues d'essai `fx_*`, `filtre_*`, `interieur` dans `lab/lumiere.js`.
- `tools/rendu/effets.py` : planches (fumée, poussière, feu en volume ; vignettes ; traces) -> `public/assets/mat/effets.pk`. Vignettes et traces faites ; fumée, poussière, feu à calculer (dans la file).
- Nouveau ciel : `atmosphere.js` (tables sur la carte graphique + tableau JS), `nuages.js` (panorama volumétrique par tranches, ombre au sol), `environnement.js` (reflets filtrés étage par étage), `ambiances.js` (TEMPS, AMBIANCES = heure + temps, JOUR = développement selon la hauteur du soleil), `ciel.js` (heure continue, météo, lune, étoiles). `tools/rendu/nuages.py` -> `public/assets/ciel/nuages.pk` (fait).
- Cause du ciel trop bleu et sombre : le trouble de l'air était 15 fois trop faible (épaisseur optique 0,0125 au lieu de 0,17). `aod` dans TEMPS est maintenant la vraie épaisseur optique.
### En cours
Premières photos des ciels (`ciel_*`), puis vrai jeu, puis réglage du développement sur des images HDR.
### Pièges
- `materiaux.py` efface tous les `.pk` de `public/assets/mat` : à corriger avant de le relancer (il effacerait `effets.pk`).
- `#define` dans un shader JS : toujours en début de ligne.

## 23 décembre, 10 h 15 (reprise après coupure ; serveur redémarré à 10 h)
### Fait depuis 4 h
- `tools/rendu/verifie_glsl.mjs` : tous les shaders et le code du rendu essayés en 5 s sans navigateur. **À lancer avant chaque photo.** `tools/rendu/essai_ciel.mjs` : aperçu du ciel sans navigateur. `tools/rendu/developpe.py` : courbe réglée hors ligne sur les images HDR (`photo.mjs --brut`).
- Nouveau ciel validé dans le jeu (chef content de l'après-midi). `moment.js` (calcul pur), Alpes réelles (`alpes.py`), foudre, rais de lumière (`rayons.js`), intérieurs par boîte (`R.interieur({ boite })`, `mat.prepare(m, { interieur: true })`), `systeme.js` monté par JEU (l'horloge du jeu entraîne le ciel).
### Retours du chef, traités dans le code, à vérifier en image
1. brume trop épaisse face au soleil : `rais` divisé par 3 (TEMPS). 2. murs qui brûlent, image délavée : référence d'exposition sur les murs au soleil bas, exposition locale (`JOUR.local`), plafond `JOUR.monte`, contraste et couleur remontés. 3. liseré clair sous la voiture : les surfaces proches du sol voient leur propre ombre (`lyRas`, AMBIANTE dans branche.js) ; à confirmer. 4. pâté noir des deux-roues = ombre de contact de VÉHICULES (`effets.js`) : demande faite. 5. feux en plein jour : plafond d'émission (`lyJourC`, OCCLUSION). 6. éclairs dosés (`eclairs.maj(…, dose)`).
### En cours
Lots en file (`/home/claude/raw/eq_lumiere/tmp/suite.sh`) : bruit des nuages (cirrus sans points parasites), photos `shots/lumiere/jeu/`, planches fumée, poussière, feu.
### Ensuite
Heure dorée à Fourvière, puis échelle de la ville (ombres lointaines, profondeur, brume), heure continue, nuit de grande ville, performance.

## 23 décembre, 10 h 35
### Fait (code ; images en attente du verrou)
- Liseré clair de la voiture : cause trouvée par VÉHICULES, l'occlusion rendait « 1 » là où le sol vient d'être découvert. `lyAo` interroge maintenant 16 voisins de même profondeur (`lyAoPres`), et une valeur moyenne à défaut ; même chose au bord de l'écran.
- Grain des matières tout près (moins de 5 m) dans toute la bibliothèque (demande de FAÇADES-3D).
- Ombre de la ville entière (4,2 km) : refaite quand le nombre de géométries change ; les objets plus petits que deux texels ne sont plus dessinés dans les cascades.
- `lueurs.js` + `tools/rendu/lueurs.py` : lampadaires de toute la ville en points, circulation lointaine, clarté au sol (troisième étage de la texture de la voûte : aucune texture de plus).
- `cadence.js` : temps de la carte graphique par étape, définition automatique, allègement en deux paliers. `ultra` : ombres de contact, reflets partout.
- Neige (flocons, neige posée), flaques qui sèchent après le reste, brume de Saône à l'aube. Sang plus sombre.
- `tools/rendu/vues.js` : vues à caméra libre du vrai jeu (Fourvière, toits, quais) + bilan des textures par programme.
### File d'attente de l'équipe
`/home/claude/raw/eq_lumiere/file.sh` (un seul passage sous verrou à la fois, 5 min au plus) : déposer `NN_nom.sh` dans `/home/claude/raw/eq_lumiere/file/`, lire `file/log/`. À relancer après un redémarrage : `nohup setsid bash /home/claude/raw/eq_lumiere/file.sh &`.

## 23 décembre, 11 h 10
### Fait
- Demande du chef (explosion de la rue Gentil : boule petite et pâle, rue orange). Boule de feu refaite (chaleur de la planche, rampe de couleur du feu, gonflement en 0,1 s), poussière, brandons à sillage, colonne de fumée ; éclairs ramenés à 4,5 % de jour ; `R.explosion` unique pour tous (ARMES l'utilise déjà). Aperçu hors ligne : `tools/rendu/essai_feu.py` (images `tmp/feu3.jpg`).
- Tache claire sous la voiture : c'était bien l'occlusion d'écran (vieille image relue). Corrigée (`lyAoPres`) et, après plus de 0,3 s sans dessin, `R.rend` dessine une image pour rien avant la vraie.
- Vu dans le vrai jeu (10 h 50) : Bellecour après-midi et rue Saint-Jean le matin bien (contraste, couleur, plus de liseré). Jacobins à l'heure dorée encore voilé : l'air au fond des rues est maintenant à l'ombre des immeubles (`li` dans `lyBrumes`), rais divisés.
- Faute réelle trouvée sur `eau_vive` (MeshLambertMaterial, fontaine) : `material.roughness` n'existe pas ; corrigée, et `verifie_glsl.mjs` essaie maintenant Lambert, Phong, Toon et Basic.
- Les collines font de l'ombre (cascade de la ville + `lyColline`). Émissions de jour réduites (feux arrière). Saturation ramenée de 1,30 à 1,22.
- Bilan réel : 66 à 71 programmes, 14 textures au plus par programme (limite 16).
### Règles nouvelles du chef (11 h)
Ne plus photographier `lab/jeu.js` soi-même : vues à mettre dans `shots/tour/vues.json` (les miennes : `lum_*`). Deux files (images, calculs) : ma file `file.sh p` et `file.sh c`, travaux `NN_p_*.sh`, `NN_c_*.sh`.
### Ensuite
Voir les explosions (`lab/lumiere.js boum_*`), l'affiche de Fourvière et la nuit (tour), puis nuages/heure continue en accéléré, puis performance.

## 23 décembre, 21 h 05 (reprise à 20 h 30, demandes du chef de 20 h 32)
### Méthode : l'image se règle hors ligne contre de vraies photos
1. `tools/rendu/decompose.js` (à passer en `--js` à `tools/photo.mjs … --brut`) rend trois images HDR par vue : tout, sans soleil, sans soleil ni rebond. La lumière s'additionne : on règle ensuite soleil, ciel, rebond et courbe sans redessiner.
2. Lancement sur la ferme : lots « outil » (`tools/photo.mjs`, `garde`), exemples dans `/home/claude/raw/eq_lumiere/tmp/lots1.json` et `lots2.json`.
3. `tools/rendu/etalonne.py sortie.jpg vues --vrai --p expo=…,contraste=…,pied=…` compare aux vraies rues (`shots/compare/vrai_*.jpg`) et donne les niveaux.
4. `tools/rendu/planche.py` : planches vrai, avant, après (`shots/lumiere/planche_lieux.jpg`, `planche_heures.jpg`).
Constat : nos images avaient une médiane de clarté de 60 contre 40 en vrai, et des noirs à 20 à 35 contre 14.
### Fait dans le code
- `JOUR` entièrement recalé (exposition 1,20 -> 0,87, exposition locale 0,34 -> 0,10, automatique presque bloquée, contraste séparé en `contraste` (clairs) et `pied` (ombres)) ; `COUVERT` aussi ; niveau léger : même courbe.
- `chaud`, `froid` : balance des blancs du soleil et de la lumière diffuse (pierre au soleil moins orange, ombre moins bleue) ; rebond des façades plus fort et plus chaud ; sols clairs ramenés à un tiers de lumière renvoyée au plus.
- Ombres de contact d'écran au niveau haut (`LY_CONTACT`), feuillages moins noirs, grain sur le sol lointain (photo aérienne).
- Nuit : lampes plus fortes et mieux étalées, ambiance plus claire et moins bleue, sol un peu humide. Pluie : gouttes noires corrigées (valeurs négatives au bord des traits trop fins).
- Brandons d'explosion : sillage deux fois plus serré ; flamme de bouche bien placée de face ; matières en 256 sur téléphone (`creerRendu({ mobile })`).
### En cours
Lot d'images `shots/lumiere/lot2/` (après) ; planches de feu, fumée, poussière dans ma file de calculs.

## 23 décembre, 21 h 50 (rattrapage)
- Niveau `legere` : œil calculé sur le processeur (`R.oeil`), même épaisseur d'air qu'aux autres niveaux ; retombée des lampes adoucie de près (plafond 14), lampes les plus fortes d'abord dans chaque case ; clarté du sol plafonnée vers 0,32.

## 24 décembre, 1 h 35
- Demande du chef (1 h 28) : soleil trop fort aux Terreaux, nuit noire en `legere`, ombre terne de jour, planches à finir.
- **Cause trouvée** : la clarté moyenne (logarithmique) d'une image de jour vaut 0,04 à 0,10 ; le repère de l'œil était à 0,33, donc l'exposition automatique butait toujours sur son maximum et ne s'adaptait plus du tout : place au soleil trop claire, rue à l'ombre trop sombre. Repère ramené à la vraie valeur (0,085 de jour, 0,145 la nuit), réponse plus douce (puissance 0,33) et course plus large (0,60 à 1,5 de jour, 3 la nuit). Même calcul en `legere`, avec les lampes comptées au sol et non à hauteur des yeux.
- Lumière du ciel à l'ombre + 16 %, rebond de rue + 15 %, fond de nuit + 30 %, air plus clair (0,00012 au lieu de 0,00017 de jour).
- Vue `charte_midi` (et `charte_apresmidi`, `charte_matin`, `charte_soir`) dans `tools/rendu/vues.js` : cinq gris posés au sol et debout, au soleil et sous un auvent, place des Terreaux ; les valeurs lues à l'écran s'écrivent dans le journal du lot.
- Ferme : 12 lots lancés à 1 h 34 (`lots4.json`), récolte par `tools/rendu/recolte.sh`.

## 24 décembre, 2 h 05
- Figements en arrivant dans un lieu (mesure sur Mac, demande du chef de 1 h 37) : `src/rendu/doux.js`, nouveau. `R.precompile()` fabrique et emploie une fois tout ce que contient la scène, visible ou non : image, ombres, vue du dessus, effets, traitement d'image et ses variantes ; ensuite, en jeu, une matière neuve est fabriquée à côté et l'objet n'apparaît que prêt (un programme neuf par image, 5 ms au plus). Un programme fabriqué n'est plus jamais jeté.
- Trouvé en route : three demandait l'état de chaque nuanceur à son premier emploi (`checkShaderErrors`), ce qui arrête tout ; coupé sur une vraie carte, gardé dans nos essais. Le palier 2 changeait le nombre de points par pixel : sur un Mac, cela refait tous les programmes ; retiré. Après 0,3 s sans image, deux images étaient dessinées : seulement après un saut maintenant.
- En cours sur la ferme : `lumiere-013350` (images, lots 0 à 2, 4 à 6, 9 à 11), `lumdoux-020030` (essai de la compilation douce, `tools/rendu/programmes.js`), `lumcharte-020328` (charte, niveaux `legere` et `moyenne`), `mac/lumiere-020203` (vitesse sur Mac du dossier de travail, `tools/rendu/mac.sh`, résultat dans `shots/lumiere/mac`). Récolte : `tools/rendu/recolte.sh <nom> <dossier> "lots"`, un dossier par lot.

## 24 décembre, 6 h 45 (reprise à 6 h 28 ; le serveur a redémarré)
- Vu entre 2 h 10 et 2 h 40 sur un Mac de GitHub (vraie carte, dix fois plus vite que nos machines : `LOTS=… OUTIL=tools/rendu/mac_lots.mjs tools/rendu/mac.sh <dossier>`) : jour, heures, pluie, nuit, téléphone (`shots/lumiere/macphotos`, `macphotos2`). La pluie de nuit rue Victor-Hugo et à Bellecour est très belle ; les niveaux `legere` et `haute` donnent la même image.
- Répétition générale au chargement : 79 programmes en 4,6 s sur Mac ; ensuite l'heure, la pluie, la neige, l'explosion n'en ajoutent aucun (seuls les objets nouveaux en apportent).
- Charte de gris au soleil de midi, à plat : 3, 9, 18, 36, 90 % lus 56, 111, 158, 197, 236 ; debout : 40, 89, 136, 181, 227 ; à l'ombre : 19, 51, 84, 124, 176. La dalle des Terreaux est lue 148 (presque 230 hier soir). Rien n'est brûlé.
- Nuit : la force de l'œil change avec l'heure (`vif`, 0,33 de jour, 0,5 la nuit) ; lumière du ciel et des rues de la ville + 50 % ; petites lumières lointaines fondues (elles devenaient des croix sur Mac).
- La pluie mouille maintenant le sol sous les arbres (`lyArbre`) ; cirrus en filaments au lieu de volutes (`nuages.py --cirrus`).
- Ombres : atlas sans image de couleur (72 Mo de moins), grandes cascades allégées et étalées. Mémoire : normales en demi-taille, planches réduites. Matières comprimées (`bc3.js`, `ouvrier.js`, `serre` dans `materiaux.js`) : écrites, **coupées** (`SERRE = false`) tant que l'échange n'a pas été vu ; essai : `tools/rendu/essai_serre.js`.
- Vu, pas à moi : sur Mac, rue Gentil la nuit, deux couleurs se battent sur la tôle du fourgon et de la voiture (`macphotos2/5/boum_nuit_02.jpg`) ; rue Saint-Jean la nuit, un mur moucheté de points blancs (`lot8/1/n_saint_jean.jpg`, code de 6 h 34).
- En file : `images/lumu-063209` (lots 0, 2, 3), `images/lumserre-064004`, `mac/lumiere-063702` (tout le jeu de vues, `shots/lumiere/macphotos3`).

## 24 décembre, 7 h 30
- **Blanc éclatant de Safari** : cause trouvée chez MONUMENTS (un `//` au milieu d'une ligne de nuanceur avalait le calcul de la normale ; réparé par le chef à 7 h 01). Filet posé dans la lumière commune : `lyFou` (`glsl.js`), `SURFACE` et `BRUME` (`branche.js`). Pas encore vu dans Safari par moi : contrôle du chef, `shots/mac_c6/`.
- `doux.js` sous Safari : un programme à la fois en jeu, quatre au chargement, délai avant la question appris en jouant. Essai sans écran, horloge simulée : `node tools/rendu/essai_doux.mjs` (cinq cas, tout finit par être dessiné).
- `cadence.js` demandait `GPU_DISJOINT` à chaque image : cela arrêtait le jeu (580 ms vus sur Mac rue de la République). Retiré, une mesure sur huit images.
- Nuit : téléphone, rue de la République, clarté du sol 14 -> 21 (`lot11/0`) ; un mur sous sa lanterne est retenu sous le blanc (écrit à 7 h 13, à voir) ; oeil plus fort la nuit (0,62). Jour : rues à l'ombre un peu plus ouvertes (`lot13/1`) : sol de la rue de la République 22 -> 25, rue Saint-Jean 33 ; charte inchangée (154 pour le gris 18 %, 234 pour le blanc).
- Matières comprimées : échange vu sans carte (4,6 s, image identique, `lot9/1`), secours vu aussi (`lot12/0`). Toujours coupé ; l'envoi `mac/lumiere-072152` les allume sur une vraie carte, et mesure ce que coûte chaque partie de l'image (`shots/lumiere/mac_passes`).
- À comparer avec prudence : entre `shots/mac4` (avant `doux.js`) et `shots/mac5` (avec), les grands arrêts tombent de 5 065 à 1 205 ms au pire, mais les images par seconde baissent aussi (conduite 44 -> 19). Machine partagée, donc pas sûr ; suspects chez moi : la question `GPU_DISJOINT` et le MSAA qui ne descend plus à 2 quand la carte peine.

## 24 décembre, 7 h 45
- **Premier vrai coût de l'image** (`shots/lumiere/mac_passes/journal.txt`, Mac partagé, 1512 x 945) : 49 à 66 ms ; sol 8 à 27, végétation 7 à 20, façades 4 à 18, traitement d'image 9 à 14, quatre points par pixel au lieu de deux 6 à 19 (Chrome). Bruit de 5 à 10 ms. Transmis à RUES, VÉGÉTATION et FAÇADES-3D.
- Matières comprimées : échange réussi dans Chrome et dans Safari sur ce Mac (« matières : fait »), images justes : **allumées** (`SERRE = true`).
- Écrit entre 7 h 28 et 7 h 38, **pas encore vu dans le vrai jeu** : filtre d'ombre qui s'arrête quand cinq lectures sont d'accord (`lyCascade`, `glsl.js`) ; deux points par pixel choisis au chargement si une image dépasse 25 ms (`R.precompile`, `index.js`) ; mur sous une lanterne retenu sous le blanc au niveau léger ; oeil de nuit 0,62.
- À récolter : `images/lumombre-073841` (`shots/lumiere/lot14` : 0 = pénombres et nuit, 1 = départ en niveau haut, 2 = prologue sur téléphone), `mac/lumiere-073730` (Safari et Chrome, six lieux, `shots/lumiere/safari`), `mac/lumiere-073800` (coûts après ces changements, `shots/lumiere/mac_passes2`).
- Si une pénombre paraît cassée ou bruitée dans `lot14/0` : retirer le bloc `#if LY_TAPS > 9 { // le centre et quatre points du bord … }` de `lyCascade`, rien d'autre n'en dépend.
- Ensuite : relire `mac_passes2` ; essayer l'anisotropie 4 ; alléger le traitement d'image (`lisse`, rais).
- 8 h : départ en niveau haut « OK : aucune erreur » avec le code de 7 h 11 (`lot13/0`). Téléphone : nuit rue de la République 21, mais rue à l'ombre le jour 18 contre 25 au niveau haut (`lot13/2`) : lumière du ciel + 17 % à ce niveau (`ciel.js`), pas encore vu.

