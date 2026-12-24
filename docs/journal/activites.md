# Activités et économie : journal

La référence (comment ça marche, comment ajouter une activité) est dans `docs/equipes/activites.md`. Ici : où j'en suis.

## 24 décembre, 7 h : ce qui a été joué dans la vraie page, sur la ferme
Le pilote (`tools/activites/page.js`) part de l'épingle, appuie sur les vraies touches ou les vrais boutons, et va au résultat. Images : `shots/activites/{c,e,f,g,h}`.

| Activité | Clavier | Doigt | À savoir |
|---|---|---|---|
| Pétanque | jusqu'au lancer ; partie entière jouée avec les vrais personnages (`film.sh petanque --max 1500`) | jusqu'au lancer | tenir le bouton presse le tour adverse |
| Courses en voiture | « Trois petits tours » jusqu'au tableau des temps ; les six circuits sans image | | chocs trois fois moins chers en course, voiture ménagée |
| Courses à vélo | les deux sans image | « Critérium des deux ponts » jusqu'au tableau | circulation réduite, on se faisait renverser |
| Reportage photo | commande, viseur, prise, verdict | même chose | feuille refaite pour téléphone couché |
| Colis | oui | oui | |
| La Fonte | trois exercices | trois exercices | tapis et sac posés par nous |
| Magasins, barbier | oui | oui | |
| Commerces, logement | achat, caisse, enseigne, lit | même chose | ravitaillement et défense joués sans image |
| Carnet de Lyon, lumignons | oui | | |

## La suite, dans l'ordre
1. Bars : fléchettes et bras de fer (points `flechettes`, `bras_de_fer` des trois bars ; appel de Durance déjà écrit).
2. Garage : peinture et améliorations ; tatoueur ; banque ; bourse satirique « La Corbeille » (appels de Loïc déjà écrits).
3. Murs peints et panoramas de plus dans le Carnet (positions relevées dans OpenStreetMap : Bibliothèque de la Cité -99, -899 ; Tony Tollet -354, -1177 ; Route de la Soie -867, -1586 ; Cour des Loges -281, -794 ; histoires à vérifier).
4. Courses de Choulans et du tunnel de la Croix-Rousse quand toute la ville s'ouvrira.

## Appris en route
- La zone jouable d'office s'arrête à x -1100..1000, z -2000..720.
- Le pont Bonaparte (épingle au bout) et le quai Jean-Moulin (mur à gauche) bloquent les adversaires : les circuits les évitent. Un point de passage au milieu d'une rue créait un demi-tour : `tracer.js` les enlève.
- `tools/smoke.mjs` et `tools/photo.mjs` prennent la file d'attente eux-mêmes : ne jamais les lancer derrière `tools/verrou.sh`, ils s'attendraient sans fin et bloqueraient tout le monde.
- Une faute ne se voyait qu'avec l'image (`this.main`, propriété et méthode du même nom) : passer chaque nouvelle activité par `tools/activites/film.sh` avant la ferme.
- La police finit par arrêter un pilote automatique qui bouscule les passants : `paix()` dans `page.js` vide la circulation et calme la police pendant les essais.
- Une classe de style nommée `bas` existe déjà dans le jeu : préfixer les nôtres (`acti-…`).
- Sous Node, `acteur.parle` de secours se répète sans fin : passer par `A.parle`.
