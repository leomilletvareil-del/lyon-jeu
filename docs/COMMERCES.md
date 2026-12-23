# Vrais commerces et vraies devantures : cahier des charges de l'équipe DEVANTURES

Lire d'abord `REPRISE.md`, `EXACTITUDE.md`, `IMMEUBLES.md` (format `rd.lots`), `CONTRAT2.md`. Dossiers à vous : `tools/devantures/`, `public/ville/devantures/`, `docs/equipes/devantures.md`, `docs/journal/devantures.md`, données de travail `/home/claude/raw/eq_devantures/`. Le rendu 3D des vitrines reste à BOUTIQUES (`src/boutiques/`) ; la lecture des façades (`rd.lots`, `rd.y`) reste à FAÇADES-PHOTO. Vous leur fournissez la vérité.

## Partie 1 : le registre des commerces (faisable tout de suite)
Sources déjà sur le disque :
- `/home/claude/raw/osm/lyon_entier.geojsonseq` (OpenStreetMap, 21 décembre 2026) : environ 13 000 commerces, restaurants, services ; souvent `ref:FR:SIRET`, `opening_hours`, `check_date`, `level`, `indoor`, `addr:*`, `website`, `brand`.
- `/home/claude/raw/officiel/commerces/sirene_[1-9].json` (registre officiel de la Métropole, EPSG:3946, mis à jour jusqu'à septembre 2026) : 153 581 établissements actifs à Lyon, dont 24 701 de commerce ou de service de rue ; `denomination`, `enseigne`, `adresse`, `activitenaf`, `employeur`, `datecreation`, `datemaj`. Un SIRET d'OpenStreetMap absent de ce registre = établissement sans doute fermé.
- `apidae.json` (lieux touristiques officiels : restaurants, hôtels, boutiques), `tcl.json` (dépositaires TCL), `marches.json` (marchés, avec jours) dans le même dossier. `bati` et `bdnb` pour les adresses (voir `docs/DONNEES.md`).

À produire, pour **tout Lyon** :
1. `registre.json` : un commerce par local réel de rez-de-chaussée : nom affiché sur l'enseigne, métier (clés d'OpenStreetMap), adresse, façade et position `u` le long de la façade, largeur probable, étage ou galerie s'il n'est pas sur rue, horaires (`opening_hours`), terrasse, source, date de la preuve, **confiance** (sûr / probable / à vérifier), état (ouvert, vide, en travaux).
2. Règles de tri : même local revendiqué par deux commerces -> le plus récent (date de contrôle OpenStreetMap, création au registre, photo de rue la plus récente) ; commerces en étage, en cour, dans une galerie (Printemps, passage de l'Argue, Part-Dieu, Confluence, Westfield, halles) marqués et sortis de la rue ; pas de nom de personne physique affiché (les entrepreneurs sans enseigne du registre ne sont pas des boutiques).
3. Ordre des commerces le long de chaque façade : la position d'un point d'OpenStreetMap est souvent à 2 à 10 m près ; l'ordre et les numéros de rue sont plus sûrs que la distance. Aligner la suite des commerces sur la suite des locaux vus dans la façade (programmation dynamique) plutôt qu'au plus proche.
4. Audit chiffré, par secteur : posés, absents, en double, sans nom, vides ; liste des absents avec la raison. Au départ, sur 6 secteurs : 1 830 commerces nommés, 1 673 posés à moins de 25 m, 15 plus loin, 142 absents, 548 locaux sans nom sur 2 467.
5. Livraison à FAÇADES-PHOTO (affectation des `rd.lots`), BOUTIQUES (métier, horaires : rideau baissé quand c'est fermé, lumière de vitrine), JEU (`src/jeu/donnees/commerces.mjs`), HISTOIRE (locaux réellement vides où installer des lieux inventés).

## Partie 2 : les photos de rue (dès que Léo a autorisé les deux adresses ; le CHEF vous le dira, ne testez pas)
**Panoramax, instance de l'IGN**, Licence Ouverte 2.0 (`etalab-2.0`) :
- `https://panoramax.ign.fr/api/search?bbox=lon0,lat0,lon1,lat1&limit=…` (STAC ; suivre les liens `next`) ou les tuiles vectorielles de couverture. Champs utiles : `id`, `geometry`, `properties.datetime`, `view:azimuth`, `geovisio:producer`, `license`, `exif` (altitude), `pers:interior_orientation`.
- Images : `https://panoramax-storage-public-fast.s3.gra.perf.cloud.ovh.net/derivates/34/7b/e5/3d/da75-4232-a7e3-a41866c23b1d/tiles/{col}_{ligne}.jpg` (l'identifiant `347be53d-da75-…` coupé en 2/2/2/2 puis le reste) : 16 colonnes sur 8 lignes de 512 px. On ne télécharge que les tuiles utiles, jamais l'image entière (`main-pictures/…jpg`, environ 10 Mo).
- Producteurs vus à Lyon : **Grand Lyon** (relevé Immergis, novembre 2022 et avril 2023, 8192 × 4096), `ecartip` (2025 et 2026, 5760 × 2880, y compris rues piétonnes), IGN 2025. Le plus récent dit **quel** commerce est là ; le plus net (souvent 2023) sert de texture si l'enseigne n'a pas changé. Ne prendre que `etalab-2.0`.
- Politesse : 4 téléchargements à la fois au plus, reprise après coupure, cache sur disque borné (6 Go libres au minimum sur la machine), jamais deux fois la même tuile.

**Redresser** : pour chaque façade de rue, choisir 3 à 8 panoramas à moins de 15 m, face au local (angle < 45°). La pose annoncée est à 2 m et 1° près : redresser une première fois sur le plan connu de la façade, puis **recaler par homographie** contre la photo officielle de 2018 du même mur (étages 1 à 3, contours des fenêtres : gradients, corrélation de phase puis ECC du grossier au fin). Quand deux ou trois façades sont recalées, en déduire la vraie pose du panorama et l'appliquer aux façades sans bonne photo. Mesurer l'erreur (cible < 5 cm) et rejeter le reste.
**Nettoyer** : les voitures et passants changent de place d'un panorama à l'autre : médiane robuste des prises recalées, choix de la prise la plus nette là où elles sont d'accord. Aucune personne, aucun visage, aucune plaque.
**Mesurer** par local : limites exactes, bandeau d'enseigne (haut, bas), couleur et matière du coffrage, position de la porte et des glaces, soubassement, store ou banne (couleur, texte), enseigne drapeau, grille ou rideau, vitrophanie, terrasse, nombre de marches.
**Texturer** : 
- bandeau d'enseigne et poteaux pris dans la photo, à 100 px par mètre environ, en atlas WebP par secteur (budget : 1,5 Mo par secteur dense, images lointaines comprises) ;
- la vitre, la porte, la profondeur, l'intérieur et la nuit restent en vraie 3D par BOUTIQUES, aux positions mesurées ;
- la photo entière du rez-de-chaussée (bandeau, pierre, soubassement) quand elle est propre.
Lire l'enseigne sur la photo (planches de contrôle de 40 devantures avec le nom du registre dessous, à regarder soi-même) : corriger le registre quand la photo est plus récente.

## Partie 3 : au-delà des commerces
Avec les mêmes photos : portes d'allée (couleur, forme, imposte), portes cochères, plaques de rue, numéros, soubassements en pierre, tags génériques, boîtes aux lettres, bornes, kiosques, stations de métro ; retour à RUES et FAÇADES-PHOTO pour les corrections. Les deux premiers étages des façades que la photo de 2018 voit mal (« partiel », « synthèse ») peuvent être refaits à partir de ces vues.

## Ordre de travail
Centre d'abord (secteurs I 0 à 4, J 0 à 5), en commençant par le chemin du joueur : Bellecour, rue de la République, rue Victor-Hugo, rue Mercière, rue Saint-Jean, Terreaux, Croix-Rousse. Puis tout Lyon, du plus commerçant au moins commerçant.
