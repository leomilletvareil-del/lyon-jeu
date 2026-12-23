# Mettre le jeu en ligne (gratuit, sur Cloudflare)

Le jeu n'est fait que de fichiers : un Worker Cloudflare gratuit suffit (20 000 fichiers de 25 Mo au plus, visites de fichiers gratuites et illimitées).

## Voie recommandée : GitHub, puis Cloudflare tout seul
1. Sur GitHub, créer un dépôt **privé et vide** nommé `lyon-jeu`, et donner à Claude l'accès à ce dépôt.
2. Claude y dépose le projet.
3. Dans le tableau de bord Cloudflare : **Workers & Pages**, **Create application**, importer le dépôt `lyon-jeu`. Commande de construction : `npm run build`. Commande de déploiement : `npx wrangler deploy`. Puis **Save and Deploy**.
4. L'adresse est du type `https://lyon-jeu.<ton-compte>.workers.dev`. Ensuite, chaque mise à jour envoyée sur GitHub est mise en ligne toute seule.

Limites de la construction gratuite : 3 000 minutes par mois, 20 minutes par construction.

## Autre voie : depuis un ordinateur
```bash
npm install
npx wrangler login     # une seule fois, dans le navigateur
npm run deploy
```
