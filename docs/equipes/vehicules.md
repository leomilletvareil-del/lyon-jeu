# Équipe véhicules

## Ce que fait le module
`src/vehicules/index.js` dessine le véhicule du joueur (modèle détaillé, portes, volant, suspension, casse) et la flotte (circulation, garés, police, bateaux, hélicoptères). `src/vehicules/systeme.js` branche nos conduites (deux-roues, bateaux, hélicoptère, tenue de route de chaque modèle) dans `jeu.physiques`, amarre les bateaux et fait vivre houle et sillages.

- **Un appel de dessin par niveau de détail, pour tous les modèles ensemble** (`lots.js`) : les géométries sont rangées dans une grande réserve commune, la liste est réécrite à chaque image. Rue pleine (240 véhicules) : 7 appels et 350 000 triangles au niveau haut, 165 000 au niveau léger, plus un appel par cascade d'ombre.
- **Une ligne de données par véhicule** (`registre.js`, `trame.js`) dans trois textures : place, état (roues, feux, assiette), identité (peinture, usure, livrée, options, pièces, vitres, impacts, tôle froissée). Rien n'est recopié par véhicule.
- **Rien sans carrosserie.** Un modèle pas encore chargé est remplacé par un semblable déjà présent (même genre, taille proche), sinon on ne dessine rien du tout : ni ombre, ni feux. `V.flotte.dessine(id)` dit si un véhicule a une carrosserie : ne pas asseoir de conducteur quand il répond `false`.
- Dès l'écran titre : compacte, citadine, berline, SUV, utilitaire, break, scooter, vélo (six modèles au niveau léger). Le reste arrive un par un, quand la rue en tire ; dix modèles au plus en mémoire au niveau léger, vingt au niveau moyen (`MAX_MODELES`).

## Interface
```js
const V = await creer(ctx);                        // ctx.base + 'assets/vehicules/*.glb'
// --- véhicule du joueur
const j = V.joueur('compacte', '#a3171c', V.identite(id));   // 3e valeur facultative : reprend graine, jantes, options, usure du véhicule de la flotte
j.groupe.position / .rotation                      // posé par le jeu : avant = +z, sol y = 0
j.maj(dt, { vitesse, braquage, frein, accel, roulis, tangage, clignotant, phares, degats, tour_roue, salete, urgence, recul, moteur, roues: [débattement ×4], rotor })
j.places   // conducteur, passager, avd, arg, ard, vueInterieure, vueCapot (Object3D dans la caisse)
j.portes   // { avg, avd, arg, ard, capot, coffre, battant_g, battant_d } : { ouvre(0..1), ferme(), ouverture }
j.casse    // voir plus bas ; j.choc(p, d, force) ; j.repare() ; j.couleur(peinture) ; j.change(modele, couleur) ; j.pret (promesse du modèle détaillé) ; j.dispose()
// --- flotte
const id = V.flotte.ajoute('citadine', '#8b8e92', { graine, salete, usure, options, jante, casse });
V.flotte.pose(id, x, y, z, cap, { tangage, roulis, vitesse, braquage, frein, clignotant, phares, urgence, conduit, rotor });
V.flotte.dessine(id);  V.flotte.retire(id);  V.flotte.stats
V.maj(dt, camera)      // une fois par pas du jeu, après les pose() et j.maj() ; V.ambiance({ nuit, mouille, pluie })
// --- choix d'un modèle
V.tire('roule' | 'gare' | 'deux_roues', hasard, { route, quartier, heure, postures })   // -> { modele, couleur, options } ; ne rend que des modèles chargés
V.precharge(['ambulance', 'moto'])                 // avant une mission
V.modeles[nom]         // { longueur, largeur, hauteur, empattement, voie, rayonRoue, roues, conducteur, passager, places, triangles, jouable, titre, deuxRoues, usage, physique }
```
Conventions : `braquage` en radians, positif à gauche ; `tangage` positif = nez en l'air ; `roulis` positif = côté gauche plus haut ; `clignotant` 1 gauche, -1 droite, 2 détresse ; `phares` absent = automatique, 0 feux de jour, 1 croisement, 2 route ; `moteur: false` = tout éteint. Un véhicule posé sans `vitesse` ni `conduit` est garé : feux éteints, béquille dépliée pour une moto.
Peinture : `'#rrggbb'` ou `{ couleur, finition: 'laque'|'metal'|'nacre'|'mat', couleur2, motif: 'toit'|'bandes'|'bas'|'flanc' }`.
`tire(…, { postures: true })` : à ne mettre que si le jeu sait asseoir quelqu'un d'après `conducteur.posture` ; sans cela, seuls `velo` et `scooter` sortent parmi les deux-roues.

### Conducteurs et passagers
`places.conducteur` : position du bassin, regard +z. `userData` : `mains` [gauche, droite], `pieds`, `volant`, relatifs au bassin ; `inclinaisonDossier` ; `posture` : `assis`, `scooter`, `moto`, `velo`, `debout`, `rame`. Pour la flotte : mêmes valeurs dans `V.modeles[nom].conducteur` (repère du véhicule).

**Quelqu'un au volant de tout ce qui roule** (`mannequins.js`) : au-delà de la portée des vrais personnages (`jeu.occupants`), une silhouette faite par le calcul d'après la fiche (bassin, mains, pieds, yeux), 300 à 700 triangles, vêtements tirés de la graine. `flotte.occupes` = Map(id -> 1 conducteur, 2 passagers), remplie dix fois par seconde par `systeme.js`. Dans la rame la plus proche et à l'avant droit des voitures voisines, `passagers.js` assoit de vrais personnages.

### Tirs et casse
```js
V.parties(id | j, o, d, tmax, { conducteur: [x, y, z] })   // -> { t, partie, x, y, z, nx, ny, nz, derriere: [{ t, partie }], vitre?: { L, H, … } } | null
// partie : pneu0..3, vitre_pare_brise, vitre_avg…, phare_g, feu_d, capot, coffre, porte_avg…, pc_av, retro_g, caisse ; derriere : moteur, reservoir, conducteur
const k = V.casse(id);       // créée au premier appel ; la même passe de la flotte au joueur
k.balle(partie, p, degats); k.choc(p, d, force); k.souffle(p, force); k.creve(i); k.vitre(nom, 1 | 2); k.arrache(piece); k.arracheRoue(i); k.enflamme(); k.detruit(); k.repare(); k.ouvre(piece, 0..1); k.sauve() / k.charge(o)
V.quand = (e, v) => …        // e.type : pneu, vitre, phare, bat, arrache, roue, feu, explosion ; e.monde = { x, y, z }
```
Fumée, feu, étincelles et explosion partent d'elles-mêmes (`foyers.js`, `R.particules`, `R.explosion`). Vélos, trottinette et barques n'ont ni moteur ni feu. Un deux-roues renversé reste couché.

### Système de jeu
`jeu.systemes.get('vehicules')` : `amarre(modele, x, z)` range un bateau contre la rive la plus proche et le crée ; `amarres` ; `houle(x, z)` ; `essai(nom)` prépare une scène de contrôle (`rue`, `secours`, `casse`, `moto`, `zodiac`, `quai`, `helico`, `film`, `poursuite`, `volant`, `incendie`, `heure`, `tram`, `funi`, `metro` : `essais.js`).
Conduites (`src/vehicules/physique/`, pas fixe de 1/120 s, même forme que `Voiture`) : `voiture.js` (quatre roues : charge de chaque pneu, plongée, roulis, blocage, dérive au frein à main, sol sec, mouillé, pavé), `moto.js` (inclinaison, roue arrière, dérapage, chute), `bateau.js` (houle, sillage), `helico.js`, `conduites.js` (masse, puissance, adhérence, son de chaque modèle). Le jeu les prend par `V.modeles[nom].physique`.
Caractère d'une voiture : `CARACTERES` dans `voiture.js` (hauteur du centre de gravité, roulis, facilité à dériver ; `tient` et `file` : part de l'adhérence que demande le volant à fond, en ville puis à grande vitesse ; `vif` : coup de volant en plus à l'attaque d'un virage) ; matières du sol : `SOLS` (adhérence, perte sous la pluie, tremblement). **Direction** : le volant demande un lacet que les pneus peuvent tenir ; les roues braquent un peu plus le temps d'y arriver, puis se recalent. Aucun dépassement à grande vitesse (avant : jusqu'à + 220 % à 170 km/h), et la voiture se redresse seule touche lâchée. **Deux-roues** : on se penche (0,45 s), la machine tourne ensuite. Sortie de dérapage gaz ouverts : l'élan de travers repart vers l'avant.
Après toute retouche : `node tools/vehicules/essai_conduite.mjs [modèles]` et `node tools/vehicules/essai_clavier.mjs [modèles]`.

| 24 décembre | 0 à 100 | 100 à 0 sec / mouillé / pavé mouillé | touche tenue : 90 % du virage à 50 / 130 km/h | touche brève (0,12 s) à 50 / 130 | frein à main |
|---|---|---|---|---|---|
| citadine | 10,7 s | 35 / 48 / 60 m | 0,28 / 0,33 s | 4,0° / 1,2° | quart de tour en 1 s, on repart à 17 km/h |
| berline | 6,9 s | 34 / 47 / 57 m | 0,33 / 0,36 s | 4,1° / 1,2° | 1 s, 22 km/h |
| SUV | 7,7 s | 37 / 50 / 63 m | 0,40 / 0,41 s | 3,7° / 1,0° | 1,2 s, 23 km/h |
| sportive | 3,8 s | 32 / 42 / 49 m | 0,31 / 0,44 s | 4,7° / 1,6° | 0,9 s, 44 km/h, tient la dérive au gaz |
| moto | 3,5 s | 32 / 44 / 54 m | 0,43 / 0,50 s | 4,7° / 1,8° | 0,7 s, 29 km/h |

### Rails (`rails.js`, `jeu.systemes.get('vehicules').rails`)
Trams T1 à T6, funiculaires F1 et F2, métro en station. Tracés, arrêts, tunnels et arrêts de bus : `public/assets/vehicules/rails.json` (`tools/vehicules/voies.py`, OpenStreetMap et arrêts officiels). La position d'une rame est une fonction du temps (`Trajet.abscisse`) : rien n'est simulé au loin. Un départ toutes les 2 min 30 aux heures de pointe, 5 min en journée, 7 min 30 le soir, rien de 0 h 42 à 4 h 48. Une rame freine devant ce qui est sur la voie, et la circulation la voit. E pour attendre, monter, descendre à l'arrêt ; funiculaire : E à la porte de la station, voûte de pierre éclairée pendant la traversée du tunnel. `rails.dans` : rame où voyage le joueur.
`debit(h)` : circulation selon l'heure, appliquée à `circulation.actif`. Girouettes : `LIGNES` dans `atlas.js` (`flotte.ajoute(m, couleur, { girouette })`). Salle éclairée la nuit : bus, trams, métro (`ECLAIRES` dans `flotte.js`).

### Chargement
Les `.glb` sont décodés par `ouvrier.js` (`decode.js`, sans three : sert aussi sous Node). Les réserves de sommets ont leur taille finale dès `creer()` ; toutes les matières existent dès le départ et dessinent un triangle pendant les quatre premières images (`flotte.chauffe`), pour que rien ne se compile en jeu. Tampons et listes du véhicule détaillé gardés d'une voiture à l'autre (`joueur.js`).

## Modèles
Titres, livrées, options, couleurs, fréquences : `src/vehicules/catalogue.js`. Un même fichier sert plusieurs véhicules (`fourgon_secours` : ambulance, pompiers, police). Aucune marque ; emblèmes et livrées inventés.
- **Atelier de formes** (portes, vitres une à une, casse complète) : voir la liste dans `docs/journal/vehicules.md`, avec ce qui reste de l'ancienne génération.
- Ajouter un véhicule : une fonction dans une recette (`autos.py`, `deuxroues.py`, `fourgons.py`, `lourds.py`, `transport.py`, `rails.py`, `nautique.py`, `volants.py`), une ligne dans `catalogue.js`.

## Régénérer et vérifier
```bash
cd tools/vehicules && python3 deuxroues.py moto "avant|arriere"      # aperçu de studio en 15 s, sans navigateur : /tmp/eqv/moto.jpg
# fabrication sur la ferme GitHub (une machine par modèle, avec photos), puis installation après avoir regardé les images
tools/ferme/images.sh atelier shots/atelier '[{"outil":"tools/vehicules/ferme.mjs","args":["berline"],"garde":"shots/atelier"}]'
node tools/vehicules/ferme.mjs --installe shots/atelier berline
tools/vehicules/tout.sh moto                 # ou ici, un modèle à la fois
node tools/vehicules/essai_dessin.mjs        # tout ce qui a une ombre a une carrosserie ; copie de la carte graphique fidèle
node tools/vehicules/banc.mjs                # coût, triangles, tirs et casse de chaque modèle
node tools/vehicules/essais_physique.mjs && node tools/vehicules/essai_systeme.mjs
node tools/vehicules/essai_conduite.mjs      # chiffres de conduite, modèle par modèle
node tools/vehicules/essai_rails.mjs         # horaires, arrêts, obstacle, voyage en tram et en funiculaire
node tools/vehicules/verifie_glsl.mjs        # compile tous les nuanceurs
tools/ferme/images.sh voitures shots/voitures_ferme '[{"page":"lab/voitures.js","vues":"rue,rue_nuit"},{"vues":"bellecour"}]'
```
