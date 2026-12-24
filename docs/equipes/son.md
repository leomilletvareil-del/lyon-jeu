# Équipe SON ET VOIX : référence

Tout ce qui s'entend, sauf les moteurs calculés et les petits sons d'interface (à JEU, `src/jeu/son/`) et les armes (à ARMES, `src/armes/son.js`). Notre système se pose sur la console de JEU (`jeu.sonO`) : si un de nos fichiers manque, le son calculé ou le sous-titre reste, rien ne casse.

## Dans le jeu : `src/son/`
| Fichier | Rôle |
|---|---|
| `systeme.js` | montage (`creer(jeu)`), pause, événements ; `jeu.systemes.get('son').etat()` : bilan pour les essais |
| `mixage.js` | branches voix, musique, lieux, bruits ; écho du lieu (rue, traboule, cour, pièce, église, cave, voiture) ; la musique et la ville baissent quand on parle |
| `paquets.js` | lit les `.vx` (voir plus bas), décode un son à la fois, garde peu en mémoire |
| `voix.js` | écoute `parle` : retrouve l'enregistrement par sa clé, le joue au bon endroit, règle `e.duree` et `e.fin` (vraie fin), pose les lèvres sur `fig.levres` |
| `banque.js` | bruits enregistrés, variantes jamais deux fois de suite, boucles sans couture |
| `effets.js` | pas selon la matière, portières, chocs, verre, cris, tonnerre ; prend la place des sons calculés de même nom |
| `ville.js` | nappes selon ce qui est vraiment autour (foule, terrasses, circulation, eau, parc, pluie, vent, métro, salles), fontaines, bouches de métro, marchés à leurs jours, cloches à l'heure, petits événements |
| `engins.js` | trams, funiculaires, bus, hélicoptère de la police, métro à bord, voitures qui passent (chaussée sèche ou mouillée), pneus qui crient |
| `musique.js`, `partition.js` | thème de chaque mission, poursuite qui monte avec les étoiles (même tempo, l'orchestre grossit), disques des radios, musique d'ambiance des bouchons, bars et commerces ; troisième case d'une mission dans `partition.js` : 'theme' (le thème continue au volant) ou 'silence' (la radio se tait) |
| `motifs.js` | sifflet de Lucien, étourneau derrière la capitaine, piano, rame, foreuse, eau qui monte, oreille tendue |

## Pour les autres équipes
- **Une réplique** : émettre `parle { qui, nom, acteur, texte, cle, duree }`. Si la voix existe, `e.duree` devient la vraie durée et `e.fin` une promesse. La clé est celle de `src/histoire/repliques/*.json` ; sans clé, on la cherche par le texte exact.
- **Manières** : `genre` dans les répliques (`tel` téléphone, `dehors` derrière une vitre ou une porte, `fond` au loin), chuchoté et crié d'après la consigne. `appel { actif }` : tout ce qui n'a pas de corps passe par le téléphone ; `antenne { actif }` : par la radio.
- **Un bruit** : `jeu.son('nom', …)`. Noms pris : pas, portiere, demarre, choc (0 à 1), metal, pneu, plouf, klaxon (x, z, modèle) ou (force), verre, bouchon, interrupteur, clic, porte, sirene, explosion (force), vent, eau, feu, cloches, metro. Tous les sons de la banque : `jeu.systemes.get('son').banque.joue('nom', { x, y, z, v, r, echo, duree, coupe })` ; liste dans `public/assets/son/bruits/bruits.json`.
- **Une musique** : `musique { nom }` (noms dans `partition.js`), `nom: null` pour rendre la main.
- **Un essai accéléré** (`jeu.instantane = true`) n'attend pas les voix : il prend seulement leur durée.
- Rien n'est téléchargé avant de jouer, sauf la voix du prologue (1,5 Mo) à la toute première partie. Ensuite : le paquet de la mission à son début (3 Mo au plus), celui de la prochaine quand on s'en approche, les bruits par famille.

## Fabrication : `tools/son/`
- `voix/distribution.py` : 95 voix inventées (28 personnages principaux, des groupes de figurants), description, tessiture, phrase d'essai. **Aucune vraie personne, aucune imitation.**
- `voix/consignes/*.txt` : l'intention de jeu de chaque réplique, en anglais (le modèle la comprend mieux) ; `NN consigne` ou `[bloc] consigne`. `python3 tools/son/voix/lis.py h05` affiche la scène à lire avant d'écrire.
- `voix/prod.py` : trois prises par réplique, écoute automatique (deux transcriptions comparées au texte par sons, ressemblance à la voix du personnage, note de naturel, durée, trous, clics), six prises si aucune ne convient ; la meilleure gagne.
- `voix/paquets.py` : paquet `.vx` = `VXL1`, longueur, fiche JSON `{ r: { clé: [début, octets, ms, lèvres, manière] } }`, MP3 mis bout à bout (24 kHz mono 48 kb/s). Lèvres : deux chiffres hexadécimaux toutes les 40 ms (ouverture, arrondi).
- `bruits/besoins.py` (ce qu'il faut), `ferme.py` (tri dans FSD50K par écoute automatique), `choix.json` (choix fait à la main), `banque.py` (découpe, boucles, paquets), `credits.py` (docs/credits/son.md).
- `musique/morceaux.py` (24 thèmes, 58 disques de radio, paroles écrites pour le jeu), `ferme.py` (ACE-Step 1.5 sur processeur), `banque.py` (niveaux, encodage, `musique.json`).
- Ferme : `tools/son/ferme.sh` ; reprise après un arrêt : `docs/journal/son.md`.
- Essai du son seul, sans la ville : `node tools/son/essai.mjs` (une minute et demie ; `--que voix|bruits|engins|antenne|mixage` pour une partie ; le petit serveur imite le site, qui n'envoie jamais un bout de fichier) ; dans Safari, sur la ferme : `{"outil":"tools/son/essai.mjs","args":["--webkit"],"garde":"shots/son_essai"}`.
