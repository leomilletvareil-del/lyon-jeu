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
- Des appareils sont montés penchés de 17°, et 174 séquences ont un azimut tourné d'un quart ou d'un demi-tour.
