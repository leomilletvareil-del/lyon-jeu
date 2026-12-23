# Journal de l'équipe MOUVEMENT (suite de « habitants »)

## 23 décembre, 3 h 42 : démarrage
Lu : REPRISE, CONTRAT, CONTRAT2, VISION, équipes gens / jeu / véhicules, tout src/gens et tools/gens, src/coeur, src/jeu/{apied,pieton,joueur,systemes,monde}.js.
### Fait
- Enfants retirés partout (code, garde-robe, paquets, données brutes). 33 avatars : + business-male-07 et female-adult-13 (âgés : rides et cheveux argentés par `vieillit()` dans textures.py), police-male-03 (`role: 'police'`), police-male-02 (`'assaut'`), medical-male-02 et medical-female-03 (`'secours'`, `'secouriste'`), fire-male-05 (`'pompier'`). Mots « POLICE », « SECOURS », « POMPIERS » écrits par `ecrit()`.
- `anim.js` : raccords inertiels (plus de fondu entre deux clips), `etat.source`, `etat.apres`, `etat.fige`.
- `chemin.js` : A* local + trottoirs.
- **Studio sans navigateur** : `tools/gens/essai.sh <nom>` exécute `tools/gens/essais/<nom>.mjs` (vrai code, rendu logiciel) -> planches `shots/gens/film/*.jpg` en 2 s. À utiliser pour tout juger image par image avant Chrome.
### Données téléchargées (`/home/claude/raw/eq_gens/mvt/`)
- `100style/*.glb` : squelettes 100STYLE (CC-BY 4.0) Neutral, StartStop, Crouched, Swat, Limp, Old… (`tele100.sh`) ; `cmu/metadata.jsonl` : liste CMU ; `gltf-universal-animation-library/`, `humanoid-clips/` : Quaternius UAL 1 et 2 (CC0).
### Plan
1. `acteurs.js` (interface CONTRAT2) + `systeme.js` ; 2. `inerte.js` (corps inerte) ; 3. reciblage des captures sur le squelette Rocketbox, base de correspondance de poses (100STYLE Neutral) pour le joueur ; 4. visée, mêlée ; 5. voitures ; 6. foule = entités.

## 4 h 05 : après le redémarrage du serveur de 4 h
### Fait
- `jeu.acteurs` en place et documenté (`docs/equipes/gens.md`), `systeme.js`, `corps.js` (visée exacte par calcul, points d'attache, parties touchées), `prises.js`, `inerte.js` (corps inerte : 200 chutes testées, arrêt médian 2,1 s, stable sur marches), essais `acteurs`, `chutes`, `energie`, `premier`, `clips`.
- Reciblage : `tools/gens/mvt/{lit_gltf,recible,inventaire,montre,base}.py`. Vérifié à l'œil : 100STYLE, CMU et Quaternius se portent très bien sur le squelette Rocketbox (`montre.py cmu:143_04:0:4` puis `essai.sh clips - 13 nom`).
### En cours
- `base.py` -> `public/assets/gens/mouvements.pk` : base de correspondance de poses, 4 ensembles (N normal CMU + Rocketbox, V visée « Swat », A accroupi « Crouched », B boiteux « LimpLeft »), 22 os, 30 images/s, appuis notés.
### Prochain pas
- `src/gens/allures.js` : correspondance de poses à l'exécution (caractéristiques calculées au chargement, miroir à la volée, verrou des pieds, étirement de la foulée), branchée par `etat.source` ; puis le joueur (`marcheur.js` devient un Corps) ; puis `actions.py` (sauts, roulade, coups, escalade, nage…).

## 4 h 40
### Fait
- **`allures.js` : correspondance de poses, branchée et très convaincante** (planches `shots/gens/film/marche_*.jpg`). `mouvements.pk` 1,9 Mo. Verrou des pieds (`corps.appuis`), écart image/jeu `corps.D`, foulée étirée, petit pas de remise en place à l'arrêt.
- Mesures : `tools/gens/essai.sh marche [scénarios] [film] [detail]` : glissement médian 0,0 cm, réponse 50 à 117 ms.
### En cours
- `marcheur.js` réécrit comme `Corps` (même interface pour JEU : x, y, z, cap, camCap, camTan, mode, fig, e, C, jambes, anime, attentes, place, entre, sort).
### Ensuite
- `tools/gens/mvt/actions.py` : sauts, roulade, coups, escalade, nage, relevés (UAL + CMU) ; ajoutés au même paquet.

## 10 h 45 (reprise après la coupure de 4 h 32)
### Fait, essayé image par image (planches `shots/gens/film/`)
- `actions.js` + `decor.js` : saut, enjambement, escalade, chute, réception, roulade, relevés captés, coups enchaînés, batte et lame, nage, échelle, siège, couverture, garde de boxe. 45 gestes captés (UAL 1 et 2, CMU) dans l'ensemble G de `mouvements.pk`.
- `civils.js` : la foule est faite de cibles ; panique (court, se fige, se baisse, se couche, filme), témoins au téléphone, bagarre, aide aux blessés. Un passant touché devient un acteur avec la même silhouette (`acteurs.adopte`).
- Conducteur arraché de son siège (`ejecte_`, `arrache`), vitre du coude, contact aux fils. Changement de corps (`apparence`). Vue par ses yeux : tête cachée dans le nuanceur (bit 15 des segments).
- Jambes : étirement de la foulée lissé, genou adouci près de l'extension : plus de saut de cuisse au départ (55° -> 24° au pire, rotation naturelle du pied).
### En cours
- Test de fumée et simulations de JEU dans la file (`/tmp/smoke_mvt.log`, `/tmp/sims_mvt.log`).
### Ensuite
- Vérifier dans le vrai jeu (tir dans la foule, voiture volée, saut sur une voiture), `W.salle`, avatars de l'histoire, cheveux de la dame âgée.
