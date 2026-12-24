# Journal de l'équipe VÉHICULES

## 23 décembre, 4 h 10 : reprise, tout le dessin est refait
### Décidé
- **Atelier de carrosserie maison** (`tools/vehicules/volume.py`, `gabarit.py`, `carrosserie.py`, `autos.py`) : une voiture = quelques courbes (profil, plan, sections) -> volume lisse maillé finement, puis découpé au trait (vitres, portes, capot, hayon, boucliers, optiques, calandre). Plus aucun modèle extérieur pour les nouvelles ; reflets propres, pièces séparées dès la fabrication. Première : `compacte`.
- `tools/vehicules/studio.py` : lancer de rayons (embree) avec la courbe AgX du jeu : planche en 15 s, sans Chrome ni verrou. **À utiliser pour juger une forme avant toute photo.**
- Dessin : `src/vehicules/lots.js` (un appel par niveau de détail pour TOUS les modèles, WEBGL_multi_draw), `registre.js` + `trame.js` (toutes les données d'un véhicule dans une ligne de texture : peinture, options, roues, pièces, vitres, impacts, tôle froissée 5×3×12), `glsl.js`, `matieres.js`, `charge.js` (modèles à la demande), `flotte.js`, `joueur.js`, `casse.js` (logique pure), `parties.js` (tirs), `debris.js`.
### Fait
- compacte complète (0,64 Mo : détaillé 56 k triangles, L0 15 k, L1 4 k, L2 0,9 k).
### En cours
- joueur.js, index.js, page d'essai ; puis conversion des anciens modèles au nouveau format (pièces, numéros de vitres).
### Prochains pas
1. photo dans la page d'essai puis dans le jeu ; peinture. 2. casse en image. 3. les 25 autres modèles (autos.py), puis camions, deux-roues.
### Commandes
```bash
cd tools/vehicules && python3 autos.py compacte .012 avant,arriere,profil,poursuite     # planche /tmp/eqv/compacte.jpg
tools/vehicules/tout.sh compacte                                                          # fabrique, compresse, met à jour fiches.js
```
### Pièges
- `_CANAL` a changé de sens : (feu, roue + 16 si fixe, pièce, option ou n° de vitre). Les .glb d'avant le 23/12 4 h ne sont plus lisibles par le nouveau code ; copies dans /tmp/eqv/anciens (perdues au redémarrage), régénérables par `tout.sh`.
- Abscisse « s » des faces avant et arrière = distance le long du contour vu de dessus ; `Auto.rupture` donne la hauteur où la face bascule vers le capot.

## 23 décembre, 11 h 05 : casse, deux-roues, fourgons, bateaux, hélicoptère
### Fait
- **Casse vérifiée en image** (`shots/voitures/compacte_choc|balles|portes|brule.jpg`) : tôle froissée, pare-chocs arraché, vitres étoilées puis brisées (dents de verre dans le cadre), trous de balles, carcasse en feu. Éraflures (demande du chef) : seulement autour des points touchés (`Casse.erafle`, rangées avec les impacts, rayon négatif), apprêt gris puis métal nu, stries courtes dans le sens du frottement ; le reste de la peinture est intact.
- Feux arrière : intensité divisée par trois de jour (`emission` dans glsl.js), rouge profond.
- Liseré clair sous la voiture : c'était l'occlusion de l'image précédente (`lyAo`), corrigé par LUMIÈRE à 10 h 30 ; photo de contrôle en file.
- **Neuf deux-roues dessinés par l'atelier** (`tools/vehicules/engins.py` + `deuxroues.py`) : moto, moto_sport, moto_trail, scooter, scooter_gt, trottinette, velo, velo_libre, velo_course. Guidon et roue avant tournent autour de l'axe de fourche, béquille dépliée et moto penchée à l'arrêt, pédalier entraîné.
- Quatre voitures de plus (`autos.py`) : limousine, gt, bolide, populaire. **Fourgons** (`fourgons.py`) : utilitaire, fourgon_secours (police, ambulance, pompiers selon la livrée), battants arrière et porte coulissante.
- **Bateaux** (`nautique.py`) : zodiac, vedette, barque, aviron. **Hélicoptère** et montgolfière (`volants.py`).
- **Physiques** (`src/vehicules/physique/`) : bateau, helico, moto (roue arrière, roue avant, chute), conduites (tenue de route de chaque modèle). `src/vehicules/systeme.js` les branche dans `jeu.physiques`, amarre des bateaux (`amarres.js`), dessine houle et sillage (`sillage.js`). Essais : `node tools/vehicules/essais_physique.mjs` (tout passe).
### En cours
Fabrication des voitures (verrou), péniches, camions, bus articulé, tram.
### Commandes
```bash
tools/vehicules/tout.sh moto zodiac gt            # petits modèles tout de suite, voitures par trois sous le verrou
cd tools/vehicules && python3 deuxroues.py moto   # aperçu /tmp/eqv/moto.jpg en 15 s (aussi nautique.py, volants.py, fourgons.py, autos.py)
```
### Pièges
- Un tube dont deux points se confondent donnait des NaN et rendait embree cent fois plus lent : `tube()` les retire maintenant.
- `PIECES` a 20 noms : les quatre derniers (`battant_g`, `battant_d`, `mobile4`, `mobile5`) sont rangés au bout de la ligne (`texelPiece`).
- Un deux-roues penche tout entier : sa matrice vient de `joueur.caisse`, pas de `joueur.groupe`.

## 23 décembre, 16 h 30 : première version jouable
### Fait
- **Voitures invisibles (ombres et conducteurs seuls) : corrigé.** `registre.js` : quand plus de 170 lignes changeaient d'un coup (ville peuplée) et qu'un second pas du jeu passait avant l'image, l'envoi complet de la texture des identités était remplacé par un envoi partiel ; les lignes perdues avaient toutes leurs pièces « absentes ». Un envoi complet reste maintenant dû tant que la carte ne l'a pas reçu (`onUpdate`). Vérifié dans le vrai jeu, niveaux haut et léger (`shots/voitures_ferme/bellecour.jpg`, `bellecour_legere.jpg`), et par `node tools/vehicules/essai_dessin.mjs` (16 983 valeurs perdues avec l'ancien code, 0 avec le nouveau).
- **Rien sans carrosserie** : doublure du même genre tant qu'un modèle n'est pas chargé, sinon rien (ni ombre, ni feux) ; `flotte.dessine(id)` ; la rue ne tire que des modèles chargés et demande les autres un par un.
- **Exception qui pouvait geler le jeu** : `velo_libre`, `velo_course`, `scooter_gt` n'ont pas de posture chez MOUVEMENT. Garde dans `tire` ; correction proposée à JEU (demandes.md, 16 h 02). Remettre `postures: true` ensuite.
- **Fabrication sur la ferme GitHub** (`tools/vehicules/ferme.mjs`) : 10 à 25 s par voiture, photos comprises en 2 à 3 minutes, sans charger notre serveur.
- Berline, SUV, break, citadine, compacte refaits par l'atelier : portes, capot, coffre, vitres une à une, moteur, tôle froissée. Camion, benne et vedette : fiches perdues (deux fabrications en même temps écrivaient `fiches.js`), revenues.
- Contours symétriques : un point en double faisait une encoche en V au milieu des calandres, capots et hayons. Le capot n'emporte plus la paroi des passages de roue.
- Halos et tache des phares n'avaient **jamais** rien affiché (alpha nul dans un mélange additif) : `premultipliedAlpha`, intensités recalées. Reflet des façades sans moiré. POLICE et girouette à l'endroit. Pas d'ombre de contact sur l'eau ; ombre plus franche au niveau léger, qui n'a pas d'occlusion.
### Pièges
- Ne jamais lancer deux `compresse.mjs` en même temps (`fiches.js` est réécrit en entier) : passer par la ferme et `ferme.mjs --installe`.
- `gh run download <numéro> -D <dossier>` rend les images dès que les machines ont fini, sans attendre l'étape de rangement.

## 23 décembre, 21 h 50 : conduite, rails, gens au volant, atelier
**Fait ce soir**
- `ancienne` et `sportive` redessinées par l'atelier : plus aucun modèle extérieur. Tous les modèles refabriqués (occultation sans éclats sombres), regardés en planche, installés : 48 fichiers, 20 Mo sur 25.
- **Conduite** : `physique/voiture.js`, quatre roues ; branchée pour voitures, camions, bus. Chiffres dans `docs/equipes/vehicules.md`, essai `essai_conduite.mjs`. Fourgons rééquilibrés (ils patinaient en côte). Sons de moteur par genre demandés à JEU.
- **Rails** : trams T1 à T6 sur leurs voies, vrais arrêts, vraies destinations sur les girouettes ; funiculaires F1 et F2 (portes de station, tunnel éclairé, jour au-dessus de Vieux Lyon) ; métro à quai dans les trois stations ; voies et fils dessinés. T7 est hors de la carte. `essai_rails.mjs`.
- **Quelqu'un au volant** de tout ce qui roule, à toute distance, téléphone compris (`mannequins.js`) ; voyageurs dans les bus et les trams ; vrais personnages tout près (`passagers.js`).
- Circulation selon l'heure (`debit`), salle des bus, trams et métros éclairée la nuit, gyrophares qui éclairent la rue en bleu, belles flammes des carcasses, porte coulissante du fourgon qui coulisse, véhicules cachés par les immeubles non dessinés.
- **Atelier du garage** (`atelier.js`, s'ajoute tout seul à l'écran du garage) : peinture laquée, métallisée, nacrée, mate, deux tons, jantes et leur teinte, vitres fumées, aileron, suspensions, moteur, freins, pneus, renforts ; gardé dans la partie. `essai_atelier.mjs`.

**Piège trouvé** : `V.flotte` est une façade, pas la vraie flotte. Tout ce que notre système veut y poser (`occupes`, `cache`, `rhabille`, `v`) doit y être déclaré dans `index.js`. `essai_atelier.mjs` branche le système entier sur la vraie flotte : à lancer après toute retouche.

**Images en attente** : `tools/ferme/reprend.sh veh-soir-212442 shots/veh_soir` (film de conduite, poursuite de nuit, tram, funiculaire, métro, heure de pointe) et l'envoi `veh-soir3-…` (silhouettes, feu, atelier).

### État du parc (48 fichiers, 20 Mo sur 25)
- **Faits par l'atelier, casse complète** : compacte, berline, break, suv, citadine, ancienne, sportive, limousine, gt, bolide, populaire, cabriolet, pickup, suv_grand, utilitaire, fourgon_secours, intervention, camion, benne, echelle, bus, trolleybus (deux caisses), moto, moto_sport, moto_trail, scooter, scooter_gt, trottinette, velo, velo_libre, velo_course, zodiac, vedette, barque, aviron, peniche, peniche_fete, helico, montgolfiere.
- **Rails** : tram_tete, tram_nacelle, tram_bogie, metro, metro_inter, funiculaire.
- **Pas commencé** : camionnette de marché (recette), train régional ; pare-chocs et klaxons de l'atelier.
### Faiblesses connues
- Petits détails (capteurs, catadioptres) mangés par la simplification du modèle détaillé : augmenter `cible_h` ou baisser l'erreur des petites pièces dans `compresse.mjs`.
- Bus et trolleybus un peu cubiques ; diffuseur du bolide trop gros ; bande noire du SUV entre capot et aile un peu large.
- Reflet de la rue sur les capots : approché (carte des hauteurs), taches claires possibles quand un mur ocre est tout près.
- Une retouche de `essais.js` a fait écarter `systeme.js` du jeu entre 16 h 24 et 16 h 44 sans message visible : `essai_dessin.mjs` commence maintenant par assembler le module entier.
### Suite
1. Regarder les images en attente et corriger. 2. Train régional sur les vraies voies. 3. Camionnette de marché. 4. Portes des trams qui s'ouvrent à quai.
