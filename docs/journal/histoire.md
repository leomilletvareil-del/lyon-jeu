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

## 23 décembre, 15 h 20 : prologue, acte 1 entier et premier grand coup jouables
- **Missions** h00 à h12 (grand coup h11 a à d, deux approches) : jouées de bout en bout par le pilote dans le vrai moteur ; contrôle rapide `node tools/histoire/verifie.mjs` (15 s) : OK, 79 min de jeu, 1 225 répliques entendues sur 1 378.
- **Ambiance complète** : 400 passants, 150 police, 4 × 100 clans, 74 Zef, 74 Fine. `src/histoire/ambiance.js` : les passants se parlent quand on marche près d'eux, les agents et les gardes des clans aussi ; les phrases toutes faites des équipes JEU et MOUVEMENT sont remplacées par les nôtres au passage (événement `parle`), avec leur clé de voix.
- **Radios** : `docs/histoire/radios.md`, 154 répliques, six stations ; `src/histoire/antenne.js` (interludes, réclames, bulletins sur ce que le joueur vient de faire), `disques.js` (60 faux titres).
- **h10** joue maintenant dans la vraie `galerie` de INTÉRIEURS.
- Portes : tout suit `docs/equipes/interieurs.md` (déménagements de 10 h 45 compris).
- Reste : regarder les scènes à l'image (cadrages), régler la jauge « secousses » de h01, puis l'acte 2.

## 23 décembre, 16 h 45 : prologue et acte 1 joués de bout en bout dans le vrai jeu
- Ferme GitHub, vrai navigateur, qualité haute, pilote automatique : **h00, h01, h02, h03, h04, h05, h06, h07, h08, h09, h11a, h11c, h11d, h12 réussies**, sans erreur. Sous Node en plus : h10, h11b, h13, h14, h15a à d, s13, s22, s24, c6. h10 au navigateur : arrêtée par le son des moteurs (JEU prévenu).
- **Caméra** : `src/histoire/cadre.js` cherche, plan par plan, une place d'où l'on voit vraiment celui qui parle (murs, plafonds, meubles, voitures garées, dos des figurants) ; `joue.mjs --cadres` note tous les plans : 833 plans, 14 gênés, tous expliqués.
- **Scènes** : les gens s'écartent s'ils se chevauchent, les parapluies sont vraiment tenus, les gens d'un clan ne portent plus tous la même veste, la caméra coupe au lieu de glisser quand on change de lieu.
- **Poursuites** (`talonne`) : le fuyard ne peut plus rester coincé contre un banc ou contre le joueur.
- **Nouvelle mission** : h17 « Pianissimo » (l'Opéra, 119 répliques) : on marche quand l'orchestre joue fort, on se fige quand il se tait ; musique fabriquée par `src/histoire/orchestre.js`. Les trois lieux demandés à INTÉRIEURS sont là (carrière, chambre du milieu, Opéra).
- Reste : revoir h10 au navigateur, contrôler h13 à h17 à l'image, puis h22, h23, h28 (lieux prêts) et les missions hors du centre dès que la ville entière est ouverte.

## 23 décembre, 21 h 42 : l'histoire va jusqu'au bout
- **De h00 à h34, avec les trois fins.** Nouvelles missions jouables : h24 « Le mauvais quai », h25 « Les veuves », h26 « Filature » (on découvre Jo), h27 « Quatre manteaux », h28 « Façadisme », h29 « La Nappe », h30 « Signer ici », h31 « Opération escargot », h32a à c « Le 8 » (dernier grand coup), h33 « Claque », h34 « Pan » (épilogue, message de Lucien, générique, Roanne). Textes dans `docs/histoire/scenes/`. Tout passe `verifie.mjs` et `joue.mjs`.
- Manquent h18 à h21 (acte 2 : Tête d'Or, Part-Dieu, métro) : h22 suit h17 en attendant.
- **Première heure revue plan par plan** (outil `tools/histoire/plans.mjs` : une image au milieu de chaque plan). Mise en scène refaite dans `recit.js` : distance de conversation, personne dans personne, chacun tourné vers l'autre, ce qui bouche l'objectif n'est pas dessiné (`masque`). **Poursuite ajoutée au prologue** (le fourgon blanc, vers 5 min 30). Petits objets : `accessoires.js` (tabouret, civelles, petite porte, fenêtre éclairée, chaises, bougies, barque…).
- **Trouvé et signalé** : éclats de triangles sur les nouveaux corps (table des segments sur 19 bits), corrigé par le chef.
- **À récolter** (ferme) : `tools/ferme/reprend.sh histoire6-205823 shots/histoire/ferme6 histoire8-212957 shots/histoire/ferme8 <histoire9-…> shots/histoire/ferme9` (nom exact dans `/tmp/h-ferme9.txt`). histoire6 : h00, h02 à h04, h13 à h17, h22, h23 ; histoire8 : h24 à h31 ; histoire9 : h32 à h34.
- Demandé à INTÉRIEURS : `lanterne`, le cinéma de la mission 26 (en attendant : plateau de `ficelle`).

## 24 décembre, 2 h 30 : l'histoire est complète, de h00 à h34
- **h18 à h21 écrites et jouables** : h18 « La poursuite la plus lente du monde » (pédalos en forme de cygne sur la Saône), h19 « Vis-à-vis » (longue-vue à pièces au belvédère du Gros Caillou, douze fenêtres animées dans `epreuves.js`), h20a à h20f « Séminaire », le grand coup n° 3 (Monsieur Holm ou l'aspirateur, le badge au rythme de la respiration, le discours creux, la fuite en montgolfière jusqu'à la place Bellecour), h21 « Terminus » (fusillade entre deux quais, rames vides, niches). Lieux déplacés dans le centre : la zone jouable s'arrête à x −1100..1000, z −2000..720.
- **Première heure remise en scène** (images de la ferme regardées plan par plan) : h01 refaite (deux rangs devant l'église, couronnes et rubans, l'étude de la notaire se joue dedans, quatre personnes sous un parapluie), h02 (rendez-vous sur le trottoir, la course suit de vraies rues), h03 et h05 (cadrages, passants).
- **Ce qui a été trouvé et réparé pour toutes les missions** : (1) les gens créés dans une pièce avant qu'elle ne soit chargée montaient au niveau de la rue (`remet`) ; (2) le joueur, effacé par la caméra de jeu quand elle est trop près, restait invisible pendant la scène ; (3) celui qui parle se tourne vers celui à qui il parle, à la coupe (`coupeVers`) ; (4) la caméra n'entre plus dans un immeuble, un accessoire ou une voiture (`cadre.js`, `gabarits`) ; (5) elle suit une tête qui se lève (`suitTete`) ; (6) **le joueur a maintenant les gestes des autres** : téléphone à l'oreille, mains qui parlent, assis (`joueur.js`) ; (7) un son manquant n'arrête plus une mission (`sourdine`) ; (8) un passant qui traverse la conversation n'est pas dessiné.
- **Contrôles** : `tools/histoire/franchir.mjs` (nouveau : cherche un vrai chemin à pied jusqu'à chaque but dans les pièces : 108 buts, aucun hors d'atteinte), `verifie.mjs`, `joue.mjs`.
- `docs/histoire/accroches.md` et `scenes/activites.txt` : ce que l'histoire prête à ACTIVITÉS.
- **À récolter** : `tools/ferme/reprend.sh histoire11-014226 shots/histoire/ferme11 <histoire13-…> shots/histoire/ferme13` (nom exact dans `/tmp/h-ferme13.txt`) : h33 et h34 ; h01, h05, h18 à h21, h31, h32b, h32c.
