# Journal de l'équipe BOUTIQUES ET INTÉRIEURS

## 23 décembre, 4 h 15 : reprise
Lu : REPRISE, CONTRAT, CONTRAT2, VISION, IMMEUBLES, toutes les docs d'équipe utiles, tout src/boutiques, src/rendu, src/coeur, src/core, jeu.js, monde.js.
### Fait
1. **Liste des 57 lieux** : `docs/equipes/interieurs.md` (interface figée), `tools/interieurs/lieux.py` (fabrique `public/assets/interieurs/lieux.json`), `tools/interieurs/doc.py` (tableau). Données de travail : `/home/claude/raw/eq_boutiques/lieux/` (adresses.pkl, osm.pkl, im_leger.pkl, bati_leger_<arr>.pkl, passages.pkl = géométrie OSM des traboules).
### En cours
2. Rez-de-chaussée du centre : photos témoins dans `shots/boutiques/avant/`.
### Ensuite
3. Toute la ville (indices négatifs, flux, libération, vitres qui éclatent). 4. Intérieurs réels.
### Pièges
- Le serveur redémarre parfois : `/home/claude/demarre.sh`, puis relancer les calculs de fond.

## 23 décembre, 10 h 50
- **Exactitude (message de Léo, 10 h 15)** : mes 64 lieux inventés croisés avec OpenStreetMap et le registre officiel (`raw/eq_boutiques/lieux/controle.py`, `vides.py`, `libre.py`) ; 18 déplacés dans de vrais locaux vides (banque : cour du 8 rue de la Bourse ; quincaillerie : 9 rue du Griffon ; Mado : 21 rue René-Leynaud ; Fine : 7 rue Saint-Georges ; commissariat : 17 rue Jarente…). Garde-fou dans `insere` (ouvrier.js) : un commerce nommé garde toujours sa place.
- **Horaires** : `src/boutiques/horaires.js`, `tools/boutiques/horaires.py` (9 105 commerces relevés) ; rideau et lampes pilotés par l'heure du jeu (texture `uEtat`) ; `portes()` donne `ouvert`.
- **Relevé DEVANTURES** : format figé (docs/equipes/boutiques.md), lu par `ouvrier.js` (`releve`), dessin `mesuree` ; essayé avec une devanture fabriquée.
- Albédo des murs : fonction `enduit` de FAÇADES-3D appliquée.
- **Intérieurs** : `src/interieurs/` (plans.js, salle.js, secours.js, dessin.js, peuple.js, systeme.js) : les 64 lieux ont une pièce simple avec tous leurs points, vérifiée par `node tools/interieurs/verifie.mjs` (0 faute). Pas encore vu dans Chrome.
- En attente : première photo du vrai jeu (file longue), pièces de vitrine en fond (`pieces.log`).
### Ensuite
1. Regarder shots/boutiques/j1, corriger. 2. Chaîne de cuisson des vrais intérieurs (tools/interieurs/), planque d'abord.
