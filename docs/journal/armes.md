# Journal de l'équipe ARMES

## 23 décembre, 3 h 55
Lu : REPRISE, CONTRAT, CONTRAT2, VISION, équipes gens / véhicules / lumière / jeu, cœur, jeu.js, figures.js, anim.js, rendu.
**Les interfaces des voisins sont figées** : effets de LUMIÈRE (`docs/equipes/lumiere.md`, « Effets » : `R.eclair`, `R.particules`, `R.decalques`, `R.chaleur`, `R.filtre`), cœur de JEU (`docs/equipes/jeu.md` : systèmes, `W.rayon`, touches, `ui.*`, véhicules, loi). LUMIÈRE demande de NE PAS écrire de secours d'effets ; elle dessine mes planches simulées par `R.particules.planche(nom, {a, b, cols, lignes, images})` (a = droite, haut, dos, alpha ; b = gauche, bas, face, émission). MOUVEMENT fait acteurs, visée, mêlée, corps inerte.
### Fait (4 h 40)
- **Modèles** : 12 armes à feu, 6 de mêlée, 4 à lancer, 5 accessoires, formes jugées bonnes. `tools/armes/modeles.py <noms> --brut` (sans cuisson, 5 s) puis `tools/armes/vite.py sortie.jpg <noms> --l 760` = **aperçu logiciel instantané**. `--cuit` = dépliage + masque par embree (30 à 90 s par arme). Tout refaire : `tools/verrou.sh --fond tools/armes/tout.sh` (lancé à 4 h 40, journal `/home/claude/raw/eq_armes/tout.log`). `compresse.mjs` : .glb finals, `loin.glb`, `src/armes/points.js`.
- `details.py` -> `public/assets/armes/details.webp` (grain des matières ; les archives ambientCG ont été effacées depuis, ne pas relancer sans `acg_loin.py`).
- `src/armes/` : `catalogue.js` (réglages, prix, accessoires, munitions), `prises.js` (lu par MOUVEMENT), `points.js` (généré), `matiere.js` (16 matières, un programme), `modele.js` (`Arsenal`, `ArmeVue` avec pièces mobiles, `Lointaines`). `lab/armes.js` : vues `planche`, `<arme>`, `<arme>_d`, `_p`, `_nuit`, `ratelier_*`, `loin`.
- `tools/armes/simule.py` : explosion (`boule`) et feu (`flamme`), planches `/home/claude/raw/eq_armes/sim/<scène>/i###.npy` (haut, large, 8) ; `voir_sim.py` = contrôle. **Toujours par `--fond`.**
### 23 décembre, 10 h 30 : le système est branché dans le jeu
- `src/armes/systeme.js` (classe `Armes`, `jeu.armes`) : inventaire (`sac.js`), visée (`visee.js`), tir et balles (`balistique.js`), projectiles, feu, vitres (`vitres.js`), effets (`effets/index.js` + `traits.js`), intelligence (`combat.js`, `couverts.js`), affichage (viseur, munitions, lunette), sons de synthèse (`son.js`), armurerie / établi / coffre / stand (`boutique.js`), planches simulées (`planches.js`).
- Essais sans image, tous dans `tools/armes/essais/` : `balles.mjs` (29 vérifications), `projectiles.mjs` (11), `combat.mjs` (12, rue simulée), `jeu.mjs` (vrai jeu sous Node, 12). À relancer après chaque changement.
- Photos dans le vrai jeu : `lab/armes_rue.js` (tir_jour, tir_nuit, premiere, fusillade_jour, fusillade_nuit, explosion_1..6, vitrine_1..3, impacts, incendie).
### En cours
- Juger ces photos, corriger. Simulation finale de l'explosion (`simule.py boule --n 150` par `--fond`), `planches.py` à écrire -> `effets.pk` (lu par `planches.js` : `meta` { nom: { cols, lignes, images, recette, champs } }, images `nom.a`, `nom.b`).
### Ensuite
1. docs/equipes/armes.md (interface, sons voulus), crédits ; 2. photos des autres modèles ; 3. alléger assaut, précision, mitrailleuse (12 à 16 k triangles, visé 8 k).
### Repères
- Arme : z = canon, y = haut, x = gauche, origine = creux de la paume droite. Os mainD (17) : X = doigts (canon), Z = pouce (haut), Y = gauche.
- MOUVEMENT : `src/gens/corps.js` a les points d'attache et la visée exacte ; `jeu.acteurs` documenté dans `docs/equipes/gens.md`.
### 23 décembre, 10 h 50 : tout vérifié sans navigateur en attendant une place
- File des photos : 20 à 30 minutes d'attente. J'ai donc un **studio logiciel** (`tools/armes/studio.mjs`, greffé sur celui de MOUVEMENT) : vraies armes dans les vraies mains, recharges, première personne, pas de côté ; et **toutes les vues de `lab/armes_rue.js` jouées sous Node** (`studio.mjs vues`) avec contrôle de chaque effet : aucune erreur.
- Trouvé et corrigé : tirs d'un acteur trop loin pour avoir une pose (direction nulle), tir sur une position mémorisée (1,2 m trop haut), délais de jeu qui dépendaient du moteur d'effets (`apres`), chargeur neuf maintenant dans la main gauche.
- Nouveau : grenade rapide (G), trousse de secours dans la roue, cris de combat de HISTOIRE (`jeu.histoire.cris`), explosion refaite avec les recettes neuves de LUMIÈRE (`brandon`, `colonne_noire`).
- Demandé à MOUVEMENT (demandes.md, 10 h 40) : buste de profil en joue avec une arme longue, pose de recharge ; les deux sont essayées (`GREFFE=1`), à recopier. Tant que ce n'est pas fait, la main gauche rate le fût en pas de côté.
- Essais : balles 29, projectiles 11, sac 23, combat 12, jeu 14, route 11 (sauf la descente de voiture, nom de fonction à revoir).
### 23 décembre, 11 h 05
- **Le jeu entier s'assemble avec `src/armes/systeme.js`** (vérifié par `assemble()` de build.mjs) et tout tourne sous Node avec les vrais corps : tir et impacts, armurerie, roue, police qui riposte (`essais/riposte.mjs` : premiers tirs à 22 à 45 s, 1 à 5 points de dégâts par seconde à trois étoiles contre un joueur immobile), clan contre police dans la vraie rue (`rue.mjs`).
- **Stand de tir jouable** au sous-sol de la quincaillerie et de l'armurerie Béraud (`stand.js`) : cinq épreuves, arme prêtée, médailles, gains, réputation ; essai `stand.mjs` (9).
- Vitres : carreaux exacts de BOUTIQUES (`vitreA`, `vitres`) et de FAÇADES-3D (`objet.fenetre`) ; explosion commune `R.explosion`.
- Scènes de photo dans `src/armes/scenes.js` (`await jeu.armes.essai('tir')`), reprises par `lab/armes_rue.js` ; demandé au chef une option `essai` pour le tour permanent.
- Simulations d'explosion et de feu **retirées de la file** (machine saturée, l'explosion de LUMIÈRE suffit pour la première version) ; à relancer au calme : `nohup setsid /home/claude/raw/eq_armes/sims.sh > /home/claude/raw/eq_armes/sim/final.log 2>&1 &`.
- En file : photos (`armes_rue`), `tout.sh` des 14 autres modèles. `tools/armes/essais/etapes.json` est prêt pour `smoke.mjs --etapes` (viseur, roue, armurerie, établi, lunette, ennemi).
### 23 décembre, 11 h 25 (après la coupure de 11 h 12 : rien de perdu)
- **Clavier, manette, doigt : 34 vérifications** avec les vrais fichiers de JEU (`essais/commandes.mjs`). Corrigé : la roue restait ouverte après avoir relâché Tab ou LB (la fenêtre avale l'événement ; je lis l'état des touches) ; LB ne marchait qu'une fois ; stick droit pour choisir ; garder appuyé tire aussi avec une arme coup par coup ; au volant, un fusil cède la place à un pistolet et revient en descendant.
- **Armuriers : 16 vérifications** (`essais/armurerie.mjs`). Corrigé : seul un des quatre servait (« armurerie » est un surnom de la quincaillerie).
- Les 22 armes et 5 accessoires ont tous un modèle dans le jeu (3,1 Mo) ; 14 sont encore sans masque cuit (`tout.sh`, en file).
- Vues ajoutées au tour permanent : `arme_tir`, `arme_impacts`, `arme_fusillade`, `arme_tir_nuit`, `arme_vitrine`, `arme_explosion`, `arme_police`.
### 23 décembre, 16 h (reprise à 15 h 15)
- **Photos de contrôle dans une page légère** (`lab/armes_tir.js`, vraies armes, vrais corps, vrais effets, sans la ville : 1 minute) : flammes de jour excellentes, impacts par matière, vitre qui s'étoile puis s'effondre, fusillade de jour et de nuit, mains sur les six armes. Corrigé d'après elles : éclair de nuit trois fois plus faible, poussière d'explosion en double retirée, feu plus dense.
- **Riposte** : dispersion revue (premier contact imprécis, puis réglage), tirs à l'aveugle seulement si la balle peut arriver près de la cible ; un joueur immobile à découvert à trois étoiles reçoit 9 points par seconde (12 s de vie en normal, 24 en doux, 6 en dur). `essais/silhouette.mjs` : le corps du joueur se touche partout (0,44 à 0,67 m², centré à 2 cm près).
- **Ferme GitHub** : `tools/armes/essais/ferme.sh [scenes|ecrans|tout|vues]` envoie mes douze scènes et les écrans (viseur, roue, armurerie, établi, lunette) dans le vrai jeu -> `shots/ferme_armes/`.
### 23 décembre, 17 h
- **Jugé dans le vrai jeu, à la vraie qualité (ferme GitHub, trois envois)** : tir par-dessus l'épaule, vue par les yeux, rechargement, police qui tire, fusillade de jour et de nuit, vitrine d'une vraie boutique brisée, explosion, feu, roue, armurerie, établi, lunette, commandes au doigt en format iPhone.
- **Deux défauts du rendu trouvés et prouvés** : la passe des particules effaçait les ombres du soleil (posé par le chef à 16 h 27) ; au niveau `legere`, fumées et trous de balle brûlés en blanc (retouches vérifiées dans `lab/armes_tir.js`, à poser par LUMIÈRE ou le chef).
- Corrigé chez moi : canon enfoncé dans un mur (la balle ne ressort plus derrière, viseur en croix grise, `essais/mur.mjs`) ; arcs rouges vers le tireur quand on est touché ; feu en langues de flamme ; poussière d'impact quatre fois moins dense pour la pompe ; éclair et douilles adaptés à la vue par les yeux ; viseur mieux cerné ; établi rangé dans le bon ordre, icônes lisibles (poing, point rouge, laser, lampe, chargeur) ; roue fermée quand une boutique s'ouvre ; modèles des armes possédées chargés d'avance ; sons prêts à passer par le mixage du jeu (`jeu.sonO`, demandé à JEU).
- MOUVEMENT a adopté le buste de profil et la pose de recharge : la main gauche tient le fût en marchant et en pas de côté.
- Riposte à trois étoiles contre un joueur qui tire comme un humain, à découvert : 2 à 6 points par seconde en normal, 0,8 en doux, 5,6 en dur.
- `essais/serie.mjs` : tous les essais sans image en 1 min 24 sur la ferme.
