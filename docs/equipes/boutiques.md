# Équipe BOUTIQUES : toute la bande du rez-de-chaussée

Code : `src/boutiques/`. Données : `public/assets/boutiques/` (3 Mo). Outils : `tools/boutiques/`. Page d'essai : `lab/boutiques.js` (devantures seules), `lab/interieurs.js` (vrai jeu, caméra libre).
Règle : `docs/EXACTITUDE.md`. Le nom, le métier et la place d'un commerce viennent de `rd.lots` (FAÇADES-PHOTO) puis du relevé de DEVANTURES ; un lieu inventé ne prend jamais la place d'un commerce nommé (garde-fou `insere`, `ouvrier.js`).

## Pour les autres équipes : `jeu.M.boutiques`
```js
maj(dt, camera); await force({x, y, z}); ambiance(etat); dispose(); stats
portes(x, z, r)      // [{ x, y, z, cap, l, h, nom, genre, ouvert, vide, ent }]   ouvert = d'après les vrais horaires ; ent = clé du lieu où l'on entre
vitres(x, y, z, r)   // [{ x, y, z, L, H, nx, nz, brisee }]      vitreA(x, y, z) -> le carreau à ce point, ou null
casse({ x, y, z })   // brise le carreau ; fait tout seul à l'événement `vitre`, et quand une voiture entre dedans (`choc`) ; alarme 38 s, événement `alarme { genre: 'boutique' }`
repare()             // tout est neuf (nouveau jour, reprise)
matiereA(x, y, z)    // 'verre' ou null : pour W.rayon
terrasses(x, z, r)   // [{ x, y, z, cap, type: 'terrasse' | 'vitrine' | 'serveur' }] : y = sol, assise à 0,45 m
obstacles(x, z, r)   // [{ x, y, z, dx, dz, cap, leger, h, matiere }] : tables, pots, étals (demi-tailles)
await perce(cle, true)   // l'intérieur réel d'un lieu est là : vraie vitre, porte ouverte (utilisé par les intérieurs)
```
Les boutiques **ouvrent et ferment** à l'heure du jeu : le rideau s'enroule en six secondes, les lampes s'allument, la lueur tombe sur le trottoir. Jour de la semaine : `jeu.jourSemaine` (0 = lundi) s'il existe, sinon `(jeu.jour + 1) % 7`.

## Relevé des devantures (équipe DEVANTURES) : format figé le 23 décembre, 10 h 45
`public/ville/devantures/d_I_J.pk` (couche `devantures/d` du sommaire `ville/index.json` ; écrit par `tools/ville/paquet.py`, `ecrit`), entrée `lots` de type `json.gz` :
```js
{ v: 1, im: { "69382AK43": [ {                 // immeuble -> ses façades relevées
    o: [x, z], L,                              // origine et longueur de la façade, comme dans s_I_J.pk (retrouvée à 1,2 m près)
    y,                                         // haut du rez-de-chaussée (rd.y), utile seulement si la façade n'a pas de rd
    lots: [ {                                  // REMPLACE rd.lots de cette façade : tous les lots, portes d'allée comprises
      u0, u1, t, nom, cat, cuisine, terrasse, te, num, pt,     // champs de rd.lots (docs/IMMEUBLES.md)
      ho: 'Tu-Sa 09:00-12:30,14:00-19:00',     // horaires OpenStreetMap tels quels ; absent : heures habituelles du métier
      etat: 'ouvert',                          // 'vide' et 'travaux' : aucune enseigne, rideau ou vitrine nue ; 'ferme' : rideau baissé en permanence
      conf: 2,                                 // 2 sûr, 1 probable, 0 à vérifier
      dv: {                                    // mesures sur photo ; u en mètres comme les lots, hauteurs = altitudes absolues comme rd.y
        bandeau: [u0, u1, y0, y1],             // enseigne
        coffre: [r, g, b], mat: 'bois' | 'metal' | 'pierre' | 'crepi' | 'carrelage' | 'verre', saillie: 0.06,
        fond: [r, g, b], let: [r, g, b],       // fond du bandeau s'il diffère, couleur des lettres
        portes: [[u0, u1, y0, y1], …], glaces: [[u0, u1, y0, y1], …], menuiserie: [r, g, b], soub: [r, g, b],
        store: { y, av, c1: [r, g, b], c2: [r, g, b] | null } | null, rideau: 'lames' | 'grille' | null, drapeau: [u, y] | null,
        tex: [page, x, y, l, h]                // photo du bandeau dans l'image `p<page>` (WebP 1024 x 1024, même paquet), en pixels
      } } ] } ] } }
```
Avec `dv`, le dessin suit la mesure (fonction `mesuree`, `devantures.js`) ; sans `dv`, il suit le style de l'immeuble et le métier. `inc: 1` ou pas de `nom` : devanture neutre, aucun texte.

### Devantures en vraie photo (23 décembre, 21 h) : `photo` sur la façade
```js
photo: [ { p, x, y, l, h, u0, u1, y0, y1 } ]   // un ou plusieurs morceaux par façade ; x, y, l, h en pixels dans la page nette ; u en mètres, y en altitude absolue
```
- Page nette `public/ville/devantures/r_I_J_<p>.webp` (2048 x 2048, avec transparence) et page lointaine `b_I_J_<p>.webp` (quatre fois plus petite, mêmes coordonnées divisées par 4). Une image rangée dans le paquet `d_I_J.pk` sous `r<p>` / `b<p>` est lue aussi.
- `photographiee` (`devantures.js`) habille **lot par lot** : mur, enseigne et menuiseries viennent de la photo ; `dv.glaces` et `dv.portes` sont percés dans le mur (retrait 13 cm), avec la glace, son reflet et la pièce du métier derrière ; `dv.pleines` reçoit un chambranle en relief ; `dv.bandeau` avance de 7 cm ; `dv.store` devient une banne en volume. Cinquième nombre d'une glace : flèche de l'arc. Un lot à cheval sur deux morceaux est cousu. Lot non couvert = mon dessin habituel.
- La transparence d'un vitrage non percé se dessine en verre sombre. La nuit, le bandeau s'éclaire avec les lampes de la boutique.
- **Hauteur** : un lot photographié monte jusqu'à `photo.y1` (au-dessus de l'enseigne), 3 cm devant le mur des étages, sans couvrir les fenêtres ni les balcons du premier (`l.haut`, `ouvrier.js`) ; le cordon de pierre suit cette hauteur.
- `photos.js` : **un seul atlas** (4096 x 4096 en haute, 4096 x 2048 en moyenne, 2048 x 2048 en légère) à trois zones, devantures de près (moins de 44, 30 ou 24 m), les mêmes de loin, bandeaux seuls (`dv.tex`). Les plus lointaines cèdent leur case. Une page est décodée à côté puis découpée : deux devantures par appel partent à la carte graphique, jamais la page entière. **Envoi en octets** (`photos_octets.js`, `ouvrier_photos.js`) : l'ouvrier rend chaque case à sa taille, réduite et compressée (BC3), et la carte ne reçoit que des octets ; Safari ne s'arrête plus à chaque image, et l'atlas passe d'environ 59 à 15 Mo. Vu en image aux deux niveaux ; `?octets=0` reprend l'ancien envoi (`photos.js`). Aucune texture de plus par programme : 15 au plus (limite de l'iPhone : 16).

## Comment ça marche
- Un ouvrier par module (`ouvrier.js`) fabrique la géométrie d'un immeuble en 10 à 20 ms ; trois appels de dessin pour toute la rue (`BatchedMesh` : opaque, vitrines, lettres). Deux niveaux : à moins de 46 m (moulures, poignées, tasseaux) et jusqu'à 132 m.
- Derrière les glaces : une pièce par métier (`vitrines.pk`, 0,8 Mo), rendue par Blender. Deux calques : les objets proches de la glace, rattachés chacun à un plan (quinze au plus : de face, horizontaux, de côté) que le rayon coupe exactement, et le fond sans eux, rebouché, plaqué sur les murs de la pièce. Aucun pas à pas : pas de hachures, coût fixe, même sur téléphone ; au loin, un seul plan moyen (`lisPiece`, `nuanceurs.js`). De jour le fond est presque noir et la marchandise de devant éclairée ; la façade d'en face ne se reflète au soleil que si le soleil est derrière nous (`uSol`). Un métier sans rendu prend une pièce voisine (`VOISINE`, `metiers.js`), jamais un autre métier.
- `uEtat` : petite texture, une ligne par morceau dessiné, une colonne par boutique (rideau, lampes, cases des photos ; voir `ETATS`, `maille.js`).
- Nuit : ouverte, la boutique est pleinement éclairée ; fermée, elle garde sa vitrine allumée toute la nuit (`lampes`, `index.js` ; `veille`, `metiers.js`), sauf une sur vingt à une sur sept qui baisse son rideau ; deux enseignes sur trois restent éclairées. « Nuit » dans le menu met l'horloge à 22 h (`src/jeu/temps.js`). Lumière au sol : vraies lampes à moins de 46 m (haute) ou 27 m (moyenne), `lueur` (`devantures.js`, `T.LUEUR`) ailleurs et sur téléphone : quatre mètres collés au sol, blanche ou chaude selon le commerce ; force : `LUEURF`, `nuanceurs.js` (.42 en légère, .20 ailleurs). Une racine ou une puissance d'un nombre négatif y donne des tirets blancs sur certaines cartes : tout est borné par `clamp`.
- **Quatre paliers** (`REGLAGES`, `index.js`) : complète (`r1`), simplifiée (`r2` = portée du volume des façades : au-delà, leur mur lointain couvre le rez-de-chaussée), et la nuit seulement, jusqu'à `r3` (300, 220, 160 m), la vitrine éclairée et sa lueur seules, 5 cm devant l'image lointaine (`lointaine`, `det` 0, `niv` -1 : 4 triangles par glace). Une façade encore lointaine à plus de 30 m (`M.facades.palierDe`) prend ce palier aussi.
- **Ombres** : au-delà de la cascade de 14 m, seul ce qui dépasse de la façade (bannes, enseignes, terrasses) est dessiné (`Tas.range`, `av`) ; rien dans la cascade de plus de 60 m. Immeubles cachés par la rue (`ctx.cache`) : pas dessinés pour le joueur, gardés dans les ombres.
- **Mémoire de la carte** (niveau haut, environ 115 Mo au lieu de 294) : pièces, fonds et décors sont compressés au chargement (`serre.js` : BC1, BC3, ou ETC1 sur téléphone) par deux à quatre ouvriers d'appoint, arrêtés ensuite. Les étiquettes de plan des vitrines sont une image à part, exacte (`uEti`, un octet, sans réduction) : une étiquette compressée ou mélangée enverrait le regard sur le mauvais plan. Atlas des photos : 4096 x 2816.
- **Monuments** : aucun rez-de-chaussée sur les immeubles qu'un monument modélisé remplace (`ids_batiments` d'`emprises.json`, clés présentes dans `monuments.json`) ; la liste est relue à chaque départ (`R.sans`).
- **Couleur du mur** : `rd.tm` (mesurée au rez-de-chaussée par FAÇADES-PHOTO) passe devant celle de l'immeuble (`duRez`, `ouvrier.js`).
- **Métier d'un commerce** : `met('métier', 'types OpenStreetMap…')`, `metiers.js`. Un type absent de la liste donne `technique`, une salle claire sans objet trompeur, jamais une vitrine de vêtements.
- Bannes : 92 % des cafés et restaurants ; trop basses sous l'enseigne, elles passent au-dessus et portent le nom.
- Portes cochères et traboules : vantaux fermés tant que le fond posé à 1,20 m par FAÇADES-3D mure les passages (`R.passages`, `ouvrier.js`).
- Sol : trottoir réel (`relief`), pentes comprises. Tout ce qui dépasse de la façade s'efface en trame à moins de 1,35 m de la caméra.
- Teinte des murs : `enduit` de `src/facades/teinte.js` ; un immeuble étalonné (`co: 1` sur la tuile, ou `tv`) garde sa couleur relevée, le style ne donne que la nuance de la pierre.

## Essais et fabrication
`node tools/boutiques/essai.mjs [secteurs] [détail]` (sans image, 10 s) ; `node tools/boutiques/trous.mjs 2_3 [détail] [immeuble]` (projette chaque façade de face, de biais et de haut : toute case que rien ne couvre est un trou) ; `python3 tools/boutiques/horaires.py` ; pièces : `tools/verrou.sh --fond python3 tools/boutiques/pieces_vite.py <noms>` puis `python3 tools/boutiques/pieces.py` ; matières ambientCG sans archive : `python3 tools/boutiques/acg_loin.py Wood066`.
Pour FAÇADES-PHOTO : `s` et `rd.y` à partir du relief devant la façade, `rd.y` au moins 3,2 m au-dessus du sol ; pas de `rd` aux pans de mur en étage.
