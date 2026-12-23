# Journal de l'équipe FAÇADES-3D

## 23 décembre, 11 h 15
**Copie de travail** : `/home/claude/f3d-dev/` (liens vers le projet ; seuls `src/facades/`, `lab/facades.js`, `lab/toits.js` y sont vrais). `maj.sh` la remet au niveau, **`publie.sh`** contrôle la syntaxe et les shaders, tamponne `src/facades/version.js` et recopie dans le projet (pas de `rsync` ici).
**Fait**
- 10 h 42 : nouveau moteur publié (trois couronnes, tout Lyon). Ancien moteur : `/home/claude/raw/eq_facades3d/ancien_moteur/`.
- 11 h 02 : **panne corrigée** : devantures absentes au démarrage (bande noire). `flux.telecharge` rend le même tampon à deux modules ; je le transférais à l'ouvrier, ce qui le vidait pour BOUTIQUES. Copie avant transfert dans `secteurs.js` ; `trajet.mjs` a maintenant un deuxième lecteur qui détecte cette faute.
- 11 h 04 : `releves.js` (lucarnes `lu`, édicules `ed`, souches `ch` mesurés au laser), saleté générale divisée par trois, message si la page et l'ouvrier ne sont pas de la même version.
- `volumes.py` lit `raw/laser/toits/*.json` et `raw/laser/neufs/*` : toits mesurés, immeubles disparus retirés, immeubles neufs ajoutés, seuils définitifs de la couronne (le filtre `allege_horizon.py` ne sert plus).
**En cours**
- `/tmp/f3d/p4.log` : photos `shots/facades/v2/` (saint_jean, republique, jacobins, victor_hugo_nuit, toits) avec vrai sol et vraies boutiques.
- `/tmp/f3d/essai_laser.log` : secteur 2_3 refait avec le laser dans `/tmp/f3d/essai_v/`. `/tmp/f3d/trajet8.log` : trajet de 8 km.
**Prochain pas**
1. Juger ces images (blocs de pierre de près, murs pâles, profondeur des fenêtres), corriger, publier.
2. Quand `raw/laser/toits`, `raw/laser/neufs` et `teintes_ville.pkl` ont grandi : `tools/verrou.sh --fond python3 tools/kit-facades/volumes.py secteurs`, puis `… horizon`, puis `python3 tools/index_ville.py`.
3. Image de couverture des toits depuis Fourvière.
**Pièges**
- Ne plus photographier `lab/jeu.js` soi-même : demander ses vues dans `shots/tour/vues.json` (règle du chef, 11 h). `lab/toits.js` charge aussi le jeu entier : à réserver à l'image de couverture. `lab/facades.js` est légère.
- Ne pas publier pendant qu'une photo se charge : la page est assemblée au départ, l'ouvrier à la volée.
- Une photo lancée depuis `/home/claude/f3d-dev` montre la copie de travail, depuis le projet la version publiée.
**Contrôles rapides** (sans navigateur) : `node tools/kit-facades/verifie_glsl.mjs --racine /home/claude/f3d-dev` (3 s) ; dans `/home/claude/f3d-dev` : `node verif_sens.mjs s_2_3` (faces à l'envers), `PAS=7 node verif_tout.mjs s_2_3 s_1_1` (exceptions, positions folles), `node banc.mjs s_2_3` (triangles, temps), `node apercu.mjs sortie.jpg x,y,z cx,cy,cz fov s_2_3,horizon` (dessin au processeur) ; `node tools/kit-facades/essai_rayon.mjs s_2_4`.
