# Les six radios

Cinq stations de musique, une station de parole. Les textes complets, avec leur clé et leur intention, sont dans `docs/histoire/scenes/radio_*.txt` ; compilés dans `src/histoire/repliques/radio_*.json` (équipe SON) et `radio.js` (jeu). `src/histoire/antenne.js` décide de ce qui passe et quand ; `src/histoire/disques.js` donne les faux interprètes et leurs titres.

Une règle d'écriture vaut pour toutes : **personne à l'antenne ne sait qu'il est drôle**. Priscilla croit cacher son divorce, Q4 croit imiter les hommes, monsieur Raymond croit présenter des disques. On joue la conviction, jamais le gag.

| Station | Musique | À l'antenne | Voix | Habillage |
|---|---|---|---|---|
| **Radio Traboule** | hip-hop feutré, nuit, 82 à la noire | **Mika**, 29 ans, émet d'une cage d'escalier de la montée de la Grande-Côte | chuchotée du début à la fin, près du micro, amusée | porte qui grince, un pas, une basse ronde ; réverbération de cage d'escalier ; minuterie qui claque |
| **Saône FM** | house filtrée, 121 | **Priscilla**, 36, et **Jean-Do**, 38. Divorcés en mars, contrat jusqu'en décembre | sourire vissé, trop d'énergie ; elle coupe, il encaisse | vague, filtre qui s'ouvre, mouettes manifestement fausses |
| **Bouchon Swing** | jazz de comptoir, 176 | **Monsieur Raymond**, 74, ancien accordéoniste | velours usé, gourmand ; part sur le disque, arrive dans la recette | verre posé sur du zinc, contrebasse, un couvert qui tombe |
| **Quatre Heures** | électro des quais, 128 | **Q4**, programme informatique persuadé d'avoir 38 ans et des mains | parfaite, trop parfaite ; les silences tombent au mauvais endroit | une impulsion, puis rien pendant une seconde de trop |
| **Onde Fourvière** | nappes et cloches, 60 | **Anselme**, 55, veilleur | très basse, très lente ; s'endort | une cloche, loin. Rien. Une autre |
| **Radio Gongon** | aucune | **Josiane Gongon**, 61, trente ans d'antenne ; au bulletin, **la radio** (`greffe`) ; au trafic, **Karim** | rocailleuse, lasse, imbattable ; le bulletin est lu sans un tremblement | trois notes de cuivre fatigué ; standard téléphonique qui sonne tout le temps |

## Comment ça passe dans le jeu
- Au volant, radio allumée, sans mission, sans conversation, sans étoile : une parole toutes les 45 à 90 s. Une fois sur quatre, une réclame, la météo ou le point de circulation.
- **Ce que fait le joueur passe aux informations**, quelle que soit la station : fin de mission (`flash_h01` … `flash_h12`), fusillade, poursuite semée, explosion, accrochages en série, et, après un quart d'heure sans rien, « Il ne s'est rien passé aujourd'hui. Nous restons vigilants. »
- `jeu.bus` : `antenne { actif, station, bloc, qui, cle }` quand quelqu'un prend ou rend l'antenne (baisser la musique, passer la voix dans le filtre de l'autoradio) ; chaque phrase arrive ensuite en `parle`, avec sa clé.
- `jeu.histoire.disque('Saône FM')` -> `{ artiste, titre }` pour l'écran de la radio.

## À enregistrer
1. Les jingles (13 phrases) : chacun en deux prises, une normale, une fatiguée.
2. Les bulletins `flash_*` et `acte_*` : même voix, même distance, aucune ironie. La drôlerie est dans l'ordre des mots.
3. Les interludes, station par station, dans l'ordre des fichiers.
4. Les réclames : `pub_entredeux` par la voix d'Anthelme, `pub_serenite` par celle de Clarisse. Ce sont des personnages de l'histoire : le joueur doit pouvoir reconnaître la voix avant de les rencontrer.

## Ce qui revient, et qui se remarque à la longue
- **Le mardi**, 22 h 45 : Mika baisse la musique pour un siffleur qui ne passe plus ; Q4 « éprouve quelque chose pour les mardis » ; Anselme sait à quelle heure s'éteignent les réverbères. Trois stations, une même absence : Lucien.
- **Claudius**, tous les jours, à propos du caillou. À l'acte 3, il a raison.
- **Le banc** des Terreaux, qui demande leur avis aux gens.
- **Karim** s'adresse à une demoiselle qui n'écoute pas. Elle écoute.
- Priscilla et Jean-Do : `duo_un`, `duo_deux`, `duo_trois` sont dans l'ordre. À l'acte 3, une quatrième conversation, où ils oublient le micro.

## Suite prévue
Bulletins des actes 2 et 3, avec leurs missions ; la quatrième conversation de Saône FM ; la panne de Radio Gongon pendant le brouillard ; la nuit où Mika parle normalement ; un dernier bulletin par fin.
