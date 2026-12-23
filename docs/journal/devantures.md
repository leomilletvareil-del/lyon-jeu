# Journal de l'équipe DEVANTURES

## 23 décembre, 11 h (première équipe)
**Pour reprendre** : `python3 tools/devantures/sources.py` (47 s, lit OpenStreetMap, registre, Apidae, marchés -> `raw/eq_devantures/*.pkl`), puis `python3 tools/devantures/registre.py`.
**Fait**
- État de départ mis de côté : `raw/eq_devantures/avant/s_*.pk` (6 secteurs du centre) ; la mesure du chef est refaite (15 loin, 142 absents : mêmes chiffres).
- `sources.py` : 13 877 lieux d'OpenStreetMap à Lyon, dont 593 locaux relevés vides ; 72 terrasses dessinées ; 65 marchés. **L'extrait OpenStreetMap s'arrête au 29 juin 2026** ; le registre va jusqu'à octobre 2026 : c'est lui qui dit les changements de l'été.
- `horaires.py` : 7 735 horaires sur 13 877 lieux, 138 illisibles (« sur rendez-vous »).
- `registre.py` : 7 934 lieux retrouvés au registre (dont 2 016 par le nom, sans SIRET ou avec un SIRET ancien).
**Constats utiles**
- Un SIRET absent du registre ne veut PAS dire « fermé » : 15 % des commerces contrôlés sur place en 2026 ont un SIRET disparu (cession, réorganisation). Au-delà de deux ans sans contrôle, c'est 29 à 37 %.
- Part-Dieu, halles Paul-Bocuse et Confluence sont cartographiés pièce par pièce (1 595 pièces avec étage).

## 23 décembre, 11 h 30
**Partie 1 livrée pour les secteurs dont les façades sont faites** : `public/ville/devantures/d_I_J.pk` (format figé par BOUTIQUES), `commerces.json` (tout Lyon), `vides.json`.
- Carte **du jour** : `bash tools/devantures/overpass.sh` (4 requêtes, 3 Mo, base du 23 décembre 10 h 12 UTC). 505 noms ont changé depuis l'extrait de juin.
- Chaîne : `sources.py osm` -> `registre.py` -> `rattache.py` (façade et abscisse) -> `compose.py` (lots) -> `publie.py` (`--veille` : refait tout seul les secteurs quand FAÇADES-PHOTO en livre un).
- Mesure : `mesure.py --memoire --absents` (après), `mesure.py --avant /home/claude/raw/eq_devantures/avant` (avant).
**Découvertes**
- Le point « numéro de rue » de la Métropole est au MILIEU de la façade 3 fois sur 4 (1 656 façades mesurées), pas au droit de la porte : la porte d'allée tombait en plein milieu des boutiques. `compose.py` cherche sa vraie place (seuil relevé, entrée d'OpenStreetMap, porte vue, à défaut un bout de façade).
- Le point d'OpenStreetMap est posé 2,5 m derrière la vitrine (1,1 à 4,6 m neuf fois sur dix) : bon départage aux angles de rue.
- Mes déductions sur la carte de juin, jugées sur celle de décembre : enseigne changée d'après le registre, 9 justes sur 15 ; « fermé » deviné, 3 sur 22 (abandonné) ; sûrs 93 % ; probables 76 % ; à vérifier 65 % (parmi les lieux revus, donc plutôt ceux qui changent).
**Partie 2** : index des panoramas en cours (`panoramax.py index`), réseaux dans `raw/eq_devantures/outils/` (YOLOX-s, PP-OCR latin). Ensuite `pano.py` (géométrie), `recale.py`, `rues.py`.
