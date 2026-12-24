# Équipe façades-3D : les immeubles de tout Lyon

Code : `src/facades/`. Données : `public/ville/facades/` (`s_I_J.pk` et `p_I_J.pk` de FAÇADES-PHOTO, format `docs/IMMEUBLES.md` ; `v_I_J.pk` et `horizon.pk` de `tools/kit-facades/volumes.py`). Ressource propre : `public/assets/facades/detail.pk` (grain des matières). Sommaire : `ville/index.json` (couches `facades/s`, `facades/p`, `facades/v`).

## Interface
```js
const F = await creer(ctx);   // ctx du contrat ; facultatif : boutiques (true = l'équipe boutiques dessine le rez-de-chaussée), index, flux, bus, monuments (false = dessiner aussi les immeubles remplacés par un monument), secteurs ['2_3', …] (essais), horizon: false, noel: true | false
F.maj(dt, camera);  F.ambiance(etat);  F.dispose();
F.pret                        // promesse : le lointain est là à 400 m à la ronde
await F.force(position);      // monte tout de suite ce qui est proche, sans fondu (chargement, téléportation, photos)
F.rayon(o, d, portee, out?)   // premier mur ou toit touché : { t, x, y, z, nx, ny, nz, matiere, quoi: 'mur' | 'toit',
                              //   objet: { immeuble, facade, u, h, fenetre: null | { x, yc, z, L, H, nx, nz, u, y, n } } }   (u, h : place du point sur le mur, pour coller un impact)
F.rebords(x, z, r, y0?, y1?)  // prises pour grimper : [{ x0, y0, z0, x1, y1, z1, y, nx, nz (vers le vide), saillie, genre: 'appui' | 'balcon' | 'corniche' | 'bandeau' }], de bas en haut
F.matiereA(x, y, z)           // 'verre' | 'enduit' | 'pierre' | 'beton' | … au point d'une façade, ou null
F.vitre({ x, y, z })          // casse le carreau et rend { x, y, z, L, H, nx, nz } ; fait tout seul à l'évènement bus `vitre`
F.batimentA(x, z)  F.dansBatiment(x, z)  F.toitA(x, z)  F.murs(x, z, r)      // immeuble { id, adr, st, bb… }, booléen, altitude du toit, segments au sol [x0, z0, x1, z1, bas, haut]
F.heure(h)                    // part des logements éclairés ; lue toute seule dans jeu.heure
F.fenetres(x, y, z, r)        // carreaux autour d'un point : [{ x, yc, z, L, H, nx, nz, d }]
F.retire(id, { f, ou: [n…] }) F.remet(id)   // logements où l'on entre : la vitre et la fausse pièce de ces ouvertures ne sont plus dessinées (aussi : ctx.percees au départ)
F.cache(x0, z0, x1, z1, haut) // vrai si cette boîte est entièrement derrière les murs de la rue, à cette image, vue par le joueur : ne pas la dessiner (mais garder son ombre)
F.sousVoile(objet)  F.voileTout(groupe)   // objets immobiles des autres équipes : ce que la rue cache n'est plus dessiné, leurs ombres ne changent pas
F.portee(k)                   // de 0,35 à 1 : portées du lointain, des volumes complets, des fenêtres et des détails de toit, pour le régulateur de vitesse du jeu
F.retard(r)                   // { secteurs, immeubles } pas encore montés autour du joueur (essais de conduite)
await F.compile(camera?)      // tous les nuanceurs du module, ombres comprises, sans bloquer (R.precompile les prend aussi : un échantillon de chacun est dans la scène)
F.palierDe(id)   F.bilan()    // 0 lointain, 1 complet, 2 simplifié ; ce qui est vivant en ce moment ; bilan().video = mémoire vidéo en Mo (images, lointain, proches, horizon, matières)
```
Tout cela ne connaît que les secteurs chargés (1 à 1,5 km autour de la caméra). Les immeubles remplacés par un monument ne sont pas dessinés mais gardent leurs murs.

## Les trois couronnes
| | Portée (haute / moyenne / legere) | Contenu |
|---|---|---|
| Proche, palier 1 | 34 / 24 / jamais (46 m au plus pour une façade ou une fenêtre) | tout en volume : menuiseries, lames, lambrequins, moulures, consoles, génoise, bouts de tuiles |
| Proche, palier 2 | 105 / 78 / 45 m | murs percés, tableaux, volets, encadrements, corniches, balcons, gouttières, cheminées à mitrons |
| Lointain | 1 000 / 900 / 440 m | par secteur, en 4 morceaux : murs et toits réels avec l'image lointaine, un rectangle par fenêtre (dessiné par le shader avec son encadrement et son appui, éclairé la nuit), avant-toits, faîtages, souches. Secteurs sans photo (`v_`) : façades composées, portée 62 % |
| Horizon | toute la ville | un seul fichier, deux teintes par immeuble, étages et travées dessinés par le shader |

- **Vie d'un secteur** (`secteurs.js`) : téléchargé par `ctx.flux`, ouvert par un ouvrier (toujours le même : `I + J`), géométrie et images posées une à une par `flux.tache`, fondu de 1,1 s par trame pendant que l'horizon s'efface ; à 260 m au-delà de la portée, fondu inverse puis tout est rendu (géométries, couches d'images, numéros d'immeubles, mémoire de l'ouvrier).
- **Réserves fixes** : 16 384 immeubles ; images : 40 couches lointaines + 16 proches de 2 048 px (157 Mo) en `haute`, 60 + 28 de 1 024 px (61 Mo) en `moyenne`, 20 + 8 de 1 024 px (20 Mo) en `legere`. Grain des matières (`uDet`) compressé lui aussi, fabriqué par les ouvriers au chargement : 13 Mo en 1 024 px, 3 en 512, 0,8 au téléphone (clarté et relief ; la rugosité est une constante de la matière). BC1 sur ordinateur, ETC sur téléphone (`src/coeur/etc.js`, `?etc` dans l'adresse pour l'essayer) ; dans les pages photographiées, 26 + 16 couches et 560 m de portée (`floin=1000` pour tout voir).
- **Pages au quart** (`Places` dans `atlas.js`, `loge` et `affine` dans `secteurs.js`, niveaux haut et téléphone) : les sommets ne connaissent que le numéro d'une page (`aMat.y`, 100 au plus) ; la texture `uPages` dit où elle se trouve : une couche entière à moins de 350 m (120 au téléphone), un coin de couche (deux fois moins fin, quatre fois moins de mémoire) au-delà. En s'approchant, la page fine est d'abord envoyée, puis le numéro change de place : rien ne clignote. Plus de place : le secteur gardé le plus loin s'en va (`réserve pleine`, `attente`). Essai : `f3d-dev/essai_quarts.mjs`.
- **Une page part en tranches** de 256 Ko, une par image (`atlas.tranches`, `X.image`) : d'un bloc, elle figeait l'image 50 à 109 ms sur un vrai Mac.
- **Détail selon l'œil** (`niveauDe`, `signature` dans `proche.js`) : façade ou fenêtre à plus de 46 m -> palier 2, à plus de 130 m ou vue de dos -> l'essentiel. L'immeuble n'est remonté que si cette signature change.
- **Peu d'appels de dessin, à tous les niveaux** : `grappe()` (`voile.js`) fait d'un maillage ordinaire un dessin groupé (WEBGL_multi_draw) avec nos propres listes. Proches : quelques réserves communes (`reserve.js`), une matière = un appel par réserve. Lointain : un appel par morceau de 256 m, trié par paquets de 64 m. Place des Jacobins, niveau haut, ombres comprises : 239 appels et 2,03 millions de triangles -> **59 appels et 0,84 million**.
- **Le voile** (`voile.js`) : à chaque image, la hauteur des murs de la rue dans 1 024 directions ; ce qui est plus loin et plus bas n'est pas dessiné (proches, lointain, horizon). Seuls comptent les murs entiers vus de face ; preuve par 16 495 rayons : `tools/kit-facades/essai_voile.mjs`. `?voile=0` pour comparer.
- **Dans chaque paquet lointain** : volume (murs et toits), puis fenêtres (`fen`), puis détails de toit (`det`, trois fois plus loin vu de haut). Une ombre lointaine ne coûte que le volume. À moins de 60 m (`GRANDE`), l'ombre vient du proche.
- **Pas d'à-coup** : un seul gros envoi par image vers la carte graphique (`X.porte`) ; en roulant, on charge d'abord les secteurs que l'on aura sous les yeux dans cinq secondes. Essais : `trajet_quais.mjs --kmh 110 --debit 30` (façades seules) ; dans le vrai jeu, `node tools/smoke.mjs --q haute --etapes tools/kit-facades/trajet_jeu.json` (processeur par module, façades en retard).
- **Rien au dernier moment** (`envoi.js`) : chaque forme est posée sur la carte graphique dès qu'elle est prête (`X.pousse` : un triangle dans une image de quatre pixels), avant d'être montrée ; les premières réserves, les images de matières et un échantillon de chaque nuanceur (dessin groupé, ombres) sont là dès le chargement.
- **Ombres fines** : seuls les immeubles à moins de 44 m portent l'ombre de leur volume détaillé (`b.om`, quatrième canal de la texture d'état) ; les autres, celle de leur lointain.
- **Téléphone** (`legere`) : ombres portées par le lointain seul, garde-corps en couverture partielle, un seul secteur ouvert à la fois dans l'ouvrier. À moins de 45 m : encadrements, appuis, bandeaux, corniches, chaînes d'angle, descentes et volets en relief, et des **ombres de contact peintes** (`jupe` dans `proche.js`) là où les vraies ombres n'existent pas ; l'ombre du linteau est peinte dans la vitre (`gOmb`).
- **Horizon** : un seul `BatchedMesh` (1 appel), carrés de 1 km, les plus gros immeubles d'abord ; ce qui ferait moins de quelques pixels n'est pas dessiné (`grain`).
- **État** : une texture d'un point par immeuble (paliers, apparition) et une par secteur (horizon effacé), lues par les shaders ; aucun appel de dessin à changer.
- `atelier.js` : 2 ouvriers (1 en `legere`), file par priorité (l'immeuble le plus proche d'abord), deux travaux d'avance.
- **Tampons** : `flux.telecharge` rend le même tampon à tous ceux qui demandent un fichier en même temps : on le copie avant de le donner à l'ouvrier.
- Essai : `tools/verrou.sh node --expose-gc tools/kit-facades/trajet.mjs --km 8 [--q legere --etc]` traverse Lyon sans écran et vérifie que rien ne s'accumule et qu'aucun tampon partagé n'est vidé.

## Façades
- `proche.js`, `pieces.js`, `ferronnerie.js`, `styles.js`, `toits.js` : le kit lyonnais. `modernes.js` : murs-rideaux, balcons récents, brise-soleil, toits-terrasses équipés. `percements.js` : compose les façades des immeubles sans photo. `decor.js` : jardinières, plantes, linge, climatiseurs, paraboles, guirlandes du 6 décembre au 7 janvier.
- `releves.js` : lucarnes (`lu`), édicules (`ed`) et gaines mesurés au laser. `lointain.js`, `raccords` : bouts de façades prolongés jusqu'au voisin, petits murs de retour (avant-corps, façades décalées de 3 cm à 2 m) absents des données.
- `matieres.js` : trois matières. `facades_mur` = couleur de la photo × grain, normale, rugosité ; **un enduit lyonnais est presque uni** : de la photo on ne garde que la couleur et les vrais éléments (chaînes, bandeaux, encadrements, joints) ; ses grandes taches (ombres d'arbres et de voisins, salissures) sont ramenées à 16 % de près et 40 % au loin (exposants dans `matieres.js`), et des traînées de pluie (`trainee`, niveau haut) descendent des appuis et des corniches ; `facades_vitre` = pièce en fausse perspective, rideaux, reflets, lampes, silhouettes derrière les voilages, télévisions, carreaux cassés ; `facades_horizon`. Toutes passent par `mat.prepare`.
- **Couleur des murs : `teinte.js`**, la même formule pour les étages, le lointain, l'horizon et les rez-de-chaussée. Les photos de 2018, prises au soleil, jaunissent tout : un mur pâle perd à peu près la moitié de sa couleur, un ocre ou un rouge franc garde la sienne. **Un seul réglage, `JAUNE`** (0 = photo telle quelle, 0,47 = réglage actuel, plus haut = plus gris). `enduit([r, v, b])` en JavaScript (sRGB 0..255), `TEINTE_F` pour un shader. Mesuré sur les 16 vues de `tools/ferme/compare.py`.
- **Boutiques.** Avec `ctx.boutiques === true` : rien entre le sol et `rd.y`, sinon un fond de la couleur du mur, dans l'ombre, et les deux bouts de la façade fermés ; sauf dans les secteurs `v_` où les rez-de-chaussée sont faits ici.
- **Églises sans modèle : `eglise.js`.** Façade d'attente relevée sur un panorama de rue, à la place de fenêtres de logement inventées. Pour l'instant : Saint-Polycarpe (rue René-Leynaud, là où commence le jeu). Une ligne par façade dans `LISTE` ; à retirer quand MONUMENTS livre le modèle.
- Ombres : les pièces fines et les fenêtres sont en fin d'index et n'en portent pas ; la plus grande cascade ne dessine que le lointain.

## Commandes
```bash
python3 tools/index_ville.py                                       # après chaque export : sinon un secteur nouveau n'est pas chargé
tools/verrou.sh --fond python3 tools/kit-facades/volumes.py secteurs   # v_I_J.pk pour toute la ville (7 min) ; « … secteurs 6,3 6,4 » pour quelques-uns. Lit aussi raw/laser/toits et raw/laser/neufs
tools/verrou.sh --fond python3 tools/kit-facades/volumes.py horizon    # horizon.pk (10 min)
tools/verrou.sh python3 tools/kit-facades/detail.py                # detail.pk (15 s) ; puis « … detail.py --leger » : detail_leger.pk (téléphones, 0,47 Mo)
node tools/kit-facades/verifie_glsl.mjs                            # tous les shaders, sans navigateur (3 s)
tools/verrou.sh node tools/kit-facades/appels.mjs --q legere --etc --vues republique,quai   # appels de dessin, triangles et mémoire vidéo par point de vue
tools/verrou.sh node tools/kit-facades/essai_rayon.mjs s_2_4       # précision des tirs
node tools/photo.mjs lab/toits.js fourviere --p floin=1250         # la ville vue de haut, dans le jeu entier : lourd, à réserver aux images finales
node tools/photo.mjs lab/facades.js [vues] [--q moyenne] [--amb nuit] [--p "floin=1250&secteurs=2_3&vues=nom,x,h,z,cx,ch,cz,fov"]
```

## Ce que les données peuvent ajouter (tout est facultatif)
- Façade `m` : matière du mur parmi `enduit, enduit_vieux, pierre, pierre_doree_assise, pierre_grise_assise, moellon, beton, brique`. Sinon : choisie selon le style.
- Façade `mr: { y0, y1, et, tr, al }` : mur-rideau entre y0 et y1 (hauteur d'étage, largeur d'un panneau, hauteur de l'allège pleine), à la place des ouvertures.
- Tuile `co: 1` (`{ v: 1, co: 1, im: […] }`) : couleurs déjà étalonnées sur les panoramas de rue par FAÇADES-PHOTO ; `teinte.js` n'y touche plus.
- Immeuble `tv: [r, v, b]` : couleur vraie du mur, relevée dans la rue. La photo est recolorée pour l'atteindre et `teinte.js` ne la corrige plus ; `te` reste la moyenne de la photo.
- `li` balcon, 7e champ : `'plein' | 'verre' | 'barreaux'`.
- Immeuble `ch` : souches `[[x, z, dx, dz, longueur, largeur, y bas, y haut], …]` (le haut comprend les mitrons). Sinon : souches plausibles sur les faîtages, toujours les mêmes. `lu` lucarnes et `ed` édicules, même forme. `lz: 1` : toit mesuré au laser, on n'y invente plus rien.
- Immeuble `mo` sans modèle chargé : dessiné ici en entier, rez-de-chaussée compris.
- Options d'ouverture absentes : complétées par le style. Présentes : respectées. Pages d'images : 2048 px de côté au plus.

## Format de l'horizon
Un seul fichier, `public/ville/facades/horizon.pk` : **tous** les immeubles de Lyon (environ 25 000) et de la première couronne (Villeurbanne, Caluire, Sainte-Foy, Tassin, Écully, La Mulatière, Oullins, Saint-Fons, Vénissieux, Bron). Moins de 6 Mo, moins de 700 000 triangles en comptant 2 triangles par mur. Il est chargé en entier au démarrage, dessiné au-delà de 1 à 1,5 km, et sert de secours partout où un secteur n'a pas encore son fichier `s_I_J.pk`. Aucune image : la forme vraie, deux teintes par immeuble, le reste (étages, travées, lumières de la nuit) est dessiné par le shader.

| Nom dans le paquet | Contenu |
|---|---|
| `meta` (json) | `{ v: 1, n: nombre d'immeubles, secteurs: [[I, J, premier immeuble, nombre], …] }`, secteurs du centre vers les bords ; un immeuble appartient au secteur de son centre |
| `im` (bin.gz) | 16 octets par immeuble : `u8 nV, nT, nM` (sommets, triangles de toit, murs), `u8 st` (0 renaissance, 1 classique, 2 haussmann, 3 canut, 4 art_deco, 5 moderne, 6 contemporain ; +8 = sans fenêtres : hangar, église, garage ; +16 = murs-rideaux, tour de bureaux), `u8 r, g, b` du mur (sRGB, comme `te`), `u8 niv` (niveaux, rez-de-chaussée compris), `u8 r, g, b` du toit (comme `tt`), `u8` matière du toit (0 tuile_canal, 1 tuile_plate, 2 ardoise, 3 zinc, 4 toit_bitume), `i16 y0` (pied des murs en décimètres : sol le plus bas autour, moins 1 m), `u16` drapeaux (1 = remplacé par un monument, 2 = couleur étalonnée sur la rue) |
| `so` (bin.gz) | `i16 x, y, z` par sommet, en **décimètres** ; x et z comptés depuis le coin nord-ouest du secteur (`origineSecteur`), y = altitude du jeu |
| `tr` (bin.gz) | `u8 a, b, c` par triangle de toit : numéros des sommets **dans l'immeuble** (255 au plus), sens direct vu du dessus |
| `mu` (bin.gz) | `u8 a, b` par mur : l'arête du haut, de gauche à droite pour qui regarde le mur de dehors ; le mur descend tout droit jusqu'à `y0` |

Conseils : toits réels des maquettes, pans coplanaires réunis, tolérance de 0,6 m en ville et 1,2 m en couronne, souches et édicules de moins de 6 m² oubliés sauf sur les tours ; pas de mur entre deux immeubles mitoyens quand il est caché ; viser 15 triangles par immeuble dans Lyon et 8 en couronne (y écarter ce qui fait moins de 60 m² ou moins de 5 m de haut). `ville/index.json` n'a pas besoin de le connaître : le jeu demande `facades/horizon.pk` et s'en passe s'il manque.

Fabriqué par `tools/kit-facades/volumes.py horizon` (accord avec FAÇADES-PHOTO, qui fournit les vraies teintes dans `/home/claude/raw/eq_photo/teintes_ville.pkl` et peut le relancer quand un arrondissement est fini).
