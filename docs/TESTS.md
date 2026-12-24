# Essais

## Sans navigateur (quelques secondes)
Le jeu entier tourne sous Node avec les versions de secours et sans image. C'est le premier essai à lancer.

```bash
node tools/sims/missions.mjs [taxi,gateau…]   # joue toutes les missions en pilote automatique, voiture et marche
node tools/sims/conduite.mjs                  # reprise, freinage, virages, trajets sur le relief réel
node tools/sims/circulation.mjs [secondes]    # densité, blocages, recouvrements, coût
node tools/sims/police.mjs                    # témoins, arrestations, signalement, poursuite à 4 étoiles, mort
node tools/sims/recit.mjs                     # chaque verbe de mission, reprise après un échec
node tools/sims/rayon.mjs                     # W.rayon comparé à un calcul lent, coût
node tools/sims/bousculade.mjs [graine] [s]   # jeu au hasard : cherche les plantages
node tools/sims/arrestations.mjs [40]         # la police trouve-t-elle un joueur immobile, en quarante lieux ?
node tools/sims/pas.mjs [cle,cle…]            # les lieux de l'histoire, joints à pied avec la vraie collision
node tools/sims/tout.mjs [police,recit…]      # plusieurs essais à la suite, avec un résumé (huit secondes sur la ferme)
node tools/sims/sauvegarde.mjs                # joue, sauve, relance, compare (argent, armes, heure, place…)
node tools/histoire/joue.mjs [h00 h01] [--vrai]   # missions de l'histoire (équipe HISTOIRE)
node tools/sims/libre.mjs [graine] [secondes]  # vingt minutes d'un joueur curieux ; signale « ENNUI … » (coincé, sous le sol, commandes bloquées…)
node tools/sims/ressauts.mjs [0.3] [5]        # marches d'escalier cachées en travers des rues
node tools/sims/murets.mjs                    # murets et garde-corps du vrai sol qui coupent l'axe d'une rue
node tools/sims/mobilier_rue.mjs [1.0]        # mobilier dur dans une file de circulation
# sur le vrai sol dessiné par RUES, au millimètre (tools/sims/sol.mjs, `jeuSansImage({ sol: true })`) : à lancer avant chaque bascule du sol
node tools/sims/rues_sol.mjs [0.35] [5] [--ville] [--depuis x,z]   # toutes les rues de proche en proche : murs et trous
node tools/sims/escaliers.mjs [4] [--brut]    # chaque escalier, monté et descendu
node tools/sims/noms.mjs [dossiers…]          # noms employés sans exister (« j is not defined »), dans tout le code ; l'assemblage le fait aussi
node tools/sims/lots_calcul.mjs               # src/coeur/lots.js dessine exactement les morceaux que three dessinerait (lots_essai.mjs : la même chose en image, dans un navigateur)
node tools/sims/ponts.mjs [nom]               # chaque pont, traversé en voiture avec la vraie physique
node tools/sims/trajets.mjs [0,1]             # Croix-Rousse -> Gerland, Vaise -> Part-Dieu… au volant
node tools/sims/ville.mjs                     # tout Lyon à 200 km/h : durée des pas, mémoire, secteurs
```

Au-delà de dix secondes de calcul : `tools/verrou.sh <commande>` (deux places pour tout le monde).

## Dans le vrai jeu (Chromium sans écran, rendu par le processeur)
```bash
node tools/smoke.mjs                          # accueil, démarrage, première image
node tools/smoke.mjs --sim missions|marche|interface|trousse [--mobile] [--q moyenne]
node tools/smoke.mjs --joue h00,h01 [--vrai]  # l'histoire dans le navigateur, avec les images des scènes
node tools/smoke.mjs --mobile --iphone --memoire --q legere    # grand iPhone simulé, mémoire vidéo par fichier (/tmp/lyon-memoire.txt)
node tools/smoke.mjs --mobile --iphone --webkit --q legere     # dans le moteur de Safari (iPhone, iPad, Mac) ; sur la ferme, il s'installe tout seul
node tools/smoke.mjs --compresse              # avec le code compressé, comme la version publiée
node tools/smoke.mjs --libre 3,700[,nage+pont]    # jeu libre au hasard : graine, secondes, épisodes ; une image par épisode et par ennui, puis qui dessine quoi
node tools/smoke.mjs --ville                  # toute la ville (?ville)
node tools/smoke.mjs --ville --trajets 0,1    # les mêmes traversées dans le vrai jeu, avec des photos
node tools/smoke.mjs --q haute --tardifs 7    # ce qui part trop tard à la carte graphique (nuanceurs, images, formes), lieu par lieu et par équipe
tools/rendu/mac.sh shots/mac_jeu haute 1512x945 chromium,webkit   # l'état actuel sur un vrai Mac de GitHub (20 à 40 min) : étapes du chargement, cinq lieux, première arme, lots, conduite ; « étalon » mesure la machine, à comparer avant de comparer deux essais
node tools/smoke.mjs --chute                  # comme si l'iPhone avait fermé la page : redémarrage allégé
node tools/smoke.mjs --etapes '[{"js":"__game.tp(90,-1060,3)","avance":2,"photo":"terreaux"}]'
node tools/photo.mjs lab/jeu.js bellecour,saint_jean --t 1600x900    # le jeu assemblé, sans interface
```
- La boucle est arrêtée (`?arret=1`) : les essais font avancer la partie (`__game.avance(secondes)`) et dessinent à la demande (`__game.dessine()`).
- Étapes au doigt : `tape` (sélecteur ou point), `doigts`, `glisse`, `leve` ; `ecran` change la taille ; `recharge` sauve, recharge la page et vérifie la reprise. Tout est décrit en tête de `tools/smoke.mjs`.
- `--secours sol,facades` force la version simple d'un module, `--sans gens` l'écarte.
- Captures dans `shots/smoke/` et `shots/jeu/`. L'essai échoue à la première erreur JavaScript.
- Les images par seconde mesurées ici ne veulent rien dire (pas de carte graphique).

## Dans la console du jeu
`__game.tp(x, z, cap, { pied: true })`, `__game.view(x, y, z, cx, cy, cz)` (caméra libre, sans argument pour revenir), `__game.setPreset('nuit')`, `__game.setCam('interieur')`, `__game.setWanted(3)`, `__game.game.lance('taxi')`, `__game.dests`, `__game.state()`.
