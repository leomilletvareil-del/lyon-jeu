# Journal de l'équipe HISTOIRE

## 23 décembre, 4 h 00 : premier rapport (étapes 1 et 2 finies)
- `docs/histoire/bible.md` : l'histoire (la Navette, Zef et Fine, la case du milieu), 4 clans, 41 personnages, Trêve, chronologie, choix, 3 fins, motifs pour SON / INTERFACE / VIE / LUMIÈRE.
- `docs/histoire/missions.md` : 35 missions principales (dont 4 grands coups), 25 secondaires, 30 événements de rue, 6 contrats, 4 collections, tableau de variété.
- `tools/histoire/repertoire.py` : répertoire de tous les lieux nommés de Lyon en repère du jeu (`python3 tools/histoire/repertoire.py cherche "gros caillou"`, `pres x z r`).

### En cours
3. `src/histoire/personnages.js`, `clans.js`, `lieux.js`.
4. Couche d'écriture `src/histoire/recit.js` (dialogues par clé, bavardages interruptibles, discrétion), missions h00 à h12.
5. `tools/histoire/verifie.mjs`.

### Idées fortes à ne pas perdre
- Roue des personnages à TROIS cases, celle du milieu vide jusqu'à l'acte III.
- Message vocal non lu sur le téléphone de Zef, du début à la fin.
- Trois notes (mi, sol dièse, si) : jamais complètes avant la mission 26. Un étourneau les siffle derrière la capitaine au téléphone.
- L'histoire va du mardi 3 novembre au mardi 8 décembre 2026 (vrais mardis) ; la Trêve a été signée un jeudi de beaujolais nouveau.

## 23 décembre, 10 h 50 : prologue et missions 1 à 7 jouables sous Node
- Textes : 1 378 répliques (h00 à h12, grand coup compris) dans `docs/histoire/scenes/`, compilées par `tools/histoire/compile.mjs` vers `src/histoire/repliques/*.json` (SON) et `pack.js` (jeu).
- Code : `src/histoire/systeme.js`, `recit.js` (couche d'écriture `aide(m, 'h01')`), `distribution.js` (`jeu.personnages`), `discretion.js`, `epreuves.js` (accorder, tisser, plan de table), `notes.js`, `cibles.js`, `lieux.js`, `personnages.js`, `missions/h00…h07.js`.
- Essai : `node tools/histoire/joue.mjs [h01 …] [--vrai] [--bavard]` joue une mission dans le vrai moteur avec un pilote automatique ; `--vrai` = répliques et trajets à leur durée.
- Exactitude (règle 4) : adresses de l'acte 1 contrôlées, garage, bar et pharmacie inventés déplacés (voir `demandes.md`).
- Suite : h08 à h12, compétences (Débaroule, Oreille), clans, ambiance, `verifie.mjs`.
