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
`jeu.systemes.get('vehicules')` : `amarre(modele, x, z)` range un bateau contre la rive la plus proche et le crée ; `amarres` ; `houle(x, z)` ; `essai(nom)` prépare une scène de contrôle (`rue`, `secours`, `casse`, `moto`, `zodiac`, `quai`, `helico`).
Conduites (`src/vehicules/physique/`, pas fixe de 1/120 s, même forme que `Voiture`) : `moto.js` (inclinaison, roue arrière, dérapage, chute), `bateau.js` (houle, sillage), `helico.js`, `conduites.js` (réglages de chaque modèle). Le jeu les prend par `V.modeles[nom].physique`.

## Modèles
Titres, livrées, options, couleurs, fréquences : `src/vehicules/catalogue.js`. Un même fichier sert plusieurs véhicules (`fourgon_secours` : ambulance, pompiers, police). Aucune marque ; emblèmes et livrées inventés.
- **Atelier de formes** (portes, vitres une à une, casse complète) : voir la liste dans `docs/journal/vehicules.md`, avec ce qui reste de l'ancienne génération.
- Ajouter un véhicule : une fonction dans une recette (`autos.py`, `deuxroues.py`, `fourgons.py`, `lourds.py`, `transport.py`, `nautique.py`, `volants.py`), une ligne dans `catalogue.js`.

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
node tools/vehicules/verifie_glsl.mjs        # compile tous les nuanceurs
tools/ferme/images.sh voitures shots/voitures_ferme '[{"page":"lab/voitures.js","vues":"rue,rue_nuit"},{"vues":"bellecour"}]'
```
