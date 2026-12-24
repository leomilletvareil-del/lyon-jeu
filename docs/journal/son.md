# Journal de l'équipe SON ET VOIX

## Reprendre après un arrêt (le plus important)
Les voix se fabriquent toutes seules sur la ferme GitHub, sans nous. Rien à relancer si des machines tournent encore (`tools/ferme/file.sh`, lignes `voix/…`).
1. **Où est le travail** : branches `resultats/voix-*` du dépôt.
   - `resultats/voix-refs` : la voix choisie pour chaque personnage (`refs/<voix>.flac` + mesures `.json`).
   - `resultats/voix-etat` : ce qui est fait (`fait/*.json`, une ligne par réplique avec ses mesures) et ce qui est réservé par une machine (`pris/*.json`, périmé au bout de 70 minutes).
   - `resultats/voix-prod-<heure>-o###` : les enregistrements d'un lot (`v/<clé>.flac` 24 kHz, `seconde/` la deuxième meilleure prise).
   - `resultats/voix-outils` : la dernière version de `tools/son` ; **chaque machine qui démarre la prend** : on peut donc corriger une consigne, une voix ou un réglage pendant que la file tourne (`tools/son/ferme.sh outils`).
2. **Récolter** : `python3 tools/son/recolte.py` (récupère ce qui est nouveau, garde la meilleure prise, fabrique les paquets `public/assets/son/voix/*.vx`). On peut le relancer autant de fois qu'on veut.
3. **Relancer des machines** s'il reste des répliques : `python3 tools/son/commande.py ouvriers 60 && tools/son/ferme.sh envoie prod`. Les machines prennent d'abord ce qui manque, dans l'ordre h00, h01…
4. **Bruits** : envoi `bruits-214222` (9 lots). `tools/son/ferme.sh recolte bruits-214222 /home/claude/raw/eq_son/bruits` rapporte `fini/<son>_<rang>.flac` (rang 0 = le mieux entendu) et `sons_b?.json` (auteur, licence, notes). Suite : `python3 tools/son/bruits/banque.py` (choix, crédits, banques du jeu).
5. **Musique** : envoi `musique-214507` (18 lots : 24 thèmes d'histoire, 30 morceaux de radio ; le lot `m00` est le témoin). `tools/son/ferme.sh recolte musique-214507 /home/claude/raw/eq_son/musique`. Liste, paroles et demandes : `tools/son/musique/morceaux.py`.
6. Nom du premier envoi : `prod-212715` (23 décembre, 21 h 28) : 2 bancs d'essai, 17 lots de casting, puis 110 ouvriers de 34 minutes.

## Choix faits
- **VoxCPM2** (OpenBMB, licence Apache 2.0, modèle et code) dit les répliques : il garde la voix du personnage et suit une consigne de jeu en toutes lettres. **Qwen3-TTS VoiceDesign** (Alibaba Qwen, Apache 2.0) et VoxCPM2 inventent les voix d'après une description. Aucune voix ne part d'une vraie personne.
- Contrôle : deux transcriptions libres (Parakeet v3, Canary v2) comparées au texte par phonèmes, ressemblance à la voix du personnage, note de naturel, durée, silences, clics. Trois prises par phrase, six si aucune ne convient.
- Consignes de jeu écrites à la main réplique par réplique : `tools/son/voix/consignes/h00.txt` à `h12.txt`.
