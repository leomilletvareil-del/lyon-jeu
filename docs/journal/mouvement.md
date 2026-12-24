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

## 15 h 55 (reprise de 15 h 15)
### Fait
- **`tools/gens/essai.sh vraijeu <scénario>`** : le vrai jeu entier (carte, circulation, police, armes, histoire) sous Node avec les vrais personnages, 300 Mo, 10 à 60 s, sans navigateur : `promene`, `tir`, `vol`, `saute`, `murs`, `pieds`, `corps`, `singe`. Planches `shots/gens/film/vrai_*.jpg`.
- Trouvé et corrigé grâce à lui : le joueur courait vers une fausse portière quand la voiture venait d'être posée ; 6 % des passants marchaient dans des immeubles (trottoirs vérifiés contre les emprises, décalés, rétrécis ou fermés : 0,1 %) ; passants écrasés par la circulation et la police (ils bondissent de côté) ; le joueur marchait sur place contre un mur.
- Mesures sur le vrai relief (pavés, dalles, escaliers de la Grande Côte, quai) : glissement 0,1 à 0,5 cm par appui (95 %), pied posé à moins de 2 cm du sol.
- Coût réel (temps processeur) : foule de 120 : 0,32 ms, poses 0,25 ms, joueur 0,03 à 0,09 ms, 6 acteurs 0,2 ms, 6 chutes 1,1 ms.
- Sept personnages de l'histoire emballés (`pres_8`, `pres_9`). Neutralisation par-derrière, échelles, autoportrait, arme visible en première personne, garde de boxe, mains en l'air quand on tient quelqu'un en joue.
### En cours
- Vérification des nuanceurs dans `lab/gens.js` (file des images), vues d'action demandées au tour (`mvt_*`).

## 16 h 50
### Fait
- **Uniforme de police inventé** (demande du chef) : `tools/gens/uniforme.py`. Agent `police-male-01`, agente `security-female-01` (une patrouille sur trois), groupe d'assaut `police-male-02` à la même teinte : bleu nuit, vrai gilet en volume greffé d'un autre corps de la même bibliothèque (page 2 « raide », bit 11), une bande claire, brassard orange « POLICE », casquette souple, ceinture. Aperçu avant emballage : `python3 tools/gens/_vue_tex.py sortie.jpg id,id [hauteur] [bas]`.
- Trois femmes âgées (`female-agee-02`, `-09`, `-03`) par reprise de corps existants (`VARIANTES`, `textures.agee`).
- Images de la ferme : partie jouée en qualité haute sans erreur ; visée, tir, foule, vol de fourgon conformes. Défauts vus et corrigés : manches de chemise qui ressortaient du manteau au coude (cachées à l'emballage) ; lunettes et casquette peintes par-dessus les cheveux de deux femmes ; pieds du joueur coupés par le bas de l'image (caméra à 3,35 m).
- Foule : contourne arbres, potelets, bancs et tables (`foule.couloirs`, `esquive`), naît surtout là où le joueur peut la voir, se recycle derrière les immeubles, occupe les terrasses dès l'arrivée.
- Mémoire vidéo des personnes : 535 -> 253 Mo (haute), 44 Mo sur téléphone. Première personne : cran de mire sur l'axe de la caméra, arme longue visible au repos. Retouches d'ARMES reprises (buste de profil, recharge devant la poitrine).
- `conducteur.js` accepte tout nom de deux-roues.
### En cours
- Emballage (`/tmp/emballe.log`), puis envoi à la ferme de `/tmp/etapes2.json` (21 étapes, 18 photos) ; mesure `vraijeu foule` dans la file.

## 21 h 12 (reprise de 20 h 32)
### Fait
- **Foule déserte après un saut de caméra** : trouvée et corrigée. Quand la caméra sautait (téléportation, début de mission), l'ancien quartier gardait tout l'effectif et les nouveaux ne naissaient qu'à plus de 90 m : toutes les images de la ferme étaient vides. Mesuré maintenant : 74 à 112 personnes en vue rue de la République, 0 apparition sous les yeux à moins de 60 m.
- Corps tombé « invisible » (`p17`) : c'était ma caméra d'essai, posée après le tri de ce qui est à l'écran ; l'essai refait le tri. Le débordement des 19 bits (réparé par le chef) touchait en plus les derniers avatars de loin ; garde-fou dans `emballe.py` et à la lecture.
- Caméra du jeu : garde 34 cm des façades, trois rayons au lieu d'un ; `p12` venait aussi de ma caméra d'essai. Personne ne passe à travers la caméra.
- `src/gens/pas.js` : pied posé = pied immobile pour les passants proches. Escaliers : foulée et vitesse réduites (1,5 -> 0,9 m/s en montant). Le coude ne se retourne plus d'un coup en sortant une arme longue (160° -> 47° par image).
- `tools/gens/ferme.mjs` : mes essais sans navigateur sur la ferme.
### En cours
- Ferme `mvt3-205725` (8 lots) -> `shots/gens/ferme3`.

## 2 h 32, 24 décembre (reprise de 1 h 28)
### Fait
- **Foule répartie** (demande du chef) : elle marchait en file sur l'axe des tronçons et naissait n'importe où. Largeur vraiment libre, naissance au plus dégagé, place gardée en travers, cap gardé, pauses, caméra contournée. Mesuré vu du dessus, avant -> après 25 s : personnes entassées (5 voisins à moins de 3 m) Terreaux 21 -> 0, République 38 -> 0, Mercière 49 -> 9, Saint-Jean 62 -> 11 à 40 ; temps passé à moins de 1,3 m de la caméra République 57 s -> 0. Vu dans le vrai jeu : `shots/gens/ferme6/f01_terreaux.jpg`, `f02`, `f05`.
- **Vitesse** : 4,5 -> 2,4 ms rue de la République, 3,4 -> 1,8 Mercière. Cause : des propriétés ajoutées après coup, donc une forme d'objet par passant. Repeuplement et envois à la carte étalés.
- **Peau** au soleil : `shots/gens/ferme6/d03_helene_dos.jpg`, `f01_terreaux.jpg`.
- Cheveux d'Hélène : paquets pris au milieu de leur remplacement ; mise en service d'un coup maintenant. Le « voile déchiqueté » est un châle à franges.
- Chute à moto rejouée : corps entier. L'image de 17 h 07 datait d'avant la réparation des silhouettes lointaines.
- Caméra : plus de recul minimal de 55 cm à travers un mur ; elle lit aussi les vraies façades et les monuments (`vraiMur`).
- Cheveux longs par-dessus la doudoune (`female-adult-08`), chemise qui dépassait au poignet (`female-agee-02`).
### En cours
- Ferme : `mvt6-015225` (images d'avant les derniers réglages) -> `shots/gens/ferme6` ; `mvt7` -> `shots/gens/ferme7`.

## 7 h 15, 24 décembre (reprise de 6 h 28)
### Fait
- **Images compressées** (demande de JEU, 209 -> 75 Mo) : `src/gens/serre.js`, la carte compresse elle-même. Deux défauts trouvés avant publication grâce au vrai jeu sur la ferme : il fallait une caméra à vraie projection (profondeur inversée), et une épreuve au chargement garde tout en clair si un appareil s'y prend mal. Vrai Mac : `shots/gens/mac1`, 44 à 46 dB, aucun personnage abîmé.
- **Cheveux du niveau moyen** (le vrai défaut d'Hélène, `female-adult-13`, et de `-05`, `-14`) : la simplification reliait des mèches éloignées. Refait dans `lod.mjs`. Le modèle fin va d'abord aux acteurs et aux plus proches.
- Peau qui perçait le manteau (`female-adult-11`, `-13`) et mèche dans le dos (`-08`).
- **Parachute** prêt pour ACTIVITÉS (`shots/gens/film/parachute.jpg`), **lèvres** sur les voix de SON.
- Chute à moto dans le vrai jeu : corps entier, `shots/gens/ferme7/m01_choc.jpg` à `m05_releve.jpg`. Terrasses pleines : `g02_saint_jean.jpg`, `g11_terrasse.jpg`.
- Vrai Mac du chef (`shots/mac5`, avant ces changements) : `gens` 0,4 à 1,8 ms aux Terreaux, Jacobins, quai ; 6 ms rue de la République quand tout le reste rame (neuf images par seconde).
- **Versé après la publication de 7 h 23** (pas encore en ligne) : graphe des trottoirs repris sans tout refaire quand on avance (2 à 8 ms, seuls les nouveaux tronçons sont fabriqués, chacun garde sa rue), foule allégée quand le jeu tourne lentement et en cas de panique au loin, caméra qui tombe avec le joueur dans une longue chute, parachute (ouverture plus franche, jambes pendantes). Mesuré : 0,6 à 1,2 ms par image pour 154 personnes.
- Vrai Mac de 6 h 58 (LUMIÈRE, `lumiere-065801`), dans le jeu, Chrome et Safari : personnages intacts, `gens` 0,4 à 1,4 ms une fois installé, 1,25 rue de la République (3 à 6 avant).
- Parachute dans le vrai jeu au-dessus de Bellecour : `shots/gens/ferme10/p02_voile.jpg`, `p03_pose.jpg`.
### En cours
- Ferme : `mvt10-072055` (dames et taches de sang de près) -> `shots/gens/ferme10` ; `mvt11-073512` (niveaux moyen et lointain de près, parachute) -> `shots/gens/ferme11`. Mac : `lumiere-071839` (le vrai jeu, Chrome et Safari, `tools/gens/mac_jeu.mjs`) -> `shots/gens/mac3` ; `lumiere-070627` a été annulé avant de tourner.
- Taches de sang sur les vêtements : vues dans le vrai jeu (`shots/gens/ferme10/s02_taches.jpg`), trop vives et trop striées ; assombries et plus compactes (`shots/gens/film/taches.jpg`), allumées aux niveaux haut et moyen. À revoir une fois dans le jeu.
### Reste à faire
- Chiens tenus en laisse : aucun modèle réaliste libre trouvé. Files de boulangerie qui avancent. Tenues selon la pluie au-delà du parapluie. Gens de la foule lointaine toujours sur des cycles.

## 7 h 54, 24 décembre
- **Le regard vertical était à l'envers** (depuis le début) : on baissait la tête vers quelqu'un de plus haut, on la levait vers quelqu'un de plus bas ; même chose pour la cambrure du buste quand on vise haut ou bas, et l'essoufflement penchait en arrière. Corrigé dans `corps.js` (`e.tangage` positif = tête basse). `tools/gens/essai.sh signe` le mesure.
- Regard d'une personne assise (demande d'HISTOIRE, 7 h 44) : l'inclinaison que donne la capture est mesurée sur la dernière pose et rattrapée ; la tête arrive à 1 à 5 degrés de la personne regardée, assise, attablée ou debout (`essai.sh assis`). Sans cible, un assis relève la tête de 60 %. Foule assise : même correction, fixe.
- Debout, la jambe d'appui se tend (elle gardait 18 degrés de flexion à cause du calage des pieds) : c'est ce qui donnait à Fine l'air de plier les genoux.
- Têtes du niveau lointain moins simplifiées (au téléphone il commence à 9 m) : `base.pk` refait à 7 h 43, 673 k coins sur 1 048 k. À vérifier sur `loin_0..10` (ferme).
