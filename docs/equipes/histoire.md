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

## Outils
- `tools/histoire/compile.mjs` : scènes -> JSON pour SON, `pack.js` et `ambiance.js` pour le jeu. Signale parenthèses, répliques trop longues, numéros répétés.
- `tools/histoire/verifie.mjs` : vrais verbes, faux monde. Lieux, points d'intérieur, règle 4 d'EXACTITUDE, répliques jamais dites, blocages, reprise à chaque point de passage, durées, variété.
- `tools/histoire/joue.mjs` : vrai moteur sous Node, pilote automatique. `--choix=b,ben,basile`, `--echec=<point>`, `--bavard`.
- `node tools/photo.mjs lab/histoire.js h00-21,h12-126` : une réplique précise à l'image, décor simple. `jeu.systemes.get('histoire').essai('h00', 21)` fait la même chose dans n'importe quelle page.
- `tools/histoire/place.mjs "nom:x,z"`, `tools/histoire/repertoire.py cherche "mot"` : carte.
