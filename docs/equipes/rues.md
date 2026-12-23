# Équipe rues : sol, réseau, mobilier, arbres

Depuis le 23 décembre, tout vient du **plan topographique officiel** (10 cm), des couches de la Métropole, d'OpenStreetMap et de la **photo aérienne 2023** (5 cm), secteur par secteur (512 m). L'ancienne chaîne (maquette 2018) ne sert plus que tant que le nouveau centre n'est pas complet : la bascule est automatique (`src/sol/bascule.js` ; pour essayer, `?rues=1` ancien, `?rues=2` nouveau).

## Ce que voit le jeu
| Module | Rôle | Interface de `creer(ctx)` |
|---|---|---|
| `src/sol/index.js` | chaussées, trottoirs, places, quais, escaliers, murs, marquages, eau, fond lointain | `{ maj(dt, camera), pret(x, z), force(pos), ambiance, saison(k), etat(), racine, version, dispose, matiereA(x, z), murets(x, z, r) }` |
| `src/mobilier/index.js` | réverbères, feux, bancs, potelets, abris, panneaux, plaques de rue… | `{ feux: { liste, regle(id, 'vert'\|'orange'\|'rouge'\|'pieton'), etat(id) }, obstacles(x, z, r), rayon(o, d, portee), renverse(o, dx, dz, v), maj, pret, force, ambiance, dispose }` |
| `src/vegetation/index.js` | arbres, haies | `{ obstacles(x, z, r), saison(k), maj, pret, force, ambiance, etat(), dispose }` |

- **Obstacles** : `{ x, z, r, y (pied), h (hauteur), nom, leger, cle, matiere?, renverse }`. `leger` = se renverse sous un choc (`renverse`) ; `h` sert aux tirs, à la grimpe et au couvert ; `cle` est stable d'une session à l'autre. Un arbre a `matiere: 'bois'`.
- `sol.matiereA(x, z)` -> `asphalte, pave, dalle, gore, herbe, terre, beton, bois, pierre, eau` ou `null` (secteur pas chargé).
- `sol.murets(x, z, r)` -> `[[x0, z0, x1, z1, altitude du dessus, épaisseur, 'muret' | 'garde-corps'], …]` : murets, parapets de quai, garde-corps, clôtures (segment au milieu du mur).
- `mobilier.rayon(o, d, portee)` -> `{ t, x, y, z, nx, ny, nz, objet }` ou `null`.
- Une borne d'incendie renversée émet `jet_eau { x, y, z }` sur le bus.
- Rien n'est chargé d'un bloc : chaque module suit la caméra, charge par `ctx.flux`, et libère tout derrière lui.

## Fichiers publiés (`public/ville/sol/`, une couche par secteur ; sommaire dans `ville/index.json`)
| Couche | Fichier | Contenu |
|---|---|---|
| `sol/t` | `t_I_J.pk` | sol : 16 tuiles de 128 m, deux niveaux |
| `sol/m` | `m_I_J.pk` | mobilier, feux, panneaux, plaques de rue |
| `sol/v` | `v_I_J.pk` | arbres et haies |
| `sol/p` | `p_I_J.pk` | réseau à pied, vraies places de stationnement, arrêts ; lecture par `src/sol/pietons.js` (`chargePietons(I, J, { base, flux, index })`, `reunit([…])`), même forme que `reseau.json` |
| `sol/vl` | `vl_A_B.pk` | silhouettes des arbres, blocs de 2 048 m |
| `sol/loin` | `loin.pk`, `loin_A_B.pk` | fond : relief simplifié et photo, toute la ville (6 m) puis blocs de 2 048 m (2 m) |
| | `eaux.json` | contours de la Saône, du Rhône et du lac |

**`t_I_J.pk`** : `meta` = `{ v: 2, mats (noms), pal (teintes sRGB), eau, t: { i_j: [fiche0, fiche1] } }` ; `teinte` (webp 512², écart de couleur par rapport à la moyenne de la surface, 1 m, 128 = aucun, ±1 diaphragme), `creux` (là où l'eau de pluie reste), `feuilles` (densité de feuilles mortes) ; `matiere` (u8 512², une matière par mètre : numéro dans `mats`, 16 eau, 17 marches, 255 rien) ; `murets` (u16 ×6 : x0, z0, x1, z1 en cm depuis le coin, dessus en cm au-dessus de `meta.murets[1]`, épaisseur en cm | genre << 14) ; `i_j_n` = géométrie. Lecture : `src/sol/decode_v2.js`, en quatre blocs :
1. nappe : positions u16 ×3, puis normale x, z, clarté, direction de pose (π/240), matière, teinte ;
2. éléments dressés (bordures, murs, quais, garde-corps) par matière ;
3. marquages `peinture` ; 4. décalques (plaques, avaloirs, fissures).

**`m_I_J.pk`** : `meta` = `{ types, n, feux: [[id, x, z, cap]], panneaux: [[code, x, z, cap, h, l]], plaques: [[nom, x, z, cap, dy]], compte }`, `inst` u16 ×4 : x, z (cm depuis le coin nord-ouest), cap (65536 = un tour), `type | variante << 8 | pont << 15`. `compte[type][source] = [relevés, posés]`.

**`v_I_J.pk`** : `meta` = `{ familles, n, haies: [[h, l, [x, z, …]]], compte }`, `inst` u8 ×10 : x u16, z u16 (cm), famille, hauteur (0,2 m), rayon (0,1 m), cap, variante, base de couronne (0,1 m).

**`vl_A_B.pk`** : `xz` u16 ×2 (1/32 m depuis le coin), `div` u8 ×3 (famille, hauteur 0,2 m, rayon 0,1 m).

`public/ville/reseau.json` (centre, inchangé) : `nodes`, `e`, `names`, `signals` (conventions de `legacy/src/city.json`, décimètres, y vers le nord), `feux`, `pietons`, `stationnements`, `arrets`.

## Conventions pour les autres équipes
- **Ponts** : chaussée, trottoirs et marquages sont posés à `monde.pontAt(x, z)`. Les dalles des modèles de ponts restent à `pontAt - 0.06` ou plus bas.
- **Trottoirs** : hauteur de bordure **mesurée** (médiane 8 cm), 2 cm sur les bateaux ; `monde.hAt` en tient compte (couches `t` et `k` du relief, que LASER recopie depuis `raw/eq_rues/tk/I_J.npz`).
- Sous les immeubles, le sol est percé : pas de sol dans les boutiques.
- **Sites des autres équipes** : `tools/sol/lieux.py`, `exclus()` lit `public/ville/monuments/emprises.json` (genre `site`) et n'y pose ni arbre, ni mur, ni mobilier.
- Changement d'altitude dans `r_I_J.pk` : le sol du secteur est refait tout seul (empreinte du relief dans `raw/eq_rues/etat.json`).

## Refaire les données (`tools/sol/`)
```bash
python3 tools/sol/pcrs.py 1 2 … 9 ; python3 tools/sol/sources.py osm bati pcrs couches     # une fois : sources rangées par secteur
tools/sol/chaine.sh "photo plan peinture tk tuiles mobilier arbres index" 2_3             # un secteur
nohup setsid tools/sol/atelier.sh court & ; nohup setsid tools/sol/atelier.sh fond &      # mes deux files (raw/eq_rues/liste_court, liste_fond)
echo "" > /home/claude/raw/eq_rues/VILLE                                                   # toute la ville, en fond, avec reprise (ville_entiere.py)
python3 tools/sol/matieres.py ; python3 tools/sol/arbres2.py tout ; python3 tools/sol/modeles.py ; python3 tools/sol/panneaux.py ; python3 tools/sol/litiere.py
python3 tools/sol/loin.py eaux ville blocs ; python3 tools/sol/arbres_secteur.py --loin
```
| Étape | Ce qu'elle fait |
|---|---|
| `plan.py` | polygones exacts : bordures, marches une à une, murs, îlots, places ; revêtement officiel, couleur lue sur la photo |
| `peinture.py` | lignes, passages, flèches, lettres relevés sur la photo à 5 cm (véhicules et ombres écartés) |
| `trottoir_secteur.py` | couches `t` et `k` du relief |
| `tuiles.py` | maillage, marques, plaques et avaloirs à leur place, cartes de teinte, de creux et de feuilles |
| `mobilier_secteur.py`, `arbres_secteur.py` | objets et arbres, chacun avec sa source |
| `lieux.py` | ce qui est repris à la main sur la photo (parvis de Bellecour, grands mâts…) |

Pièges : le service de cartes refuse une échelle multiple exacte de 5 cm (d'où 2 552 pixels pour 128 m) ; altitude 0 du plan = inconnue ; toujours `grid_size=.01` dans les unions.
