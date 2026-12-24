# Journal de l'équipe SON ET VOIX

## Reprendre après un arrêt (le plus important)
Les voix et la musique se fabriquent toutes seules sur la ferme GitHub, sans nous. D'abord : `tools/ferme/file.sh` (lignes `voix/…`).
1. **Où est le travail** : branches `resultats/voix-*` du dépôt.
   - `resultats/voix-refs` : la voix choisie pour chaque personnage (94 voix, `refs/<voix>.flac` + mesures `.json`).
   - `resultats/voix-etat` : ce qui est fait (`fait/*.json`, une fiche par réplique) et ce qu'une machine a réservé (`pris/*.json`, périmé au bout de 70 minutes).
   - `resultats/voix-prod-<heure>-o###`, `resultats/voix-prod2-<heure>-o###` : les enregistrements d'un lot (`v/<clé>.flac` 24 kHz ; `seconde/` : la deuxième meilleure prise).
   - `resultats/voix-outils` : la dernière version de `tools/son` ; **chaque machine qui démarre la prend** : on corrige une consigne, une voix ou un réglage pendant que la file tourne (`tools/son/ferme.sh outils`).
2. **Envois** (24 décembre) : `prod-212715` (110 ouvriers, lancé la veille à 21 h 28), `prod2-014859` (90 ouvriers de 44 minutes, partent après 3 h 10), `musique-012839` (28 lots, 82 morceaux).
3. **Bilan** : `/home/claude/raw/eq_son/venv/bin/python tools/son/recolte.py bilan` (25 s).
4. **Récolter les voix** (le mieux : la ferme fabrique les paquets, notre serveur est trop chargé) :
   `python3 tools/son/commande.py paquets && tools/son/ferme.sh envoie paquets`, puis `tools/son/ferme.sh recolte paquets-<heure> /home/claude/raw/eq_son/lots/p` et copier `paquets/voix/*` dans `public/assets/son/voix/`. Ici, plus lent : `/home/claude/raw/eq_son/venv/bin/python tools/son/recolte.py`.
5. **Récolter la musique** : `python3 tools/son/commande.py musiques musique-012839 && tools/son/ferme.sh envoie rangemusique`, puis `recolte rangemusique-<heure> …` et copier `musiques/musique/*` dans `public/assets/son/musique/`. Ici : `/home/claude/raw/eq_son/venv/bin/python tools/son/musique/banque.py musique-012839`.
6. **S'il reste des répliques** : `python3 tools/son/commande.py ouvriers 60 && tools/son/ferme.sh envoie prod` (`ouvriers 60 03:10` : attend cette heure). Ordre : actes 1, 2, 3, voix des joueurs, activités, clés, rue, police, passants, clans, radios.
7. **Un lot a planté en écrivant sa fiche** : `tools/son/voix/repare.py <lot>`.
8. **Bruits** : faits (151 sons, 25 Mo en 16 paquets). Pour en changer : `tools/son/bruits/choix.json`, puis lot `{ faire: 'bruits.banque:lot', envoi: 'bruits-214222' }`, puis `python3 tools/son/credits.py`.
9. **Essais** : son seul `node tools/son/essai.mjs` ; vrai jeu : `tools/ferme/images.sh son shots/son '[{"fumee":["--joue","h00"]}]'`.

## Choix faits
- **VoxCPM2** (OpenBMB, Apache 2.0, modèle et code) dit les répliques : il garde la voix du personnage et suit une consigne de jeu en toutes lettres. **Qwen3-TTS VoiceDesign** (Alibaba Qwen, Apache 2.0) et VoxCPM2 inventent les voix d'après une description. Aucune voix ne part d'une vraie personne.
- Contrôle : deux transcriptions libres comparées au texte par phonèmes, ressemblance à la voix du personnage, note de naturel, durée, silences, clics. Trois prises par phrase, six si aucune ne convient.
- **Consignes de jeu écrites à la main, réplique par réplique**, pour tout le récit, les missions annexes, les scènes de rue et les clés ; bloc par bloc pour les passants, la police, les clans et les radios : `tools/son/voix/consignes/*.txt`.
- Vitesse : int8 sur la partie « langue » va 30 % plus vite mais aplatit la voix (étendue de mélodie 5,6 demi-tons contre 7) : écarté. Sept pas au lieu de dix : note de naturel 3,58 contre 3,68, gardé pour les seuls figurants (huit pas).
- Bruits : FSD50K (freesound), CC0 et CC-BY seulement ; ni LaSonothèque, ni Freesound directement (leurs règles l'interdisent aux robots).
- Musique : ACE-Step 1.5 (MIT), sans imitation d'un artiste ; paroles écrites pour le jeu.

## Historique
- 23 décembre, 21 h à 22 h : bancs d'essai, distribution, outils. 24 décembre, 1 h 28 : 1 087 répliques faites. 2 h 30 : actes 1 complets (h00 à h12, 1 390 répliques), h13 commencé, bruits en place, système du son vérifié seul dans le moteur de Safari (45 contrôles, aucune erreur).
