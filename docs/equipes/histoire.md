# Équipe HISTOIRE : récit, missions, personnages, répliques

Bible : `docs/histoire/bible.md`. Carte des missions : `docs/histoire/missions.md`. Textes : `docs/histoire/scenes/*.txt` (la source, à la main). Code : `src/histoire/`.

## Ce que le jeu trouve
| Objet | Contenu |
|---|---|
| `jeu.personnages` | `courant` (`{ cle, nom, avatar, habits, voix, competence }`), `liste` (trois cases : Zef, **vide**, Fine), `peut(cle)`, `await passe(cle, { lieu })`, `impose(cle, tenue?)`, `tenue(cle, { avatar, habits })`, `ouvre(cle)`, `roue()` (touche K). Événement `personnage { cle, avant }` |
| `jeu.histoire.replique(genre, { humeur })` | une phrase de la rue : `{ texte, cle, qui, geste }` ou `null`. `passants` : peur, colere, indifference, galant, potins, meteo, foot, travaux, immobilier, arme, voleur, salut, apres_fait, clans. `police` : sommation, arrete, poursuite, radio, planton, passant, scene, jo. Clans : menace, garde, cris. Quartier, nuit, pluie et matin se mêlent aux potins |
| `jeu.histoire.cris(acteur)` | cris de combat, forme des `CRIS` d'ARMES, ou `null` |
| `jeu.histoire.clan(x, z)` | à qui est ce trottoir : `soyeux`, `mutuelle`, `mariniers`, `bienveillance` ou `null` |
| `jeu.histoire.membre(clan)`, `vehiculeDe(clan)`, `clans` | fiche d'acteur (avatar, tenue, arme, vie) ; `{ modele, couleur }` ; données complètes (`src/histoire/clans.js`) |
| `jeu.histoire.relation(clan, delta?)`, `humeur(clan)` | -100..100 ; ennemi, hostile, mefiant, cordial, ami. Événement `relation { clan, valeur, delta, humeur }` |
| `jeu.histoire.messagerie()`, `appli(cle)`, `astuce()` | le message non lu de Zef ; applications `bajafle`, `debaroule`, `pigeonnier`, `fourchette`, `zou`, `serenite` ; phrase d'écran de chargement |
| `jeu.histoire.apres(fichier, bloc, s)` | message ou appel livré quand tout est calme |
| `jeu.histoire.rue` | petites choses qui arrivent dans la rue, hors mission (douze événements, `src/histoire/rue.js`) : `essai('mime')`, `actif`, `courant` ; événement `rue { id, etat: 'debut' \| 'fin', ok }` ; `reglages.rue === false` les coupe |
| `jeu.histoire.portes` | les quarante et une portes de la Grande Traboule (`src/histoire/portes.js`) : une fois le trousseau trouvé, « Essayer la clé n », puis « Prendre le passage » vers n'importe quelle porte ouverte. `ouvertes`, `connues()`, `place(n)`, `ouvre(n)` ; événement `porte { n, total }` |
| `jeu.histoire.antenne`, `disque(station)` | ce que disent les radios au volant (`antenne { actif, station, bloc, qui, cle }`, puis `parle`), bulletins sur ce que le joueur vient de faire ; `disque('Saône FM')` -> `{ artiste, titre }` |
| `jeu.histoire.monument(o)` | le Gros Caillou sur son socle (187, −1868) : `{}`, `{ faux, nez }`, `{ sans: true }` |
| `jeu.histoire.apprend(cle)` | conseil de commande, une seule fois par partie, écrit pour ce que le joueur tient en main (`competences.js`, `CONSEILS`) |
| `jeu.histoire.jour(d)` | avance l'horloge au prochain jour voulu (0 = lundi) ; chaque mission a le sien (`missions/index.js`, `JOURS`) |
| `jeu.histoire.cleDe(qui, texte)` | clé d'une réplique, donc nom de son fichier de voix |

Événements émis, à prendre ou à laisser : `titre`, `acte { n, nom }`, `siffle { qui, notes, x, z }`, `cloches`, `eclairage { actif }`, `piano { x, z, joue, juste }`, `corde`, `oreille { actif | indice }`, `debaroule { actif }`, `foreuse`, `rame`, `inondation`, `recit { actif }` (on est dans ce que Zef raconte), `decision { cle, valeur }`.
Sauvegarde : `save.histoire` (personnages, téléphone), `save.recit` (choix et faits : `basile`, `loic`, `casse`, `voix`, `table`, `gaston`…), `save.relations`.

## Répliques (équipe SON)
`src/histoire/repliques/*.json` : `[{ cle, qui, texte, jeu, contexte, bloc, genre?, avec?, nom? }]`. `cle` = nom du fichier de voix, ne change jamais. `jeu` = intention. Voix : `src/histoire/personnages.js`, champ `voix`. Pendant le jeu, l'événement `parle` porte `e.cle`.
Règle des trois notes (mi, sol dièse, si) : on n'en entend que deux avant la mission 26. `docs/histoire/bible.md`, § 15.

## Écrire une mission
1. Le texte d'abord : `docs/histoire/scenes/h13.txt`, puis `node tools/histoire/compile.mjs h13`.
2. `src/histoire/missions/h13.js`, inscrit dans `missions/index.js`. Une mission = verbes de JEU (`m`) + couche d'écriture (`h = aide(m, 'h13')`, `recit.js`) : `h.cause` (bavardage interruptible), `h.scene` (cadrage automatique), `h.facade`, `h.tel`, `h.sms`, `h.trajet`, `h.agit`, `h.agitUn`, `h.entre`, `h.ellipse`, `h.devient`, `h.point`, `h.discret`, `h.talonne`, `h.epreuve`.
3. Lieux : toujours par leur nom (`'bouchon'`, `'bourse@auto'`, `'banque:casier_1'`), jamais de coordonnées dans une mission. `src/histoire/lieux.js` suit les vraies portes d'INTÉRIEURS.
4. `node tools/histoire/verifie.mjs h13` (quelques secondes) puis `node tools/histoire/joue.mjs h13` (vrai moteur) et `--vrai` (durées réelles).

- Lumière : `h.scene` pose la nuit, et dans les pièces, une lampe douce à côté de la caméra et une plus froide derrière ceux qui parlent (`projecteurs`) ; `{ lumiere: 0 }` pour s'en passer.
- Trajet : `h.trajet` se conduit en entier ; une fois la conversation finie, une invite « Passer le trajet » apparaît (sauf `passe: false`). `coupe` n'agit que dans le prologue et dans les essais.

- Caméra : `h.scene` donne un cadre (`face`, `epaule`, `duo`, `profil`, `large`, `dessus`), `src/histoire/cadre.js` choisit la place dégagée la plus proche de l'idéal. `h.cabine(v)` : pare-brise. `h.facade` : fenêtre vue de la rue. `h.vue(de, vers, fov)` : caméra posée à la main, y absolu (pièces à étages).
- Missions secondaires et contrats : `ANNEXES` dans `missions/index.js` (`s13`, `s22`, `s24` ; `c1`, `c6` se refont à volonté, `missions/contrats.js`).

## Outils
- `node tools/histoire/joue.mjs h09 --cadres` : note tous les cadrages (0 = visage dégagé ; plus de 0,6 = quelque chose devant).
- `node tools/histoire/joue.mjs --portes` : ouvre et essaie les quarante et une portes. `--rue` : les événements de rue, un par un, avec Zef puis Fine. `node tools/histoire/joue.mjs h00 --vue=21,44` : contrôle d'essai.js avant une photo.
- Images dans le vrai jeu, sur la ferme : `tools/ferme/images.sh histoire shots/histoire/ferme '[{"fumee":["--joue","h00"]}]'` ; à une réplique précise, une vue de `lab/jeu.js` avec `{ essai: ['histoire', 'h00', 21] }`.
- `tools/histoire/compile.mjs` : scènes -> JSON pour SON, `pack.js` et `ambiance.js` pour le jeu. Signale parenthèses, répliques trop longues, numéros répétés.
- `tools/histoire/verifie.mjs` : vrais verbes, faux monde. Lieux, points d'intérieur, règle 4 d'EXACTITUDE, répliques jamais dites, blocages, reprise à chaque point de passage, durées, variété.
- `tools/histoire/joue.mjs` : vrai moteur sous Node, pilote automatique. `--choix=b,ben,basile`, `--echec=<point>`, `--bavard`.
- `node tools/photo.mjs lab/histoire.js h00-21,h12-126` : une réplique précise à l'image, décor simple. `jeu.systemes.get('histoire').essai('h00', 21)` fait la même chose dans n'importe quelle page.
- `tools/histoire/place.mjs "nom:x,z"`, `tools/histoire/repertoire.py cherche "mot"` : carte.


## Depuis le 23 décembre, 21 h : ce qui s'ajoute à la couche d'écriture (`recit.js`)
- `h.tient(ref, f(dt, tenu), { ligne, texte, lache, r, geste, doux })` : touche tenue (au doigt : un appui pour tenir, un pour lâcher) ; fini quand `f` rend vrai.
- `h.echappe(voitures, { ligne, but, bloque, loin, cache, mou })` : semer une voiture qui colle ; elle se lasse, on n'y reste jamais coincé. `h.trace()` retient la route du joueur, `h.suiveur(d, { trace, modele, qui })` y fait naître une voiture avec ses deux hommes.
- `h.repere(ref, X0, Y0, c0)` : `P(X, Y, cap°, Z)` dans le plan d'une pièce ; `h.vue(de, vers, fov, a)` : caméra en points du monde ; `h.vers(a, p)` : tourner quelqu'un ; `h.masque` / `h.demasque` : ce qui bouche l'objectif.
- Scènes : `fixe: true` (personne ne bouge), `a.fixe`, `a.libre`, `si: (réplique, rang) => …`.
- `accessoires.js` : `objet(h, nom, p, { n, rayon, dy, echelle })`, `coque(h, modele, p)` (véhicule posé comme un objet), `eparpille` (des oignons), `crue` (l'eau qui monte), `toile(h, nom, p, { L, H, lumineuse })` (panneaux et projections peints).
- `epreuves.js` : `accorde`, `tisse`, `placeATable`, `compare` (quatre photographies), `digicode` (touches chantantes), `nasse` (la ville est un plateau ; gagnable à tous les coups, prouvé).
- `orchestre.js` (musique qui se tait), `joute.js`, `notes.js` (`talon` : des pas dans le brouillard).
- `jeu.personnages.ferme(cle, raison)` / `rouvre(cle)` : quelqu'un qu'on ne peut plus jouer un temps (Zef en cellule entre h24 et h25). **Jo** (h26) : compétence `regard`.
- Événements émis : `fete { nom: 'lumieres', actif }` (8 décembre : VIE et LUMIÈRE peuvent allumer les fenêtres), `eclairage { actif, raison }`, `decision { cle, valeur }`, `histoire_finie { fin, marcel }`.
- Choix gardés dans `save.recit` : morts_quai (noms), aime, clans, h32_app, film, fin (`acte` | `argent` | `image`), marcel (`tenue` | `lachee`), fini.
- Images plan par plan : `node tools/histoire/plans.mjs --joue h26 --q moyenne` (ferme : `{"outil":"tools/histoire/plans.mjs","args":["--joue","h26"],"garde":"shots/smoke"}`).

### Le 24 décembre, ce qui s'ajoute encore
- `h.pose(q, [x, z, cap])` : pose quelqu'un, ou le joueur, à une place, sur une coupe. `h.scene(b, { debut: { camera, duree }, plans: { 2: { avant: { camera, duree, action }, … } } })` : plans muets, au début ou avant une réplique. `h.scene({ l: [répliques] })` : une liste au lieu d'un bloc.
- `joueur.js` : `h.moi().joue(nom, { boucle, duree })`, `.parle`, `finGeste` : les gestes des acteurs, pour le corps du joueur.
- `cadre.js` : une place est refusée dans un immeuble, dans un accessoire (`m.gabarits`, rempli par `objet` et `coque`), dans la voiture d'un autre ; quelqu'un d'assis est filmé du côté où il est tourné.
- Pendant une scène : à chaque coupe, celui qui parle fait face à celui qui écoute (sauf `fixe: true`, `a.fixe`, `a.libre`) ; l'objectif suit une tête qui se lève ; les passants à moins de deux mètres de la conversation ne sont pas dessinés.
- `accessoires.js` : `chauffe(h, 'couronne')` (fabrique une forme d'avance), `marionnette(h, acteur)` (Gnafron au bout du bras), et de nouveaux objets : couronne, cygne, longuevue, serenite, gueridon, aspirateur, balai, niche. Toiles : ruban, ruban_mardi, douceur.
- `epreuves.js` : `longuevue(jeu, { veut, mode, surPhoto, surVolet, surVie })`.
- Contrôles : `node tools/histoire/franchir.mjs [h33 …]` (un vrai chemin à pied jusqu'à chaque but, dans les pièces) ; `node tools/histoire/plans.mjs --joue h01 --q haute` (une image par plan ; erreurs du navigateur dans le journal).
- Un personnage créé dans une pièce qui n'est pas encore chargée est remis à sa place à l'entrée (`remet`). Ne jamais donner un point de pièce à `regarde` : seulement `{ x, z }`, sinon les gens fixent le plafond.

### Le 24 décembre au matin
- **Preuve qu'une mission se joue** : `node tools/histoire/joue.mjs h12 --honnete` (aucune téléportation ; une ligne « AIDE » quand le pilote a dû être aidé) ; dans le vrai navigateur, `tools/histoire/plans.mjs --joue h12 --honnete --q legere` (à la ferme, jamais derrière `tools/verrou.sh`). `node tools/histoire/franchir.mjs h32b --dehors` : un chemin à pied existe-t-il jusqu'à chaque but de la rue ?
- `h.vide(lieu, r)` : enlève les voitures garées autour d'un point. `h.ecarteRue(gens)` : la circulation se tient à distance ; `h.scene` l'appelle seule, comme `h.vide` autour des caméras posées à la main.
- `cadre.js` : `poteau` (panneaux et réverbères près de l'objectif), `degage(de, vers)` (une caméra fixe se décale d'elle-même ; appelée par `h.vue`).
- `def.libres: ['bloc', …]` : blocs qui dépendent de ce que fait le joueur (le contrôle ne les réclame pas). `def.loin: true` : mission hors du centre, proposée seulement quand toute la ville est ouverte (`missions(ville)`).
- `peinture.js` : `peinture(l, h)` -> `{ g, T, envoie() }`, une texture dessinée, donnée en octets (Safari). `toile(…, { texte })`.
- `studio.js` : `traversant(jeu, { but, secondes })`, casse-tête de meubles ; `note(places)` se vérifie sans écran.
- Un essai sans mains (`essai = !!(m.P.muet || j.faux)`) répond tout seul aux épreuves d'adresse : la mission dit elle-même comment (voir `s15.js`, `s10.js`).
