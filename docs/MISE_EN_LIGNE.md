# Mise en ligne (gratuite, sur Cloudflare)

**Adresse du jeu : https://lyon-jeu.leo-millet-vareil.workers.dev**

Le jeu n'est fait que de fichiers : un Worker Cloudflare gratuit suffit (20 000 fichiers de 25 Mo au plus, visites de fichiers gratuites et illimitées).

## Comment ça marche
- Dépôt GitHub public `leomilletvareil-del/lyon-jeu` : la branche `main` contient le programme et les documents, la branche `donnees` la ville et les modèles (un seul enregistrement, remplacé à chaque envoi).
- Chaque envoi sur `main` est mis en ligne tout seul par Cloudflare en une minute environ : construction `npm run build`, qui va chercher la branche `donnees`, puis `npx wrangler deploy`. Les constructions d'aperçu des autres branches sont coupées.
- Limites gratuites : 3 000 minutes de construction par mois, 20 minutes par construction.

## Mettre en ligne une nouvelle version
1. Contrôle sur la ferme : `tools/ferme/images.sh controle shots/controle '<lots>'` (démarrage sur téléphone et ordinateur, une mission jouée, quelques lieux en images). L'état contrôlé est gardé sous `refs/candidats/controle-HHMMSS`.
2. S'il est bon : `tools/publication/candidat.sh refs/candidats/controle-HHMMSS "ce qui change"`. C'est exactement l'état contrôlé qui part, même si le travail a continué entre-temps.
3. Vérifier : `https://lyon-jeu.leo-millet-vareil.workers.dev/donnees.json` donne la date de la version.

Autres outils : `tools/publication/pousse.sh "message"` (état du dossier, sans contrôle), `tools/publication/pousse_donnees.sh` (données seulement, rien n'est mis en ligne).

## Depuis un ordinateur, sans GitHub
```bash
npm install
npx wrangler login     # une seule fois, dans le navigateur
npm run deploy
```
