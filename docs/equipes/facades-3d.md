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
F.palierDe(id)   F.bilan()    // 0 lointain, 1 complet, 2 simplifié ; ce qui est vivant en ce moment ; bilan().video = mémoire vidéo en Mo (images, lointain, proches, horizon, matières)
```
Tout cela ne connaît que les secteurs chargés (1 à 1,5 km autour de la caméra). Les immeubles remplacés par un monument ne sont pas dessinés mais gardent leurs murs.

## Les trois couronnes
| | Portée (haute / moyenne / legere) | Contenu |
|---|---|---|
| Proche, palier 1 | 38 / 26 / jamais (46 m au plus pour une façade ou une fenêtre) | tout en volume : menuiseries, lames, lambrequins, moulures, consoles, génoise, bouts de tuiles |
| Proche, palier 2 | 118 / 85 / 45 m | murs percés, tableaux, volets, encadrements, corniches, balcons, gouttières, cheminées à mitrons |
| Lointain | 1 250 / 900 / 440 m | par secteur, en 4 morceaux : murs et toits réels avec l'image lointaine, un rectangle par fenêtre (dessiné par le shader, éclairé la nuit), avant-toits, faîtages, souches. Secteurs sans photo (`v_`) : façades composées, portée 62 % |
| Horizon | toute la ville | un seul fichier, deux teintes par immeuble, étages et travées dessinés par le shader |

- **Vie d'un secteur** (`secteurs.js`) : téléchargé par `ctx.flux`, ouvert par un ouvrier (toujours le même : `I + J`), géométrie et images posées une à une par `flux.tache`, fondu de 1,1 s par trame pendant que l'horizon s'efface ; à 260 m au-delà de la portée, fondu inverse puis tout est rendu (géométries, couches d'images, numéros d'immeubles, mémoire de l'ouvrier).
- **Réserves fixes** : 16 384 immeubles ; images : 72 + 24 couches de 2 048 px (268 Mo) en `haute`, 60 + 28 de 1 024 px (61 Mo) en `moyenne`, 24 + 8 de 1 024 px (22 Mo) en `legere`. BC1 sur ordinateur, ETC sur téléphone (`src/coeur/etc.js`, `?etc` dans l'adresse pour l'essayer) ; dans les pages photographiées, 26 + 20 couches et 560 m de portée (`floin=1250` pour tout voir).
- **Détail selon l'œil** (`niveauDe`, `signature` dans `proche.js`) : façade ou fenêtre à plus de 46 m -> palier 2, à plus de 130 m ou vue de dos -> l'essentiel. L'immeuble n'est remonté que si cette signature change.
- **Téléphone** (`legere`, `reserve.js`) : tous les immeubles proches dans deux maillages communs (2 appels de dessin), ombres portées par le lointain seul, garde-corps en couverture partielle, un seul secteur ouvert à la fois dans l'ouvrier. Compté aux vraies cascades : 16 à 23 appels et 75 à 89 Mo de mémoire vidéo pour toutes les façades.
- **Horizon** : un seul `BatchedMesh` (1 appel), carrés de 1 km, les plus gros immeubles d'abord ; ce qui ferait moins de quelques pixels n'est pas dessiné (`grain`).
- **État** : une texture d'un point par immeuble (paliers, apparition) et une par secteur (horizon effacé), lues par les shaders ; aucun appel de dessin à changer.
- `atelier.js` : 2 ouvriers (1 en `legere`), file par priorité (l'immeuble le plus proche d'abord), deux travaux d'avance.
- **Tampons** : `flux.telecharge` rend le même tampon à tous ceux qui demandent un fichier en même temps : on le copie avant de le donner à l'ouvrier.
- Essai : `tools/verrou.sh node --expose-gc tools/kit-facades/trajet.mjs --km 8 [--q legere --etc]` traverse Lyon sans écran et vérifie que rien ne s'accumule et qu'aucun tampon partagé n'est vidé.

## Façades
- `proche.js`, `pieces.js`, `ferronnerie.js`, `styles.js`, `toits.js` : le kit lyonnais. `modernes.js` : murs-rideaux, balcons récents, brise-soleil, toits-terrasses équipés. `percements.js` : compose les façades des immeubles sans photo. `decor.js` : jardinières, plantes, linge, climatiseurs, paraboles, guirlandes du 6 décembre au 7 janvier.
- `releves.js` : lucarnes (`lu`), édicules (`ed`) et gaines mesurés au laser. `lointain.js`, `raccords` : bouts de façades prolongés jusqu'au voisin, petits murs de retour (avant-corps, façades décalées de 3 cm à 2 m) absents des données.
- `matieres.js` : trois matières. `facades_mur` = couleur de la photo × grain, normale, rugosité ; `facades_vitre` = pièce en fausse perspective, rideaux, reflets, lampes, silhouettes derrière les voilages, télévisions, carreaux cassés ; `facades_horizon`. Toutes passent par `mat.prepare`.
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
