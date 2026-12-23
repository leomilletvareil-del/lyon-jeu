# Journal de l'équipe FAÇADES-3D

## 23 décembre, 15 h 25 (reprise après la coupure de 11 h 35 à 15 h 08)
**Copie de travail** : `/home/claude/f3d-dev/` (liens vers le projet ; seuls `src/facades/`, `lab/facades.js`, `lab/toits.js` y sont vrais). `maj.sh` la remet au niveau, **`publie.sh`** contrôle la syntaxe et les shaders, tamponne `src/facades/version.js` et recopie dans le projet (pas de `rsync` ici).
**Publié à 11 h 12, vu dans le vrai jeu** (`shots/tour/` 11 h 30) : Bellecour, République, Jacobins, Saint-Jean, Terreaux très bons.
**En copie de travail, à publier dès que les essais ci-dessous sont bons**
- **Téléphone** (niveau `legere`) : images en ETC (`src/coeur/etc.js`, de JEU) quand le S3TC manque : 224 -> 28 Mo ; tous les immeubles proches dans une réserve commune (`reserve.js`, 2 appels de dessin) ; lointain allégé ; un seul secteur ouvert à la fois dans l'ouvrier ; `detail_leger.pk` (0,47 Mo au lieu de 7,5, chargé une fois) ; garde-corps en couverture partielle.
- **Tous niveaux** : horizon en un seul `BatchedMesh` (1 appel au lieu de 10 à 25), carrés de 1 km triés par taille ; détail d'un immeuble choisi par façade et par fenêtre selon l'œil (`niveauDe`, `signature` dans `proche.js`) : 133 000 -> 44 000 triangles pour le 2 à 12 quai Saint-Antoine.
- Défauts vus : rez-de-chaussée noir sous un immeuble marqué `mo` mais sans modèle (Beaux-Arts) ; enduits trop rugueux ; coulures en fibres ; damier des garde-corps.
**En cours** : `/tmp/f3d/trajets2.log` (trajets de 3,2 km en `legere` et `haute`, puis appels de dessin par point de vue) ; `/tmp/f3d/pres_tel.log` et `/tmp/f3d/pres_haute.log` (images `/home/claude/f3d-dev/shots/tel` et `shots/pres`).
**Prochain pas** : publier, prévenir JEU (ETC fait), regarder `shots/ferme/`, corriger les défauts de près ; puis `volumes.py secteurs` et `horizon` avec les toits laser et les nouvelles teintes (`--fond`), image de couverture des toits.
**Pièges**
- Ne plus photographier `lab/jeu.js` soi-même : demander ses vues dans `shots/tour/vues.json` ; la ferme (`tools/ferme/`) est lancée par le chef. `lab/facades.js` est légère et reste permise.
- La page est assemblée au départ d'une photo, l'ouvrier à la volée : ne pas publier pendant qu'une page se charge (la console prévient si les versions diffèrent).
- `flux.telecharge` rend le même tampon à tous : toujours copier avant de transférer à un ouvrier.
**Contrôles rapides** (sans navigateur) : `node tools/kit-facades/verifie_glsl.mjs --racine /home/claude/f3d-dev` (3 s) ; `tools/verrou.sh node tools/kit-facades/appels.mjs --q legere --etc --racine … --vues quai` (appels, triangles, mémoire vidéo) ; `… trajet.mjs --km 3 --q legere --etc` (fuites, tampons partagés) ; dans `/home/claude/f3d-dev` : `verif_sens.mjs s_2_3`, `PAS=7 verif_tout.mjs s_2_3`, `banc.mjs s_2_3`, `gain.mjs s_2_3`, `apercu.mjs sortie.jpg x,y,z cx,cy,cz fov s_2_3,horizon`.
