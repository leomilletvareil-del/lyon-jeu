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

## 16 h 35 : première rue lue sur photo
- **Ce qui faisait échouer les poses** : seul, chaque panorama se trompait parfois d'un étage ou d'une fenêtre (erreur « tenue à part » de 4 cm, mais au mauvais endroit). Maintenant tous les panoramas d'un quartier sont **accordés ensemble** (`accorde.py`) : mêmes détails d'un mur vus par plusieurs prises, hauteur d'appareil constante, relevé de la Métropole (placé à 10-50 cm) comme point fixe, puis glissement d'ensemble le long de la rue jusqu'à ce que toutes les vraies fenêtres tombent juste. Rue Victor-Hugo nord, 50 panoramas : 5 cm d'écart entre prises, 4 cm aux fenêtres gardées à part.
- **Lecture** : 12 enseignes sur 13 lues et reliées au bon commerce du registre (Starbucks, Micromania, Bleuforêt, Vitton Clop, De Long en Large, Acuitis, Rieker, Cosy Coffee, O'CD, Willy Tea, Cash Converters, Sellerie Victor Hugo) ; la porte d'allée se cherche entre deux boutiques.
- Azimuts annoncés à l'envers (remarque du chef) : 174 séquences GoPro sur 1 000 environ ont un cap à un quart ou un demi-tour du sens de marche ; `poses.quart` essaie les quatre sur quelques images et garde celui qui met les fenêtres en place.
- `kiosques.json` (32), `marches.json` (65, vrais jours), `galeries.json` écrits (`rues_vives.py`).
- La machine me laisse 10 % d'un cœur : la ferme GitHub est écrite (`.github/workflows/devantures.yml`, `tools/ferme/devantures.sh`, `tools/devantures/ferme_kit.py`, `ferme_lot.py`).
- 16 h 44 (annulé à 16 h 50 : même secteur que le lot 0 du centre, et jamais plus de 8 machines à la fois) : premier envoi à la ferme** (accord du chef, 16 h 38) : `devantures/essai-164340`, secteur 2_3 (rue de la République), un lot. Résultats lot par lot sur `resultats/devantures-essai-164340-l0` ; récolte : `tools/ferme/devantures.sh recolte essai-164340`. Le centre (30 secteurs) suit.
- 16 h 49 : **le centre est parti à la ferme** : `devantures/centre-165154`, 27 secteurs (les trois autres n'ont pas encore de façades), 24 lots, 8 machines à la fois. La ferme continue même si notre serveur s'arrête. Chaque lot revient seul, dès qu'il a fini, sur `resultats/devantures-centre-165154-l<n>`. Pour tout récupérer, à n'importe quel moment et autant de fois qu'il faut : `tools/ferme/devantures.sh recolte centre-165154` (liste des lots : `raw/eq_devantures/ferme/envois/centre-165154.json`), 
- Reste à faire quand les lots reviennent : `habille.py` (mesures, enseignes), puis la photo entière du rez-de-chaussée comme devanture (décision du chef, 16 h 38) : lumière neutralisée, tables retirées, vitrages percés, atlas proche et lointain, format à fixer avec BOUTIQUES.
- 17 h 00 : `peau.py` (photo entière comme devanture) marche sur neuf façades : lumière retirée d'après le mur nu, vitrages percés montant par montant. **Défaut trouvé en regardant les bandes** : au nord de la rue Victor-Hugo tout le quartier est décalé de 3 m, soit une fenêtre (la façade 69382AP26/0 commence à u = 3,0 au lieu de 0). Les fenêtres seules ne suffisent pas à trancher : il faut aussi que chaque immeuble soit d'une seule teinte entre ses deux bords, et des arêtes à ses bords. À ajouter dans `accorde.glisse`, puis **renvoyer le centre** (`tools/ferme/devantures.sh envoie centre`, le kit est prêt) : les résultats de `centre-165154` peuvent avoir ce décalage par endroits.

## Reprise à 20 h 29
- `centre-165154` récolté en entier (24 lots) : environ 2 700 façades photographiées. Contrôle `controle.py` (enseigne lue contre carte) : écart médian de 1,1 à 2,5 m selon les secteurs (le point d'OpenStreetMap a lui-même 1 à 2 m d'erreur) ; quelques rues décalées d'une fenêtre (Pierre-Corneille, Charles-Dullin, Vaubecour, cours Franklin-Roosevelt…).
- **21 h 56 : TOUTE LA VILLE est partie à la ferme** : `devantures/ville-215318` (164 secteurs, 30 875 affectations de commerces, 80 lots, les plus commerçants d'abord, centre compris). Essai complet réussi avant (`essai-211443`, secteurs 4_5 et 1_4 : 6 et 14 minutes). `concurrency` garantit 8 machines au plus. Chaque lot fait tout : poses, accord, bandes, **pages prêtes à servir** (`h_I_J.json.gz`, `r_I_J_<p>.webp`, `b_I_J_<p>.webp`).
- **Récolte, à toute heure et autant de fois qu'il faut** : `tools/ferme/devantures.sh recolte ville-215318` range les lots revenus (bandes dans `raw/eq_devantures/robes`, poses, pages), puis `python3 tools/devantures/publie.py` écrit `d_I_J.pk` et les pages dans `public/ville/devantures/`. Contrôles : `controle.py I,J` (enseignes contre carte), `tirage.py sortie.jpg 24` (devantures tirées au hasard).
- Si un défaut de mise en forme se voit après coup : corriger `habille.py` ou `peau.py`, puis `tools/ferme/devantures.sh pages <nom> ville-215318` et `recolte_pages <nom-heure>` (dix minutes, rien n'est redemandé à Panoramax).
- Ce que la chaîne a appris ce soir : les séquences GoPro se calent sur le relevé de la Métropole par vote des détails communs (`accorde.vote`), jamais deux époques mêlées sur une vitrine, et une seconde passe corrige les rues dont toutes les enseignes tombent à côté de leur place (`robes.par_les_noms` : rues Mercière, de Brest, de la Charité, du Doyenné…).
- Envois abandonnés : `centre-203320`, `centre-203658` (défauts corrigés depuis).

## 24 décembre, 1 h 26 à 1 h 55
- **`ville-215318` récolté en entier** (80 lots) : 150 secteurs, 5 698 façades photographiées ; 238 façades remises en place par la seconde passe (enseignes contre carte). Les bandes (280 Mo) restent sur les branches `resultats/devantures-ville-215318-l<n>`, pas ici : disque.
- **Centre publié en vraie photo** (1 h 34), sur les façades version 11. Tirage de 24 devantures du centre : 22 bons commerces, 2 locaux sans nom (dont « Miette », une boulangerie que la carte dit vide), aucun visage, aucune plaque, aucun véhicule.
- Mesure : 5 944 commerces nommés dans les 30 secteurs du centre, 1 250 enseignes lues, 835 devantures livrées. Trop peu : l'œil lit beaucoup d'enseignes que le réseau rate (Suncoo, Le Roi Lyon, Plein Sud, Pimkie). D'où `enseignes.relire` : chaque enseigne attendue et non lue est relue sur la photo d'origine, à 150 px par mètre (4 sur 9 retrouvées à l'essai, aucune fausse après correction des initiales seules).
- **2 h 10, grosse erreur trouvée en regardant qui manquait** (Starbucks et Acuitis, rue Victor-Hugo : le trottoir d'en face était collé sur leur façade) : `poses.quart`, qui cherchait l'azimut dans l'image, **retournait 24 % des images GoPro** (6 304 sur 25 899) ; une rue se ressemble dans les deux sens. Remplacé par `poses.sens_de_marche` : l'avant de l'appareil est le sens de la marche (vrai sur 7 000 images calées), et une séquence qui annonce un quart ou un demi-tour de plus est redressée.
- 2 h 26 : **101 secteurs repartis à la ferme** (tous ceux qui avaient des images retournées, centre compris, façades version 11, enseignes relues en pleine définition) : `devantures/ville2-022326`, 65 lots, 8 machines. Récolte : `tools/ferme/devantures.sh recolte ville2-022326`, puis `python3 tools/devantures/publie.py --veille` (publie seul ce qui revient). `pages/ville-015003` a été annulé.
- Les 49 autres secteurs (périphérie, sans image retournée) gardent les pages de `ville-215318`. Pour leur donner aussi la relecture : `tools/ferme/devantures.sh pages reste ville-215318 I,J …`.

## 24 décembre, 6 h 28 à 6 h 50
- `ville2-022326` : 40 lots sur 65 récoltés et publiés, tout le centre sauf Fourvière et le 5e ouest. L'azimut corrigé change tout : secteur 2_4, 137 vitrines livrées contre 77, 166 noms lus contre 103 ; rue Victor-Hugo entièrement lue.
- Bilan (`bilan.py`) et contrôle à l'œil : `docs/EXACTITUDE.md`, `shots/devantures/controle_24_seconde_passe.jpg`.
- `vides.json` porte `enseigne` et `photo` quand un local dit vide a une enseigne récente (82 sur 568) : quatre lieux inventés du jeu sont concernés, signalés.
- **Reste** : 25 lots de périphérie ; refuser les façades d'angle où l'on voit la rue en enfilade (Le Liberté) ; troncs d'arbres absents du relevé (Borza) ; enseignes à lettres liées (Aubade) ; flèche des arcs ; Vieux Lyon piéton presque sans photo ; relire les 49 secteurs non refaits (`pages reste ville-215318 …`).
