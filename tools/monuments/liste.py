"""Liste des monuments et des ponts : clé, nom affiché, maquette d'origine, bâtiments ordinaires remplacés."""
REM = '/home/claude/raw/pkl/rem/'
PKL = '/home/claude/raw/pkl/'
# cle: (nom, fichier de la maquette, [(arrondissement, BUILDINGID remplacés)])
BATIMENTS = {
    'fourviere': ('Basilique Notre-Dame de Fourvière', 'BATI_16_BASILIQUE_FOURVIERE', [(5, '69385AL145')]),
    'saint_jean': ('Cathédrale Saint-Jean-Baptiste', 'BATI_56_CATHEDRALE_STJEAN', [(5, '69385AI76')]),
    'hotel_de_ville': ('Hôtel de Ville', 'BATI_25_HOTEL_DE_VILLE', [(1, '69381AS18')]),
    'beaux_arts': ('Musée des Beaux-Arts (palais Saint-Pierre)', 'BATI_43_MUSEE_BEAUX_ARTS', [(1, '69381AT70')]),
    'opera': ('Opéra', 'BATI_45_OPERA_LYON', [(1, '69381AS19')]),
    'hotel_dieu': ('Grand Hôtel-Dieu', 'BATI_27_HOTELDIEU', [(2, '69382AL5')]),
    'palais_justice': ('Palais de Justice historique (les 24 colonnes)', 'BATI_46_ANCIEN_PALAIS_JUSTICE', [(5, '69385AH128'), (5, '69385AH130')]),
    'celestins': ('Théâtre des Célestins', 'BATI_10_THEATRE_CELESTINS', [(2, '69382AI43')]),
    'saint_nizier': ('Église Saint-Nizier', 'BATI_57_PAROISSE_STNIZIER', [(2, '69382AB18')]),
    'clocher_charite': ('Clocher de la Charité', 'BATI_06_CLOCHER_PLACE_ANTONIN_PONCET', [(2, '69382PUBLIC10')]),
    'tour_metallique': ('Tour métallique de Fourvière', 'BATI_63_TOUR_METALLIQUE', [(5, '69385AD29')]),
    'bourse': ('Palais de la Bourse', 'BATI_04_ANCIENNE_BOURSE_LYON', [(2, '69382AC58')]),
    'saint_bonaventure': ('Basilique Saint-Bonaventure', 'BATI_13_EGLISE_STBONAVENTURE', [(2, '69382AD83')]),
    'saint_paul': ('Église Saint-Paul', 'BATI_58_EGLISE_STPAUL', [(5, '69385AC33')]),
    'gare_saint_paul': ('Gare Saint-Paul', 'BATI_128_GARE_ST_PAUL', [(5, '69385AC81')]),
    'saint_georges': ('Église Saint-Georges', 'BATI_55_EGLISE_STGEORGES', [(5, '69385AK128')]),
    'saint_bruno': ('Église Saint-Bruno des Chartreux', 'BATI_297_ST_BRUNO_DES_CHARTREUX_LYON1', [(1, '69381AD1')]),
    'ainay': ('Basilique Saint-Martin d’Ainay', 'BATI_03_BASILIQUE_AINAY', [(2, '69382AT41')]),
    'hotel_des_postes': ('Hôtel des Postes', 'BATI_30_HOTEL_DES_POSTES', [(2, '69382AR66'), (2, '69382AR67')]),
    'mairie_1': ('Mairie du 1er arrondissement', 'BATI_282_MAIRIE_LYON1', [(1, '69381AP206')]),
    'mairie_2': ('Mairie du 2e arrondissement', 'BATI_280_MAIRIE_LYON2', [(2, '69382AT94')]),
    'mairie_4': ('Mairie du 4e arrondissement', 'BATI_34_MAIRIE_4', [(4, '69384AN107')]),
    'monoprix': ('Ancien Grand Bazar (Cordeliers)', 'BATI_42_MONOPRIX_GML', [(2, '69382AD82')]),
    'office_tourisme': ('Pavillon de l’office de tourisme', 'BATI_44_OFFICE_TOURISME', [(2, '69382AN2')]),
    'pavillon_bellecour': ('Pavillon de Bellecour', 'BATI_52_RECTANGLE_BELLECOUR', [(2, '69382AN1')]),
}
OBJETS = {
    'louis_xiv': ('Statue équestre de Louis XIV', 'OBJET_01_STATUE_LOUIS_XIV'),
    'bartholdi': ('Fontaine Bartholdi', 'OBJET_03_FONTAINE_BARTHOLDI'),
    'jacobins': ('Fontaine des Jacobins', 'OBJET_04_FONTAINE_JACOBINS'),
    'rampe_saone': ('Double rampe du quai de Saône', 'OBJET_08_DOUBLE_RAMPE_DEFILE_SAONE'),
}
PONTS = {
    'pont_bonaparte': ('Pont Bonaparte', 'PONT_64_PONT_BONAPARTE'),
    'pont_juin': ('Pont Alphonse-Juin', 'PONT_62_PONT_JUIN'),
    'pont_feuillee': ('Pont de la Feuillée', 'PONT_61_PONT_FEUILLEE'),
    'pont_koenig': ('Pont Maréchal-Koenig', 'PONT_40_PONT_KOENING'),
    'pont_kitchener': ('Pont Kitchener-Marchand', 'PONT_54_PONT_KITCHENER_MARCHAND'),
    'passerelle_justice': ('Passerelle du Palais de Justice', 'PONT_63_PASSERELLE_ANCIEN_PALAIS_JUSTICE'),
    'passerelle_saint_vincent': ('Passerelle Saint-Vincent', 'PONT_60_PASSERELLE_STVINCENT'),
    'passerelle_saint_georges': ('Passerelle Saint-Georges (Paul-Couturier)', 'PONT_65_PASSERELLE_COUTURIER'),
    'passerelle_homme_roche': ('Passerelle de l’Homme de la Roche', 'PONT_08_PASSERELLE_HOMME_ROCHE'),
    'passerelle_quatre_vents': ('Passerelle des Quatre-Vents', 'PONT_09_PASSERELLE_4_VENTS'),
    'pont_lafayette': ('Pont Lafayette', 'PONT_70_PONT_LAFAYETTE'),
    'pont_wilson': ('Pont Wilson', 'PONT_71_PONT_WILSON'),
    'pont_guillotiere': ('Pont de la Guillotière', 'PONT_72_PONT_GUILLOTIERE'),
    'pont_universite': ('Pont de l’Université', 'PONT_73_PONT_UNIVERSITE'),
    'pont_morand': ('Pont Morand', 'PONT_68_PONT_MORAND'),
    'pont_tassigny': ('Pont de Lattre-de-Tassigny', 'PONT_67_PONT_TASSIGNY'),
    'passerelle_college': ('Passerelle du Collège', 'PONT_69_PASSERELLE_COLLEGE'),
    'viaduc_quarantaine': ('Pont et viaduc de la Quarantaine', 'PONT_58_PONT_QUARANTAINE'),
}
SITES_NOMS = {      # fabriqués sans maquette : theatres.py
    'theatre_antique': 'Théâtre antique de Fourvière',
    'odeon_antique': 'Odéon antique de Fourvière',
    'amphitheatre_trois_gaules': 'Amphithéâtre des Trois-Gaules',
    'gros_caillou': 'Le Gros Caillou',
    'porte_enfants_rhone': 'Porte des Enfants du Rhône',
    'tour_to_lyon': 'Tour To-Lyon',
}


# --- reste de la ville : clé -> (nom affiché, maquette). Les bâtiments ordinaires remplacés viennent de remplace.json (remplace.py)
VILLE = {
    'tour_part_dieu': ('Tour Part-Dieu, le Crayon', 'BATI_62_TOUR_CRAYON'), 'tour_incity': ('Tour Incity', 'BATI_123_TOUR_INCITY_GML'), 'tour_oxygene': ('Tour Oxygène', 'BATI_64_TOUR_OXYGENE'), 'auditorium': ('Auditorium', 'BATI_05_AUDITORIUM'),
    'bibliotheque': ('Bibliothèque de la Part-Dieu', 'BATI_07_BIBLIOTHEQUE_PARTDIEU'), 'tour_villette': ('Tour de la Villette', 'BATI_66_TOUR_SUISSE'), 'tour_servient': ('Tour administrative de la rue Servient', 'BATI_31_TOUR_EDF'), 'prefecture': ('Préfecture', 'BATI_49_PREFECTURE_LYON'),
    'bourse_travail': ('Bourse du travail', 'BATI_08_BOURSE_TRAVAIL'), 'halles': ('Halles de Lyon', 'BATI_87_HALLES_BOCUSE'), 'hotel_metropole': ('Hôtel de la Métropole', 'BATI_24_HOTEL_COMMUNAUTE'), 'agence_urbanisme': ('Immeubles de la rue Garibaldi', 'BATI_33_MM_AGENCE_URBANISME'),
    'archives_departementales': ('Archives départementales', 'BATI_186_ARCHIVES_DEPARTEMENTALES'), 'chaufferie_part_dieu': ('Chaufferie urbaine', 'BATI_185_CHAUFFERIE_URBAINE_LYON_3'), 'hotel_police': ('Hôtel de police', 'BATI_26_HOTEL_POLICE_LYON'), 'mairie_3': ('Mairie du 3e arrondissement', 'BATI_281_MAIRIE_LYON3'),
    'anciennes_caves': ('Anciennes caves', 'BATI_234_ANCIENNES_CAVES_LYON_3'), 'green_part_dieu': ('Immeuble de la rue de la Part-Dieu', 'BATI_189_GREEN_PARTDIEU'),
    'gare_perrache': ('Gare de Perrache', 'BATI_19_GARE_PERRACHE'), 'echangeur_perrache': ('Centre d’échanges de Perrache', 'BATI_12_ECHANGEUR_PERRACHE'), 'musee_confluences': ('Musée des Confluences', 'BATI_311_MUSEE_CONFLUENCE'), 'hotel_region': ('Hôtel de Région', 'BATI_69_HOTEL_REGION_CONFLUENCE'),
    'centre_confluence': ('Centre commercial de la Confluence', 'BATI_309_CENTRE_COMMERCIAL_CONFLUENCE'), 'sucriere': ('La Sucrière', 'BATI_59_SUCRIERE_CONFLUENCE'), 'douane': ('Ancienne douane', 'BATI_11_DOUANE_LYON_CONFLUENCE'), 'salins': ('Les Salins du Midi', 'BATI_53_SALINS_CONFLUENCE'),
    'cube_vert': ('Le cube vert', 'BATI_300_EURONEWS'), 'pavillon_rambaud': ('Pavillon du quai Rambaud', 'BATI_299_GL_EVENTS'), 'siege_rambaud': ('Siège du quai Rambaud', 'BATI_50_PROGRES_CONFLUENCE'), 'mjc_confluence': ('Maison des jeunes de la Confluence', 'BATI_308_MJC_CONFLUENCE'),
    'patinoire': ('Patinoire Charlemagne', 'BATI_47_PATINOIRE'), 'brasserie_perrache': ('Grande brasserie de Perrache', 'BATI_09_BRASSERIE_GEORGES'), 'universite_catholique': ('Université des anciennes prisons', 'BATI_310_UNIVERSITE_CATHOLIQUE_LYON2'), 'archives_municipales': ('Archives municipales', 'BATI_75_PLACE_ARCHIVES_CONFLUENCE'),
    'maison_confluence': ('Maison de la Confluence', 'BATI_159_ZAC2_MAISON_DE_LA_CONFLUENCE'), 'pole_nautique_p': ('Immeubles de la darse, sud', 'BATI_155_POLE_NAUTIQUE_P_CONFLUENCE'), 'pole_nautique_a': ('Immeubles de la darse, nord', 'BATI_76_POLE_NAUTIQUE_SA_CONFLUENCE'), 'pole_nautique_b': ('Immeubles de la darse, est', 'BATI_77_POLE_NAUTIQUE_SB_CONFLUENCE'),
    'ilot_c': ('Îlot C de la Confluence', 'BATI_72_ILOT_C_GDF_SUEZ_CONFLUENCE'), 'seguin': ('Immeuble du cours Charlemagne', 'BATI_74_SEGUIN_CONFLUENCE'), 'sainte_blandine': ('Église Sainte-Blandine', 'BATI_54_EGLISE_STEBLANDINE'),
    'mairie_5': ('Mairie du 5e arrondissement', 'BATI_132_MAIRIE_5EME'), 'lycee_saint_just': ('Lycée de Saint-Just', 'BATI_278_LYCEE_STJUST'), 'sainte_elisabeth': ('Église Sainte-Élisabeth', 'BATI_304_EGLISE_STE_ELISABETH_LYON4'),
    'gare_brotteaux': ('Gare des Brotteaux', 'BATI_18_GARE_BROTTEAUX'), 'cite_internationale': ('Cité internationale', 'BATI_103_CITE_INTERNATIONALE'), 'mairie_6': ('Mairie du 6e arrondissement', 'BATI_35_MAIRIE_6'),
    'halle_tony_garnier': ('Halle Tony-Garnier', 'BATI_61_HALLE_TONY_GARNIER'), 'stade_gerland': ('Stade de Gerland', 'BATI_21_STADE_GERLAND'), 'palais_sports': ('Palais des sports', 'BATI_88_PALAIS_SPORTS'), 'garage_monumental': ('Ancien garage monumental', 'BATI_17_GARAGE_CITROEN'), 'universite_quais': ('Palais des universités', 'BATI_68_UNIVERSITE_LYON2'),
    'piscine_rhone': ('Piscine du Rhône', 'BATI_48_PILIERS_PISCINE_DU_RHONE'), 'hopital_saint_luc': ('Hôpital du quai Claude-Bernard', 'BATI_23_HOPITAL_STLUC'), 'lycee_international': ('Cité scolaire internationale', 'BATI_32_LYCEE_INTERNATIONAL'), 'incinerateur': ('Usine d’incinération', 'BATI_28_INCINERATEUR_GERLAND'), 'saint_antoine_gerland': ('Église Saint-Antoine de Gerland', 'BATI_305_EGLISE_ST_ANTOINE'), 'mairie_7': ('Mairie du 7e arrondissement', 'BATI_36_MAIRIE_7'),
    'manufacture_tabacs': ('Manufacture des tabacs', 'BATI_41_MANUFACTURE_TABACS'), 'institut_lumiere': ('Villa Lumière', 'BATI_29_INSTITUT_LUMIERE'), 'maison_danse': ('Maison de la danse', 'BATI_40_MAISON_DANSE'), 'mairie_8': ('Mairie du 8e arrondissement', 'BATI_37_MAIRIE_8'), 'grande_mosquee': ('Grande Mosquée', 'BATI_236_MOSQUEE_LYON_8'), 'notre_dame_saint_alban': ('Église Notre-Dame de Saint-Alban', 'BATI_298_EGLISE_NOTRE_DAME_DE_ST_ALBAN_LYON8'),
    'tour_duchere': ('Tour panoramique de la Duchère', 'BATI_65_TOUR_SAUVEGARDE_DUCHERE'), 'mairie_9': ('Mairie du 9e arrondissement', 'BATI_38_MAIRIE_9'), 'conservatoire': ('Conservatoire supérieur de musique', 'BATI_306_CONSERVATOIRE_NATIONAL_LYON9'), 'chapelle_loyasse': ('Chapelle Notre-Dame', 'BATI_307_CHAPELLE_NOTRE_DAME_LYON9'), 'halle_duchere': ('Halle d’athlétisme de la Duchère', 'BATI_277_HALLE_DIAGANA'),
}
PONTS_VILLE = {
    'pont_gallieni': ('Pont Gallieni', 'PONT_53_PONT_GALLIENI'), 'viaduc_perrache': ('Viaduc ferroviaire de Perrache', 'PONT_59_VIADUC_FERRE_PERRACHE'), 'pont_pasteur': ('Pont Pasteur', 'PONT_57_PONT_PASTEUR'), 'pont_mulatiere': ('Pont de la Mulatière', 'PONT_56_PONT_MULATIERE_ROUTIER'), 'pont_rail_mulatiere': ('Pont ferroviaire de la Mulatière', 'PONT_55_PONT_FERRE_MULATIERE'),
    'pont_churchill': ('Pont Winston-Churchill', 'PONT_66_PONT_CHURCHILL'), 'passerelle_paix': ('Passerelle de la Paix', 'PONT_84_PASSERELLE_DE_LA_PAIX'), 'pont_poincare': ('Pont Raymond-Poincaré', 'PONT_45_PONT_ROUTIER_POINCARRE'), 'pont_rail_poincare': ('Viaduc ferroviaire de Caluire', 'PONT_44_PONT_FERRE_POINCARRE'),
    'pont_clemenceau': ('Pont Clemenceau', 'PONT_18_PONT_CLEMENCEAU'), 'pont_schuman': ('Pont Robert-Schuman', 'PONT_80_PONT_SCHUMAN'), 'passerelle_masaryk': ('Passerelle Masaryk', 'PONT_42_PONT_MAZARYK'), 'pont_ile_barbe': ('Pont de l’île Barbe', 'PONT_29_PONT_ILE_BARBE'), 'viaduc_a6_saone': ('Viaduc du quai Pierre-Scize', 'PONT_52_VIADUC_A6_SAONE'), 'viaduc_gorge_de_loup': ('Viaduc de Gorge-de-Loup', 'PONT_51_VIADUC_A6_GORGE_DE_LOUP'),
    'petit_pont_darse': ('Petit pont de la darse', 'PONT_75_PETIT_PONT_DARSE_CONFLUENCE'), 'grand_pont_darse': ('Grand pont de la darse', 'PONT_76_GRAND_PONT_DARSE_CONFLUENCE'),
}
ORDINAIRES = {      # monuments tirés d'un immeuble ordinaire (depuis_ordinaire.py), façade principale dessinée d'après la photo aérienne
    'saint_polycarpe': ('Église Saint-Polycarpe', 'ORD_SAINT_POLYCARPE', [(1, '69381AP67')]),
    'saint_just': ('Église Saint-Just', 'ORD_SAINT_JUST', [(5, '69385AR73')]),
    'temple_change': ('Loge du Change', 'ORD_TEMPLE_CHANGE', [(5, '69385AE63')]),
    'mur_canuts': ('Mur des Canuts', 'ORD_MUR_CANUTS', [(4, '69384AS168'), (4, '69384AS35'), (4, '69384AS34')]),
    'fresque_lyonnais': ('Fresque des Lyonnais', 'ORD_FRESQUE_LYONNAIS', [(1, '69381AI137')]),
    'parc_tete_or': ('Parc de la Tête d’Or, grandes serres', 'ORD_PARC_TETE_OR', [(6, '69386AC1')]),
}
BATIMENTS.update(ORDINAIRES)
def _remplaces():
    import json, os
    f = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'remplace.json'); R = json.load(open(f)) if os.path.exists(f) else {}
    return {k: [(a, i) for a, i, p, q, s in R.get(v[1], []) if q > .12 or p > .6] for k, v in VILLE.items()}
_R = _remplaces()
for _k, _v in VILLE.items(): BATIMENTS[_k] = (_v[0], _v[1], _R[_k])
PONTS.update(PONTS_VILLE)

# bâtiments anciens à fenêtres et portes de bois : menuiseries dessinées au net à la place de la photo
ANCIENS = {'prefecture', 'mairie_1', 'mairie_2', 'mairie_3', 'mairie_4', 'mairie_5', 'mairie_6', 'mairie_7', 'mairie_8', 'gare_perrache', 'gare_brotteaux', 'gare_saint_paul', 'douane', 'universite_catholique', 'universite_quais', 'lycee_saint_just', 'conservatoire', 'institut_lumiere', 'brasserie_perrache',
           'manufacture_tabacs', 'bourse_travail', 'hotel_des_postes', 'monoprix', 'palais_justice', 'celestins', 'bourse', 'beaux_arts', 'hotel_dieu', 'hotel_de_ville', 'saint_polycarpe', 'saint_just', 'fourviere', 'saint_jean', 'saint_nizier'}

NEUFS = {      # construits après la maquette de 2018 : contour, pied, hauteur (OpenStreetMap et laser 2023), identifiants chez LASER et FAÇADES
    'tour_to_lyon': dict(ids=['Na2101275732'], poly=[(2060.5, -204.4), (2110.1, -211.7), (2115.3, -176.6), (2065.7, -169.3)], y0=-.6, h=170.6),
}
