# Intérieurs : les lieux où l'on entre (équipe BOUTIQUES ET INTÉRIEURS)

Code : `src/interieurs/`. Données : `public/assets/interieurs/`. Fabrication : `tools/interieurs/`. La liste ci-dessous est la référence des équipes HISTOIRE, ACTIVITÉS, JEU, VIE : **les clés et les noms de points ne changeront plus**. Les coordonnées de porte peuvent bouger d'un ou deux mètres : toujours passer par la clé.
Noms et enseignes inventés, vérifiés absents d'OpenStreetMap à Lyon ; locaux vacants ou sans nom dans les données. Les traboules et les stations gardent leur vrai nom de lieu public.

## Ce qu'on appelle
```js
const I = jeu.systemes.get('interieurs');           // aussi jeu.interieurs dès le montage
I.lieux                                             // [{ cle, nom, genre, adresse, arr, x, z, cap, etage, desc, points: ['caisse', …], pret, sorties? }]
I.lieu(cle);  I.genre('superette')                  // un lieu ; tous ceux d'un genre
I.courant                                           // clé du lieu où se trouve le joueur, ou null
await I.entre(cle, { par: 'porte', fondu: true })   // le joueur y est ; par = nom d'un point ('lit_joueur', 'cellule', 'sortie_secours', 'porte_b'…)
await I.sort({ par: 'porte' })                      // le remet dehors, devant la porte ou derrière la sortie de secours
await I.prepare(cle)                                // charge à l'avance (sinon fait tout seul à 60 m)
I.point(cle, 'coffre')                              // -> { x, y, z, cap } dans le repère du monde, ou null ; cap = vers où l'on regarde quand on s'en sert
I.ancre(cle, nom)                                   // autre nom de I.point
I.points(cle)                                       // tous : { caisse: {…}, … }
I.pres('caisse', 1.5)                               // le joueur est-il à moins de 1,5 m de ce point du lieu courant ?
I.service('superette', 'caisse', (lieu) => ({ texte: 'Acheter', action: () => … }))   // invite E posée à ce point dans tous les lieux du genre (ou d'une clé) ; rend { retire }
I.gens(cle)                                         // { employe, clients: [], gardes: [] } : acteurs présents (vides si les acteurs manquent)
I.peuple(cle, { employe: true, clients: 2, gardes: 0, camp: 'civil' })   // ou false : une mission amène les siens
I.ferme(cle, 'Fermé pour inventaire');  I.ouvre(cle)      // porte verrouillée ou non (heures d'ouverture par défaut selon le genre)
I.lumiere(cle, false);  I.alarme(cle, true)         // courant coupé (éclairage de secours) ; sirène et gyrophare
I.objet(cle, 'porte_coffre')                        // Object3D animé (porte de coffre, grille, rideau, tableau, collier…) ou null
await I.anime(cle, 'porte_coffre', 'ouvre' | 'ferme' | 'arrache' | 'casse')
I.ecran('lanterne')                                 // toile de projection (maillage « ecran », 16/9, 5 m de large), une fois le lieu préparé : material.map = votre image, material.color à blanc
await I.anime('carriere', 'facade_1', 'tombe')      // facade_1 à facade_6 : la façade bascule d'un bloc (2,5 s), casse en deux contre celle d'en face ; rendu au moment du choc ; évènement `chute { interieur, nom, x, y, z }`
I.verrouille('galerie', 'porte_fer', 'Il manque une clé')   // porte intérieure tenue fermée ; I.verrouille(cle, nom, null) la libère. Sans cela, le joueur ouvre lui-même (E) toute porte `porte_…`
```
- Événements : `entre { interieur: cle, genre, par }`, `quitte { interieur: cle, genre, par }`, `alarme { interieur, active }`.
- Verbe de mission `yield* m.interieur(cle)` : guide jusqu'à la porte, puis attend que le joueur soit dedans.
- Portes intérieures qui bougent dans les pièces simples : `galerie` : `porte_fer` ; `chambre` : `porte_a`, `porte_b`, `porte_c`, `porte_d` ; `banque` : `porte_coffre`. Une baie qui donne sur le vide a toujours une porte dessinée.
- `lanterne` a une vraie porte de service en ville, mais aucune invite (`cache`, pour ne rien dévoiler) : la mission y fait entrer par `I.entre('lanterne')`.
- `chambre` n'a pas de porte en ville (`cache`) : on n'y entre que par `I.entre('chambre', { par: 'entree_a' | 'entree_b' | 'escalier' })`.
- Un lieu pas encore fabriqué a une pièce simple aux bonnes dimensions, avec **tous ses points** : on peut écrire et essayer une mission tout de suite (`pret: false`).
- Autres clés acceptées (demandées par HISTOIRE) : `canut_zef` = `planque`, `bouchon` = `bouchon_mado`, `surete` = `commissariat`, `armurerie` = `quincaillerie`, `superette` = `superette_pentes`. Il manque un point ou un lieu : une ligne dans `demandes.md`, on l'ajoute le jour même.
- `porte` (le seuil) et `dedans` (1,5 m après le seuil) existent partout ; `derriere` est le point de rue où mène `sortie_secours`.
- Sols, murs, collisions et tirs : dans un lieu, `jeu.W.salle` = `{ cle, dans(x, z, y), h(x, z, y), murs, rayon(o, d, portee), plafond }` ; `W.h`, `W.rayon` et la collision du marcheur la consultent d'abord.
- Les lieux de rez-de-chaussée sont à leur vraie place, derrière leur vitrine, sans fondu : on pousse la porte. Étages, sous-sols et grands lieux : fondu d'une demi-seconde. x et z restent ceux de la ville (carte, police, bruit), seule la hauteur peut changer.

## Règles d'emploi
- Bijouteries, supérettes, banque, casino, musée, armureries, entrepôts, bars : attaquables. `hopital` : jamais. Traboules : poursuites et rendez-vous, mais ce sont de vraies cours habitées, pas de fusillade scénarisée dans la Longue Traboule.
- Les employés et clients par défaut réagissent (mains en l'air, fuite, alarme) par les règles de VIE et JEU.

## Les lieux
Ordre de fabrication : planque, supérette, armurerie, vêtements, garage, bouchon, banque, traboules et cours, puis le reste.
<!-- lieux -->
**Appartement** (genre `planque`). Points : `lit`, `garde_robe`, `salle_de_bain`, `cuisine`, `table`, `canape`, `bureau`, `radio`, `fenetre`, `coffre`, `metier`, `cachette`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `planque` | La planque | 1 rue Bodin, 1er (4e étage) | 288, -1807 | Chez Zef : petit appartement de canut au dernier étage, place Bellevue. 4 m sous plafond, poutres, deux grandes fenêtres à l'est par-dessus les toits et le Rhône, un vieux métier à tisser démonté dans un coin. Le point de départ. |

**Appartement** (genre `appartement`). Points : `lit`, `garde_robe`, `salle_de_bain`, `cuisine`, `table`, `canape`, `bureau`, `tele`, `fenetre`, `balcon`, `coffre`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `appart_haussmann` | Le Haussmannien du quai | 35 quai Saint-Antoine, 2e (3e étage) | -35, -428 | Parquet en point de Hongrie, moulures, cheminée de marbre, balcon sur la Saône, face au Vieux Lyon et à Fourvière. |
| `loft` | Le loft des Ateliers Smith | 38 rue Smith, 2e (1er étage) | -675, 1581 | Ancien atelier de la Confluence : brique, poteaux de fonte, verrière, voiture garée dans la pièce. |
| `dernier_etage` | Le dernier étage | 100 cours Lafayette, 3e (16e et dernier étage) | 1388, -605 | Seizième et dernier étage aux portes de la Part-Dieu : baies vitrées sur les tours, terrasse, cuisine noire. |

**Atelier de canut** (genre `canut`). Points : `metier`, `banc_metier`, `bobines`, `fauteuil`, `lit`, `cuisine`, `table`, `fenetre`, `poele`, `cachette`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `canut_zelie` | Chez Zélie | 5 rue Lebrun, 4e (3e étage) | 311, -1940 | L'atelier de la dernière canuse, sur le plateau : métier Jacquard qui bat encore, soupente, bobines, un fauteuil près du poêle. |

**Hôtel particulier** (genre `hotel_particulier`). Points : `couloir`, `piano`, `canape`, `fauteuil_1`, `fauteuil_2`, `cheminee`, `bibliotheque`, `fenetre`, `office`, `bureau`, `coffre`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `hotel_aubepin` | L'hôtel Aubépin | 4 place d'Ainay, 2e (1er étage) | -410, 449 | Salon bourgeois d'Ainay au premier étage : piano, boiseries, soieries murales, couloir, office, bureau. |

**Atelier** (genre `atelier`). Points : `piano_1`, `piano_2`, `piano_3`, `etabli`, `outils`, `tabouret`, `bureau`, `lit`, `fenetre`, `telephone`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `atelier_fine` | L'atelier de Fine | 7 rue Saint-Georges, 5e | -510, -118 | Atelier d'accordeuse dans le Vieux Lyon : pianos ouverts, cordes, marteaux de feutre, un lit derrière un paravent. |

**Théâtre** (genre `theatre`). Points : `guichet`, `rang_1`, `rang_2`, `rang_3`, `scene`, `castelet`, `coulisses`, `regie`, `loge`, `cintres`, `trappe`, `sortie_secours`, `couvert_1`, `couvert_2`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `ficelle` | Le Théâtre de la Ficelle | 3 rue de l'Angile, 5e | -310, -852 | Petit théâtre de marionnettes sous une voûte : quarante sièges rouges, castelet, coulisses pleines de têtes. |

**Bureau** (genre `bureau`). Points : `attente_1`, `attente_2`, `attente_3`, `secretaire`, `bureau`, `chaise_1`, `chaise_2`, `chaise_3`, `dossiers`, `coffre`, `fenetre`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `notaire` | Étude Grandclément | 3 rue des Remparts-d'Ainay, 2e (1er étage) | -306, 451 | Étude de notaire : salle d'attente, grand bureau, trois chaises, murs de dossiers. |

**Supérette** (genre `superette`). Points : `comptoir`, `caisse`, `employe`, `rayon_1`, `rayon_2`, `rayon_3`, `frigo`, `client_1`, `client_2`, `camera`, `reserve`, `sortie_secours`, `couvert_1`, `couvert_2`, `couvert_3`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `superette_pentes` | Épi'Nuit | 18 rue Romarin, 1er | 138, -1151 | Ouverte toute la nuit au bas des Pentes, deux allées étroites, néon qui grésille. |
| `superette_saint_georges` | Alimentation Saint-Georges | 20 rue Saint-Georges, 5e | -522, -75 | Minuscule boutique du Vieux Lyon, voûte basse, une seule allée. |
| `superette_raspail` | Bazar de Nuit | 8 place Raspail, 7e | 657, 275 | Grand angle sur la place, à deux pas du Rhône et de la Guillotière. |
| `superette_plateau` | Le Panier du Plateau | 25 Grande Rue de la Croix-Rousse, 4e | -42, -2186 | Commerce de quartier du plateau, bien tenu, marché en bout de rue. |
| `superette_monplaisir` | Chez Nadine | 62 avenue des Frères-Lumière, 8e | 2601, 1325 | Dépôt de pain, journaux, vins ; la patronne connaît tout Monplaisir. |
| `superette_vaise` | Vite Vu | 31 Grande Rue de Vaise, 9e | -1938, -1788 | Supérette refaite à neuf, caméras partout, près des quais de Saône. |

**Armurerie** (genre `armurerie`). Points : `comptoir`, `caisse`, `employe`, `ratelier`, `vitrine_1`, `vitrine_2`, `munitions`, `gilets`, `atelier`, `coffre`, `sortie_secours`, `couvert_1`, `couvert_2`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `armurerie_beraud` | Armurerie Béraud | 32 rue du Plat, 2e | -303, 132 | Maison de chasse en boiseries sombres, entre Bellecour et Ainay ; stand de tir au sous-sol. En plus : `escalier`, `stand`, `cible_1`, `cible_2`, `cible_3`. |
| `quincaillerie` | Quincaillerie Grenaille | 9 rue du Griffon, 1er | 300, -1230 | Chez la Mère Grenaille : mille tiroirs de bois, échelles sur rail ; derrière, les armes ; en dessous, le stand de tir. En plus : `tiroirs`, `echelle`, `escalier`, `stand`, `cible_1`, `cible_2`, `cible_3`. |
| `armurerie_paul_bert` | Chasse & Rivière | 45 rue Paul-Bert, 3e | 1215, 99 | Pêche, chasse, couteaux ; l'arrière-boutique vend le reste. |
| `armurerie_vaise` | Au Sanglier Vert | 13 rue Marietton, 9e | -2018, -1871 | Grande surface de tir et de plein air, murs de contreplaqué, stand au fond. |

**Vêtements** (genre `vetements`). Points : `comptoir`, `caisse`, `employe`, `portant_1`, `portant_2`, `portant_3`, `chaussures`, `accessoires`, `miroir`, `cabine`, `reserve`, `client_1`, `client_2`, `sortie_secours`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `fripes` | Fripe Canut | 19 rue René-Leynaud, 1er | 67, -1336 | Friperie des Pentes, passage Thiaffait : vestes de travail, soies d'occasion, prix doux. |
| `bitume` | BITUME | 52 rue de la République, 2e | 225, -191 | Vêtements de rue et baskets, béton et néons, sur l'artère la plus passante. |
| `valcourt` | Maison Valcourt | 15 rue Émile-Zola, 2e | 43, -98 | Tailleur de luxe : costumes, soieries, salon d'essayage en velours. Très cher. |
| `crampon` | Crampon | 231 avenue Jean-Jaurès, 7e | 314, 2655 | Sport et plein air à Gerland : tenues de course, sacs, casques, parachutes. |

**Coiffeur** (genre `coiffeur`). Points : `fauteuil_1`, `fauteuil_2`, `miroir`, `bac`, `employe`, `attente_1`, `attente_2`, `caisse`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `barbier` | Coupe-Gorge | 28 rue Tupin, 2e | 197, -572 | Barbier à l'ancienne : fauteuils chromés, carrelage noir et blanc, rasoir droit. |
| `salon_raymonde` | Salon Raymonde | 44 rue Denfert-Rochereau, 4e | -500, -2076 | Coiffeuse du plateau depuis quarante ans : casques à bigoudis et confidences. |
| `meche_courte` | Mèche Courte | 134 avenue du Maréchal-de-Saxe, 3e | 1115, 169 | Salon jeune de la rive gauche, couleurs vives, musique trop forte. |

**Tatoueur** (genre `tatoueur`). Points : `table`, `employe`, `catalogue`, `miroir`, `attente_1`, `caisse`, `arriere`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `tatoueur_soie` | Aiguille & Soie | 9 rue des Capucins, 1er | 48, -1266 | Tatoueuse installée dans un ancien magasin de soie ; motifs de tissage. |
| `tatoueur_encre` | L'Encre Noire | 20 rue de Marseille, 7e | 715, 500 | Studio de la Guillotière : lettrages, vieille école, sans rendez-vous. |

**Garage** (genre `garage`). Points : `rideau`, `place_1`, `place_2`, `pont`, `cabine_peinture`, `etabli`, `employe`, `bureau`, `coffre`, `sortie_secours`, `couvert_1`, `couvert_2`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `garage_marguerite` | Garage Marguerite | 38 rue de Crimée, 1er | -139, -1737 | Mécanique générale du plateau dans une halle de 1900 : deux voitures, un pont, une cabine de peinture. |
| `garage_jangot` | Perrin & Filles | 1bis rue Jangot, 7e | 773, 608 | Carrosserie de la Guillotière ; on ne pose pas de questions sur les plaques. |
| `garage_barrier` | Le Box 40 | 40 rue Barrier, 6e | 1548, -798 | Préparation moteur et style, derrière la Part-Dieu : néons, sol peint, banc de puissance. |
| `garage_planque` | Le box des Tables-Claudiennes | 17 rue des Tables-Claudiennes, 1er | -160, -1473 | Un box dans une rangée de garages des Pentes, à deux cents mètres de la planque : place pour deux voitures, établi, vélo. |
| `garage_vaise` | Casse Laporte | 23 rue Laporte, 9e | -2235, -2175 | Rangée de garages de Vaise où finissent les voitures volées. |

**Bouchon** (genre `bouchon`). Points : `comptoir`, `caisse`, `employe`, `table_1`, `table_2`, `table_3`, `table_4`, `table_5`, `table_patron`, `cuisine`, `cave`, `client_1`, `client_2`, `client_3`, `sortie_secours`, `couvert_1`, `couvert_2`, `couvert_3`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `bouchon_mado` | Chez Mado | 21 rue René-Leynaud, 1er | 75, -1338 | Le bouchon de la famille, au pied du passage Thiaffait : huit tables, long comptoir de zinc, un cadre au-dessus, cuisine ouverte, chambre froide, cave. En plus : `table_6`, `table_7`, `table_8`, `cadre`, `chambre_froide`, `telephone`. |
| `bouchon_zelie` | Le Tablier de Zélie | 15 rue Saint-Jean, 5e | -324, -619 | Bouchon du Vieux Lyon : nappes à carreaux, cuivres, salle voûtée au fond. |
| `bouchon_fernande` | Chez Fernande | 18 rue du Palais-Grillet, 2e | 234, -525 | Cantine des gens de l'ombre, Presqu'île ; la table du fond est toujours réservée. |
| `bouchon_pot_fele` | Le Pot Fêlé | 21 rue Dumont, 4e | -152, -2083 | Bouchon du plateau, long zinc, boules de pétanque derrière le bar. |

**Bar** (genre `bar`). Points : `comptoir`, `caisse`, `employe`, `tabouret_1`, `tabouret_2`, `tabouret_3`, `table_1`, `table_2`, `flechettes`, `bras_de_fer`, `jukebox`, `arriere_salle`, `bureau`, `client_1`, `client_2`, `client_3`, `sortie_secours`, `couvert_1`, `couvert_2`, `couvert_3`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `bar_navettes` | Les Trois Navettes | 1 rue Imbert-Colomès, 1er | -60, -1505 | Le bar du quartier de la planque, à quatre-vingts mètres : fléchettes, habitués, arrière-salle. |
| `bar_pied_marin` | Le Pied Marin | 6 quai Arloing, 9e | -1812, -1696 | Bar des mariniers sur le quai de Saône, ouvert très tôt. |
| `bar_franc_jeu` | Le Franc-Jeu | 12 rue Béchevelin, 7e | 817, 494 | Bar de la Guillotière : bras de fer, paris, télévision allumée. |
| `bar_velours` | Le Velours | 16 rue des Quatre-Chapeaux, 2e | 185, -452 | Bar caché de la Presqu'île : banquettes rouges, lumière basse, bureau à l'étage. |

**Bijouterie** (genre `bijouterie`). Points : `comptoir`, `caisse`, `employe`, `vitrine_1`, `vitrine_2`, `vitrine_3`, `vitrine_4`, `vitrine_5`, `vitrine_6`, `atelier`, `coffre`, `alarme`, `garde_1`, `client_1`, `sortie_secours`, `couvert_1`, `couvert_2`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `bijouterie_valmorel` | Joaillerie Valmorel | 20 rue Gasparin, 2e | 83, -83 | À deux pas de la place Bellecour : six vitrines, atelier et coffre derrière. |
| `bijouterie_aurelien` | Maison Aurélien | 30 cours Vitton, 6e | 1604, -1331 | Bijoutier discret des Brotteaux, un vigile à la porte. |

**Banque** (genre `banque`). Points : `sas`, `file`, `guichet_1`, `guichet_2`, `guichet_3`, `employe_1`, `employe_2`, `employe_3`, `bureau_directeur`, `escalier`, `securite`, `tableau_electrique`, `grille`, `salle_des_coffres`, `porte_coffre`, `casier_1`, `casier_2`, `casier_3`, `mur_mitoyen`, `garde_1`, `garde_2`, `garde_3`, `client_1`, `client_2`, `client_3`, `client_4`, `client_5`, `couvert_1`, `couvert_2`, `couvert_3`, `couvert_4`, `couvert_5`, `couvert_6`, `couvert_7`, `couvert_8`, `sortie_secours`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `banque` | Banque Aubépin | 8 rue de la Bourse, 2e | 350, -833 | Au fond d'une cour de la rue de la Bourse, grand hall de 1890, verrière, guichets de noyer ; salle des coffres au sous-sol, mitoyenne d'une cave. |

**Casino** (genre `casino`). Points : `accueil`, `vestiaire`, `caisse_jetons`, `roulette`, `cartes_1`, `cartes_2`, `machine_1`, `machine_2`, `machine_3`, `machine_4`, `machine_5`, `machine_6`, `bar`, `table_1`, `table_2`, `scene`, `salon_prive`, `bureau_directeur`, `securite`, `salle_du_coffre`, `tableau_electrique`, `garde_1`, `garde_2`, `garde_3`, `client_1`, `client_2`, `client_3`, `client_4`, `couvert_1`, `couvert_2`, `couvert_3`, `couvert_4`, `couvert_5`, `couvert_6`, `sortie_secours`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `casino` | Casino Belle-Rive | 2 quai du Général-Sarrail, 6e | 704, -1072 | Face au Rhône : salle de jeu à colonnes, salon privé, coffre au sous-sol. Jetons de jeu seulement. |

**Musée** (genre `musee`). Points : `accueil`, `escalier`, `salle_1`, `salle_2`, `salle_3`, `tableau_vedette`, `vitrine_joyau`, `laser`, `securite`, `tableau_electrique`, `reserve`, `verriere`, `garde_1`, `garde_2`, `garde_3`, `client_1`, `client_2`, `client_3`, `couvert_1`, `couvert_2`, `couvert_3`, `couvert_4`, `couvert_5`, `sortie_secours`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `musee` | Fondation Malivert | 38 rue Sala, 2e | -42, 314 | Collection privée près d'Ainay : soieries, peintures, un collier exposé sous verrière. |

**Hôpital** (genre `hopital`). Points : `accueil`, `attente_1`, `attente_2`, `couloir`, `lit_joueur`, `chambre_1`, `chambre_2`, `pharmacie`, `bureau`, `vestiaire`, `sortie_secours`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `hopital` | Hôpital Saint-Côme | 23 rue Childebert, 2e | 363, -283 | Urgences et quelques chambres, à côté de l'ancien Hôtel-Dieu. On s'y réveille. Jamais la cible d'une mission violente. |

**Commissariat** (genre `commissariat`). Points : `accueil`, `attente`, `bureau_1`, `bureau_2`, `bureau_commissaire`, `interrogatoire`, `cellule`, `lit_cellule`, `vestiaire`, `salle_des_preuves`, `ratelier`, `securite`, `sortie_secours`, `couvert_1`, `couvert_2`, `couvert_3`, `couvert_4`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `commissariat` | Commissariat de la rue Jarente | 17 rue Jarente, 2e | -261, 415 | Accueil, bureaux, cellule au fond, salle des preuves. En plus : `miroir`, `chaise_suspect`, `chaise_policier`. |

**Entrepôt** (genre `entrepot`). Points : `rideau`, `quai`, `bureau`, `mezzanine`, `caisse_1`, `caisse_2`, `caisse_3`, `caisse_4`, `tableau_electrique`, `vehicule_1`, `vehicule_2`, `garde_1`, `garde_2`, `garde_3`, `garde_4`, `couvert_1`, `couvert_2`, `couvert_3`, `couvert_4`, `couvert_5`, `couvert_6`, `couvert_7`, `couvert_8`, `sortie_secours`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `entrepot_bechevelin` | Imprimerie Chavassieux | 45 rue Béchevelin, 7e | 744, 642 | Ancienne imprimerie de la Guillotière sous une charpente métallique : rotatives à l'arrêt, bureau vitré en mezzanine. |
| `entrepot_confluence` | Halle Seguin | 28 rue Smith, 2e | -526, 1348 | Halle de fret de la Confluence, promise à la démolition. |
| `entrepot_port` | Frigos du port | 7 rue de Dole, 7e | 528, 3683 | Entrepôt frigorifique du port Édouard-Herriot : conteneurs, chambres froides, chariots. |
| `entrepot_vaise` | Soieries Mirandon | 3 rue de la Grange, 9e | -2184, -1434 | Ancien tissage de Vaise : sheds, métiers mécaniques sous bâche, rouleaux de soie. |

**Traboule** (genre `traboule`). Points : `porte_a`, `porte_b`, `couloir_a`, `couloir_b`, `cour`, `escalier`, `galerie_1`, `galerie_2`, `boites_aux_lettres`, `cachette`, `couvert_1`, `couvert_2`, `couvert_3`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `traboule_longue` | La Longue Traboule | 54 rue Saint-Jean, 5e ; sorties : rue du Bœuf (-444, -488) | -365, -462 | De la rue Saint-Jean à la rue du Bœuf : quatre cours, voûtes, puits. |
| `traboule_saint_antoine` | Traboule du quai Saint-Antoine | 58 rue Mercière, 2e ; sorties : quai Saint-Antoine (-10, -528) | 46, -526 | De la rue Mercière au quai de Saône : couloir voûté, cour étroite, escalier à vis. |
| `traboule_gouverneur` | Traboule du Gouverneur | 10 quai Romain-Rolland, 5e ; sorties : place du Gouvernement (-297, -660) | -260, -662 | Du quai à la place du Gouvernement : arcades sur trois étages. |
| `cour_voraces` | Cour des Voraces | 9 place Colbert, 1er ; sorties : montée Saint-Sébastien (219, -1570), rue Imbert-Colomès (156, -1533) | 162, -1595 | Le grand escalier à volées droites des Pentes, six étages à ciel ouvert, trois sorties : place Colbert, montée Saint-Sébastien, rue Imbert-Colomès. |
| `traboule_thiaffait` | Passage Thiaffait | 30 rue Burdeau, 1er ; sorties : rue René-Leynaud (58, -1330) | 27, -1403 | Double escalier et ateliers, de la rue Burdeau à la rue René-Leynaud. |
| `traboule_tolozan` | Passage Tolozan | 23 rue Longue, 1er ; sorties : rue du Plâtre (126, -921) | 131, -850 | De la rue Longue à la rue du Plâtre : trois couloirs, deux cours, l'arrière des cuisines. |

**Cave** (genre `cave`). Points : `escalier`, `tonneau_1`, `tonneau_2`, `etabli`, `table`, `coffre`, `passage`, `couvert_1`, `couvert_2`, `couvert_3`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `cave` | La cave des Arêtes | 17 rue Juiverie, 5e (sous-sol) | -380, -805 | Cave voûtée du Vieux Lyon ; derrière un mur, le départ d'une galerie oubliée. |

**Galerie souterraine** (genre `souterrain`). Points : `entree`, `grille_1`, `grille_2`, `champi`, `table_1`, `table_2`, `porte_fer`, `vanne`, `echelle`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `galerie` | La galerie des Pentes | 28 rue Burdeau, 1er (sous-sol) ; sorties : place des Terreaux (110, -1085) | -4, -1388 | Sous les Pentes, de la cave de la rue Burdeau à la place des Terreaux : soixante mètres de voûte de pierre, deux grilles au plafond, une salle à champignons, une porte de fer, une échelle. |

**Décor** (genre `decor`). Points : `entree`, `fond`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `carriere` | La carrière | place de l’Homme de la Roche, quai Pierre-Scize, 5e (sous-sol) | -879, -972 | Dans le rocher de l'Homme de la Roche, derrière une porte de tôle verte : une salle taillée dans la pierre, et au milieu une rue entière qui n'existe pas, vingt-trois façades debout tenues par des étais. Points de ce lieu : `entree`, `table`, `chaise_1`, `chaise_2`, `chaise_3`, `fourneau`, `porte_cochere`, `plaque`, `etai_1`, `etai_2`, `etai_3`, `etai_4`, `couvert_1`, `couvert_2`, `couvert_3`, `couvert_4`, `couvert_5`, `couvert_6`, `passerelle`, `fond`. |

**Galerie souterraine** (genre `souterrain`). Points : `entree`, `grille_1`, `grille_2`, `champi`, `table_1`, `table_2`, `porte_fer`, `vanne`, `echelle`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `chambre` | La chambre du milieu | sous la Presqu’île, 2e (sous terre) | 62, -588 | Une cave ronde sous la Presqu'île, balayée, habitée ; deux portes opposées, deux couloirs de vingt-cinq mètres. Points de ce lieu : `entree_a`, `entree_b`, `lit`, `rechaud`, `radio`, `projecteur`, `etagere`, `pateres`, `pantoufles`, `table`, `porte_a`, `porte_b`, `couloir_a`, `couloir_b`, `porte_c`, `porte_d`, `escalier`. |

**Coulisses** (genre `spectacle`). Points : `coulisses_1`, `coulisses_2`, `coulisses_3`, `coulisses_4`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `opera` | L’Opéra, entrée des artistes | rue Joseph-Serlin, 1er | 312, -1096 | Les coulisses, le plateau et sa cage de vingt-six mètres, la passerelle des cintres, la salle, la loge 5 et son vestiaire. Points de ce lieu : `entree_artistes`, `coulisses_1`, `coulisses_2`, `coulisses_3`, `coulisses_4`, `monte_charge`, `foyer`, `cour`, `passerelle_1`, `passerelle_2`, `passerelle_3`, `loge_5`, `vestiaire`, `cloison`, `saluts`. |

**Cinéma** (genre `cinema`). Points : `porte_service`, `entree`, `caisse`, `couloir`, `cabine`, `projecteur`, `escalier_cabine`, `ecran`, `plateau`, `allee`, `fauteuil_elle`, `rang_1`, `rang_8`, `sortie_secours`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `lanterne` | La Lanterne | 5 impasse des Platanes, 8e | 3176, 1404 | Petit cinéma de quartier fermé depuis 2007. Porte de service, couloir de quinze mètres, cinq marches, hall (caisse, banquettes), double porte au fond de la salle : huit rangs de huit fauteuils rouges en pente douce, allée centrale, scène, écran perlé de cinq mètres, rideau ; cabine de projection vitrée au-dessus du hall (projecteur 35 mm, boîtes de films). `fauteuil_elle` : quatrième rang, au bord de l'allée, assise baissée. |

**Station de métro** (genre `metro`). Points : `entree_1`, `entree_2`, `portillons`, `guichet`, `distributeur`, `escalier`, `quai_a`, `quai_b`, `banc_a`, `banc_b`, `tunnel_a`, `tunnel_b`, `local_technique`, `couvert_1`, `couvert_2`, `couvert_3`, `couvert_4`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `metro_bellecour` | Bellecour | Station Bellecour (sous-sol) | -14, 84 | Correspondance sous la place : salle des billets, deux quais, tunnel. |
| `metro_vieux_lyon` | Vieux Lyon | Station Vieux Lyon (sous-sol) | -450, -232 | Station profonde sous la colline, au pied de la cathédrale. |
| `metro_croix_rousse` | Croix-Rousse | Station Croix-Rousse (sous-sol) | -43, -1852 | Station du plateau, ligne à crémaillère, quai en pente. |

**Salle de sport** (genre `sport`). Points : `accueil`, `employe`, `banc_1`, `banc_2`, `barre`, `sac_de_frappe`, `ring_a`, `ring_b`, `ring`, `tapis_1`, `tapis_2`, `corde`, `vestiaire`, `sortie_secours`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `salle_sport` | La Fonte | 31 rue Ferrandière, 2e | 338, -501 | Salle de musculation et de boxe sous les arcades du quartier Grolée ; ring au fond. |

**Discothèque** (genre `discotheque`). Points : `passerelle`, `vestiaire`, `bar`, `piste`, `dj`, `carre_prive`, `bureau`, `cale`, `toilettes`, `pont_arriere`, `garde_1`, `garde_2`, `client_1`, `client_2`, `client_3`, `couvert_1`, `couvert_2`, `couvert_3`, `sortie_secours`.

| Clé | Nom | Adresse | Porte (x, z) | Pour l’écrire |
|---|---|---|---|---|
| `discotheque` | La Vorgine | bas-port du quai Victor-Augagneur, 3e | 632, -150 | Péniche de 38 m amarrée au bas-port de la rive gauche du Rhône : bar et carré sur le pont, piste dans la cale. |
<!-- fin lieux -->

## Pièces simples : ce qu'il faut savoir pour les retoucher
- **Plans** : `src/interieurs/plans.js` (une fonction par genre, ou par lieu : `carriere`, `chambre`, `opera`, `cinema`) : pièces, baies, blocs, lampes, points, cadrages. Grands décors libres : `src/interieurs/decors.js` (`plan.decor`).
- **Meubles** : `src/interieurs/meubles.js`. Un bloc du plan (boîte + matière + nom) est remplacé par un vrai meuble du même encombrement (`dessine`) : chaises, tables servies, lits, canapés, armoires, comptoirs, cuisines, métier Jacquard, billard, pianos, machines, fauteuils de cinéma… `pare` ajoute cadres, tapis, plantes et suspensions, jamais rien qui gêne la marche. Meubles demandés par leur nom : `ministre` (bureau, +y côté visiteurs), `poste` (ordinateur), `classeurs`, `bibliotheque`, `cheminee`, `grand_tapis`, `tenture`, `comptoir`, `piano`, `metier`, `jukebox`, `coffre`, `etabli`, `tonneau`, `casier_vin`, `pont_1` et `pont_2`, `pneus`, `servante`, `fut`, `compresseur` ; dans les traboules `puits`, `bac`, `limon`, `banc`, lanternes (`applique` dans `P.lampes`), et tout le décor de cour par `P.cour` (voûtes, arcades, croisées) ou `P.voraces` ; au métro `portillon`, `barriere`, `cabine` ; au sport `tapis_course`, `halteres`, `banc_muscu`, `sac_frappe`, `ring` ; à l'armurerie `ratelier`, `vitrine_1` ; à la banque `porte_coffre` ; au spectacle `rangee`, `siege` (assise baissée), `rideau`, `lambrequin`, `castelet`, `marionnettes`, `grand_projecteur`, `films`, `applique`. Nouveau meuble : une fonction qui reçoit l'outil `A` (`b` boîte, `c` coussin, `p` barre, `d` disque, `t` forme tournée, `nappe` surface) et une ligne dans `dessine`.
- **Formes** : `src/interieurs/formes.js` (calcul pur, sans three), exécuté dans `src/interieurs/ouvrier.js` ; `M` = matière et teinte de chaque nom ; la teinte écrite est la teinte moyenne vue (elle est divisée par la moyenne de la photo de matière). Dessin et lumière de secours : `src/interieurs/secours.js`.
- **Contrôle** : `node tools/interieurs/verifie.mjs [clés]` (points posés, atteignables), `node tools/interieurs/essai.mjs [clés]` (entrer et sortir partout, jeu sans image), `node tools/interieurs/voir.mjs carriere 0,1,2` (aperçu en 10 s sans navigateur ; les murs communs à deux pièces y paraissent mouchetés, pas dans le jeu), vrai moteur : `node tools/photo.mjs lab/interieurs.js bouchon_mado.0,lanterne.0`.
- **Après toute retouche d'un plan ou d'un meuble** : `tools/verrou.sh node tools/interieurs/lumieres.mjs --manque` refait la lumière rangée (`public/assets/interieurs/lum/<cle>.pk`, 5 à 90 ko : ombres douces et trois rebonds sur les vrais triangles). Sur la ferme : `--part 1/5 --vers <dossier>`. Une empreinte des formes l'accompagne : si on l'oublie, rien ne casse, la pièce calcule une lumière plus pauvre en ouvrant la porte.

## Vrais intérieurs (fabriqués avec Blender)
- Scènes : `tools/interieurs/planque.py`, `bouchon.py`, `superette.py`, `atelier_fine.py`, `quincaillerie.py`, avec `cuisson.py` (lumière du jour, des lampes et du soleil calculée à part, trois cartes) et `paquet_lieu.py`. Lecture dans le jeu : `src/interieurs/reel.js`. 75 s par lieu sur la ferme, 1,5 Mo par lieu, plus 0,1 Mo par matière partagée (`mat/`).
- Ferme : `tools/ferme/images.sh interieurs shots/interieurs_ferme '[{"outil":"tools/interieurs/ferme.mjs","args":["superette+bouchon"],"garde":"shots/interieurs_ferme"}]'`, puis `python3 tools/interieurs/recolte.py shots/interieurs_ferme` (paquets, matières, sommaire `reels.json`).
- Passages trop étroits, points dans un meuble : `tools/interieurs/retouches.py` (une fonction par lieu), appliqué par `recolte.py` sans recalculer l'image ; `verifie.mjs` dit s'il en faut. Même fichier : `POSES` (hauteur du plancher au-dessus du seuil : la planque est posée juste au-dessus du vrai toit, 30,2 m : au niveau de la rue le terrain la traversait, à l'étage les murs de l'aile réelle, trop étroite) et `MAILLES` (objets à ôter ou à relever dans la maille déjà calculée : les tasses couchées du modèle de table).
- La ferme n'a pas nos tables (`raw/`) : `tools/interieurs/kit/` les remplace (`index_acg.json` matières, `objets.json` modèles, `sources.json` adresses, `f/` petits fichiers). Nouvelle matière ou nouveau modèle dans une scène : refaire le kit (`python3 tools/interieurs/kit.py`).
- **Un lieu ne remplace sa pièce simple que s'il est dans `reels.json`.** Pour essayer sans rien changer au jeu : `reels_essai.json` et `?reels=essai` (`node tools/photo.mjs lab/interieurs.js planque.0 --p reels=essai`). En cas d'erreur de lecture, le jeu revient tout seul à la pièce simple.
- **Images en octets** (`?octets=0` reprend l'ancien envoi, repris aussi tout seul en cas d'échec) : `octets.js` et `ouvrier_images.js` préparent matières, lumières et panoramas hors du fil du jeu ; la carte ne reçoit que des octets, trois mégaoctets au plus par image du jeu (Safari s'arrête 40 à 220 ms à chaque image donnée telle quelle ; il y en a jusqu'à 37 par pièce).
- **Locaux** : un lieu inventé ne va que dans un local vérifié vide (`public/ville/devantures/vides.json`, sans `enseigne`) ; sa porte exacte s'écrit dans `EXACTS` (`tools/interieurs/lieux.py`), ramenée de 1,2 m vers le mur.
