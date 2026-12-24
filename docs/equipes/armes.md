# Équipe ARMES : armes, tirs, effets de combat, intelligence des ennemis

Tout est dans `src/armes/`, monté par `src/jeu/systemes.js`. L'objet est `jeu.armes` (= `jeu.systemes.get('armes')`). Noms, formes et chiffres sont inventés ; ce sont des réglages de jeu.

## Les armes (clés)
`poing` · pistolets : `pistolet` (Traboule 9), `gros_pistolet` (Gros Caillou), `revolver` (Le Soyeux), `impulsion` (Lumignon) · `pm` (Bistanclaque) · `pompe` (Le Bouchon) · fusils : `assaut` (Canut), `carabine` (Brotteaux) · `precision` (Belvédère) · lourdes : `mitrailleuse` (Mâchefer), `lance_grenades` (Cochonnet), `lance_roquettes` (La Ficelle) · mêlée : `couteau`, `batte`, `cle`, `matraque`, `pied_de_biche`, `bouteille` · à lancer : `grenade` (Gratton), `fumigene` (Brouillard), `cocktail` (Vin chaud), `bombe` (Praline). Les noms courants (`fusil_a_pompe`, `taser`, `molotov`…) sont acceptés : table `ALIAS` du catalogue.
Accessoires : `point_rouge`, `lunette`, `silencieux`, `chargeur_long`, `lampe`, `laser`. Finitions : `sable`, `olive`, `ardoise`, `brique`, `soie`, `nuit`, `or`.

## Pour les autres équipes
```js
const A = jeu.armes;
A.donne('pistolet', { munitions: 45, accessoires: ['silencieux'], teinte: 'soie', prend: true });   // mission, boutique, cadeau
A.possede(cle); A.retire(cle); A.munitions('fusil' | cle, n); A.prend(cle); A.courante; A.range(true|false);   // range : sans la perdre (cinématique, intérieur)
A.armeVisible();                                                  // témoins (loi)
await A.essai('tir', { arme: 'pompe' });                          // scène d'essai pour une photo (src/armes/scenes.js) ; tout est remis en place au prochain jeu.tp
A.stand.choisit({ cle: 'quincaillerie' }); A.stand.debut('fixe', repere);      // stand de tir
A.sac.trousses++; A.soigne(); A.lanceVite();                      // trousse de secours (roue), grenade sans ranger l'arme (touche G)
A.instantane(); A.restaure(o);                                    // points de reprise
A.tireDe(acteur); A.rechargeDe(acteur); A.meleeDe(acteur, cle);   // appelés par MOUVEMENT
A.lanceVers('grenade', de, vers, entite);                         // projectile en cloche ; A.projectiles.lance({...}) pour le reste
A.feu(equipe(cle), origine, direction, cone, { de });             // un coup sans acteur (hélicoptère, tourelle)
A.feux.flaque(x, y, z, rayon, secondes, de); A.feux.foyer(…);     // feu qui se propage, blesse, s'éteint (pluie, eau)
A.vitres.touche({ x, y, z, nx, nz, objet?: { L, H, x, y, z } }, force);   // étoile puis effondrement ; force >= 3 : tout de suite
A.combat.engage(acteur, cible, { sait, poste: { x, z, r }, profil: 'police'|'assaut'|'garde'|'clan' }); A.combat.arrete(acteur);
A.boutique.ouvre({ titre }); A.boutique.etabli(cle?); A.boutique.coffre(vehicule); A.boutique.epreuves; A.boutique.note(cle, points);
```
- Feu : recettes de particules `flammes` et `flammes_pied` (langues dressées, cœur jaune) : `R.particules.source('flammes', { x, y, z, debit: 26, taille: 1, emission })`, `emission` 0,8 la nuit, 1,6 le jour ; trois sources pour une voiture.
- Son : si `jeu.sonO` (objet Son du jeu) existe, les tirs passent par son mixage (`fx`), sinon par un contexte à part.
- Sensations, où les régler : recul des mains et secousse d'image par arme = `RECUL` et `CAMERA` (`prises.js`), buste du tireur = `EPAULE`, réponse du touché = `reaction()` et `arrete()` (`systeme.js`), rythme des ennemis = fin d'`agit()` et `rafale()` (`combat.js`), aide au doigt = `aide()` (`visee.js`) et `doigt()` (`systeme.js`).
- Rien ne se compile en jouant : une matière nouvelle s'ajoute à `prechauffe()` (`systeme.js`), un son nouveau à `synthese.js`.
- Une explosion : `jeu.bus.emet('explosion', { x, y, z, rayon, force, de })`. Souffle, dégâts, vitres, voitures poussées, feu, image, son : tout en découle. Rayon 7 = grenade, 9 = voiture ou roquette.
- Événements émis : `tir {de, arme, x,y,z, dx,dy,dz, bruit, sourd}` · `recharge {de, arme, duree, vide}` · `arme {cle}` · `lance {de, arme}` · `vitre {x,y,z, L,H, nx,nz}` · `fele {x,y,z}` · `feu {x,y,z, rayon, de}` · `cri {de, texte, quoi, x, z}` · `reddition {qui, a}`.
- Reçus : `impact` (d'une autre équipe : dessiné), `mort`, `degats`, `arrete` (armes confisquées), `monte`, `touche`.
- Difficulté : `jeu.reglages.difficulte` = `'doux' | 'normal' | 'dur'` ; aide à la visée : `jeu.reglages.aideVisee` 0..1 (forte au doigt et à la manette, presque nulle à la souris). Quel que soit le nombre de tireurs, un joueur touché coup sur coup a un répit : au-delà de 24 points encaissés (15 en doux, 40 en dur), les balles suivantes s'écartent et lui sifflent autour, le temps que le compteur redescende de 7 points par seconde (3,5 et 12) : `NIVEAUX[…].souffle` dans `combat.js`.
- Pour une arme en main, MOUVEMENT lit `src/armes/prises.js` ; je pose l'arme avec `corps.attache('mainD')` juste après `gens.maj`.

## Fichiers
| Fichier | Rôle |
|---|---|
| `catalogue.js` | **les réglages à toucher en premier** : dégâts, cadence, dispersion, recul, portée, prix, accessoires |
| `balistique.js`, `matieres.js` | balles (dispersion, chute, traversées, ricochets), matières du décor ; calcul pur |
| `projectiles.js`, `feu.js`, `vitres.js` | grenades et roquettes, souffle, feu, vitres brisées (éclats animés par la carte graphique) |
| `combat.js`, `couverts.js` | intelligence : sens, mémoire, abris (murs, voitures, poteaux), jetons de tir, contournement, grenade, moral, reddition |
| `sac.js`, `visee.js`, `affichage.js`, `boutique.js` | inventaire, visée et recul (croix grise quand le canon est contre un mur), viseur, munitions, arcs rouges vers celui qui vous touche, écrans de vente |
| `stand.js`, `scenes.js` | cinq épreuves du stand de tir ; scènes préparées pour les photos (jamais chargées en jeu) |
| `modele.js`, `matiere.js` | modèles et pièces mobiles, seize matières dans un seul programme |
| `effets/` | choix et doses des effets de LUMIÈRE (`R.particules`, `R.decalques`, `R.eclair`), traits de balles |
| `son.js`, `synthese.js`, `ouvrier.js` | synthèse provisoire, fabriquée dans un ouvrier pour ne jamais faire d'à-coup ; se tait dès que `jeu.son.armes` ou `jeu.systemes.get('son').armes` existe |

## Fabriquer les modèles
Une fonction par arme dans `tools/armes/modeles.py` (Blender sans écran, outils dans `forge.py`).
```bash
python3 tools/armes/modeles.py pistolet --brut && python3 tools/armes/vite.py /tmp/a.jpg pistolet    # aperçu en 10 s, sans navigateur
tools/verrou.sh --fond tools/armes/tout.sh pistolet,revolver                                          # définitif : masque cuit, version de loin, compression, points.js
python3 tools/armes/silhouettes.py                                                                    # dessins de la roue
node tools/photo.mjs lab/armes.js pistolet,ratelier_long --t 960x540 --n 3                            # dans le moteur
node tools/photo.mjs lab/armes_tir.js p_flammes_nuit,p_impacts,p_vitre,p_boum --t 640x360 --n 2       # stand léger, sans la ville : planches de six vues
node tools/photo.mjs lab/armes_jeu.js tir_nuit,fusillade_jour,explosion_3,vitrine_2 --t 960x540       # dans le vrai jeu (long) ; ou une vue de shots/tour/vues.json avec { "essai": ["armes", "tir"] }
```
Explosion et flammes : simulation de fluide maison, `tools/armes/simule.py` (long, par `--fond`), puis `planches.py` -> `public/assets/armes/effets.pk`.

## Essais (sans navigateur, moins d'une minute)
```bash
tools/armes/essais/ferme.sh tout                 # le plus simple : dix-sept scènes, écrans au clavier et au doigt, tous les essais, dans le vrai jeu, sur la ferme GitHub -> shots/ferme_armes/ (5 à 15 min)
tools/armes/essais/ferme.sh ecrans+riposte       # une partie : scenes, ecrans, doigt, riposte, calculs, ou des noms de vues (tools/armes/essais/vues.json)
tools/armes/essais/ferme.sh film:pompe,chute+voiture+fin   # un film précis, la voiture (pneu, vitre, réservoir, feu, explosion, épave), la série courte des essais de règles
node tools/photo.mjs lab/armes_film.js duel,chute --t 480x270 --n 1 --q legere --out shots/armes_film   # films image par image dans le vrai jeu (duel, chute, pompe, voiture, vitrine, riposte, sous_le_feu) : pour juger un geste, jamais sur une seule image
node tools/smoke.mjs --q legere --etapes tools/armes/essais/etapes_acoup.json     # à-coups : programmes compilés et temps par image, de la première arme à l'explosion (attendu : +0 partout)
node tools/smoke.mjs --mobile --q legere --etapes tools/armes/essais/etapes_boutons.json   # au doigt : chevauchements des boutons, cinq tailles d'écran
node tools/armes/essais/cout.mjs                 # pire image de mon système sur le fil principal (temps vraiment calculé : l'attente d'un cœur et les pauses de mémoire de Node sont retirées, le résultat ne dépend plus de la charge de la machine)
node tools/armes/essais/serie.mjs                # tous les essais sans image, trois à la fois (ici : derrière tools/verrou.sh)
node tools/armes/essais/silhouette.mjs carte     # ce qu'une balle voit du corps du joueur, de huit côtés
node tools/armes/essais/mur.mjs                  # tireur collé à un mur : la balle ne ressort pas derrière
node tools/armes/essais/balles.mjs && node tools/armes/essais/projectiles.mjs && node tools/armes/essais/sac.mjs     # calculs purs, 1 s
node tools/armes/essais/combat.mjs [1..6]              # intelligence dans une rue simulée (partie 2 : quatorze fusillades)
node tools/armes/essais/jeu.mjs ; node tools/armes/essais/route.mjs       # vrai jeu, vrais corps : tir, clan contre police, voiture, coffre, mort
node tools/armes/essais/rue.mjs 274 -500 60            # fusillade dans la vraie rue, vue de dessus toutes les 4 s -> shots/armes/film/rue.jpg
node tools/armes/studio.mjs mains tenue pistolet,pompe # les vraies armes dans les vraies mains (aussi : tir, recharge, premiere, joueur, pas) -> shots/armes/film/
node tools/armes/studio.mjs vues ; node tools/armes/studio.mjs tir_lab      # joue toutes les vues de lab/armes_jeu.js et lab/armes_tir.js avec un moteur d'effets qui vérifie chaque appel ; À LANCER AVANT CHAQUE PHOTO
node tools/armes/essais/commandes.mjs ; node tools/armes/essais/armurerie.mjs      # clavier, manette, doigt ; armuriers et stand
tools/verrou.sh tools/armes/essais/tous.sh             # tout, l'un après l'autre
```
`essais/vraijeu.mjs` (vrai jeu sous Node avec les corps de MOUVEMENT), `essais/faux_rendu.mjs` (effets vérifiés et comptés) et `essais/minidom.mjs` (page minuscule) peuvent servir aux autres équipes.

## Sons voulus (équipe SON)
Règle commune à un coup de feu, quatre couches à mélanger selon la distance : **attaque** (claquement sec, moins de 5 ms, disparaît au-delà de 80 m), **corps** (souffle grave, donne le calibre), **mécanique** (culasse, douille : audible à moins de 15 m, surtout pour le tireur), **queue** (l'écho : court et dense dans une rue étroite, roulement long sur les quais et les places, étouffé dans une traboule, presque rien en intérieur mais une compression brutale). Au loin (plus de 120 m) il ne reste qu'un « poum » sourd en retard (343 m/s) et la queue. Quatre à six variantes par arme, jamais deux fois la même à la suite. Tir du joueur : au centre, un peu plus de grave.
| Arme | Attaque et corps | Mécanique et particularités |
|---|---|---|
| Traboule 9 | claquement clair, court (90 ms), nerveux | glissière fine et sèche ; douille légère qui tinte |
| Gros Caillou | plus lent, large, on le sent dans la poitrine (160 ms) | glissière lourde, « tchac » grave |
| Le Soyeux | détonation ronde, belle queue | aucun bruit de culasse ; chien qu'on arme, barillet qui tourne en cliquetant ; recharge : cartouches qui tombent, puis glissent une par une |
| Lumignon | claquement électrique, grésillement de 0,4 s, puis bourdonnement tant que la cible est au sol | |
| Bistanclaque | rafale serrée, coups secs et boisés, un métier à tisser : « bistanclaque-pan » au dernier coup | culasse très présente |
| Le Bouchon | énorme, ouvert, grave (300 ms) ; pluie de plombs sur le décor | pompe en deux temps bien séparés, étui plastique creux qui tombe |
| Canut | claquement dur, corps moyen, métallique ; en rafale, les queues se mélangent | culasse qui claque derrière chaque coup |
| Brotteaux | plus noble, plus profond, un seul coup propre | bois et acier, culasse souple |
| Belvédère | fouet sonore de la balle, puis l'explosion grave, écho de colline à colline (3 s) | verrou en quatre temps : lève, tire, pousse, baisse |
| Mâchefer | martèlement lent et lourd, boîte de tôle qui vibre | bande qui cliquette, maillons qui tombent |
| Cochonnet | « tchoup » creux de tube, presque doux | ressort du barillet ; l'obus siffle à peine |
| La Ficelle | souffle énorme derrière, puis moteur de fusée qui s'éloigne (glissement de hauteur) | |
| Silencieux | attaque supprimée, « pfft » court et mat, la culasse devient le son principal | inaudible à 25 m |
| Vide | petit « tic » sec, jamais répété plus de deux fois par seconde | |
Impacts : pierre et béton (éclat sec, gravier qui retombe) ; enduit (mat, poudreux) ; bois (coup sourd, fibre) ; tôle (résonance courte, différente selon la pièce) ; verrière et vitrine (étoile : craquement ; effondrement : cascade de 1 à 2 s, gros morceaux d'abord, puis grésil au sol) ; terre (étouffé) ; eau (plouf bref, gouttes) ; corps (mat, tissu, discret). Ricochet : miaulement qui descend, 0,4 s. Balle qui passe près : fouet bref (« tchic »), panoramique rapide.
Explosion : coup de poitrine à 30 Hz, déchirure large, débris qui retombent 2 s, alarmes de voitures, puis 1,5 s d'oreilles qui sifflent si l'on est à moins de 8 m. Feu : ronflement plus craquements, plus ample avec le nombre de foyers. Fumigène : sifflement de gaz de 2 s. Grenade : goupille (deux petits « ting »), rebonds selon la matière.

## Où régler les sensations
- Recul de l'arme et du bras : `RECUL` dans `prises.js` ; secousse de l'image : `CAMERA`, même fichier ; montée en 3 à 4 images : `elan` dans `visee.js`.
- Victime : `reaction` (buste rejeté, arme qui retombe, pas en arrière) et `arrete` (une balle freine un coureur) dans `systeme.js`.
- Sang : `corps` dans `effets/index.js`. Au plus deux bouffées et quatre gerbes par victime et par image, sinon une décharge de plombs fait une boule rouge opaque.
- Fumée de bouche : elle part 50 ms après la flamme (née dedans, elle prend tout l'éclair et blanchit la nuit) et reste légère en rafale.
- Éclair : `intensite: k * (0.32 - 0.19 * nuit)` ; le rendu le réduit encore au tiers la nuit (`src/rendu/index.js`). Par les yeux, il part de sous le canon, sinon il dore le dessus de la crosse.
- Vitre : les étoiles posées sur un carreau sont gardées (`e.etoiles`, `vitres.js`) et retirées quand il tombe.

## Mémoire de la carte graphique
- Au départ : 10,7 Mo (le grain commun, `details.webp`), plus 5,3 Mo par arme à feu montée et 1,3 Mo par arme blanche ou accessoire.
- On ne garde sur la carte que les armes qu'on voit et les deux dernières servies (`Arsenal.menage`, toutes les cinq secondes) : au plus 30 Mo environ, même avec tout l'arsenal. Les fichiers des armes possédées restent tels quels en mémoire vive (4 Mo en tout) : une arme reprise est refaite sans attendre le réseau.
- Une texture rendue ne peut pas y retourner seule : `src/jeu/regime.js` ferme les images déjà envoyées. Il faut refaire l'arme depuis son fichier (`Arsenal.charge`).
- Le cadre de la lunette (`#lunette`) n'existe que pendant qu'on regarde dedans.
- L'outil de mesure compte l'image principale du jeu (`R.post.cibleScene`, 42 Mo en 1280 x 720) à `src/armes/systeme.js`, parce que `prechauffe` est la première à l'activer : elle n'est pas à nous.
- Essai : `node tools/smoke.mjs --memoire --q legere --etapes tools/armes/essais/etapes_arsenal.json` (tout l'arsenal, une arme après l'autre, armes reprises, lunette).

## Limites
- Rien n'a été vu sur une vraie carte graphique ni sur un vrai iPhone : l'à-coup de la première arme est prouvé par le compte des programmes (aucun de neuf), pas chronométré.
- Les sons sont une synthèse, jamais écoutée par quelqu'un ; l'équipe SON a de vraies prises (`paquet armes`) prêtes à la remplacer.
- Historique : `docs/journal/armes.md`.
