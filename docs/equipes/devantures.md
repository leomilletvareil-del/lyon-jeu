# Équipe DEVANTURES : les vrais commerces de Lyon, à leur vraie place, avec leur vraie devanture

Règle (demande de Léo) : chaque commerce du jeu est celui qui se trouve à cet endroit en réalité, même nom, même devanture autant que possible. Ce qui n'est pas prouvé est marqué, jamais inventé.
Outils : `tools/devantures/` (Python). Données de travail : `/home/claude/raw/eq_devantures/`. Ce que lit le jeu : `public/ville/devantures/`.

## Ce que le jeu lit
| fichier | contenu |
|---|---|
| `d_I_J.pk` | lots définitifs des rez-de-chaussée du secteur (format figé : `docs/equipes/boutiques.md`, « Relevé des devantures »), mesures `dv` et pages d'enseignes `p0`, `p1`… quand la photo existe |
| `commerces.json` | tous les commerces ouverts de Lyon : `champs` donne l'ordre des colonnes (famille, nom, x, z, adresse, terrasse, métier, horaires, sûreté, lieu) |
| `vides.json` | locaux réellement vides : place, cap, largeur, ancien commerce, preuve |
| `kiosques.json` | kiosques et étals fixes : `nom, cat, ho, x, z, cap` (du grand côté), `l, p`, `contour` |
| `marches.json` | marchés de la Ville : `jours` (7 nombres, lundi d'abord), `genre`, `aires` (contours) |
| `galeries.json` | boutiques des galeries et des halles (Part-Dieu, Halles Paul-Bocuse, Confluence…) |

Clés d'un lot en plus de celles de BOUTIQUES : `id` (OpenStreetMap `n…`, SIRENE `S…`), `ang: 1` (seconde vitrine d'une boutique d'angle), `inc: 1` (vitrine relevée, commerce inconnu : **aucun texte**), `co: 1` (sur cour), `pl` (plaque professionnelle), `lu` (0 à 1 : nom lu sur l'enseigne), `autre` (texte lu qui ne correspond pas au registre). Par façade : `ph` (mois de la photo).

## D'où viennent les commerces
1. `overpass.sh` puis `sources.py` : OpenStreetMap du 23 décembre 2026, SIRENE, points d'intérêt, marchés, terrasses.
2. `registre.py` : une fiche par commerce (nom, métier, horaires, adresse, preuve, sûreté). Mesuré : un SIRET disparu ne veut pas dire fermé (faux 15 à 37 fois sur 100) ; un commerce contrôlé en 2026 reste.
3. `rattache.py` : façade et abscisse de chaque commerce, îlot par îlot, dans l'ordre du trottoir.
4. `compose.py`, `corrige_tuiles.py` : lots définitifs (portes d'allée comprises). `publie.py [I,J …] [--force] [--veille]` écrit les paquets.
5. `mesure.py` : contrôle contre la carte. `rues_vives.py` : kiosques, marchés, galeries.

## D'où viennent les devantures
Photos de rue Panoramax (Métropole de Lyon 2022-2023, contributeurs 2025-2026), **`etalab-2.0` seulement**. Aucune photo n'est livrée avec le jeu, sauf le bandeau de l'enseigne ; visages et plaques déjà floutés, passants et véhicules retirés.
1. `panoramax.py index` : positions de 670 441 panoramas (une fois).
2. `recale.py`, `poses.py` : première pose de chaque panorama (tangage réel de l'appareil, quart ou demi-tour d'azimut, vraies fenêtres, ciel).
3. `accorde.py` : tous les panoramas d'un quartier ensemble (mêmes détails d'un mur, relevé de la Métropole comme point fixe, glissement le long de la rue, vraies fenêtres). C'est lui qui donne la justesse : 5 cm entre prises, 4 cm aux fenêtres.
4. `robes.py` : rez-de-chaussée vu de face à 64 px/m, une prise par morceau, passants bouchés par les autres prises ; `lecteur.py` (YOLOX, PP-OCR), `enseignes.py` (vitrines, textes).
5. `habille.py` : lots recalés sur la photo, mesures `dv`, images d'enseignes. Appelé par `publie.py`.

Tout passe par `rues.py` (`tools/verrou.sh python3 tools/devantures/rues.py tout I,J`), ou par la ferme :
`tools/ferme/devantures.sh prepare centre` (kit), `envoie`, `recolte` ; 8 machines à la fois et 3 téléchargements par machine, pour ménager Panoramax.
Contrôles à l'œil : `habille.py planche I,J sortie.jpg "Rue …"` (photo, lots, mesures) ; `planche.py` (photo redressée / jeu).

## Pièges déjà rencontrés
- Le point « numéro de rue » est au milieu de la façade trois fois sur quatre : ce n'est pas la porte.
- Le point OpenStreetMap d'un commerce est posé 2,5 m derrière la vitrine.
- Un panorama recalé seul annonce 4 cm d'erreur et se trompe d'une fenêtre : ne jamais croire l'écart aux arêtes sans l'accord entre prises.
- Des appareils sont montés penchés de 17°. L'azimut d'une GoPro est celui de la marche (`poses.sens_de_marche`) : le chercher dans l'image se trompe une fois sur quatre, une rue se ressemble dans les deux sens.
- Une même vitrine vue à deux époques ne se mélange pas : l'enseigne a souvent changé.
- Un local « vide » de la carte peut porter une enseigne toute neuve : voir `enseigne` dans `vides.json`.

## La photo comme devanture (convenu avec BOUTIQUES, 23 décembre)
Dans `d_I_J.pk`, une façade photographiée porte **`photo: [ { p, x, y, l, h, u0, u1, y0, y1 } ]`** : morceaux de façade (en pixels, multiples de 8, dans la page `p`), couvrant `u0..u1` mètres le long du mur et `y0..y1` en altitude. Pages à part, chargées à la demande : `r_I_J_<p>.webp` (2048 px, transparence 0 = vitrage, couleur gardée dessous, 8 px de marge) et `b_I_J_<p>.webp` (512 px, sans trou). Les façades d'une même rue, deux côtés compris, sont rangées ensemble. Trous = `dv.glaces` et `dv.portes` (portes vitrées). **Un local absent de `photo` est un local dont la photo est douteuse** : le dessin de BOUTIQUES prend sa place.
Une vitrine nommée n'est livrée que si **le nom du registre est lu sur son enseigne** (un tirage de 24 l'a montré : les erreurs étaient toutes parmi les autres). Un local vide ou inconnu l'est si la photo date d'après 2025 et qu'une autre enseigne de la façade prouve le calage. `dv.pleines` : vantaux des portes d'allée. Refusé d'office : image floue, moins de 86 % du local vu, vitrages introuvables, façade mal calée sur ses fenêtres. Passants, voitures, tables : effacés ; sous les vitres il ne reste qu'une couleur moyenne (ni visage ni affiche).
`peau.py` (lumière, trous des passants, vitrages), `habille.py` (choix, morceaux, pages). Sur la ferme : `tools/ferme/devantures.sh pages <nom> <envoi des bandes>` puis `recolte_pages` ; rien n'est redemandé à Panoramax.

## Pour FAÇADES-PHOTO : les poses justes des panoramas (`accorde.py`)
Entrée : `poses/s_I_J.pkl` (`poses.poses(I, J)` : première pose de chaque panorama utile). Sortie : **`raw/eq_devantures/poses/a_I_J.pkl`** = `{ id Panoramax : { pose, acc, na, fen, nf, t, dens, seq, h } }`.
- `pose` = (x, y, z, cap, tangage, roulis), mètres et radians, repère du jeu ; `acc` = écart médian avec les autres prises (m), `na` = points communs, `fen` = écart aux vraies fenêtres (m), `t` = date (secondes), `dens` > 20 = relevé de la Métropole (8192 px), sinon GoPro (5760 px).
- À n'utiliser que si `robes.fiable(d)` (acc < 0,12 m et 40 points communs, ou relevé de la Métropole bien calé).
- Image : `pano.image_sd(id)` (2048 px, gardée en cache), tuiles pleine définition demandées seulement si besoin.
- Redresser un morceau de mur, à n'importe quelle hauteur :
```python
import sys; sys.path.insert(0, 'tools/devantures')
import pickle, pano; from facades import fiche, EQ; from robes import fiable
Q = pickle.load(open(EQ + 'poses/a_2_4.pkl', 'rb')); f = next(f for b in fiche(2, 4) for f in b['fa'] if b['id'] == '69382AP27')      # f : o, d, n, L, v0, v1, s
i, d = next((i, d) for i, d in Q.items() if fiable(d)); etages = pano.redresse_sd(pano.image_sd(i), f, d['pose'], 0, f['L'], max(f['s']) + 4, f['v1'], 40)      # u0, u1, y0, y1, px par mètre
```
- Quels panoramas voient une façade, du meilleur au moins bon, et passants masqués : `robes.vues(f, Q, poses.index())`, `robes.bandes(f, V, F, emps, y0, y1, ppm)`.
