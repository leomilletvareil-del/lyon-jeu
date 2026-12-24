# Équipe monuments : bâtiments remarquables, statues, fontaines et ponts

## Dans le jeu : `src/monuments/index.js`
`creer(ctx)` renvoie `{ monuments, groupe, volumes, pret, force(p), maj(dt, camera), ambiance(e), rayon, sol, murs, rebords, dispose }`.

| Niveau | Fichier | Distance (haute / moyenne / légère) | Dessin |
|---|---|---|---|
| loin, toute la ville | `loin.pk` (tout tient dans un paquet, 3 Mo au plus) | au-delà | un seul appel (`BatchedMesh`), images dans un tableau commun |
| moyen | `s_<I>_<J>.pk`, un par secteur de 512 m | 900 / 550 / 260 m | un appel par monument, image de 512² |
| près, relief complet | `<cle>.glb` | 110 / 65 / jamais (léger : à 45 m, image nette `<cle>.tel.webp` sur le modèle moyen) | deux maillages : gros œuvre, pièces fines (cachées à 75 m) |

Décodage hors du fil principal (`ouvrier.js`, travaux dans `travaux.js`), images compressées pour la carte graphique, passage d'un niveau à l'autre par trame.

**Rien ne fige** (règles de JEU, 24 décembre) : l'ouvrier rend les modèles en morceaux de 40 000 triangles (2,5 Mo au plus), l'image proche en 1 024 pixels puis par bandes de 256 Ko, et les volumes de collisions déjà montés. Un morceau part par image ; le modèle moyen reste affiché tant que le dernier n'est pas parti (`m.dessine`, compté par `info.render.calls`). En jeu, aucune question à la carte : ni `getError`, ni `readPixels`. `R.precompile` fabrique le programme commun grâce à un triangle caché (`monuments_temoin`). Photos et cartes simulées : preuve en pixels à la place (`pixels`) ; `?vraie` y force le chemin des vraies cartes. Ordre : le monument que le joueur a devant lui d'abord (`m.rang`).
 `monuments[cle]` = `{ cle, nom, genre, min, max, etat, vu, d }`. `force(p)` charge tout de suite ce qui entoure un point.

### Tirs, marche, escalade (volumes simples, chargés avec le niveau moyen ; sous Node aussi, par `src/monuments/collisions.js`)
- `rayon(o, d, portee)` -> `{ t, x, y, z, nx, ny, nz, matiere, quoi: 'monument', cle }` ou `null`
- `sol(x, z, y, marche = 0,55)` -> surface où l'on tient debout sous `y` : `{ y, nx, ny, nz, matiere, cle }` ou `null` (terrasses, marches, toits, parvis)
- `murs(x, z, r, y)` -> `[[x0, z0, x1, z1]…]`, murs coupés à la hauteur `y`
- `rebords(x, z, r)` -> `[{ x0, y0, z0, x1, y1, z1, nx, nz, h, cle }…]`, bords où s'accrocher (`nx, nz` vers le vide, `h` hauteur du mur dessous)
- mesure du 23 décembre : 43 000 triangles pour 21 monuments, 20 000 rayons en 0,37 s

### Matières (`matieres.js`, même ordre que `soupe.py`)
pierre, tuile, ardoise, toit de métal, verre, or, bronze, fer, bois, eau, végétal, lumière, pierre de taille (joints dessinés), vitrail, enduit, moellon, mur-rideau. La nuit : projecteurs au sol (teintes propres à chaque monument), une fenêtre = un tirage, bureaux allumés un à un, vitraux éclairés de l'intérieur ; une pièce peut avoir son propre éclairage (`N` dans la Soupe : flèches, enseignes).

## `public/ville/monuments/`
- `monuments.json` : monuments fabriqués. `emprises.json` : `[{ cle, nom, genre: 'batiment'|'objet'|'pont'|'site', ids_batiments, y0, hauteur, centre, collision, polygone, trous, autres }]`.
- **`emprises.json` ne contient que des monuments fabriqués** : `ids_batiments` = immeubles ordinaires à ne plus dessiner ni fabriquer. La liste complète, prévue, est dans `tools/monuments/emprises_tout.json`.
- `site` : ruines à ciel ouvert (théâtres romains) ; le sol du jeu passe dessous.

## Ponts
La chaussée et les trottoirs appartiennent à l'équipe rues (`pontAt`). Chaque pont est coupé en tranches de 5 m et ajusté pour que sa dalle suive `pontAt(x, z) − 0,06 m` ; le pied des piles ne bouge pas. Fournis ici : arches, piles, corniches, parapets, garde-corps, lampes, mâts, câbles.

## Fabrication (`tools/monuments/`)
| Fichier | Rôle |
|---|---|
| `liste.py`, `remplace.py` | clés, noms, maquettes, immeubles ordinaires remplacés |
| `extrait_ordinaires.py` | sort des fichiers d'arrondissement les seuls immeubles utiles (`raw/pkl/ord/`) |
| `emprises.py` | contours de tous les monuments prévus |
| `maquette.py`, `soupe.py` | lecture des maquettes, triangulation, images ouvertes puis refermées (`PLAFOND`, `REDUIT` pour les aperçus) |
| `plans.py`, `formes.py`, `statues.py`, `outils.py` | façades redressées et sculptées, moulures, colonnes, statues, vitraux, portes, remplages |
| `monument.py` | classe `Monument` : annexes, photos corrigées, marches, socles, occlusion |
| `details.py`, `centre2.py`, `centre3.py`, `theatres.py`, `sites.py`, `ville3.py` | une fonction par monument, sinon `auto` (la vraie photo, menuiseries redessinées sur l'ancien) ; `sites.py` : ruines tirées du laser |
| `depuis_ordinaire.py` | prend un immeuble ordinaire comme monument quand la maquette remarquable n'existe pas (Saint-Polycarpe, Saint-Just, loge du Change, serres du parc) ; `ORDINAIRES` dans `liste.py` |
| `redresse.py`, `exactitude.py`, `ortho.py` | corrections au laser 2023, mesure des écarts, photo aérienne 2023 pour placer un objet |
| `kit.py`, `ferme.sh`, `ferme.mjs`, `recolte.py` | fabrication sur la ferme (ci-dessous) |
| `fabrique.py` | un monument -> `<cle>.glb` + étape (`raw/eq_monuments/etapes/`) + aperçu `/tmp/v/ap_<cle>.jpg` |
| `rangement.py` | `loin.pk`, secteurs, `monuments.json`, `emprises.json` ; sans danger à tout moment |
| `perrons.py` | marches à découvert de chaque monument -> `perrons.json`, pour RUES |
| `un.sh` / `lot.sh` | quelques prioritaires dans la file normale / longue série en place de fond |

```bash
tools/monuments/un.sh fourviere saint_jean            # fabrique et range, un par un, chacun à son tour dans la file commune
tools/verrou.sh flock /tmp/mon_equipe env LYON_VERROU=1 node tools/photo.mjs lab/monuments.js fourviere,nuit_fourviere
```
Un nouveau monument : une ligne dans `liste.py`, `remplace.py` puis `extrait_ordinaires.py`, `emprises.py`, `un.sh <cle>` ; une fonction du même nom dans `ville3.py` pour le soigner. Mémoire : un monument à la fois, 300 à 600 Mo.

## Fabriquer sur la ferme (tout Lyon en dix minutes, rien sur la machine commune)
1. `python3 tools/monuments/kit.py` (la ville) ou `kit.py --centre` : maquettes, photos et relevés utiles, données ouvertes seulement, vers la branche `kit/monuments` ou `kit/monuments-centre`. À refaire quand `liste.py` gagne un monument.
2. `nohup setsid tools/monuments/ferme.sh <nom> <clé,clé> <clé> … > /tmp/v/f.log 2>&1 &` : un groupe = une machine, un processus par monument ; au retour, `recolte.py` contrôle chaque modèle et le met en place, puis `rangement.py`.
3. Machine éteinte entre-temps : `tools/ferme/reprend.sh mon-<nom>-<heure> <dossier>`, puis `python3 tools/monuments/recolte.py <dossier>`.
4. Regarder les aperçus `<dossier>/ap/*.jpg`, puis le vrai jeu par `tools/ferme/images.sh`.

## Redessiner une façade (méthode)
`centre3.facade_nette(m, f, panneaux)` : un panneau par ouverture, profondeurs comptées depuis le plan de la façade ; `pilastre`, `piedestal`, `corniche`, `garde_balustres`, `marches` par-dessus. Hauteurs lues sur la photo (elle est plaquée au plan du toit : ce qui est en retrait y paraît 0,7 à 1,6 m trop haut), sol, palier et marches lus au laser. Verrières : `ville3.verriere` carrelle chaque pan de vitrages nets.
