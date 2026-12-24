# Journal de l'équipe SON ET VOIX

## Où on en est (24 décembre, 7 h 52)
- **Voix posées dans le jeu : toute l'histoire**, h00 à h34, missions annexes d'avant 7 h, activités, clés, scènes de rue, passants, police, clans, six radios : 5 148 répliques sur 5 159, 3 h 45, 84 Mo. Les onze qui manquent sont des mots seuls (« Ah. », « Mmm. ») que l'écoute automatique refuse.
- **À récolter, en fabrication sur la ferme** :
  1. **Dix nouvelles missions de HISTOIRE** (c2, c3, c5, s10, s15, s17, s18, s20, s23, s25 : 478 répliques, consignes écrites). `casting2-074333` invente la voix de Madame Vialle (`vialle`), puis douze ouvriers ; `prod3-070029`, soixante ouvriers, prend ces répliques d'abord.
  2. **Seconde passe** par les mêmes ouvriers : d'abord les scènes qui comptent (h34, h00, h23, h26, h24), puis les répliques à note basse, environ mille ; et les douze répliques de Monsieur Holm (h20c), qui change de voix.
  3. **Musique** : `musique2-063847` rend encore dix morceaux (dont les thèmes `tension` et `interrogatoire`, remplacés en attendant par `infiltration` et `enquete`).
  Commandes : points 3 et 4 ci-dessous. Compter une à deux heures après 7 h 50.
- **Bruits** : 151 sons, 16 paquets, 25 Mo.
- **À écouter par une oreille humaine** : `shots/son/galerie_voix.mp3` et `galerie_voix.txt` (43 personnages), `h00_seuil.mp3`, `h00_gaston.mp3` (`tools/son/extrait.py`).

## Reprendre après un arrêt (le plus important)
Les voix et la musique se fabriquent toutes seules sur la ferme GitHub, sans nous. D'abord : `tools/ferme/file.sh` (lignes `voix/…`).
1. **Où est le travail** : branches `resultats/voix-*` du dépôt.
   - `resultats/voix-refs` : la voix choisie pour chaque personnage (94 voix, `refs/<voix>.flac` + mesures `.json`).
   - `resultats/voix-etat` : ce qui est fait (`fait/*.json`, une fiche par prise) et ce qu'une machine a réservé (`pris/*.json`, périmé au bout de 70 minutes).
   - `resultats/voix-prod*-<heure>-o###` : les enregistrements d'un lot (`v/<clé>.flac` 24 kHz ; `seconde/` : la deuxième meilleure prise).
   - `resultats/voix-outils` : la dernière version de `tools/son` et des répliques ; **chaque machine qui démarre la prend** : on corrige une consigne, une voix ou un réglage pendant que la file tourne (`tools/son/ferme.sh outils`).
2. **Bilan** : `/home/claude/raw/eq_son/venv/bin/python tools/son/recolte.py bilan` (25 s) : faites, à jour, bonnes.
3. **Récolter les voix** (tout, par la ferme : dix minutes, rien sur notre serveur) : `python3 tools/son/commande.py paquets && tools/son/ferme.sh envoie range`, puis `tools/son/ferme.sh recolte range-<heure> /home/claude/raw/eq_son/lots/range` et copier `paquets/voix/*` dans `public/assets/son/voix/`. Quelques paquets seulement : `/home/claude/raw/eq_son/venv/bin/python tools/son/recolte.py h34 rue`.
4. **Récolter la musique** : `/home/claude/raw/eq_son/venv/bin/python tools/son/musique/banque.py musique2-063847` (ne prend que le nouveau, garde le meilleur, réécrit `musique.json`).
5. **Une réplique change ou s'ajoute** : `tools/son/ferme.sh outils`, puis `python3 tools/son/commande.py ouvriers 10 && tools/son/ferme.sh envoie prod` (`ouvriers 60 07:40` : attend cette heure sur une seule machine). Les ouvriers trouvent seuls ce qui manque.
6. **Une voix ne plaît pas** : corriger sa description dans `voix/distribution.py`, `python3 tools/son/commande.py casting <voix> && tools/son/ferme.sh envoie casting`, puis 5 : toutes ses répliques se refont.
7. **Un lot a planté en écrivant sa fiche** : `tools/son/voix/repare.py <lot>`.
8. **Bruits** : `tools/son/bruits/choix.json`, puis lot `{ faire: 'bruits.banque:lot', envoi: 'bruits-214222' }`, puis `python3 tools/son/credits.py`.
9. **Essais** : son seul `node tools/son/essai.mjs` (une minute et demie, vrai module, faux jeu) ; vrai jeu : `tools/ferme/images.sh son shots/son '[{"fumee":["--joue","h00,h01"]}]'`.

## Choix faits
- **VoxCPM2** (OpenBMB, Apache 2.0, modèle et code) dit les répliques : il garde la voix du personnage et suit une consigne de jeu en toutes lettres. **Qwen3-TTS VoiceDesign** (Alibaba Qwen, Apache 2.0) et VoxCPM2 inventent les voix d'après une description. Aucune voix ne part d'une vraie personne.
- Contrôle : deux transcriptions libres comparées au texte par phonèmes, ressemblance à la voix du personnage, note de naturel, durée, silences, clics. Trois prises par phrase, six si aucune ne convient.
- **Consignes de jeu écrites à la main, réplique par réplique**, pour tout le récit, les missions annexes, les scènes de rue et les clés ; bloc par bloc pour les passants, la police, les clans et les radios : `tools/son/voix/consignes/*.txt`.
- Vitesse : int8 sur la partie « langue » va 30 % plus vite mais aplatit la voix (étendue de mélodie 5,6 demi-tons contre 7) : écarté. Sept pas au lieu de dix : note de naturel 3,58 contre 3,68, gardé pour les seuls figurants (huit pas).
- Bruits : FSD50K (freesound), CC0 et CC-BY seulement ; ni LaSonothèque, ni Freesound directement (leurs règles l'interdisent aux robots).
- **Le site n'envoie jamais un bout de fichier** (`Range` ignoré, réponse 200) : Safari refuse alors de lire un son par son adresse. Tout passe donc par la mémoire (`morceau()` dans `src/son/musique.js`), et `tools/son/essai.mjs` imite ce serveur.
- **Mesurer le mixage** : `node tools/son/essai.mjs --que mixage` enregistre la sortie de la console (`shots/son_essai/mixage.webm`). Repère : voix 9 dB au-dessus du fond, 15 quand il s'efface (bande 300 à 3 400 Hz).
- Musique : ACE-Step 1.5 (MIT), sans imitation d'un artiste ; paroles écrites pour le jeu.

## Historique
- 23 décembre, 21 h à 22 h : bancs d'essai, distribution, outils. 24 décembre, 1 h 28 : 1 087 répliques faites. 2 h 30 : acte 1 complet, bruits en place, système du son vérifié seul dans le moteur de Safari. 6 h 38 : toute l'histoire et la musique posées dans le jeu. 7 h 10 : h00 et h01 vérifiées dans le vrai jeu au niveau téléphone, animateurs de radio réparés. 7 h 23 : première mise en ligne avec le son. 7 h 29 à 7 h 50 : trois défauts trouvés après coup et réparés (grondement et pluie calculés jamais éteints ; voix trop basse ; musique illisible dans Safari parce que le site ignore `Range`), puis métro, essoufflement, panique de la foule, thème du prologue au volant.
