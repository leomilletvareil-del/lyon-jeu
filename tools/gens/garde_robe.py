"""Réglages de chaque avatar. Voir docs/equipes/gens.md.
manteau : manteau (laine, long) | parka | doudoune ; manteau_toujours : le corps d'origine n'est jamais montré sans.
bonnet : 1 = option, 'toujours' = cheveux rentrés dessous (option portée d'office). sacados, sac : options possibles. sourire : 0..0.4. retire, garde : matières du modèle écartées ou conservées ; coin : place (x, y, l, h) dans la texture de tête pour une matière en plus (casque, équipement).
vieillit : modèle âgé dont on reprend les rides (cheveux argentés). ecrit : [(texte, boîte, couleur, degrés)] ; age : 'senior' = marche plus lente.
haut, bas : grappes de couleur (tools/gens/_grappes.py) de la veste et du pantalon, qui deviennent teintables ; colle : grappes repeintes (collants, tee-shirt) avec une couleur sRGB.
pal : palettes de couleurs où piocher (haut, bas, manteau) ; None = couleur d'origine."""
F_BAS = [(0, .52, .32, 1), (.68, .52, 1, 1)]; H_BAS = [(0, 0, .32, .445), (.68, 0, 1, .445)]
F_HAUT = [(.30, 0, .70, 1), (0, .26, .32, .52), (.68, .26, 1, .52)]; H_HAUT = [(.30, 0, .70, .93), (0, .43, .32, .845), (.68, .43, 1, .845)]
PARTOUT = [(0, 0, 1, 1)]
VARIANTES = {'female-agee-02': 'female-adult-02', 'female-agee-09': 'female-adult-09', 'female-agee-03': 'business-female-02'}   # corps repris d'un autre avatar (tools/gens/variantes.py copie ses données brutes)
GARDE_ROBE = {
    'business-female-01': dict(manteau='manteau', sac=1, haut=[0, 1, 2], bas=[0, 1, 2], sourire=.28),
    'business-female-02': dict(coin=dict(glasses=(.379, .684, .215, .109)), manteau='manteau', sac=1, haut=[1, 2, 3, 4, 5], bas=[0, 2], sourire=.22),
    'female-adult-02': dict(manteau='manteau', sac=1, haut=[5, 7], bas=[1, 2], bas_boite=[(0, .52, .32, .76), (.68, .52, 1, .76)], colle=[([3, 4, 5, 6], [(0, .755, .32, 1), (.68, .755, 1, 1), (0.1, 0.12, .35, .3), (.65, .12, .9, .3)], (38, 36, 40), .5)], sourire=.3),
    'female-adult-04': dict(manteau='parka', bonnet='toujours', sacados=1, sac=1, haut=[1, 2, 4], bas=[3, 5, 6], sourire=.18),
    'female-adult-05': dict(manteau='doudoune', sac=1, haut=[5, 7, 8], bas=[1, 2], sourire=.25),
    'female-adult-06': dict(cheveux_tels=1, sac=1, haut=[1, 2, 3, 4, 5], haut_boite=PARTOUT, bas=[], sourire=.28, echarpe=0),
    'female-adult-07': dict(manteau='parka', sac=1, sacados=1, haut=[0, 1, 2, 3], bas=[4, 6, 7], sourire=.24),
    'female-adult-08': dict(manteau='doudoune', manteau_toujours=1, sacados=1, sac=1, bas=[1, 3], haut=[], sourire=.3),
    'female-adult-09': dict(manteau='manteau', sac=1, haut=[2, 3, 4], bas=[0, 1], sourire=.2),
    'female-adult-11': dict(manteau='manteau', sac=1, haut=[0, 1, 2, 3, 4], bas=[], colle=[([5, 6, 7], [(0, .60, .32, .87), (.68, .60, 1, .87)], (34, 32, 36), .5)], sourire=.22),
    'female-adult-14': dict(manteau='parka', sac=1, sacados=1, haut=[5, 6, 7], bas=[0, 1, 2, 3], sourire=.26),
    'security-female-01': dict(coin=dict(hat=(.195, .703, .199, .168)), haut=[], bas=[], efface=[(.43, .232, .57, .28), (.36, .46, .47, .50)], efface_casquette=1, sourire=.10, echarpe=0, role='agent', gilet=dict(ech=(.84, .94, 1.05)),
        uniforme=dict(corps=dict(depuis='noir'), zone=[(0, 0, .31, .46), (.69, 0, 1, .46), (.27, 0, .73, .81), (0, .44, .28, .84), (.72, .44, 1, .84)], brassard=dict(cote='L'), tete=[(.195, .703, .394, .871)], tete_=dict(depuis='noir'))),
    'business-male-02': dict(manteau='manteau', sac=1, haut=[0, 1, 2, 3], bas=[0, 1, 2, 3], sourire=.18),
    'business-male-05': dict(manteau='manteau', sac=1, haut=[0, 1, 2, 3, 4], bas=[0, 1, 2, 3, 4], colle=[([5, 6], [(.30, .3, .70, .65)], (206, 210, 216), 1.0)], sourire=.2),
    'business-male-06': dict(tablier=1, haut=[], bas=[], echarpe=0, sourire=.3, role='serveur'),
    'delivery-male-01': dict(manteau='parka', sacados=1, haut=[], bas=[3, 6, 7], sourire=.2),
    'male-adult-02': dict(manteau='doudoune', sacados=1, haut=[4, 5, 6, 7], bas=[0, 1, 2], sourire=.24),
    'male-adult-03': dict(retire=('opacity',), manteau='manteau', bonnet=1, haut=[1, 3, 4, 5, 6, 7], bas=[0, 1], sourire=.22),
    'male-adult-04': dict(manteau='doudoune', retire=('opacity',), bonnet='toujours', sacados=1, haut=[0, 1], bas=[0, 1, 2], colle=[([3, 4, 6], [(.28, 0, .72, .93)], (176, 174, 168), 1.0)], gris_chaussures=1, sourire=.16, role='joueur'),
    'male-adult-05': dict(manteau='parka', sacados=1, haut=[5, 6, 8], bas=[0, 2, 3], sourire=.26),
    'male-adult-06': dict(manteau='parka', manteau_toujours=1, sacados=1, haut=[], bas=[0, 1, 2], sourire=.22),
    'male-adult-07': dict(manteau='manteau', sac=1, haut=[3, 5], bas=[1, 4], sourire=.2),
    'male-adult-10': dict(manteau='doudoune', sacados=1, haut=[1, 3, 4], bas=[0, 2], sourire=.22),
    'male-adult-12': dict(manteau='doudoune', bonnet=1, sacados=1, haut=[0, 1, 3, 4, 5], bas=[4, 5, 7], sourire=.2),
    'male-adult-13': dict(manteau='parka', manteau_toujours=1, bonnet=1, sac=1, haut=[], bas=[0, 1, 3, 6], sourire=.24),
    'male-adult-18': dict(manteau=None, sacados=1, haut=[], bas=[0, 1], echarpe=0, sourire=.18),
    # deux personnes âgées (elles remplacent les deux enfants, retirés du jeu)
    'business-male-07': dict(manteau='manteau', sac=1, haut=[6, 7, 8], bas=[1, 2, 3], sourire=.14, age='senior'),
    'female-adult-13': dict(manteau='manteau', manteau_toujours=1, sac=1, haut=[], bas=[3, 5], sourire=.2, vieillit='security-male-01', age='senior'),
    # trois femmes âgées : mêmes corps que d'autres avatars (VARIANTES), cheveux gris et rides (voir textures.agee)
    'female-agee-02': dict(manteau='manteau', manteau_toujours=1, sac=1, haut=[5, 7], bas=[1, 2], bas_boite=[(0, .52, .32, .76), (.68, .52, 1, .76)], colle=[([3, 4, 5, 6], [(0, .755, .32, 1), (.68, .755, 1, 1), (0.1, 0.12, .35, .3), (.65, .12, .9, .3)], (38, 36, 40), .5)], sourire=.24, vieillit='security-male-01', age_par=dict(rides=.85, gris=.86, clair=54), age='senior'),
    'female-agee-09': dict(manteau='manteau', sac=1, haut=[2, 3, 4], bas=[0, 1], sourire=.26, vieillit='security-male-01', age_par=dict(rides=1.05, gris=1, clair=66), age='senior'),
    'female-agee-03': dict(coin=dict(glasses=(.379, .684, .215, .109)), manteau='manteau', sac=1, haut=[1, 2, 3, 4, 5], bas=[0, 2], sourire=.18, vieillit='security-male-01', age_par=dict(rides=.9, gris=1, clair=70), age='senior'),
    # police et secours (services inventés : aucun insigne réel)
    'police-male-01': dict(haut=[], bas=[], echarpe=0, telephone=0, parapluie=0, sourire=.04, role='police', retire=('equipment', 'pistol'), gilet=1, ceinture=1,
        efface=[(.105, .490, .190, .555), (.810, .485, .895, .565), (.385, .360, .447, .400), (.550, .360, .617, .400)], uniforme=dict(corps={}, brassard=dict(cote='L'), tete=[(.13, .54, 1, 1)])),
    'police-male-02': dict(haut=[], bas=[], echarpe=0, telephone=0, parapluie=0, sourire=0, role='assaut', retire=('opacity',), garde=('equipment',), peau=(200, 146, 118), oeil=(.5, .058), coin=dict(helmet=(0, .53, .60, .46), equipment=(.61, .53, .38, .46)),
        efface=[(.43, .245, .57, .315), (.39, .425, .485, .47)], ecrit=[('POLICE', (.435, .255, .565, .305), (214, 216, 218), 180), ('POLICE', (.395, .43, .48, .465), (214, 216, 218), 0)], uniforme=dict(corps=dict(depuis='noir', cible=(21, 24, 33), force=.9), zone=[(0, 0, 1, .735), (0, .4, .32, .87), (.68, .4, 1, .87)], tete=[(0, .44, 1, 1)], tete_=dict(depuis='noir', cible=(20, 23, 31), force=.85))),
    'medical-male-02': dict(haut=[], bas=[], echarpe=0, telephone=0, parapluie=0, sourire=.12, role='secours', efface=[(.39, .275, .61, .335), (.545, .475, .605, .55), (.825, .49, .885, .575)], ecrit=[('SECOURS', (.405, .283, .595, .328), (236, 238, 240), 180)]),
    'medical-female-03': dict(haut=[], bas=[], echarpe=0, telephone=0, parapluie=0, sourire=.16, role='secouriste', efface=[(.39, .275, .61, .335), (.545, .475, .605, .55), (.825, .49, .885, .575)], ecrit=[('SECOURS', (.405, .283, .595, .328), (236, 238, 240), 180)]),
    'fire-male-05': dict(haut=[], bas=[], echarpe=0, telephone=0, parapluie=0, sourire=.05, role='pompier', retire=('opacity',), coin=dict(helmet=(.36, .73, .63, .26)), efface=[(.43, .215, .57, .265), (.53, .475, .60, .50), (.09, .575, .175, .655), (.82, .575, .905, .655)], ecrit=[('POMPIERS', (.42, .215, .58, .26), (226, 226, 214), 180)]),
    # personnages de l'histoire (jamais tirés au hasard dans la foule)
    'security-male-01': dict(manteau='manteau', sac=1, haut=[3, 4, 5], bas=[0, 1], retire=('equipment',), efface=[(.115, .485, .195, .565), (.815, .485, .895, .565), (.52, .43, .60, .48)], sourire=.12, role='histoire', age='senior'),
    'business-male-04': dict(manteau='manteau', sac=1, haut=[3, 4, 5], bas=[0, 1, 2], sourire=.16, role='histoire'),
    'female-adult-12': dict(manteau='doudoune', sacados=1, sac=1, haut=[0, 1], bas=[0, 1], efface=[(.52, .55, .62, .66)], colle=[([3, 5, 7], [(0, .74, .33, 1), (.67, .74, 1, 1)], (34, 40, 54), .5)], sourire=.1, role='histoire'),
    'wood-male-01': dict(manteau='parka', haut=[4, 7, 8], bas=[3, 5], sourire=.2, role='histoire'),
    'construction-male-02': dict(haut=[2, 3, 4], bas=[1, 2, 3], coin=dict(helmet=(.66, .74, .33, .25)), echarpe=0, parapluie=0, sourire=.04, role='histoire'),
    'male-adult-08': dict(manteau='manteau', sac=1, haut=[4, 7, 8], bas=[1, 2, 3], sourire=.3, role='histoire'),
    'business-male-03': dict(manteau='manteau', sac=1, haut=[0, 1, 2, 3], bas=[0, 1, 2, 3], sourire=.24, role='histoire'),
}
