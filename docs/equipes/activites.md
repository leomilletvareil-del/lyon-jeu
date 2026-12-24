# Activités et économie : référence

Tout ce qu'on fait entre deux missions. Code : `src/activites/`, un système de jeu (`src/activites/systeme.js`), objet commun `jeu.activites`. Aucun fichier à télécharger : tout est calculé ou dessiné par le code, rien ne pèse au départ. Textes dans `src/activites/donnees/`, ton de `docs/histoire/bible.md`.

## 1. Ce qui se joue
| Module | Contenu | Où |
|---|---|---|
| `petanque` | vraie physique des boules, pointer, porter, tirer, mesurer ; cinq adversaires, 7 ou 13 points, mise | vrais terrains : place Tabareau, place Colbert, Grande-Côte, Bellecour |
| `courses` | trois courses de nuit en voiture, une montée, deux à vélo ; adversaires, portes, classement, mise ; tricher coupe le pot en deux ; la police peut s'en mêler | départs sur la carte |
| `photo` | magazine inventé « De Traviole » : seize commandes, la photo est vraiment jugée (sujet, taille, netteté, lumière, cadrage) ; une couverture toutes les trois photos | points de vue réels |
| `metiers` | Zou (voiture avec chauffeur : douze clients qui parlent, humeur, avis, pourboire) ; Debout les colis (quatre livraisons, objets fragiles) | gare Saint-Paul, Bellecour, Croix-Rousse ; Terreaux, Saint-Georges |
| `sport` | La Fonte : tapis, barre, sac ; une séance de chaque par jour ; endurance, force, coffre changent la course, les coups, la vie | 31 rue Ferrandière |
| `style` | trois magasins, essayage en direct, garde-robe chez soi ; le barbier Coupe-Gorge change le signalement et lâche des rumeurs | Fripe Canut, BITUME, Maison Valcourt, rue Tupin |
| `biens` | cinq commerces inventés dans de vrais locaux vides (caisse, stock à ravitailler, visiteurs à raccompagner, agrandissements) ; logements à acheter (lit, coffre, garde-robe) | Terreaux, rue Gentil, Saint-Jean, rue de l'Angile, Croix-Rousse ; quai Saint-Antoine |
| `collections` | cinquante lumignons ; Carnet de Lyon : dix histoires vraies, vérifiées et sourcées (`donnees/histoires.js`) | partout, à pied |
| `rue` | dix-neuf événements de rue, ajoutés à ceux de HISTOIRE | au hasard, devant le joueur |
| `parachute` | « Le grand pas » : le vol et le corps sont ceux de MOUVEMENT (`r.actions.parachute`), avec les commandes ordinaires (sauter, tourner, avancer plonge, reculer freine) ; ici la passerelle, la voile dessinée, les trois marques et le vent qui porte jusqu'à elles. La tour est un bloc plein dans le plan : `ajoure()` l'abaisse le temps du saut | montée Nicolas-de-Lange ; parvis Saint-Jean, place Saint-Paul, jardin sous la basilique |
| `bar` | neuf fléchettes chacun sur une vraie cible (cotes officielles, main qui tremble, se stabilise, puis fatigue) et bras de fer (pousser, souffler, attaquer) ; six habitués | les trois bars de BOUTIQUES, points `flechettes` et `bras_de_fer` |
| `bourse` | « La Corbeille », bourse de poche : huit sociétés inventées, un cours par heure du jeu, une rumeur à la fois (vraie deux fois sur trois), et la ville qui pousse les cours (vitres cassées, voitures détruites, parties de boules…) ; 4 000 € au plus par société, 1 % de commission | téléphone |
| `applis` | téléphone : Sorties (tout ce qu'on peut faire, du plus proche au plus loin), Zou, De Traviole, Affaires ; `A.ragot(texte)` ajoute un billet à Bajafle | téléphone |
| `accroches` | les gens du récit appellent pour une activité ou réagissent après (textes de HISTOIRE, `docs/histoire/accroches.md`) : un appel par quart d'heure, jamais deux nouveautés le même jour, silence pendant les deuils ; réputation des clans | |
| `reperes` | stands de tir d'ARMES sur la carte ; rumeurs du barbier (`A.rumeur()`) | armuriers |

## 2. Ajouter une activité
Un module neuf commence dans `EN_ESSAI` (`systeme.js`) : il n'est jamais chargé pendant une partie, seulement par `await jeu.activites.branche('nom')`. Joué de bout en bout dans la vraie page, sa ligne passe dans `MODULES`.

Une ligne dans `MODULES` (`systeme.js`) et un fichier qui exporte `creer(jeu, A, { bruits })` -> `{ maj?(dt), sauve?(), charge?(o), dispose?() }`. Une activité en panne est écartée, les autres continuent.
```js
A.epingle({ cle, x, z, ic, nom, sous, texte, action, heure: [h0, h1]?, si?(), r?, voiture?, halo?, couleur?, priorite? }) // carte, halo au sol, invite E ; nom, sous, couleur, action peuvent être des « get » ; rend { retire() }
A.joue({ id, titre, *recit(m) { … return { gain, texte, banniere: false }; } })    // un récit de mission caché de la liste, mêmes verbes (m.va, m.choix, m.attend, m.acteur…)
A.cmd.prend({ quitte }) … A.cmd.tient, .appui, .lache, .second, .cran, .dx, .dy … A.cmd.rend()   // mêmes commandes au clavier, à la souris, à la manette et au doigt
A.ecran.ouvre({ score, crans, plan, boutons: { a, b } }), .jauge(v, [z0, z1], texte), .note(t), .aide([[touche, texte]]), .ferme()
A.parle(acteur | { nom, voix }, texte), A.moi(texte), A.paie(n, raison), A.record(cle, v, 'haut' | 'bas'), A.fait(cle, n), A.banniere(titre, texte, gain)
cadre(jeu, { angle, dist, vise, cote, fov })    // cadre.js : la caméra cherche le côté dégagé autour du personnage ; .regle(), .ferme()
```
Événement émis à chaque fin : `activite { genre, gagne, … }` (`petanque`, `course`, `photo`, `zou`, `colis`, `sport`, `tenue`, `coiffeur`, `achat`, `caisse`, `ravitaillement`, `defense`, `lumignon`, `histoire_vraie`, `parachute`, `caisse_perdue`, `flechettes`, `bras_de_fer`, `bourse`). Sauvegarde : `save.activites` (records, faits, un objet par module).

## 3. Règles tenues
- Un lieu inventé ne prend que des locaux relevés vides et **sans enseigne sur les photos récentes** (`public/ville/devantures/vides.json` : champ `enseigne` absent ; date de relevé en commentaire). À revérifier quand DEVANTURES met la liste à jour : `node tools/activites/joue.mjs biens` le contrôle ou des lieux de BOUTIQUES. Les vrais commerces servent de repère ou d'arrêt, jamais de cible.
- Terrains de pétanque, points de vue et rues : OpenStreetMap et relief du jeu. Histoires vraies : page citée, phrase réécrite.
- Aucun prix réel, aucun argent réel. Une chose à la fois : pas d'offre de mission pendant une activité.

## 4. Essayer
```bash
node tools/activites/joue.mjs petanque courses photo zou colis sport style biens collections bourse [--cle saone] [--contre dede] [--bavard]   # sans image, dans le vrai moteur, 10 à 60 s
tools/activites/film.sh petanque|sport|style|rue|parachute|bar [--mode vise] [--n 24]   # gestes et cadrages, vrais personnages, sans navigateur -> shots/gens/film/act_*.jpg
node tools/activites/lots.mjs petanque,course:saone,zou,colis,photo,sport,style,biens,tel,parachute,bar,bourse,carnet,carte [--doigt] > /tmp/lots.json ; tools/ferme/images.sh activites shots/activites/x "$(cat /tmp/lots.json)"   # joué dans la page, aux vraies touches ou au doigt
```
`tools/activites/page.js` : le pilote qui joue dans la page (`__act`). Le film trouve les fautes que les essais sans image ne voient pas (`A.image` est vrai).

## 5. Limites connues
- Montée de Choulans et tunnel de la Croix-Rousse : hors de la zone ouverte d'office, courses à faire quand toute la ville s'ouvrira ; de même pour le loft et le dernier étage (déjà prêts dans `donnees/biens.js`).
- Le bonnet de Zef cache ses cheveux : la coupe change le signalement, pas l'image. Il faudrait une teinte et une coupe de cheveux à MOUVEMENT.
- La salle de sport de BOUTIQUES est encore une pièce provisoire : tapis et sac sont posés par `sport.js`, et s'effacent dès que le lieu est `pret`.
