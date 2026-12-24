"""Les lieux où l'on entre : nom inventé, genre, adresse réelle plausible (local vacant ou sans nom), porte recalée sur la façade.
   python3 tools/interieurs/lieux.py   -> public/assets/interieurs/lieux.json et le tableau de docs/equipes/interieurs.md
Sources préparées dans /home/claude/raw/eq_boutiques/lieux/ (extrait.py, cand.py, tours.py) : adresses de la Métropole, bâtiments, commerces OpenStreetMap."""
import json, math, os, pickle, re, sys, unicodedata
RAC = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); S = '/home/claude/raw/eq_boutiques/lieux/'
P = lambda t: t.split()
# points d'intérêt promis pour chaque genre ; « porte » et « dedans » existent partout
GENRES = {
    'planque': ('Appartement', P('lit garde_robe salle_de_bain cuisine table canape bureau radio fenetre coffre metier cachette')),
    'appartement': ('Appartement', P('lit garde_robe salle_de_bain cuisine table canape bureau tele fenetre balcon coffre')),
    'canut': ('Atelier de canut', P('metier banc_metier bobines fauteuil lit cuisine table fenetre poele cachette')),
    'hotel_particulier': ('Hôtel particulier', P('couloir piano canape fauteuil_1 fauteuil_2 cheminee bibliotheque fenetre office bureau coffre')),
    'atelier': ('Atelier', P('piano_1 piano_2 piano_3 etabli outils tabouret bureau lit fenetre telephone')),
    'theatre': ('Théâtre', P('guichet rang_1 rang_2 rang_3 scene castelet coulisses regie loge cintres trappe sortie_secours couvert_1 couvert_2')),
    'bureau': ('Bureau', P('attente_1 attente_2 attente_3 secretaire bureau chaise_1 chaise_2 chaise_3 dossiers coffre fenetre')),
    'superette': ('Supérette', P('comptoir caisse employe rayon_1 rayon_2 rayon_3 frigo client_1 client_2 camera reserve sortie_secours couvert_1 couvert_2 couvert_3')),
    'armurerie': ('Armurerie', P('comptoir caisse employe ratelier vitrine_1 vitrine_2 munitions gilets atelier coffre sortie_secours couvert_1 couvert_2')),
    'vetements': ('Vêtements', P('comptoir caisse employe portant_1 portant_2 portant_3 chaussures accessoires miroir cabine reserve client_1 client_2 sortie_secours')),
    'coiffeur': ('Coiffeur', P('fauteuil_1 fauteuil_2 miroir bac employe attente_1 attente_2 caisse')),
    'tatoueur': ('Tatoueur', P('table employe catalogue miroir attente_1 caisse arriere')),
    'garage': ('Garage', P('rideau place_1 place_2 pont cabine_peinture etabli employe bureau coffre sortie_secours couvert_1 couvert_2')),
    'bouchon': ('Bouchon', P('comptoir caisse employe table_1 table_2 table_3 table_4 table_5 table_patron cuisine cave client_1 client_2 client_3 sortie_secours couvert_1 couvert_2 couvert_3')),
    'bar': ('Bar', P('comptoir caisse employe tabouret_1 tabouret_2 tabouret_3 table_1 table_2 flechettes bras_de_fer jukebox arriere_salle bureau client_1 client_2 client_3 sortie_secours couvert_1 couvert_2 couvert_3')),
    'bijouterie': ('Bijouterie', P('comptoir caisse employe vitrine_1 vitrine_2 vitrine_3 vitrine_4 vitrine_5 vitrine_6 atelier coffre alarme garde_1 client_1 sortie_secours couvert_1 couvert_2')),
    'banque': ('Banque', P('sas file guichet_1 guichet_2 guichet_3 employe_1 employe_2 employe_3 bureau_directeur escalier securite tableau_electrique grille salle_des_coffres porte_coffre casier_1 casier_2 casier_3 mur_mitoyen garde_1 garde_2 garde_3 client_1 client_2 client_3 client_4 client_5 couvert_1 couvert_2 couvert_3 couvert_4 couvert_5 couvert_6 couvert_7 couvert_8 sortie_secours')),
    'casino': ('Casino', P('accueil vestiaire caisse_jetons roulette cartes_1 cartes_2 machine_1 machine_2 machine_3 machine_4 machine_5 machine_6 bar table_1 table_2 scene salon_prive bureau_directeur securite salle_du_coffre tableau_electrique garde_1 garde_2 garde_3 client_1 client_2 client_3 client_4 couvert_1 couvert_2 couvert_3 couvert_4 couvert_5 couvert_6 sortie_secours')),
    'musee': ('Musée', P('accueil escalier salle_1 salle_2 salle_3 tableau_vedette vitrine_joyau laser securite tableau_electrique reserve verriere garde_1 garde_2 garde_3 client_1 client_2 client_3 couvert_1 couvert_2 couvert_3 couvert_4 couvert_5 sortie_secours')),
    'hopital': ('Hôpital', P('accueil attente_1 attente_2 couloir lit_joueur chambre_1 chambre_2 pharmacie bureau vestiaire sortie_secours')),
    'commissariat': ('Commissariat', P('accueil attente bureau_1 bureau_2 bureau_commissaire interrogatoire cellule lit_cellule vestiaire salle_des_preuves ratelier securite sortie_secours couvert_1 couvert_2 couvert_3 couvert_4')),
    'entrepot': ('Entrepôt', P('rideau quai bureau mezzanine caisse_1 caisse_2 caisse_3 caisse_4 tableau_electrique vehicule_1 vehicule_2 garde_1 garde_2 garde_3 garde_4 couvert_1 couvert_2 couvert_3 couvert_4 couvert_5 couvert_6 couvert_7 couvert_8 sortie_secours')),
    'traboule': ('Traboule', P('porte_a porte_b couloir_a couloir_b cour escalier galerie_1 galerie_2 boites_aux_lettres cachette couvert_1 couvert_2 couvert_3')),
    'cinema': ('Cinéma', P('porte_service entree caisse couloir cabine projecteur escalier_cabine ecran plateau allee fauteuil_elle rang_1 rang_8 sortie_secours')),
    'cave': ('Cave', P('escalier tonneau_1 tonneau_2 etabli table coffre passage couvert_1 couvert_2 couvert_3')),
    'decor': ('Décor', P('entree fond')),
    'spectacle': ('Coulisses', P('coulisses_1 coulisses_2 coulisses_3 coulisses_4')),
    'souterrain': ('Galerie souterraine', P('entree grille_1 grille_2 champi table_1 table_2 porte_fer vanne echelle')),
    'metro': ('Station de métro', P('entree_1 entree_2 portillons guichet distributeur escalier quai_a quai_b banc_a banc_b tunnel_a tunnel_b local_technique couvert_1 couvert_2 couvert_3 couvert_4')),
    'sport': ('Salle de sport', P('accueil employe banc_1 banc_2 barre sac_de_frappe ring_a ring_b ring tapis_1 tapis_2 corde vestiaire sortie_secours')),
    'discotheque': ('Discothèque', P('passerelle vestiaire bar piste dj carre_prive bureau cale toilettes pont_arriere garde_1 garde_2 client_1 client_2 client_3 couvert_1 couvert_2 couvert_3 sortie_secours')),
}
# clé, genre, nom, numéro, voie, x, z (repère approché), étage, « tout de suite » (1 = première livraison), description pour les auteurs
L = [
 ('planque', 'planque', 'La planque', 1, 'Rue Bodin', 288.5, -1807.0, 4, 1, "Chez Zef : petit appartement de canut au dernier étage, place Bellevue. 4 m sous plafond, poutres, deux grandes fenêtres à l'est par-dessus les toits et le Rhône, un vieux métier à tisser démonté dans un coin. Le point de départ."),
 ('appart_haussmann', 'appartement', 'Le Haussmannien du quai', 35, 'Quai Saint Antoine', -31.0, -427.0, 3, 0, "Parquet en point de Hongrie, moulures, cheminée de marbre, balcon sur la Saône, face au Vieux Lyon et à Fourvière."),
 ('loft', 'appartement', "Le loft des Ateliers Smith", 38, 'Rue Smith', -671, 1574, 1, 0, "Ancien atelier de la Confluence : brique, poteaux de fonte, verrière, voiture garée dans la pièce."),
 ('dernier_etage', 'appartement', 'Le dernier étage', 100, 'Cours Lafayette', 1389.0, -605.0, 15, 0, "Seizième et dernier étage aux portes de la Part-Dieu : baies vitrées sur les tours, terrasse, cuisine noire."),
 ('canut_zelie', 'canut', 'Chez Zélie', 5, 'Rue Lebrun', 312.0, -1940.0, 3, 0, "L'atelier de la dernière canuse, sur le plateau : métier Jacquard qui bat encore, soupente, bobines, un fauteuil près du poêle."),
 ('hotel_aubepin', 'hotel_particulier', "L'hôtel Aubépin", 4, "Place d'Ainay", -410.0, 449.0, 1, 0, "Salon bourgeois d'Ainay au premier étage : piano, boiseries, soieries murales, couloir, office, bureau."),
 ('atelier_fine', 'atelier', "L'atelier de Fine", 7, 'Rue Saint Georges', -508.5, -117.3, 0, 0, "Atelier d'accordeuse dans le Vieux Lyon : pianos ouverts, cordes, marteaux de feutre, un lit derrière un paravent."),
 ('ficelle', 'theatre', 'Le Théâtre de la Ficelle', 3, "Rue de l'Angile", -304.5, -848.7, 0, 0, "Petit théâtre de marionnettes sous une voûte : quarante sièges rouges, castelet, coulisses pleines de têtes."),
 ('notaire', 'bureau', 'Étude Grandclément', 3, "Rue des Remparts d'Ainay", -306.0, 451.0, 1, 0, "Étude de notaire : salle d'attente, grand bureau, trois chaises, murs de dossiers."),
 ('superette_pentes', 'superette', "Épi'Nuit", 18, 'Rue Romarin', 135.0, -1151.3, 0, 1, "Ouverte toute la nuit au bas des Pentes, deux allées étroites, néon qui grésille."),
 ('superette_saint_georges', 'superette', 'Alimentation Saint-Georges', 20, 'Rue Saint Georges', -523.6, -75.4, 0, 0, "Minuscule boutique du Vieux Lyon, voûte basse, une seule allée."),
 ('superette_raspail', 'superette', 'Bazar de Nuit', 8, 'Place Raspail', 659.3, 275.9, 0, 0, "Grand angle sur la place, à deux pas du Rhône et de la Guillotière."),
 ('superette_plateau', 'superette', 'Le Panier du Plateau', 25, 'Grande Rue de la Croix-Rousse', -44.9, -2185.6, 0, 0, "Commerce de quartier du plateau, bien tenu, marché en bout de rue."),
 ('superette_monplaisir', 'superette', 'Chez Nadine', 62, 'Avenue des Frères Lumière', 2598.5, 1323.9, 0, 0, "Dépôt de pain, journaux, vins ; la patronne connaît tout Monplaisir."),
 ('superette_vaise', 'superette', 'Vite Vu', 31, 'Grande Rue de Vaise', -1937.6, -1789.2, 0, 0, "Supérette refaite à neuf, caméras partout, près des quais de Saône."),
 ('armurerie_beraud', 'armurerie', 'Armurerie Béraud', 32, 'Rue du Plat', -303.2, 131.6, 0, 1, "Maison de chasse en boiseries sombres, entre Bellecour et Ainay ; stand de tir au sous-sol."),
 ('quincaillerie', 'armurerie', 'Quincaillerie Grenaille', 9, 'Rue du Griffon', 300.9, -1230.6, 0, 1, "Chez la Mère Grenaille : mille tiroirs de bois, échelles sur rail ; derrière, les armes ; en dessous, le stand de tir."),
 ('armurerie_paul_bert', 'armurerie', 'Chasse & Rivière', 45, 'Rue Paul Bert', 1215.1, 98.8, 0, 0, "Pêche, chasse, couteaux ; l'arrière-boutique vend le reste."),
 ('armurerie_vaise', 'armurerie', 'Au Sanglier Vert', 13, 'Rue Marietton', -2018.4, -1869.3, 0, 0, "Grande surface de tir et de plein air, murs de contreplaqué, stand au fond."),
 ('fripes', 'vetements', 'Fripe Canut', 19, 'Rue René Leynaud', 66.3, -1338.3, 0, 0, "Friperie des Pentes, passage Thiaffait : vestes de travail, soies d'occasion, prix doux."),
 ('bitume', 'vetements', 'BITUME', 52, 'Rue de la République', 225.4, -191.3, 0, 0, "Vêtements de rue et baskets, béton et néons, sur l'artère la plus passante."),
 ('valcourt', 'vetements', 'Maison Valcourt', 15, 'Rue Emile Zola', 44.0, -97.9, 0, 0, "Tailleur de luxe : costumes, soieries, salon d'essayage en velours. Très cher."),
 ('crampon', 'vetements', 'Crampon', 231, 'Avenue Jean Jaurès', 316.0, 2655.7, 0, 0, "Sport et plein air à Gerland : tenues de course, sacs, casques, parachutes."),
 ('barbier', 'coiffeur', 'Coupe-Gorge', 28, 'Rue Tupin', 197.3, -569.9, 0, 0, "Barbier à l'ancienne : fauteuils chromés, carrelage noir et blanc, rasoir droit."),
 ('salon_raymonde', 'coiffeur', 'Salon Raymonde', 44, 'Rue Denfert-Rochereau', -498.5, -2074.3, 0, 0, "Coiffeuse du plateau depuis quarante ans : casques à bigoudis et confidences."),
 ('meche_courte', 'coiffeur', 'Mèche Courte', 134, 'Avenue Maréchal de Saxe', 1115.0, 168.6, 0, 0, "Salon jeune de la rive gauche, couleurs vives, musique trop forte."),
 ('tatoueur_soie', 'tatoueur', 'Aiguille & Soie', 9, 'Rue des Capucins', 48.0, -1267.2, 0, 0, "Tatoueuse installée dans un ancien magasin de soie ; motifs de tissage."),
 ('tatoueur_encre', 'tatoueur', "L'Encre Noire", 20, 'Rue de Marseille', 712.9, 499.5, 0, 0, "Studio de la Guillotière : lettrages, vieille école, sans rendez-vous."),
 ('garage_marguerite', 'garage', 'Garage Marguerite', 38, 'Rue de Crimée', -139.0, -1737.0, 0, 0, "Mécanique générale du plateau dans une halle de 1900 : deux voitures, un pont, une cabine de peinture."),
 ('garage_jangot', 'garage', 'Perrin & Filles', '1bis', 'Rue Jangot', 774.4, 605.5, 0, 0, "Carrosserie de la Guillotière ; on ne pose pas de questions sur les plaques."),
 ('garage_barrier', 'garage', 'Le Box 40', 40, 'Rue Barrier', 1548.0, -798.0, 0, 0, "Préparation moteur et style, derrière la Part-Dieu : néons, sol peint, banc de puissance."),
 ('garage_planque', 'garage', 'Le box des Tables-Claudiennes', 17, 'Rue des Tables Claudiennes', -160.0, -1463.5, 0, 0, "Un box dans une rangée de garages des Pentes, à deux cents mètres de la planque : place pour deux voitures, établi, vélo."),
 ('garage_vaise', 'garage', 'Casse Laporte', 23, 'Rue Laporte', -2240.0, -2183.0, 0, 0, "Rangée de garages de Vaise où finissent les voitures volées."),
 ('bouchon_mado', 'bouchon', 'Chez Mado', 21, 'Rue René Leynaud', 74.9, -1338.3, 0, 1, "Le bouchon de la famille, au pied du passage Thiaffait : huit tables, long comptoir de zinc, un cadre au-dessus, cuisine ouverte, chambre froide, cave."),
 ('bouchon_zelie', 'bouchon', 'Le Tablier de Zélie', 15, 'Rue Saint Jean', -322.0, -619.1, 0, 0, "Bouchon du Vieux Lyon : nappes à carreaux, cuivres, salle voûtée au fond."),
 ('bouchon_fernande', 'bouchon', 'Chez Fernande', 18, 'Rue Palais Grillet', 231.3, -525.0, 0, 0, "Cantine des gens de l'ombre, Presqu'île ; la table du fond est toujours réservée."),
 ('bouchon_pot_fele', 'bouchon', 'Le Pot Fêlé', 21, 'Rue Dumont', -152.3, -2081.1, 0, 0, "Bouchon du plateau, long zinc, boules de pétanque derrière le bar."),
 ('bar_navettes', 'bar', 'Les Trois Navettes', 1, 'Rue Imbert Colomès', -59.4, -1502.9, 0, 0, "Le bar du quartier de la planque, à quatre-vingts mètres : fléchettes, habitués, arrière-salle."),
 ('bar_pied_marin', 'bar', 'Le Pied Marin', 6, 'Quai Arloing', -1812.7, -1695.0, 0, 0, "Bar des mariniers sur le quai de Saône, ouvert très tôt."),
 ('bar_franc_jeu', 'bar', 'Le Franc-Jeu', 12, 'Rue Béchevelin', 814.2, 492.4, 0, 0, "Bar de la Guillotière : bras de fer, paris, télévision allumée."),
 ('bar_velours', 'bar', 'Le Velours', 16, 'Rue des Quatre Chapeaux', 184.2, -452.4, 0, 0, "Bar caché de la Presqu'île : banquettes rouges, lumière basse, bureau à l'étage."),
 ('bijouterie_valmorel', 'bijouterie', 'Joaillerie Valmorel', 20, 'Rue Gasparin', 83.1, -82.8, 0, 0, "À deux pas de la place Bellecour : six vitrines, atelier et coffre derrière."),
 ('bijouterie_aurelien', 'bijouterie', 'Maison Aurélien', 30, 'Cours Vitton', 1604.5, -1328.7, 0, 0, "Bijoutier discret des Brotteaux, un vigile à la porte."),
 ('banque', 'banque', 'Banque Aubépin', 8, 'Rue de la Bourse', 350.7, -832.6, 0, 0, "Au fond d'une cour de la rue de la Bourse, grand hall de 1890, verrière, guichets de noyer ; salle des coffres au sous-sol, mitoyenne d'une cave."),
 ('casino', 'casino', 'Casino Belle-Rive', 2, 'Quai Général Sarrail', 706.2, -1072.0, 0, 0, "Face au Rhône : salle de jeu à colonnes, salon privé, coffre au sous-sol. Jetons de jeu seulement."),
 ('musee', 'musee', 'Fondation Malivert', 38, 'Rue Sala', -39.1, 309.5, 0, 0, "Collection privée près d'Ainay : soieries, peintures, un collier exposé sous verrière."),
 ('hopital', 'hopital', 'Hôpital Saint-Côme', 23, 'Rue Childebert', 363.1, -281.4, 0, 0, "Urgences et quelques chambres, à côté de l'ancien Hôtel-Dieu. On s'y réveille. Jamais la cible d'une mission violente."),
 ('commissariat', 'commissariat', 'Commissariat de la rue Jarente', 17, 'Rue Jarente', -260.1, 413.8, 0, 0, "Accueil, bureaux, cellule au fond, salle des preuves."),
 ('entrepot_bechevelin', 'entrepot', 'Imprimerie Chavassieux', 45, 'Rue Béchevelin', 756.0, 649.0, 0, 0, "Ancienne imprimerie de la Guillotière sous une charpente métallique : rotatives à l'arrêt, bureau vitré en mezzanine."),
 ('entrepot_confluence', 'entrepot', 'Halle Seguin', 28, 'Rue Smith', -543.0, 1338.0, 0, 0, "Halle de fret de la Confluence, promise à la démolition."),
 ('entrepot_port', 'entrepot', 'Frigos du port', 7, 'Rue de Dole', 544.0, 3700.0, 0, 0, "Entrepôt frigorifique du port Édouard-Herriot : conteneurs, chambres froides, chariots."),
 ('entrepot_vaise', 'entrepot', 'Soieries Mirandon', 3, 'Rue de la Grange', -2191.0, -1452.0, 0, 0, "Ancien tissage de Vaise : sheds, métiers mécaniques sous bâche, rouleaux de soie."),
 ('traboule_longue', 'traboule', 'La Longue Traboule', 54, 'Rue Saint Jean', -368.4, -463.2, 0, 0, "De la rue Saint-Jean à la rue du Bœuf : quatre cours, voûtes, puits."),
 ('traboule_saint_antoine', 'traboule', 'Traboule du quai Saint-Antoine', 58, 'Rue Mercière', 43.9, -525.1, 0, 0, "De la rue Mercière au quai de Saône : couloir voûté, cour étroite, escalier à vis."),
 ('traboule_gouverneur', 'traboule', 'Traboule du Gouverneur', 10, 'Quai Romain Rolland', -260.2, -662.2, 0, 0, "Du quai à la place du Gouvernement : arcades sur trois étages."),
 ('cour_voraces', 'traboule', 'Cour des Voraces', 9, 'Place Colbert', 161.4, -1596.1, 0, 0, "Le grand escalier à volées droites des Pentes, six étages à ciel ouvert, trois sorties : place Colbert, montée Saint-Sébastien, rue Imbert-Colomès."),
 ('traboule_thiaffait', 'traboule', 'Passage Thiaffait', 30, 'Rue Burdeau', 27.5, -1399.5, 0, 0, "Double escalier et ateliers, de la rue Burdeau à la rue René-Leynaud."),
 ('traboule_tolozan', 'traboule', 'Passage Tolozan', 23, 'Rue Longue', 131.3, -849.0, 0, 0, "De la rue Longue à la rue du Plâtre : trois couloirs, deux cours, l'arrière des cuisines."),
 ('cave', 'cave', 'La cave des Arêtes', 17, 'Rue Juiverie', -378.3, -805.2, -1, 0, "Cave voûtée du Vieux Lyon ; derrière un mur, le départ d'une galerie oubliée."),
 ('galerie', 'souterrain', 'La galerie des Pentes', 28, 'Rue Burdeau', -4.0, -1389.0, -1, 0, "Sous les Pentes, de la cave de la rue Burdeau à la place des Terreaux : soixante mètres de voûte de pierre, deux grilles au plafond, une salle à champignons, une porte de fer, une échelle."),
 ('carriere', 'decor', 'La carrière', None, 'Quai Pierre Scize', -880.8, -975.8, -1, 0, "Dans le rocher de l'Homme de la Roche, derrière une porte de tôle verte : une salle taillée dans la pierre, et au milieu une rue entière qui n'existe pas, vingt-trois façades debout tenues par des étais."),
 ('chambre', 'souterrain', 'La chambre du milieu', None, 'Presqu’île', 62.0, -588.0, -2, 0, "Une cave ronde sous la Presqu'île, balayée, habitée ; deux portes opposées, deux couloirs de vingt-cinq mètres."),
 ('lanterne', 'cinema', 'La Lanterne', 5, 'Impasse des Platanes', 3176.1, 1403.5, 0, 0, "Petit cinéma de quartier fermé depuis 2007, poussiéreux et propre à la fois : soixante-quatre fauteuils rouges, un écran perlé, une cabine de projection au-dessus du hall. On y entre par la porte de service."),
 ('opera', 'spectacle', 'L’Opéra, entrée des artistes', None, 'Rue Joseph Serlin', 300.0, -1089.0, 0, 0, "Les coulisses, le plateau et sa cage de vingt-six mètres, la passerelle des cintres, la salle, la loge 5 et son vestiaire."),
 ('metro_bellecour', 'metro', 'Bellecour', None, 'Bellecour', None, None, -1, 0, "Correspondance sous la place : salle des billets, deux quais, tunnel."),
 ('metro_vieux_lyon', 'metro', 'Vieux Lyon', None, 'Vieux Lyon', None, None, -1, 0, "Station profonde sous la colline, au pied de la cathédrale."),
 ('metro_croix_rousse', 'metro', 'Croix-Rousse', None, 'Croix-Rousse', None, None, -1, 0, "Station du plateau, ligne à crémaillère, quai en pente."),
 ('salle_sport', 'sport', 'La Fonte', 31, 'Rue Ferrandière', 338.1, -503.5, 0, 0, "Salle de musculation et de boxe sous les arcades du quartier Grolée ; ring au fond."),
 ('discotheque', 'discotheque', 'La Vorgine', None, 'Quai Victor Augagneur', 631.5, -150.0, 0, 0, "Péniche de 38 m amarrée au bas-port de la rive gauche du Rhône : bar et carré sur le pont, piste dans la cale."),
]
# points en plus, propres à un lieu
# points d'un lieu unique, à la place de ceux de son genre
PROPRES = {'carriere': P('entree table chaise_1 chaise_2 chaise_3 fourneau porte_cochere plaque etai_1 etai_2 etai_3 etai_4 couvert_1 couvert_2 couvert_3 couvert_4 couvert_5 couvert_6 passerelle fond'),
    'chambre': P('entree_a entree_b lit rechaud radio projecteur etagere pateres pantoufles table porte_a porte_b couloir_a couloir_b porte_c porte_d escalier'),
    'opera': P('entree_artistes coulisses_1 coulisses_2 coulisses_3 coulisses_4 monte_charge foyer cour passerelle_1 passerelle_2 passerelle_3 loge_5 vestiaire cloison saluts')}
# portes sans façade d'immeuble relevée : x, z, cap, adresse, arrondissement ; cache = on n'y entre que par l'histoire ; porte = ce qu'on voit dehors
FIXES = {'lanterne': dict(x=3176.13, z=1403.57, cap=-.217, adresse='5 impasse des Platanes', arr='8e', porte='service', cache=1),
    'carriere': dict(x=-879.0, z=-971.6, cap=-2.74, adresse='place de l’Homme de la Roche, quai Pierre-Scize', arr='5e', porte='tole'),
    'opera': dict(x=312.0, z=-1096.1, cap=.195, adresse='rue Joseph-Serlin', arr='1er', porte='service'),
    'chambre': dict(x=62.0, z=-588.0, cap=0., adresse='sous la Presqu’île', arr='2e', cache=1)}
# porte exacte d'un local relevé vide par DEVANTURES (public/ville/devantures/vides.json) : x, z, cap
EXACTS = {'hopital': (363.2, -282.6, -.024), 'meche_courte': (1115.0, 168.65, 2.635),
    'bijouterie_valmorel': (83.11, -82.81, 1.478), 'armurerie_paul_bert': (1215.13, 98.79, .4)}   # ramenée au nu du mur (vides.json donne le point 1,2 m devant)
PLUS = {'bouchon_mado': P('table_6 table_7 table_8 cadre chambre_froide telephone'), 'quincaillerie': P('tiroirs echelle escalier stand cible_1 cible_2 cible_3'), 'armurerie_beraud': P('escalier stand cible_1 cible_2 cible_3'), 'commissariat': P('miroir chaise_suspect chaise_policier')}
ALIAS = {'canut_zef': 'planque', 'bouchon': 'bouchon_mado', 'surete': 'commissariat', 'armurerie': 'quincaillerie', 'superette': 'superette_pentes'}
# traboules : autres sorties (relevé OpenStreetMap), dans l'ordre porte_b, porte_c
SORTIES = {'galerie': [(110.0, -1085.0, 'place des Terreaux')], 'traboule_longue': [(-443.8, -487.6, 'rue du Bœuf')], 'traboule_saint_antoine': [(-9.8, -527.7, 'quai Saint-Antoine')], 'traboule_gouverneur': [(-297.4, -660.1, 'place du Gouvernement')], 'cour_voraces': [(218.6, -1570.4, 'montée Saint-Sébastien'), (155.9, -1533.3, 'rue Imbert-Colomès')], 'traboule_thiaffait': [(58.0, -1329.5, 'rue René-Leynaud')], 'traboule_tolozan': [(125.8, -921.4, 'rue du Plâtre')]}
JOLI = {'Rue Imbert Colomès': 'rue Imbert-Colomès', 'Quai Saint Antoine': 'quai Saint-Antoine', 'Rue Saint Georges': 'rue Saint-Georges', 'Rue René Leynaud': 'rue René-Leynaud', 'Rue Emile Zola': 'rue Émile-Zola', 'Avenue des Frères Lumière': 'avenue des Frères-Lumière', 'Rue Paul Bert': 'rue Paul-Bert', 'Avenue Jean Jaurès': 'avenue Jean-Jaurès', 'Rue Victor Fort': 'rue Victor-Fort', 'Avenue Maréchal de Saxe': 'avenue du Maréchal-de-Saxe', 'Rue Saint Jean': 'rue Saint-Jean', 'Rue Palais Grillet': 'rue du Palais-Grillet', 'Quai Pierre Scize': 'quai Pierre-Scize', 'Place Gabriel Péri': 'place Gabriel-Péri', 'Rue des Quatre Chapeaux': 'rue des Quatre-Chapeaux', 'Rue Président Edouard Herriot': 'rue du Président-Édouard-Herriot', 'Quai Général Sarrail': 'quai du Général-Sarrail', "Place de l'Hopital": "place de l'Hôpital", 'Quai Romain Rolland': 'quai Romain-Rolland', 'Quai Victor Augagneur': 'quai Victor-Augagneur', 'Rue des Tables Claudiennes': 'rue des Tables-Claudiennes', 'Cours Lafayette': 'cours Lafayette', "Place d'Ainay": "place d'Ainay", "Rue des Remparts d'Ainay": "rue des Remparts-d'Ainay"}
def joli(v): v = JOLI.get(v, v); return v if v.startswith('Grande Rue') else v[0].lower() + v[1:]
def arrondissement(a): return {'69381': '1er', **{f'6938{k}': f'{k}e' for k in range(2, 10)}}.get(a, '')
# devanture de chaque lieu : l largeur, t type de lot (boutique par défaut), k métier (src/boutiques/metiers.js), g forme (app bois en applique, feu feuillure, arc, mod métal), col couleur, po police, or lettres dorées, titre texte de l'enseigne s'il diffère du nom, soir ouvert la nuit
D = lambda l=5., k=None, **o: {**dict(l=l), **({'k': k} if k else {}), **o}
PORTE = D(1.5, t='porte')
DEVANTURES = {'planque': PORTE, 'appart_haussmann': PORTE, 'loft': PORTE, 'dernier_etage': PORTE, 'canut_zelie': PORTE, 'hotel_aubepin': D(2.9, t='cochere'), 'notaire': PORTE, 'cave': PORTE, 'galerie': PORTE,
    'atelier_fine': D(5.4, 'atelier', g='app', col='24392B', po=16, titre='Pianos'), 'ficelle': D(6.2, 'spectacle', g='arc', col='7A1C1C', po=11, soir=1),
    'superette_pentes': D(6.4, 'superette', g='mod', col='1F4A50', po=6, soir=1), 'superette_saint_georges': D(4.0, 'superette', g='arc', col='6E2A2C', po=7, soir=1), 'superette_raspail': D(8., 'superette', g='feu', col='26282B', po=6, soir=1), 'superette_plateau': D(3.6, 'superette', g='app', col='3F5A48', po=13), 'superette_monplaisir': D(7., 'superette', g='feu', col='8E1F1E', po=7), 'superette_vaise': D(6.0, 'superette', g='mod', col='E6E1D4', po=4, soir=1),
    'armurerie_beraud': D(6.2, 'armurerie', g='app', col='1F3A30', po=2, **{'or': 1}), 'quincaillerie': D(9.6, 'quincaillerie', g='app', col='5E2126', po=20), 'armurerie_paul_bert': D(5.6, 'armurerie', g='feu', col='2C4A5E', po=13), 'armurerie_vaise': D(7.6, 'armurerie', g='mod', col='3F5A48', po=20),
    'fripes': D(5.2, 'mode', g='feu', col='C9A09A', po=18, int='mode_vive'), 'bitume': D(8.0, 'mode', g='mod', col='17181A', po=6, int='mode_homme'), 'valcourt': D(6.4, 'homme', g='app', col='1C2B42', po=1, **{'or': 1}), 'crampon': D(6.4, 'homme', g='mod', col='D9632E', po=5),
    'barbier': D(4.6, 'coiffeur', g='app', col='17181A', po=11, **{'or': 1}), 'salon_raymonde': D(3.6, 'coiffeur', g='feu', col='B98A84', po=9), 'meche_courte': D(5.4, 'coiffeur', g='mod', col='4A2E44', po=14), 'tatoueur_soie': D(5., 'tatoueur', g='feu', col='26282B', po=3), 'tatoueur_encre': D(5., 'tatoueur', g='mod', col='17181A', po=16),
    'garage_marguerite': D(3.6, t='garage', col='3F5A48', po=13), 'garage_jangot': D(3.6, t='garage', col='2C4A5E', po=5), 'garage_barrier': D(3.8, t='garage', col='17181A', po=6), 'garage_planque': D(2.8, t='garage', col='6E7E78', titre=''), 'garage_vaise': D(3.2, t='garage', col='7E5A3A', po=5),
    'bouchon_mado': D(8.6, 'bouchon', g='app', col='8E1F1E', po=17), 'bouchon_zelie': D(6.6, 'bouchon', g='arc', col='4E1A20', po=10), 'bouchon_fernande': D(4.7, 'bouchon', g='app', col='24392B', po=7), 'bouchon_pot_fele': D(6.4, 'bouchon', g='feu', col='7E5A3A', po=13),
    'bar_navettes': D(6.4, 'bar', g='app', col='1C2B42', po=13), 'bar_pied_marin': D(5.4, 'bar', g='arc', col='233A56', po=7), 'bar_franc_jeu': D(7.4, 'bar', g='feu', col='7A1C1C', po=5), 'bar_velours': D(4.2, 'nuit', g='feu', col='4E1A20', po=19, **{'or': 1}),
    'bijouterie_valmorel': D(6.6, 'bijoutier', g='feu', col='17181A', po=2, **{'or': 1}), 'bijouterie_aurelien': D(4.4, 'bijoutier', g='app', col='1C2B42', po=1, **{'or': 1}), 'banque': D(3.1, t='cochere', po=2, titre='BANQUE AUBÉPIN'), 'casino': D(9., 'nuit', g='mod', col='4E1A20', po=11, titre='CASINO BELLE-RIVE', soir=1), 'musee': D(3., t='cochere', po=1, titre='FONDATION MALIVERT'),
    'hopital': D(10.4, 'sante', g='mod', col='EDEAE0', po=4, titre='Urgences · Saint-Côme', soir=1), 'commissariat': D(6.4, 'public', g='mod', col='1C2B42', po=4, titre='POLICE', soir=1), 'entrepot_bechevelin': D(3.6, t='garage', col='5C6A64', po=5, titre='IMPRIMERIE CHAVASSIEUX'), 'entrepot_confluence': D(4.2, t='garage', col='5C6A64', po=5, titre='HALLE 3'), 'entrepot_port': D(4.2, t='garage', col='B9B6AC', po=6, titre='QUAI 7'), 'entrepot_vaise': D(4., t='garage', col='6E3A30', po=5, titre='SOIERIES MIRANDON'),
    'salle_sport': D(8., 'sport', g='mod', col='202224', po=20, soir=1), **{k: D(1.7, t='porte', traboule=1) for k in ('traboule_longue', 'traboule_saint_antoine', 'traboule_gouverneur', 'cour_voraces', 'traboule_thiaffait', 'traboule_tolozan')}}
def charge(n): return pickle.load(open(S + n, 'rb'))
def sobre(t): return re.sub(r'[^a-z]', '', unicodedata.normalize('NFD', (t or '').lower()).encode('ascii', 'ignore').decode())
def recale(x, z, im, bat, voie=''):
    """porte sur la façade la plus proche : (distance, x, z, normale, longueur, id, style)"""
    best = None
    for b in im:
        if abs(b['c'][0] - x) > 140 or abs(b['c'][1] - z) > 140: continue
        for f in b['f']:
            if f['cl'] != 'rue' or f['L'] < 3 or f['v1'] - f['v0'] < 4: continue
            u = (x - f['o'][0]) * f['d'][0] + (z - f['o'][1]) * f['d'][1]; q = min(max(u, 1.), f['L'] - 1.); px, pz = f['o'][0] + f['d'][0] * q, f['o'][1] + f['d'][1] * q; d = math.hypot(px - x, pz - z) + (0 if sobre(f['rue']) == sobre(voie) else 5)
            if best is None or d < best[0]: best = (d, px, pz, tuple(f['n']), f['L'], b['id'], b['style'], b['niv'], f['rue'])
    if best and best[0] < 17: return best
    from shapely.geometry import Polygon
    for p, idb in bat:
        if abs(p[0][0] - x) > 200 or abs(p[0][1] - z) > 200: continue
        s = sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p)))
        for i in range(len(p)):
            a, b = p[i], p[(i + 1) % len(p)]; ex, ez = b[0] - a[0], b[1] - a[1]; l = math.hypot(ex, ez)
            if l < 3: continue
            u = ((x - a[0]) * ex + (z - a[1]) * ez) / l; q = min(max(u, 1.), l - 1.); px, pz = a[0] + ex / l * q, a[1] + ez / l * q; d = math.hypot(px - x, pz - z)
            if best is None or d < best[0]: n = (ez / l, -ex / l) if s > 0 else (-ez / l, ex / l); best = (d, px, pz, n, l, idb, None, None, None)
    return best
def main():
    im, adr = charge('im_leger.pkl'), charge('adresses.pkl'); com, osm, ent = charge('osm.pkl'); bat = [(p, t.get('name')) for p, t in osm if len(p) > 3]
    OX, OZ = 1842511.1137, 5174721.0176; metro = {}
    for f in json.load(open('/home/claude/raw/officiel/couches/entrees_metro.geojson'))['features']: c = f['geometry']['coordinates']; metro.setdefault(f['properties']['nom'], []).append([round(c[0] - OX, 1), round(-(c[1] - OZ), 1)])
    out = []
    for cle, genre, nom, num, voie, x, z, etage, vite, desc in L:
        o = dict(cle=cle, genre=genre, nom=nom, etage=etage, desc=desc, points=PROPRES.get(cle) or GENRES[genre][1] + PLUS.get(cle, []))
        if cle in FIXES: o.update(FIXES[cle]); out.append(o); continue
        if genre == 'metro':
            e = next((v for k, v in metro.items() if k.lower().startswith(voie.lower())), []); o.update(adresse='Station ' + nom, entrees=e, x=e[0][0] if e else 0, z=e[0][1] if e else 0, cap=0); out.append(o)
            if not e: print('station inconnue', voie, [k for k in metro if voie[:5].lower() in k.lower()])
            continue
        a = [q for q in adr.get(voie, []) if re.match(rf'0*{num}\D*$', q[0])] if isinstance(num, int) else [q for q in adr.get(voie, []) if q[0].replace(' ', '') == num]
        if not a and genre != 'discotheque': print('adresse inconnue', cle, num, voie, sorted(q[0] for q in adr.get(voie, []))[:40])
        if genre == 'discotheque': o.update(adresse='bas-port du quai Victor-Augagneur', arr='3e', x=x, z=z, cap=round(math.pi / 2, 3)); out.append(o); continue
        r = recale(x, z, im, bat, voie); d = math.hypot(a[0][1] - r[1], a[0][2] - r[2]) if a else -1
        o.update(adresse=f'{num} {joli(voie)}', arr=arrondissement(a[0][3] if a else ''), x=round(r[1], 2), z=round(r[2], 2), cap=round(math.atan2(r[3][0], r[3][1]), 3), immeuble=r[5], larg=round(r[4], 1)); out.append(o)
        if cle in EXACTS: o.update(zip(('x', 'z', 'cap'), EXACTS[cle]))
        if cle in DEVANTURES: o['devanture'] = DEVANTURES[cle]; o['num'] = str(num)
        if cle in SORTIES: o['sorties'] = [dict(x=q[0], z=q[1], rue=q[2]) for q in SORTIES[cle]]
        print(f"{cle:24s} {num} {voie:32s} porte ({r[1]:.1f}, {r[2]:.1f}) à {d:5.1f} m de l'adresse, {r[0]:4.1f} m du repère, façade {r[4]:.1f} m, {r[5]} {r[6]} niv {r[7]} {r[8] or ''}")
    os.makedirs(RAC + '/public/assets/interieurs', exist_ok=True); json.dump(dict(v=1, alias=ALIAS, lieux=out), open(RAC + '/public/assets/interieurs/lieux.json.tmp', 'w'), ensure_ascii=False, separators=(',', ':')); os.replace(RAC + '/public/assets/interieurs/lieux.json.tmp', RAC + '/public/assets/interieurs/lieux.json'); print(len(out), 'lieux')
    return out
if __name__ == '__main__': main()
