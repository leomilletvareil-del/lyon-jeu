# Journal de l'équipe LASER (relief de toute la ville, arbres, toits, immeubles nouveaux, structures)

**Pour reprendre** : `cd /home/claude/lyon-jeu && nohup setsid tools/laser/boucle.sh >> /home/claude/raw/laser/boucle.log 2>&1 &` (deux boucles de commandes légères, sans file d'attente : `secteurs` et `dalles`). `touch /home/claude/raw/laser/STOP` arrête après la tranche en cours. `pip install laspy lazrs` si le paquet a disparu.

## Fait (23 décembre, 10 h 30)
- **Relief version 1 publié** (258 secteurs + loin.pk, bords raccordés, centre identique à RUES), relu par `node tools/laser/controle.mjs` : 29 repères géodésiques, écart médian 8 cm.
- **Tunnels** : `tunnels.py` -> `public/ville/relief/tunnels.json` (388 tunnels, 441 portails). Plans d'eau : `eaux.json`.
- **Relief version 2** écrit (`relief.py`, `calcule2`) : laser 2018 dense + points levés ; contrôlé contre le laser 2023 : rues -5 à +1 cm (quartiles) au lieu de -30 à 0. En calcul dans la boucle ; `couture.py` puis `publie.py` quand les 228 secteurs hors centre sont faits (rien n'est publié avant, pour ne pas mêler les versions).
- Version 2 du centre à part, dans `raw/laser/relief/centre2/` (`relief.py --centre`, lancé par la boucle à la fin) : à installer par RUES quand elle refait le sol d'un secteur.
- **Laser 2023** : 48 dalles sur 310 réduites, 35 secteurs complets (tout le centre sauf 0_5 et 4_5). `suite.py` fait pour chacun arbres + hauteurs (10 s), toits (7 s), immeubles nouveaux (15 s). Essais bons et regardés : arbres et toits en 2_3 (2 128 souches, 122 lucarnes), nouveaux en 5_3.

## À vérifier au retour
1. `tail /home/claude/raw/laser/boucle.log`, `cat /home/claude/raw/laser/echecs.json` (secteurs en erreur ; l'effacer pour réessayer).
2. Relief v2 publié ? `node tools/laser/controle.mjs` puis une image : `/tmp/v_tout.jpg` se refait avec `ombre` (relief ombré).
3. Quand 6_3 et 6_4 sont faits : regarder les tours neuves de la Part-Dieu dans `raw/laser/neufs/6_3.json`.
4. Réunir les neufs pour FAÇADES-PHOTO (un `bati_neuf.pkl` si elle le demande).

## Mesures utiles
- Laser 2023 contre points levés : écart médian +2,5 cm, 5 à 95 % : -9 à +18 cm. Modèle 2018 : ± 0,5 m.
- **Débit mesuré à 11 h, machine très chargée** : une dalle toutes les 95 s environ (9 s de téléchargement, 7 s de processeur, 450 Mo), soit 7 h pour les 257 restantes ; un secteur de relief v2 toutes les 40 s, soit 2 h.
- Classes du laser 2023 : 1 divers (ponts, voitures, mobilier, câbles), 2 sol, 3 4 5 8 végétation (8 = grands arbres), 6 bâti, 9 eau. Laser 2018 : 10 = tabliers de ponts.

## Pièges
- `import relief` : ne pas mettre `tools/ville` devant `tools/laser` dans le chemin (il y a un `relief.py` des deux côtés).
- Un script de boucle déjà lancé ne voit pas les modifications : écrire à côté puis `mv`, tuer la boucle (les siennes seulement), relancer.
- Ne rien écrire dans `public/ville/relief/` à la main ; toujours `couture.py` puis `publie.py`.

## 23 décembre, 11 h 20
- Reprise après la coupure de 11 h 12 : rien de perdu, les deux boucles tournaient encore. État : relief v2 60 / 234, dalles 58 / 310, arbres 41 secteurs, toits 8.
- Disque : intermédiaires effacés (2 Go -> 0,9 Go). `suite.py` efface chaque dalle réduite dès que tous ses secteurs ont arbres, toits et neufs (noms gardés dans `raw/laser/dalles/faites.txt`).
- `structures.py` : 135 ponts, viaducs et passerelles nommés dans `raw/laser/structures.json` ; à relancer quand le relief v2 est complet.

## 24 décembre, 7 h 50 : tout est livré
**État** : relief définitif, arbres, hauteurs, toits et immeubles neufs des 258 secteurs ; ouvrages d'art remis à hauteur hors du centre. RUES redessine le sol dessus (`sol/reprise-072330`, `sol/reste-072400`, puis treize secteurs, `sol_vite.sh arcs`).

| Fait cette nuit et ce matin | Où |
|---|---|
| Tout Lyon calculé sur la ferme GitHub en 15 minutes (258 secteurs, 230 dalles du laser 2023) au lieu de 9 heures ici | `tools/ferme/laser.sh`, `laser_kit.py`, `laser_lot.py`, `laser_range.py` |
| Relief version 2 publié à 2 h 31 : recalé sur 5 millions de points levés, écart médian 6 cm avec 29 repères, bords identiques à 1 cm | `couture.py --recale`, `publie.py`, `controle.mjs` |
| **Ouvrages d'art** : 804 ponts repris le long de leur axe, 155 rues, voies ferrées et promenades redescendues sous les ponts (elles montaient de 1 à 10 m), arcs et câbles retirés des tabliers | `dessous.py` |
| Contrôle « en roues » : 991 km de rues suivies avec le lecteur du jeu, marches de plus d'un mètre 92 -> 33 ; tous les ponts hors du centre traversés en voiture avec la physique du jeu : 91 sur 94 ; passages dessous, montées, bretelles : 27 sur 28 (le dernier attend le correctif de l'eau chez JEU) | `roues.mjs`, `conduite.mjs` |
| Terre ferme plus basse que le fleuve (11,7 ha : trémies, quais bas, M7 à Perrache) : le jeu y noyait les voitures, y compris au centre ; liste publiée, correctif de deux lignes donné à JEU | `sec.py` -> `public/ville/relief/sec.json` |
| Tunnels refaits (397), avec les deux quais couverts de Perrache que rien ne signalait | `tunnels.py` |
| Immeubles neufs : hauteur des tours corrigée (l'outil gardait les douze paliers les plus bas : tour Silex 2 à 36 m) | `neufs.py` |

**Ce qui reste, honnêtement**
- 182 marches de plus de 30 cm sur 991 km : bords de trémies et bretelles où l'axe d'OpenStreetMap passe sur un mur (Perrache, Garibaldi, Vivier-Merle), bout nord du pont de la rue des Docteurs-Cordier (1,1 m). `tuiles.rubans` de RUES les reprend dans le sol dessiné ; la liste : `node tools/laser/roues.mjs --n 200`.
- Promenades : 779 marches de plus de 60 cm sur 1 404 km, presque toutes des escaliers ou des murs que l'axe coupe ; pas reprises une à une.
- Rien n'a été regardé dans le vrai jeu hors du centre : le sol dessiné n'y était pas encore refait.
- Relief version 2 du centre prêt dans `raw/laser/relief/centre2/` (23 secteurs sur 24) : à RUES de décider.
- Des machines de GitHub ne joignent pas le serveur de la Métropole : un lot qui dit « ne joint pas » est à renvoyer. Je n'ai pas le droit d'effacer mes branches `calcul-laser-*` et `resultats/calcul-laser-*` : ménage au chef.

**Pour reprendre** : `dessous.py` repart toujours des originaux (`relief/avant_dessous/`) ; retour en arrière complet du relief : `cp raw/laser/relief_public_v1/* public/ville/relief/`.
