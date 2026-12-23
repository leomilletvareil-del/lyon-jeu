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
Avec `dv`, le dessin suit la mesure (fonction `mesuree`, `devantures.js`) ; sans `dv`, il suit le style de l'immeuble et le métier. `tex` sera lu quand les premières photos arriveront (atlas à la carte).

## Comment ça marche
- Un ouvrier par module (`ouvrier.js`) fabrique la géométrie d'un immeuble en 10 à 20 ms ; trois appels de dessin pour toute la rue (`BatchedMesh` : opaque, vitrines, lettres). Deux niveaux : à moins de 46 m (moulures, poignées, tasseaux) et jusqu'à 132 m.
- Derrière les glaces : une pièce par métier (`interieurs.pk`), rendue par Blender avec sa profondeur, lue en vraie perspective par le nuanceur. Un métier sans rendu prend une pièce voisine (`VOISINE`, `metiers.js`), jamais un autre métier.
- `uEtat` : petite texture, une ligne par immeuble, une colonne par boutique (rideau, lampes).
- Sol : trottoir réel (`relief`), pentes comprises. Tout ce qui dépasse de la façade s'efface en trame à moins de 1,35 m de la caméra.
- Teinte des murs : fonction `enduit` de FAÇADES-3D, pour que le rez-de-chaussée ait l'albédo des étages.

## Essais et fabrication
`node tools/boutiques/essai.mjs [secteurs] [détail]` (sans image, 10 s) ; `python3 tools/boutiques/horaires.py` ; pièces : `tools/verrou.sh --fond python3 tools/boutiques/interieurs.py <noms>` puis `python3 tools/boutiques/pieces.py` ; matières ambientCG sans archive : `python3 tools/boutiques/acg_loin.py Wood066`.
Pour FAÇADES-PHOTO : `s` et `rd.y` à partir du relief devant la façade, `rd.y` au moins 3,2 m au-dessus du sol ; pas de `rd` aux pans de mur en étage.
