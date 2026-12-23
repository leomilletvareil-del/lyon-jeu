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
