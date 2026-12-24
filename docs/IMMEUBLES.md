# Les immeubles : données et format

## Source assemblée (pour les outils Python)
Toute la ville, par secteur : `/home/claude/raw/ville/s_I_J.pkl` = `{(i, j) tuile: [immeubles]}`, fait par `tools/ville/immeubles.py A,B` (blocs de 4 x 4 secteurs, A = I // 4, B = J // 4) à partir des sources rangées par `tools/ville/sources.py` (`raw/ville/src/` : maquettes par secteur, OpenStreetMap, BDNB, numéros). L'ancien `immeubles.pkl` (centre seul, un seul fichier) reste lisible mais n'est plus refait.
Immeuble : `{id, adr, an (année), niv (niveaux), log (logements), mur, toit, usage, volets, balcon, menuiserie, nom, c:(x,z), y0, h, emprise (shapely, x/z), style, bdnb, facades:[…], toits:[…]}`.
- `style` : renaissance, classique, haussmann, canut, art_deco, moderne, contemporain (déduit de l'année et du quartier).
- façade : `{cl:'rue'|'cour'|'pignon', o:(x,z) du point u=0, d:(dx,dz) direction de u, n:(nx,nz) normale vers l'extérieur, L, v0, v1, poly:[(u,y)…], trous, sol:(y à u=0, y à u=L) = sol du jeu à 1 m devant le mur, rue:'nom', src:[{tex, M (2x3), err, poly}], boutiques:[{nom, cat, u, cuisine, terrasse, num…}], portes:[(u,type)] (OpenStreetMap), nums:[(u, '12 bis')] = numéros de rue au droit de la porte d'allée, seuils:[(u, largeur, altitude)] = marches des portes relevées à 10 cm, peint:'nom du mur peint'}`. **u va vers la droite quand on regarde la façade depuis la rue** ; la hauteur est l'altitude du jeu (y). Un point du mur = `(o.x + d.x*u, y, o.z + d.z*u)`.
- photo d'un mur : `M @ (u, y, 1)` = coordonnées 0..1 dans l'image `tex`, avec v = 0 en BAS (pixel = `(U*W, (1-V)*H)`). Résolution d'origine : 5 à 8 cm par pixel. Photos aériennes obliques de 2018 : ombres portées, parties basses parfois cachées par le toit d'en face, étirements quand l'angle est mauvais. Les photos d'un arrondissement terminé sont effacées ; `python3 tools/facades/photos.py 8` les reprend.
- toit : `{r:[(x,y,z)…], trous, tex, uv}`.
- immeuble construit après les photos de 2018 : `neuf: 1`, volumes mesurés au laser 2023 (`raw/laser/neufs/`), sans photo ; les immeubles disparus depuis sont retirés. Ses façades sont composées (`syn: 1`) d'après une vraie façade contemporaine, ou en mur-rideau (`mr`) pour les bureaux et les tours.
- `raw/ville/blocs/H_A_B.npy` (+ `.json` : x0, z0, pas) : hauteur des toits au pas de 0,5 m, présente seulement pendant le traitement du bloc.
- En Python : `sys.path.insert(0, 'tools/facades'); from base import *; prepare(I, J); secteur(I, J)`. Sol du jeu : `tools/ville/relief.py`, `Sol().h(xs, zs)`.

## Fichiers du jeu
Par secteur (I, J) :
- `public/ville/facades/s_I_J.pk` : chargé pour TOUTE la ville au démarrage. Contient `t_i_j` (json.gz, une par tuile de 128 m) et les images lointaines `lo_k` (webp).
- `public/ville/facades/p_I_J.pk` : images proches `px_k`, chargées autour de la caméra.

Tuile `t_i_j` :
```
{ v:1, im:[ { id, adr, an, niv, st:style, us:usage, vo:volets, y0, h, te:[r,g,b] teinte moyenne du mur (0-255, sRGB), tt:[r,g,b] teinte du toit,
  f:[ { c:0 rue|1 cour|2 pignon, o:[x,z], d:[dx,dz], L, p:[[u,y]…] contour, tr:[contours des trous], s:[sol à u=0, sol à u=L], r:'nom de la rue',
        px:[k,x,y,w,h]|null   rectangle dans l'image proche k (pixels)   : u=0 au bord gauche, y=v1 au bord haut
        lo:[k,x,y,w,h]|null   idem dans l'image lointaine                 : le rectangle couvre exactement [0,L] x [v0,v1] du contour
        rd:{ y: altitude du haut du rez-de-chaussée, tm:[r,g,b] facultatif : couleur mesurée du mur du rez-de-chaussée, lots:[{u0,u1,t:'boutique'|'porte'|'cochere'|'fenetre'|'garage'|'mur', nom, cat, cuisine, terrasse, te:[r,g,b] couleur de la devanture ou du vantail, num:'12 bis' numéro de rue (portes d'allée), pt:[[u0,u1]…] vraies portes de la boutique}] }|null   (façades sur rue seulement)
        ou:[[type,u,y,w,h,options]…]   ouvertures au-dessus du rez-de-chaussée : u,y = coin bas gauche ; type 'f' fenêtre, 'pf' porte-fenêtre, 'l' lucarne/oculus ;
                                       options {v:'persienne'|'jalousie'|'lambrequin'|'roulant'|0, vf: 0..1 fermeture du volet, cv:[r,g,b], b:'balconnet'|'garde'|0, e:'chambranle'|'fronton'|'cintre'|'linteau'|0, a:0..1 cintrage du haut}
        li:[[type,y,u0,u1,saillie,hauteur]…]   éléments filants : 'corniche','bandeau','balcon','soubassement'
      } ],
  t:[ { p:[[x,y,z]…], tr, m:'tuile_canal'|'tuile_plate'|'ardoise'|'zinc'|'toit_bitume', lo:[k,[[px,py]…]]|null } ] } ] }
```
Clés facultatives : tuile `co: 1` (couleurs étalonnées sur la rue) ; façade `q` (part vraiment vue sur la photo, d'avion ou de la rue), `vr: 1` (complétée ou lue depuis la rue : premiers étages et rez-de-chaussée vrais), `syn: 1` (composée d'après une vraie façade voisine), `mp: 'nom'` (mur peint : l'image proche EST la peinture, ni fenêtre ni rez-de-chaussée à ajouter) ; `mr: { y0, y1, et, tr, al }` (mur-rideau, plus de 60 % de verre : bas, haut, hauteur d'étage, largeur d'un panneau, hauteur de l'allège pleine ; `ou` est alors vide) ; balcon de `li`, 7e champ : garde-corps 'plein', 'verre' ou 'barreaux' (immeubles d'après 1950) ; ouverture `s: 1` (déduite de la grille) ; `rd.dev: 1` (rez-de-chaussée invisible, lots déduits), un seul lot 'mur' = mur aveugle, sans ouverture ; immeuble `mo` (monument), `ch` (souches), `lu` (lucarnes) et `ed` (édicules : cages d'ascenseur, machineries), mesurés au laser 2023 par l'équipe LASER, même forme : `[[x, z, dx, dz, longueur, largeur, y bas, y haut], …]` (`ch` : à défaut de laser, souches retrouvées par leur ombre).
Depuis la version 7, **l'image proche est un mur propre** : couleur unie par zone x moulures, joints et bandeaux (aucune ombre, aucune fenêtre, aucune tache) ; l'image lointaine porte le même mur, les fenêtres exactement sous les rectangles de `ou`, et des devantures simples d'après `rd.lots`.
Toutes les longueurs en mètres (2 décimales), images avec y vers le bas. On peut ajouter des clés, pas changer le sens de celles-ci.

## Partage du travail
- **Équipe FAÇADES-PHOTO** (`tools/facades/`) : produit ces fichiers. Elle remplace l'export provisoire `tools/facades/export_v0.py`.
- **Équipe FAÇADES-3D** (`src/facades/`) : tout ce qui est au-dessus du rez-de-chaussée des façades sur rue, les autres murs en entier, les toits, le lointain, la nuit.
- **Équipe BOUTIQUES** (`src/boutiques/`) : la bande du sol jusqu'à `rd.y` sur toute la largeur des façades sur rue (vitrines, portes d'allée, portes cochères, enseignes, stores, terrasses).
