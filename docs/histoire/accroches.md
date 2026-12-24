# Accroches : ce que l'histoire prête aux activités

Pour l'équipe ACTIVITÉS (et toute équipe qui veut faire appeler, écrire ou réagir quelqu'un du récit). Écrit par HISTOIRE le 24 décembre.

## Une règle, une seule
**Aucun personnage du récit ne dit un mot que HISTOIRE n'a pas écrit.** Il manque une phrase ? Une ligne dans `docs/journal/demandes.md` (qui, quand, pourquoi), elle arrive dans la journée et SON la double avec la bonne voix. Vos propres personnages (adversaires, clients, passants) parlent comme vous voulez, sur le ton de `bible.md` § 2 : quatorze mots au plus, jamais de blague qui se signale.

## Faire appeler quelqu'un
```js
jeu.histoire.apres('activites', 'petanque', 6);      // l'appel (ou le message) part tout seul, 6 s plus tard, dès que le joueur est au calme
import { aide } from '../histoire/recit.js';          // dans un récit à vous : const h = aide(m, 'activites'); yield* h.tel('course'); h.sms('course_gagne');
jeu.bus.on('sms', (e) => …)                           // { qui, nom, texte, cle } : tout message reçu, d'où qu'il vienne
```
Textes : `docs/histoire/scenes/activites.txt` (42 blocs, 72 répliques, clés `activites_<n>_<qui>`).

| Activité | Qui, et pourquoi | Première fois après | Blocs |
|---|---|---|---|
| Pétanque (place Colbert et ailleurs) | **Bébert**, qui a fait voter la partie | h05 | `petanque`, `_gagne`, `_perd` |
| Courses de nuit | **Paulo**, qui ne finit pas ses phrases | h05 | `course`, `_gagne`, `_perd` |
| Commandes photo | **Inès**, qui apprend à regarder à Fine | h09 (jouer Fine) | `photo`, `_bonne`, `_mauvaise` |
| Zou | **Karim**, jaloux (lui, c'est la radio des taxis) | h01 | `zou`, `zou_fin` |
| Colis | **Mado**, vexée pour sa machine à café | h01 | `colis`, `colis_casse` |
| Bras de fer | **Durance**, l'ancienne amie de Zef | h06 | `bras_de_fer`, `_gagne`, `_perd` |
| Salle de sport | **Fine**, qui a compté les marches (jouer Zef) | h05 | `salle` |
| Stand de tir | **la Mère Grenaille** | h07 | `stand`, `stand_gagne` |
| Parachute | **Gontran**, seulement quand le vent est au sud | h09 | `parachute`, `_gagne`, `_perd` |
| Vêtements | **Edmond** (après un achat chez Valcourt) | h04 | `habits` |
| Coiffeur | **Mado** | h01 | `coiffeur` |
| Tatoueur | **Basile** | h02 | `tatouage` |
| Appartements | **Philomène** | h14 | `appartement`, `_achete` |
| Commerces | **Ludivine**, trésorière de la Mutuelle | h13 | `commerce`, `_gagne`, `_perd` |
| Bourse « La Corbeille » | **Loïc**, stagiaire partout | h09 | `bourse`, `_monte`, `_descend` |
| 50 lumignons | **Madame Ferlay** | h05 | `lumignons`, `_moitie`, `_tous` |
| Panoramas | **Sidoine**, qui invente des secrets vrais | h04 | `panoramas`, `_tous` |
| Murs peints | **Inès** | h09 | `fresques` |
| Traboules | **Basile**, puis **Monsieur Léon** | h02 | `traboules`, `_toutes` |
| Plaques | **Monsieur Léon** | h01 | `plaques` |

« Première fois après » : `jeu.save.done.h05`. **Un seul appel par quart d'heure de jeu**, jamais dans une mission, jamais deux nouveautés le même soir : une ville qui sonne tout le temps est un standard.

## Qui n'appelle plus, et quand
- **Gaston Ravat** : jamais après h12. **Zef** : injouable entre h24 et h25 (`jeu.personnages.fermes`). **Durance, Isère, Loire** : plus de message léger entre h24 et h29 (elles enterrent des gens). **Karim** : ne répond pas entre h31 et h33. **Mado et Hélène** : absentes pendant h30.
- Pendant h24, h25, h33 : aucune invitation. `jeu.histoire.apres` attend déjà la fin de la mission.
- Après la fin (`save.recit.fini`), tout le monde rappelle. Mado appelle un peu plus souvent.

## Réputation
`jeu.histoire.relation(clan)` rend −100 à 100 ; `jeu.histoire.relation(clan, +4, 'colis livré')` la change et émet `relation { clan, valeur, delta, humeur, raison }` ; `jeu.histoire.humeur(clan)` rend `ennemi`, `hostile`, `mefiant`, `cordial` ou `ami`. Clans : `soyeux`, `mutuelle`, `mariniers`, `bienveillance`, `ravaleurs`.

| Ce que fait le joueur | Effet conseillé |
|---|---|
| Acheter ou gagner sur le territoire d'un clan (`jeu.histoire.clan(x, z)`) | +1 à ce clan, une fois par jour |
| Bras de fer au Pied Marin, gagné ou perdu (on est venu) | mariniers +2 |
| Commerce tenu une semaine sur les Pentes | mutuelle +3, bienveillance −1 |
| Appartement acheté à Philomène | ravaleurs −2 (elle leur en vend moins) |
| Costume de chez Valcourt porté à Ainay | soyeux +1 |
| Client Zou malmené, colis cassé | −1 au clan du quartier |
| Coups de feu, vol de voiture sur un territoire | déjà compté par HISTOIRE : ne rien ajouter |

Cordial : on salue, on prévient d'un barrage. Ami : la Mutuelle cache une voiture, les Mariniers font passer l'eau, les Soyeux font oublier une étoile, Bienveillance envoie un bon de réduction dont personne ne veut.

## Ce que le jeu sait déjà du joueur (`jeu.save.recit`)
`boite`, `morts_quai` (noms de ceux que Zef a tués à la mission 24), `aime` (`emmene`, `laisse`, `rend`), `clans` (le clan aidé à la mission 29), `film`, `fin` (`acte`, `argent`, `image`), `marcel` (`tenue`, `lachee`), `fini`. À lire, jamais à écrire. Bons sujets pour un billet de Bajafle ou un client bavard ; un client peut parler d'« un homme en ciré jaune qu'on enterre », jamais du nom du coupable avant la mission 27.

## Trois notes
Le thème du jeu est sifflé : mi, sol dièse, si. Jusqu'à la mission 26, on n'entend que les deux premières. Une activité peut faire siffler les deux premières à quelqu'un, de loin, le mardi ; jamais la troisième.
