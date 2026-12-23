# Architecture

Jeu en monde ouvert dans le navigateur : Three.js 0.188, JavaScript sans cadre logiciel, modules ES assemblés par esbuild. La ville est fabriquée hors ligne en Python (dossiers `tools/`), rangée en paquets `.pk` dans `public/`.

## Qui fait quoi
| Dossier | Rôle | Documentation |
|---|---|---|
| `src/core/` | repère, tuiles, lecture des paquets, modèles `.glb`, relief | `docs/CONTRAT.md` |
| `src/rendu/` | matériaux, lumière, ciel, ombres, nuit, pluie, eau, image finale | `docs/equipes/lumiere.md` |
| `src/sol/`, `src/mobilier/`, `src/vegetation/` | chaussées, trottoirs, quais, feux, réverbères, arbres | `docs/equipes/rues.md` |
| `src/facades/`, `src/boutiques/`, `src/monuments/` | immeubles, rez-de-chaussée, monuments et ponts | `docs/IMMEUBLES.md`, `docs/equipes/` |
| `src/vehicules/`, `src/gens/` | voitures, personnages | `docs/equipes/` |
| `src/jeu/` | règles, physique, missions, interface, son, assemblage | ce document et `docs/equipes/jeu.md` |

| `src/armes/`, `src/interieurs/`, `src/histoire/`, `src/vie/`, `src/activites/`, `src/son/` | systèmes de jeu des équipes (`systeme.js`) | `docs/CONTRAT2.md`, `docs/equipes/` |
| `src/coeur/` | bus d'événements, registre des cibles, file de chargement | `docs/CONTRAT2.md` |

Deux sortes de briques : les **modules d'affichage** (`src/<equipe>/index.js`, table `src/jeu/modules.js`) dessinent ; les **systèmes de jeu** (`src/<equipe>/systeme.js`, table `src/jeu/systemes.js`) agissent. Les deux tables sont tolérantes : une brique absente ou en panne est écartée avec un message, le jeu continue.

## `src/jeu/`
| Fichier | Rôle |
|---|---|
| `index.js` | page : accueil, réglages, chargement, boucle d'images, touches (`action`), `window.__game` |
| `jeu.js` | `creerJeu()` : assemble tout ; `jeu.pas(dt)` fait avancer la partie, `jeu.rend()` dessine. Aucune dépendance à la page : sert aussi au labo et à Node |
| `modules.js`, `systemes.js` | tables des équipes ; versions de secours dans `secours/` |
| `monde.js`, `rayon.js` | hauteurs, murs, noms des lieux, eau, rampes de raccord ; rayon dans le décor avec matière |
| `reseau.js` | graphe des rues, files de circulation, courbes de carrefour, GPS (`Gps`), itinéraires (`Itineraire`) |
| `conduite.js` | physique (`Voiture`, deux-roues compris), fiches (`FICHES`, `ficheDe`), pilote automatique (`Pilote`) |
| `joueur.js` | le joueur : au volant, à pied, monter, descendre, sauter, chuter |
| `vehicules.js` | registre de tous les véhicules : un objet garde sa vie entière ; dégâts, feu, explosion |
| `circulation.js`, `stationnement.js`, `pilotes.js` | véhicules qui roulent, garés, dirigés (police, missions, clans) |
| `civils.js`, `sante.js` | conducteurs et propriétaires, vol de voitures ; blessures, hôpital, arrestation, gens renversés |
| `loi/` | `loi.js` (crimes, étoiles, signalement), `temoins.js`, `forces.js` (patrouilles, agents, assaut), `barrages.js`, `helico.js` |
| `partie.js`, `missions.js`, `recit/` | argent, garages, lieux, objectif ; petites missions ; moteur des récits, verbes, cinématiques |
| `dialogues.js`, `combats.js`, `objets.js`, `invites.js`, `temps.js`, `obstacles.js` | répliques, qui attaque qui, objets à prendre, touche E, heure et météo, poteaux et mobilier |
| `pieton.js`, `apied.js` | collisions à pied ; lien avec les personnages, conducteurs, foule, trottoirs |
| `camera.js`, `reperes.js` | poursuite, capot, intérieur, cinéma ; halos au sol, traces de pneus |
| `interface/` | affichage en jeu, trousse commune (choix, roue, boutique…), épreuves, carte, téléphone, menus, photo, tactile |
| `son/`, `ouvrier.js` | sons calculés (moteurs, pneus, pluie, voix, cloches), mixage, radios |
| `donnees/carte.py` | fabrique `public/assets/jeu/carte.pk` |

## Une image
1. Commandes (clavier par position de touche, souris, manette, tactile).
2. Physique à pas fixe de 1/120 s ; l'affichage interpole entre les deux derniers pas. Chocs contre murs, poteaux, véhicules.
3. Circulation, voitures garées, véhicules dirigés, loi, civils, santé.
4. Invites, mission, dialogues ; systèmes des équipes ; heure.
5. Caméra, puis `maj(dt, camera)` de chaque module d'affichage, file de chargement (`flux`), lumière.
6. Dessin, interface, son.

Le temps de chaque étape s'affiche avec **F3**.

## Conventions
- Mètres ; x = est, y = haut, z = sud ; cap 0 vers +z, un cap qui augmente tourne à gauche.
- Hauteur du sol : `W.h(x, z, y)` avec la hauteur actuelle, pour distinguer le pont du quai qui passe dessous.
- Sauvegarde : `localStorage`, clés `lyon-sauvegarde` (argent, voitures, lieux, records, position ; compatible avec les premières versions) et `lyon-reglages`, toujours dans un `try`.
- Le jeu ne charge que ses propres fichiers, en adresses relatives.
