# Contrat commun des équipes : « Lyon entre deux collines », version 5

## L'objectif
Un jeu de conduite en monde ouvert dans le **vrai centre de Lyon** (Presqu'île, Vieux Lyon, Fourvière, pentes et plateau de la Croix-Rousse), dans le navigateur, avec le rendu le plus proche possible d'un grand jeu moderne (référence donnée par Léo : GTA 6). Il a demandé : les vrais immeubles avec l'architecture propre à chacun, de vraies boutiques, des gens réalistes, une voiture réaliste, « tout réaliste ». L'ancien prototype (dossier `legacy/`) faisait jouet : volumes plats, façades dessinées, voiture en boîtes. **Tout le visuel est refait** ; seules les règles du jeu sont conservées.

Le juge, c'est l'œil : un bon module, c'est une photo qu'on prendrait pour une capture d'un jeu de 2026, à hauteur d'homme, dans une rue de Lyon. Regarde tes propres images (outil Read), critique-les durement, recommence. Compare avec ce que tu sais du vrai Lyon.

## Contraintes fermes
- Tout est **gratuit** et sous licence libre (CC0, CC-BY, MIT, Apache, Licence Ouverte, ODbL). Chaque ressource importée : une ligne dans `docs/credits/<equipe>.md` (nom, auteur, licence, adresse). Rien de « NC » ni « ND », rien de douteux (modèles extraits de jeux, scans de marques).
- **Pas de marque ni de logo** : aucune vraie marque de voiture, aucun logo de boutique. Les noms réels des commerces (OpenStreetMap) sont écrits en lettres simples. Le jeu ne cite jamais « GTA ».
- Aucune personne réelle reconnaissable. On ne peut pas blesser les passants (ils s'écartent).
- Pas de contournement réseau. Depuis le shell marchent : GitHub (raw, git clone, media), Hugging Face (limite parfois : attendre et réessayer), npm, PyPI, `download.data.grandlyon.com`. Le reste est refusé : ne pas insister, ne pas chercher d'autre route.
- Textes du jeu, commentaires et docs en **français**. Code clair, sans usine à gaz.
- La machine de Léo : portable récent avec une bonne puce graphique (cible du niveau `haute`, 60 images/s en 1440p). Prévoir `moyenne` (portable courant) et `legere` (téléphone, vieux PC) dans chaque module.

## Machine de travail (à respecter absolument)
2 cœurs, 7 Go de mémoire, pas de carte graphique, plusieurs équipes en même temps.
- Toute commande lourde (Chrome, Blender, torch, script de plus de 20 s ou de plus de 1 Go) passe par `tools/verrou.sh <commande>` (2 places pour tout le monde). `tools/photo.mjs` prend le verrou tout seul.
- Mémoire : rester sous 2,5 Go par processus. Boucles lourdes en numba, C ou OpenCV, jamais en Python pur.
- Blender : `python3` avec le module `bpy` 5.3 (déjà installé), sans interface.
- Ne jamais arrêter un processus qu'on n'a pas lancé. **Ne pas faire de commit** : le chef d'orchestre s'en charge. N'écrire que dans ses propres dossiers. Pas de sous-agents.
- Données brutes communes, en lecture seule : `/home/claude/raw/` (maquettes `pkl/`, matériaux photo `ambientcg/dataset_0*.tar` + `meta.jsonl.zst`, index de modèles 3D `idx/*.jsonl`, fiches `bdnb/`), et `data/raw/lyon.geojsonseq` (tout OpenStreetMap sur la zone). Téléchargements propres à une équipe : `/home/claude/raw/eq_<equipe>/`.

## Repère, tuiles, paquets
- x = est, y = haut, z = sud, en mètres ; origine = statue de Louis XIV (Bellecour). y = altitude NGF − 168. Constantes : `src/core/const.js`. Projection : EPSG:3946, `x = X − OX`, `z = −(Y − OY)`, OX/OY = projection de (4.83205, 45.75780).
- Cap 0 = vers +z ; `cap = atan2(dx, dz)`. Un véhicule ou un personnage regarde vers **+z** quand sa rotation y vaut 0, posé au sol à y = 0, origine au centre de l'empreinte.
- Tuiles de 128 m, secteurs de 4 × 4 tuiles. Ce qui est par lieu se range par secteur : `public/ville/<equipe>/s_<I>_<J>.pk` (un paquet contient les morceaux des 16 tuiles). Format : `src/core/paquet.js` (lecture) et `tools/ville/paquet.py` (écriture).
- Une fois publié, le jeu ne peut charger que **ses propres fichiers** (fetch relatif) : aucun CDN. **256 fichiers au total, 20 Mo par fichier.** Quota : lumière 25 fichiers / 25 Mo, véhicules 15 / 20 Mo, gens 15 / 20 Mo, rues et végétation 45 / 35 Mo, monuments et ponts 45 / 45 Mo, façades 75 / 90 Mo, boutiques 10 / 12 Mo. Images en WebP (ou JPEG), modèles en GLB meshopt + WebP (`npx gltf-transform`), pas de KTX2/Draco.
- Modèles : passer par `chargeGLB` de `src/core/glb.js` (jamais GLTFLoader en direct).
- Relief : `ctx.monde.hAt(x, z, y?)`.

## Forme d'un module
```js
// src/<equipe>/index.js
export async function creer(ctx) {            // ctx = { THREE, R, scene, camera, mat, niveau, monde, base }
  return {
    maj(dt, camera) {},                       // chaque image ; coût processeur < 1 ms en régime
    ambiance(etat) {},                        // R.ambiance a changé : { nom, nuit 0..1, mouille 0..1, pluie 0..1, soleil: Vector3 }
    dispose() {},
  };
}
```
`ctx.base` = préfixe des fichiers (`''` dans le jeu, `'/'` dans les pages d'essai). `ctx.niveau` = 'haute' | 'moyenne' | 'legere'.
Ambiances : `matin`, `apresmidi`, `heuredoree`, `nuit`, `pluie`.

## Matériaux communs
`ctx.mat.get(nom)` renvoie un matériau PBR partagé, à ne jamais modifier (`ctx.mat.variante(nom, {...})` pour une copie). **Les UV sont en mètres** (1 unité = 1 m) ; la couleur de sommet, si présente, multiplie. Noms : pierre_doree, pierre_grise, enduit, enduit_vieux, beton, brique, moellon, tuile_canal, tuile_plate, ardoise, zinc, toit_bitume, bois, bois_peint, metal, metal_peint, fonte, asphalte, asphalte_use, trottoir, dalle_granit, pave, pave_vieux, bordure, gore_rouge, herbe, terre, gravier, tissu, plastique, marbre, quai.
Tout matériau fabriqué ailleurs doit passer par `ctx.mat.prepare(materiau)` : c'est là que l'équipe lumière branche ombres en cascade, brume, sol mouillé. `onBeforeCompile` est permis, posé **avant** `prepare`.
`src/rendu/index.js` est d'abord une version provisoire ; l'équipe lumière la remplace en gardant l'interface. Ne pas s'inquiéter si les images changent d'un jour à l'autre.

## Budget d'affichage, niveau haute, vue de rue
6 M de triangles et 1 200 appels en tout, ombres comprises : façades 2,5 M / 350, boutiques 0,6 M / 120, sol + mobilier + arbres 1,2 M / 200, véhicules 0,8 M / 150, gens 0,6 M / 120, monuments 0,5 M / 60. Mémoire vidéo totale < 1,5 Go. Donc : instances, matériaux partagés, niveaux de détail par distance, chargement par tuile autour de la caméra, travail étalé sur plusieurs images (jamais plus de 4 ms d'affilée sur le fil principal : utiliser des Web Workers ou découper).

## Pages d'essai et photos
`lab/<equipe>.js` avec `labo()` (voir `lab/commun.js`), puis `node tools/photo.mjs lab/<equipe>.js [vues] [--q niveau] [--t 1280x720] [--amb nuit]` : les images arrivent dans `shots/<equipe>/`. Les photos sont calculées par le processeur : compter quelques secondes à une minute, garder des scènes raisonnables.

## Fin de mission
Répondre au chef d'orchestre en moins de 400 mots : ce qui est fait, l'interface exacte (fonctions, fichiers), les chiffres (triangles, appels, Mo), ce qui reste faible (honnêtement), les chemins des 3 à 6 meilleures photos. Laisser `docs/equipes/<equipe>.md` : fonctionnement, commandes pour régénérer, limites.
