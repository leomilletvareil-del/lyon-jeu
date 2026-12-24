# Équipe lumière : matériaux, ciel, ombres, nuit, eau, image

Tout est dans `src/rendu/`. Aucune bibliothèque d'effets : les passes d'image sont écrites pour le jeu (n8ao et postprocessing ne servent pas).

| Fichier | Rôle |
|---|---|
| `index.js` | `creerRendu({ canvas, niveau, ambiance, base })`, effets, intérieur, définition dynamique, précompilation |
| `ambiances.js` | **les réglages à toucher en premier** : TEMPS (météo), AMBIANCES (heure + temps), JOUR (exposition, contraste, teintes selon la hauteur du soleil) |
| `moment.js` | calcul pur : heure + temps -> soleil, lune, ciel, air, nuages, développement |
| `atmosphere.js` | atmosphère physique (Rayleigh, brume, ozone, diffusion multiple) : tables sur la carte graphique, tableau en JavaScript |
| `nuages.js` | nuages volumétriques dans un panorama refait par tranches, leur ombre sur la ville |
| `ciel.js`, `environnement.js` | ciel dessiné, astres, étoiles, Alpes, foudre, horloge, météo ; reflets filtrés étage par étage |
| `rayons.js` | rais de lumière (demi-définition), seulement quand le soleil est bas ou l'air chargé |
| `branche.js`, `glsl.js` | `mat.prepare(m, opts)` et morceaux de shaders partagés (`R.glsl`, valeurs dans `R.uniformes`) |
| `materiaux.js` | la bibliothèque (34 matériaux dans deux tableaux de textures) |
| `ombres.js`, `voute.js` | cascades dans un seul atlas ; vue du dessus qui donne la part de ciel visible et les abris |
| `lampes.js`, `pluie.js`, `eau.js` | lampes proches (grille), gouttes et flocons, Saône et Rhône |
| `lueurs.js` | la ville la nuit au loin : lampadaires en points, circulation des grands axes, clarté au sol au-delà de 260 m |
| `cadence.js` | temps de la carte graphique étape par étape, définition et allègement automatiques |
| `effets/` | éclairs, particules, décalques, filtres d'image |
| `image.js`, `developpe.js` | tampon HDR, occlusion fine, lissage temporel, halo, exposition automatique, courbe filmique |
| `systeme.js` | lien avec la partie : sol et murs, horloge, orage |

## Interface
`R = { renderer, scene, camera, mat, niveau, ambiance, regle(nom, duree), maj(dt, cible), rend(), taille(l, h) }`, plus :
- `R.lampes.ajoute([{ x, y, z, couleur, portee, intensite, dir?, angle?, douceur?, halo?, actif? }])` rend `{ lampes, change(), retire() }`. Pour des phares : modifier `lampes[i].x…` puis `change()`. Intensité 1 = un lampadaire. `dir` + `angle` (rad) = faisceau. `halo: 0` = pas de halo.
- `R.vitesse` (m/s, flou de mouvement au-dessus de 4), `R.distanceNette` (m, ce qui est plus près reste net : la voiture du joueur), `R.post.dof = { distance, ouverture, max }` ou `null` (vues fixes), `R.expoAuto` (force de l’œil, sinon `vif` du moment ; 0 = exposition fixe).
- `R.echelle`, `R.echelleMin`, `R.dynamique` : définition interne. `await R.precompile()` une fois, à la fin du chargement (voir « Rien ne se fige »).
- `R.doux.attente` : nombre d'objets pas encore montrés parce que leur programme se fabrique (0 = l'image est complète) ; `await R.doux.pret(6)` attend ce moment, six secondes au plus : utile sous un écran noir. `R.carte` : nom de la carte graphique ; `R.simulee` : vrai dans nos essais sans carte.
- `R.cadence.texte()` (une ligne pour l'affichage de contrôle), `R.cadence.etat()` -> `{ gpu, duree, limite: 'carte graphique' | 'processeur' | '', echelle, palier, passes }` en millisecondes ; `R.cadence.detail = true` mesure aussi chaque étape. La définition ne baisse que si c'est la carte graphique qui peine ; `R.cadence.cible = 1 / 120` pour un écran rapide. `R.cadence.conseil()` : le niveau qui conviendrait à cette machine (null pendant les 20 premières secondes).
- `creerRendu({ …, ultra: true })` ou `?ultra` dans l'adresse (niveau haut seulement) : reflets d'écran sur toutes les matières lisses, ombres de contact, pénombres et rais plus fins.
- `R.voute.maj(1, camera, true)` : à appeler si des immeubles apparaissent d'un coup (sinon, refait tout seul au plus tard 5 s après). `R.ombres.neuf = true` : même chose pour l'ombre lointaine de la ville (sinon, au plus tard 5 s après un changement du nombre de géométries).

`mat.get(nom)`, `mat.variante(nom, { color, roughness, metalness, taille, side… })`, `mat.prepare(m, opts)`, `mat.noms`, et :
- `mat.multi(sol)` + attribut de sommet `aMat` = `mat.indice(nom)` : **un seul appel de dessin pour toutes les matières** d'un immeuble (`sol = true` pour les chaussées : flaques et reflets).
- noms en plus du contrat : `pierre_doree_assise`, `pierre_grise_assise` (blocs et joints), `verre`, `vitre_sombre`, `chrome`, `laiton`, `caoutchouc`.
- enduit, enduit_vieux, bois_peint, metal_peint, tissu, plastique : neutres, moyenne 0,92 ; la couleur de sommet (ou `color`) donne la teinte.
- options de `prepare` : `sol` (flaques), `traverse` (feuillage), `mouille: false`, `brume: false`, `reflets: true` (reflets d'écran), `large` (reflets lointains).
- UV absentes ou nulles : la matière se pose toute seule en repère monde.

`creerEau(ctx, geometrie | polygones, { type: 'saone' | 'rhone', y, courant: [vx, vz], scene })` dans `src/rendu/eau.js`.

Émission : 1 ≈ une feuille blanche au soleil ; une fenêtre éclairée, 1 à 2 la nuit ; une ampoule, 8 à 15. Ces valeurs se règlent **pour la nuit** : en plein jour, le rendu réduit de lui-même toute émission au-dessus de 0,2 (feux, enseignes, lampes).

## Heure et temps qu'il fait
```js
R.regle('matin' | 'apresmidi' | 'heuredoree' | 'nuit' | 'pluie' | 'aube' | 'crepuscule' | 'couvert' | 'orage' | 'brouillard' | 'neige', secondes)   // préréglage : une heure + un temps
R.ciel.horloge(17.25)                                  // heure légale 0..24, à tout moment ; soleil et lune à leur vraie place (28 août, Lyon)
R.ciel.meteo('orage', 30)                              // change seulement le temps ; ou { nuages: .5, brouillard: .3, vent: 6 }
R.ciel.suit(() => jeu.heure)                           // le ciel suit l'horloge du jeu (fait par src/rendu/systeme.js)
R.ciel.coup({ distance: 800 })                         // un éclair ; R.ciel.quandEclair(e) -> événement `tonnerre { x, z, distance, delai, force }`
R.ambiance  // { nom, heure, nuit 0..1, mouille, pluie, neige, brouillard, orage, voile (ciel couvert), vent, soleil: Vector3 }
R.ciel.lumiere  // éclairements du moment : Es (soleil), Ec (ciel), el (hauteur du soleil en degrés)…     R.vent : Vector3 en m/s au sol
```
`nuit` suit la hauteur du soleil : 0 au-dessus de 14°, 0,12 à l'heure dorée, 0,5 au coucher, 1 à la nuit noire.
Le sol mouille en 20 s, sèche en 3 min 30, les flaques en 7 min. La neige (`meteo('neige')`) tombe en flocons et se pose en 4 à 5 min sur ce qui regarde le ciel à découvert (`R.uniformes.lyNeige` : posée, qui tombe, flaques). Au lever du jour, un peu de brume reste toujours au-dessus de la Saône.

## Effets (interface figée le 23 décembre ; le code suit dans la journée)
Tout est sur `R` (donc `ctx.R`, `jeu.R`). Positions en mètres, repère du monde. Un champ absent prend une valeur raisonnable. Rien ne lève d'erreur : un nom inconnu avertit une fois dans la console et se rabat sur le plus proche.

### Lumières brèves : `R.eclair`
```js
const e = R.eclair({ x, y, z, couleur: 0xffc27a, rayon: 9, intensite: 3, duree: .06, vacille: 0, dir: [x, y, z], angle: .6 });
```
Éclaire murs, sol, personnages et fumée, de jour comme de nuit, sans rien recompiler. `rayon` (ou `portee`) en mètres ; `intensite` 1 = un lampadaire (coup de pistolet 2 à 4, explosion 40 à 80). `duree: Infinity` et `vacille: .3` = un feu, `e.x = …` suit un objet, `e.arrete(secondes)` éteint. 8 à la fois en haute, 6 en moyenne, 4 en légère : au-delà, la plus faible cède sa place.

### Particules : `R.particules`
```js
R.particules.emet('poussiere', { x, y, z, nx, ny, nz, vx, vy, vz, n, taille, force, duree, couleur, opacite, etale });   // une bouffée
const f = R.particules.source('fumee', { x, y, z, debit: 12, duree: Infinity, … });   f.x = …;  f.debit = 4;  f.arrete();   // en continu ; debit = particules par seconde
R.particules.impact('pierre', { x, y, z, nx, ny, nz, force });   // poussière + éclats + étincelles selon la matière
```
`nx, ny, nz` = direction de sortie (normale de l'impact, canon). `vx, vy, vz` = vitesse ajoutée (celle de la voiture qui fume). `n`, `taille`, `force`, `duree`, `opacite` **multiplient** la recette (1 = normal). `couleur` teinte. Recettes : `fumee`, `fumee_noire`, `fumee_blanche`, `fumee_pneu`, `fumee_bouche`, `fumigene`, `vapeur`, `poussiere` (et `poussiere_pierre`, `_enduit`, `_brique`, `_beton`, `_terre`, `_bois`), `feu`, `flamme_bouche`, `braises`, `etincelles`, `eau`, `eclaboussure`, `ecume`, `sang`, `brume_sang`, `eclats_pierre`, `_enduit`, `_brique`, `_beton`, `_bois`, `_verre`, `_metal`, `_terre`, `douille`, `douille_fusil`, `cartouche`, `feuilles`, `papiers`, `plumes`, `confettis`, `neige`, `boule_feu`. `R.particules.recette(nom, { …champs })` en ajoute ou en modifie une.
Les solides (éclats, douilles) tombent, rebondissent au sol et contre les murs proches, puis s'effacent. Le reste s'écrase au sol en s'étalant. Tout reçoit le soleil, son ombre, le ciel, les lampes et les éclairs, et se fond dans le décor sans arête.
**Planches d'images** (simulations d'une autre équipe) : `R.particules.planche('explosion_a', { a, b, cols, lignes, images })`, a et b = `ImageBitmap` ou `HTMLImageElement` carrées de même taille : a = lumière venant de droite, du haut, de derrière (contre-jour), alpha ; b = de gauche, du bas, de face, émission (0..1, × `emission` de la recette). Puis `R.particules.recette('mon_feu', { planche: 'explosion_a', … })`.

### Explosion : `R.explosion({ x, y, z, rayon: 5, force: 1 })`
Tout compris : éclair (moins de 0,15 s), lueur, boule de feu de 5 à 6 m, poussière au ras du sol, brandons à sillage, étincelles, éclats, colonne de fumée noire pendant 3 s, brûlure au sol, air chaud. Deux appels à moins de 3 m et d'un quart de seconde n'en font qu'une : plusieurs équipes peuvent l'appeler pour le même événement. Composition : `EXPLOSION` dans `effets/recettes.js` ; aperçu sans navigateur : `python3 tools/rendu/essai_feu.py sortie.jpg`. En plein jour, tous les éclairs (tirs, explosions) sont réduits à 4,5 % : ils n'ajoutent aux murs voisins qu'une à deux fois la lumière de l'ombre.
`R.particules.plusTard(secondes, f)` : f à l'heure des effets. Une recette peut porter `seme: ['autre recette', par seconde]` (sillage) et `max` (plafond par appel).

### Traces sur les murs et le sol : `R.decalques`
```js
const d = R.decalques.pose({ x, y, z, nx, ny, nz, type: 'balle_pierre', taille: .16, angle, couleur, opacite: 1, duree: 180, profondeur, objet });
d.retire(secondes);
R.decalques.impact('brique', { x, y, z, nx, ny, nz, calibre: 1 });        // le bon trou pour la matière
R.decalques.trace('cle', { x, y, z, type: 'pneu', largeur: .2, opacite }); R.decalques.coupe('cle');   // trait continu : à appeler à chaque image
```
Projetés sur ce qui est vraiment dessiné (profondeur de l'image) : ils épousent les reliefs, inutile d'être au millimètre. Types : `balle_pierre`, `_enduit`, `_brique`, `_beton`, `_bois`, `_metal`, `_verre`, `_terre`, `_asphalte`, `sang`, `sang_gouttes`, `sang_flaque` (s'étend), `sang_trainee`, `brulure`, `suie`, `huile`, `eau`, `pneu`, `griffure`, `pas`, `peinture`, `fissure`. `objet` (Object3D) : le décalque suit l'objet (voiture). Plafond 512 / 256 / 96, le plus ancien s'efface.
`R.impact(matiere, o)` = particules + décalque.

### Le reste
- `R.interieur(true, { boite: [x0, y0, z0, x1, y1, z1], couleur: 0xfff0dc, lumiere: .35, jour: 0, expo: 1, duree: .5 })`, `R.interieur(false)` : dans la boîte (partout si elle manque), plus de soleil ni de voûte ni de brume, lumière d'ambiance propre (`lumiere` : 1 = plein jour à l'ombre), exposition adaptée ; les lampes ajoutées avec `jour: 1` éclairent en permanence. `jour` = part de la lumière du dehors qui entre quand même. Hors de la boîte, la rue reste éclairée normalement. `mat.prepare(m, { interieur: true })` = matière d'un lieu clos : ni soleil, ni voûte, ni brume, ni pluie ; lampes, éclairs, occlusion et reflets d'écran gardés ; une `lightMap` de three y remplace l'ambiance et colore les reflets.
- `R.filtre(nom, force = 1, duree = .4)` : `mort`, `arrete`, `blesse`, `ivre`, `nocturne`, `thermique`, `ralenti`, `eblouissement` (retombe seul), `souvenir`, `surveillance`. Force 0 = retirer. Ils se cumulent ; ils ne coûtent rien quand ils sont à 0.
- Sous l'eau : automatique quand la caméra passe sous la surface.
- `R.chaleur({ x, y, z, rayon, force, duree })` : air qui tremble au-dessus d'un feu ou d'un moteur ; rend une poignée comme `R.eclair`.
- `R.glsl.OMBRE_SOMMET` : `float lyOmbreSommet( vec3 p )` (monde) utilisable dans un vertex shader, sans `gl_FragCoord` ; ajouter `...R.uniformes` aux uniformes et les `#define` de `R.glsl.DEFS`.

## Choix techniques
- 10 textures au plus par matériau de la bibliothèque (limite 16) ; vérifié par la vue `controle` de `lab/lumiere.js`. Un modèle .glb complet (6 images) monte à 13.
- Occlusion fine et reflets d'écran lisent **l'image précédente** : l'occlusion ne touche que la lumière ambiante, sans passe de profondeur en plus. La toute première image n'en a donc pas (photos : `--n 2` au moins, 3 conseillé).
- `aod` (TEMPS) = épaisseur optique réelle des poussières : 0,08 cristallin, 0,17 beau jour, 0,5 brumeux. C'est elle qui fait le bleu et l'horizon laiteux.
- Le panorama des nuages garde des parts de lumière (soleil, ciel, sol), pas des couleurs : l'heure et la foudre changent la teinte sans rien recalculer.
- Second dessin (`R.apres`) : après la scène, sur l'image déjà réunie (sans MSAA), avec relecture de la vraie profondeur : décalques, particules, puis rais de lumière.

## Rien ne se fige (`src/rendu/doux.js`)
Fabriquer un programme de la carte graphique prend de 20 ms à une seconde, et son premier emploi autant sur un Mac ; mesuré avant ce travail : jusqu'à 16 s d'arrêt en arrivant à Bellecour, 5 s rue de la République.
- **Au chargement**, `R.precompile()` prend un exemplaire de chaque sorte d'objet de la scène, visible ou caché, et le dessine dans un coin de huit points, réduit à cent triangles : image, ombres, vue du dessus, effets, chaque passe du traitement d'image et ses variantes (flou de vitesse, profondeur de champ, filtres). Sur petit appareil (`mobile`), les programmes sont fabriqués mais rien n'est dessiné : JEU réduit les grandes photos juste après.
- **En jeu**, une matière neuve est lancée à côté ; l'objet apparaît quand son programme est prêt, un programme neuf par image et 5 ms de travail au plus. Les ombres incomplètes se refont toutes seules.
- **Les autres équipes n'ont rien à faire**, sauf : ne pas mettre `needsUpdate = true` sur une matière déjà montrée si cela change sa forme (poser une image blanche dès le début, puis changer l'image), et partager les matières plutôt qu'en créer une par objet.
- Une heure, un temps, un effet ne changent que des nombres : jamais un programme. Essai : `tools/rendu/programmes.js` (compte les programmes ajoutés par l'heure, la pluie, la neige, une explosion, cinq lieux, puis compare l'image douce à l'image directe).
- Dans nos essais (carte simulée), rien n'est remis à plus tard et les fautes des nuanceurs sont lues ; sur une vraie carte on ne les demande pas, chaque question l'arrêterait.
- Le nombre de points par pixel (MSAA) ne change jamais en jeu : sur un Mac, cela refait tous les programmes. Il est choisi avant la partie : 4, ou 2 au-delà de 3,2 millions de points.
- **Safari** (`R.doux.prudent`) : demander si un programme est prêt attend que la carte ait vidé toute sa file (mesuré : 1,4 à 2 s). On en fabrique donc un seul à la fois en jeu, quatre au chargement, et on ne pose la question qu'une demi-seconde plus tard.
- `R.doux.lourds` : les premiers dessins qui ont pris plus de 16 ms en jeu, avec la matière et l'objet ; c'est là qu'une image ou une forme est envoyée d'un coup.
- Mesuré sur un Mac de GitHub sous Chrome (24 décembre, 6 h 37) : 87 programmes faits au chargement ; ensuite une journée entière, cinq temps, une explosion et cinq lieux n'en ajoutent que deux.

## Aucune valeur folle à l'écran
Une division par zéro, `atan(0, 0)`, `normalize` d'un vecteur nul ou `pow` d'un négatif ne donnent pas un nombre : Chrome s'en remet, Safari affiche du blanc éclatant au soleil (vu sur les monuments le 24 décembre). `lyFou(x)` (dans `COMMUN`) le détecte par ses bits, car `isnan()` est supprimé par un compilateur pressé. La lumière commune remplace une normale, une rugosité, un métal ou une couleur folle avant de s'en servir, et borne la couleur finale à 400. C'est un filet, pas une solution : la cause est toujours à corriger dans le nuanceur fautif. Souvent, un commentaire `//` au milieu d'une ligne a avalé un calcul : `/* … */`, toujours.

## Mémoire de la carte
- Photos des matières : couleur et hauteur `A`, normale, rugosité et occlusion `B`. Au niveau haut, `B` est en demi-taille (45 Mo au lieu de 181), exacte.
- `A` peut être comprimée en BC3 (45 Mo au lieu de 181) : montrée d'abord en demi-taille, puis échangée d'un coup pendant la partie quand l'ouvrier (`src/rendu/ouvrier.js`, `bc3.js`) a rendu ses 34 couches. Si l'ouvrier échoue, les photos entières reviennent. Interrupteur : `SERRE` dans `materiaux.js` ; `?serre` l'essaie, `?serre=panne` essaie le secours ; `tools/rendu/essai_serre.js`.
- L'atlas d'ombres n'a plus qu'une image d'un octet par point à côté de sa profondeur (24 Mo au lieu de 96).
- Ombres au-delà de 200 m : ni mobilier, ni devantures, ni passants, ni voitures, ni arbres proches, ni détails de monuments ; une seule grande cascade par image.

## Étalonner l'image contre de vraies photos
L'image est réglée hors ligne : `tools/rendu/decompose.js` donne, pour chaque vue, trois images HDR (tout, sans soleil, sans soleil ni rebond) ; `tools/rendu/etalonne.py` les recombine et les compare aux vraies rues de `shots/compare/` (`tools/ferme/compare.py`). But : clarté L* de 5, 14, 25, 40, 60, 74, 91 aux centiles 2, 10, 25, 50, 75, 90, 98 en moyenne, couleur moyenne faible (C* de 6). Ne pas toucher à `JOUR` sans refaire cet essai. Planches : `python3 tools/rendu/planche.py`.
- `chaud`, `froid` (JOUR) : part de leur couleur que gardent le soleil et la lumière diffuse du ciel. À midi une pierre blanche reste blanche, au couchant tout dore.
- `cle` : clarté moyenne (logarithmique) pour laquelle l'œil ne corrige rien : 0,085 de jour, 0,135 la nuit. En dessous il s'ouvre, au-dessus il se ferme, à la puissance `vif` (environ 0,5), entre 0,55 et `monte`. Une valeur loin de la vraie clarté bloque l'œil sur sa limite : c'était le défaut du 23 décembre (places trop blanches, rues à l'ombre trop sombres).
- **Charte de gris** : vues `charte_midi`, `charte_matin`, `charte_apresmidi`, `charte_soir` de `tools/rendu/vues.js`. Au soleil de midi, à plat : le gris 18 % doit être lu entre 130 et 150, le blanc 90 % entre 236 et 246, jamais 255 ; à l'ombre, le gris 18 % entre 70 et 95.
- `contraste` : pente des clairs ; `pied` : pente des ombres ; `blanc` : point blanc ; `local`, `monte` : exposition locale et plafond de l'exposition automatique (les monter aplatit l'image).
- `LY_SOL` : la clarté des sols est plafonnée (environ 0,35) ; `LY_CONTACT` : ombres de contact d'écran, niveau haut seulement.

## Régénérer et vérifier
```bash
tools/ferme/images.sh lumiere shots/lumiere/lot "$(cat lots.json)" & tools/rendu/recolte.sh lumiere-<heure> shots/lumiere/apres "0 1 2"     # images sur la ferme, reprises lot par lot sans attendre la fin
node tools/rendu/verifie_glsl.mjs [haute|moyenne|legere]          # 5 s, sans navigateur : lit tous les shaders et fait tourner le code ; À LANCER AVANT CHAQUE PHOTO
node tools/rendu/essai_ciel.mjs a.jpg "heuredoree:275:20" "apresmidi:330:22:meteo.nuages=.5,heure=14"     # aperçu du ciel sans navigateur (nom:azimut:site:réglages)
LOTS=lots.json OUTIL=tools/rendu/mac_lots.mjs tools/rendu/mac.sh shots/lumiere/macphotos      # les mêmes lots sur une vraie carte : cinquante vues en dix minutes
OUTIL=tools/rendu/mac_safari.mjs tools/rendu/mac.sh shots/lumiere/safari haute 1512x945 webkit  # contrôle rapide dans Safari : fautes, points brûlés, à-coups, six lieux
tools/verrou.sh node tools/photo.mjs lab/jeu.js jacobins --brut && python3 tools/rendu/developpe.py b.jpg shots/jeu/jacobins.f16 --p expo=1.3,contraste=1.1    # courbe réglée hors ligne sur l'image HDR
tools/verrou.sh python3 tools/rendu/nuages.py [--cirrus]          # bruits des nuages (public/assets/ciel/nuages.pk) ; --cirrus : seulement les nappes d'altitude
tools/verrou.sh python3 tools/rendu/lueurs.py [apercu.png]         # lampadaires et circulation au loin (public/assets/ciel/lueurs.pk) ; à refaire quand RUES change ses lampadaires
node tools/photo.mjs lab/jeu.js fourviere_or --js "$(cat tools/rendu/vues.js)"     # vues à caméra libre du vrai jeu (Fourvière, toits, quais), et bilan des programmes
tools/verrou.sh python3 tools/rendu/alpes.py                      # horizon de montagnes d'après les sommets d'OpenStreetMap
tools/verrou.sh python3 tools/rendu/effets.py [fumee poussiere feu divers decalques] --apercu dossier     # planches des effets (public/assets/mat/effets.pk)
tools/verrou.sh python3 tools/rendu/materiaux.py                  # matériaux (2 min ; archives ambientCG à reprendre d'abord)
```
Photos : le panorama de nuages (10 s sans carte graphique) est gardé dans `/home/claude/raw/eq_lumiere/cache/` et repris par toutes les équipes.

## Limites
- La vitesse réelle se mesure sur les Mac de GitHub : `tools/rendu/mac.sh shots/lumiere/mac` (dossier de travail, pas le site en ligne) et `OUTIL=tools/rendu/mac_passes.mjs tools/rendu/mac.sh shots/lumiere/mac_passes haute 1512x945 chromium` (ce que coûte chaque partie). Leur carte est partagée, donc plus lente que celle d'un portable.
- Les lampes n'ont pas d'ombre portée : leur lumière peut traverser un mur mince.
- Le lissage temporel ne connaît pas le mouvement propre des objets : une voiture qui traverse l'écran est lissée un peu moins finement.
- Au-delà de 460 m, une seule ombre pour toute la ville (texels de 2 m, refaite quand on se déplace de 260 m, que le soleil tourne de 1° ou que des immeubles arrivent) : celle des immeubles et des collines (groupe « sol lointain »), pas celle des petits objets. Quand le soleil est bas, cette ombre sert aussi près de nous : au couchant, le Vieux Lyon est vraiment dans l'ombre de Fourvière.
- La circulation lointaine de la nuit est un décor : elle n'est pas reliée aux véhicules du jeu (raccord entre 450 et 630 m).
