# Lyon entre deux collines

Un monde ouvert dans le vrai Lyon, qui tourne entièrement dans un navigateur : les vrais immeubles avec leurs vraies façades, les vrais commerces, le vrai relief, les monuments, la circulation, une histoire à missions. Projet d'étudiant, gratuit, sans publicité, **en construction**.

## Lancer le jeu
Il faut [Node.js](https://nodejs.org) 22 ou plus récent.

```bash
npm install
npm run donnees     # télécharge la ville (branche « donnees »)
npm run dev         # puis ouvrir http://localhost:8000
```

`npm run build` prépare le dossier `dist/` pour la mise en ligne (Cloudflare, offre gratuite) : voir `docs/MISE_EN_LIGNE.md`.

## Commandes
ZQSD ou flèches, souris pour regarder ; E pour interagir et prendre une voiture ; clic pour frapper ou tirer ; le menu Pause donne la liste complète. Manette et écran tactile acceptés.

## Travailler sur le projet avec Claude Code
Ouvrir ce dépôt dans l'onglet Code de l'application Claude. `CLAUDE.md` explique le projet ; `docs/REPRISE.md` dit par où commencer ; `docs/VISION.md` décrit le jeu visé ; `docs/EXACTITUDE.md` dit ce qui est vrai, déduit ou inventé.

## Deux branches
- `main` : le programme, les outils et la documentation.
- `donnees` : la ville et les modèles fabriqués (`public/ville`, `public/assets`), sans historique, remplacée à chaque mise à jour.

## Sources et licences
Métropole de Lyon (maquettes 3D texturées 2018, laser et photographie aérienne 2023, plan de corps de rue, arbres, mobilier, vues de rue, registre des établissements), INSEE, IGN, CSTB : Licence Ouverte 2.0. © les contributeurs d'OpenStreetMap : ODbL. Modèles, textures et animations : CC0, CC BY 4.0 et MIT, détaillés dans `docs/credits/`.

Œuvre de fiction : les personnages, les entreprises de l'histoire et les événements sont inventés. Les commerces réels apparaissent comme dans la rue ; ce projet n'a aucun lien avec eux ni avec la Ville ou la Métropole de Lyon.
