# Consigne commune à toutes les équipes

Projet : `/home/claude/lyon-jeu`, jeu « Lyon entre deux collines » (Three.js 0.188, WebGL2, modules ES, esbuild ; données fabriquées en Python). Le demandeur s'appelle Léo ; il veut un jeu **somptueux**, tout Lyon, tout ce que permettent les grands jeux en monde ouvert, dans un navigateur, gratuit. Il a dit : « si tes agents se disent "je peux faire mieux", fais-le ». Prends des initiatives dans ton domaine.

## À lire avant d'écrire une ligne
1. `docs/CONTRAT.md`, `docs/CONTRAT2.md`, `docs/VISION.md` (règles de contenu comprises) en entier ; `docs/IMMEUBLES.md` si tu touches aux immeubles.
2. `docs/equipes/<ton équipe>.md` et `docs/journal/<ton équipe>.md` : ce qu'a laissé ton prédécesseur. Puis le code de tes dossiers. Puis `docs/equipes/` des équipes dont tu dépends.
3. `src/coeur/*.js`, `src/core/*.js`, `src/jeu/modules.js`.

## Règles de travail
- Tu n'écris que dans tes dossiers. Pas de commit (le chef d'orchestre s'en charge). Pas de sous-agents. Tout en français.
- Machine : 2 cœurs, 8 Go, pas de carte graphique, une douzaine d'équipes à la fois. Essais courts : `tools/verrou.sh <commande>` ; longs calculs : `tools/verrou.sh --fond <commande>`, lancés avec `nohup setsid … &`, par tranches de 20 minutes au plus, avec reprise. `tools/photo.mjs` prend le verrou tout seul. Jamais plus de 2,5 Go. Photos en 960 × 540, 2 à 4 vues, `--n 3`.
- Pendant qu'une photo attend son tour, avance sur autre chose ; ne reste pas à attendre. Regroupe tes essais.
- Disque : une dizaine de Go libres pour tous. Efface tes intermédiaires.
- **Journal** : toutes les 20 à 30 minutes, et avant tout long calcul, mets à jour `docs/journal/<ton équipe>.md` (10 à 40 lignes : fait, en cours, prochain pas, pièges, commandes). Le serveur peut redémarrer et ta session être coupée à tout moment : ton successeur doit repartir de là sans rien perdre.
- Après un redémarrage du serveur (`uptime` court) : `/home/claude/demarre.sh`, puis relance tes calculs de fond.
- `node --check` et les tests existants (`node tools/smoke.mjs`, `tools/sims/`) avant de dire qu'une chose marche. Le jeu doit rester jouable à tout moment : écris les gros fichiers de façon atomique, ne casse pas une interface utilisée (cherche les appels).
- Juge tes images toi-même avec l'outil Read, durement, dans le **vrai jeu assemblé** (`node tools/photo.mjs lab/jeu.js bellecour,republique,jacobins,saint_jean --t 960x540 --n 3`), pas seulement dans ta page d'essai.
- Demandes à une autre équipe : une ligne dans `docs/journal/demandes.md` (`- [ ] À <équipe>, de <équipe> : …`). Lis ce fichier régulièrement, coche ce que tu as traité.
- Ressources extérieures : licence libre vérifiée, une ligne dans `docs/credits/<ton équipe>.md`.

## Rapport final (moins de 350 mots)
Ce qui est fait, l'interface exacte, les chiffres, ce qui reste faible (honnêtement), 3 à 6 chemins d'images. Mets à jour `docs/equipes/<ton équipe>.md`.

## État au 23 décembre, 3 h 30
Le centre (Presqu'île, Vieux Lyon, Fourvière, pentes et plateau) est assemblé et jouable : relief réel, sol des 30 secteurs, vrais immeubles (4 secteurs de façades sur 30), vraies boutiques, une quinzaine de monuments, foule, voitures, missions, carte, téléphone. Priorité générale : (1) rendre ce centre irréprochable, il sera publié en premier ; (2) ouvrir le jeu à tout ce que décrit VISION.md ; (3) étendre à tout Lyon.

## Exactitude (demande de Léo, 23 décembre 10 h 15)
Tout élément visible doit être le vrai, à sa vraie place, à jour : lire `docs/EXACTITUDE.md` (cinq règles) et y tenir votre ligne du tableau. Les commerces : `docs/COMMERCES.md` (équipe DEVANTURES). Un lieu inventé ne prend jamais la place d'un vrai commerce.
