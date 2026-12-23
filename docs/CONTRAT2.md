# Contrat, deuxième partie : tout Lyon, tout le jeu

Complète `docs/CONTRAT.md` (toujours valable sauf quand ce texte dit autrement). La liste de ce que le jeu doit offrir, et qui le fait, est dans `docs/VISION.md` : à lire en entier, surtout les règles de contenu.

## 1. Tout Lyon
- **Zone** : les 9 arrondissements, x de −4 700 à 5 200, z de −5 650 à 5 600 (environ 48 km² utiles). Même repère, mêmes tuiles de 128 m, mêmes secteurs de 512 m. **Les indices de tuiles et de secteurs peuvent être négatifs** (I de −7 à 12, J de −7 à 15) : `Math.floor` partout, `Map` à clé `'I_J'`, jamais de tableau dimensionné par NTX/NTZ ni de `| 0` sur une coordonnée.
- **Plus rien n'est chargé pour toute la ville**, sauf : un fond lointain très léger (moins de 12 Mo toutes équipes confondues) et des sommaires. Tout le reste se charge et **se libère** par secteur autour du joueur (géométries, textures, instances, écouteurs). On doit pouvoir traverser Lyon à 200 km/h pendant une heure sans que la mémoire monte.
- **Sommaire** : `public/ville/index.json` (fait par `tools/index_ville.py`) liste les secteurs présents par couche ; `ctx.index.a('sol', I, J)`. Ne jamais demander un fichier absent.
- **Chargements** : `ctx.flux` (`src/coeur/flux.js`), une seule file et un seul budget de temps par image pour tous. Plus de `fetch` direct ni de boucle de montage maison : `flux.telecharge(url, { x, z })`, `flux.tache(function* () { … yield … }, { x, z, nom })`, `chargePaquet(url, ctx.flux, { x, z })`.
- **Relief** par secteur : `src/core/relief.js` lit `ville/relief/loin.pk` (16 m, toute la ville) et `ville/relief/r_I_J.pk` (2 m). `monde.hAt` reste immédiat partout (fond grossier si le secteur n'est pas là). `await monde.relief.prepare(x, z, r)` avant de poser quelque chose loin du joueur.
- **Hébergement** : Worker Cloudflare gratuit, fichiers statiques : 20 000 fichiers, 25 Mo chacun, pas de limite de visites. Le quota de 256 fichiers ne vaut plus que pour l'aperçu publié sur claude.ai. Budgets : premier écran jouable avec **moins de 45 Mo** téléchargés ; ensuite **moins de 8 Mo par secteur, toutes couches comprises** (façades 4,5 ; sol et arbres 1,5 ; boutiques, monuments, divers 2).
- **Fabrication** : tout script de ville entière traite **secteur par secteur, dans l'ordre du centre vers les bords**, écrit chaque sortie de façon atomique, reprend où il s'était arrêté, et nettoie ses fichiers intermédiaires (le disque n'a que 13 Go libres). Il se lance par `tools/verrou.sh --fond …` : une seule place, priorité basse, pour ne pas bloquer les essais des autres. Le serveur redémarre parfois : rien ne doit être perdu.

## 2. Données officielles déjà téléchargées (`/home/claude/raw/officiel/`, Licence Ouverte 2.0, « Métropole de Lyon »)
- `couches/*.geojson` en EPSG:3946 (x = X − 1842511.1137, z = −(Y − 5174721.0176)) : `arbres` (essence, hauteur, diamètre de couronne, année), `chaussees` (largeur, voies, revêtement des chaussées et de chaque trottoir), `bords_chaussee`, `ilots`, `habillage`, `voies_ferrees`, `ponts`, `plan_eau`, `plan_eau_detail`, `chemins`, `mobilier`, `bancs`, `corbeilles`, `fontaines`, `bornes_fontaine`, `cyclable`, `couloirs_bus`, `velov`, `taxis`, `stationnement_velo`, `parkings`, `marches`, `silos_verre`, `toilettes`, `haltes_fluviales`, `bornes_recharge`, `quartiers`, `quartiers_lyon`, `numeros`, `parcs`, `livraisons`, `motos`, `pmr`, `trams`, `metro`, `bus`, `navigone`, `arrets`, `entrees_metro`, `sport`, `cimetieres`, `lieux`.
- `pcrs/6938x.zip` : **plan de corps de rue simplifié, précis à 10 cm, avec altitudes** : bordures (limite de voirie), marches d'escalier une par une, murs, piliers, seuils de porte, façades, saillies du bâti, rails, plaques et avaloirs (`affleurant`), arbres, noms et numéros. Le 1er arrondissement manque en fichier : le prendre par WFS (`https://download.data.grandlyon.com/wfs/grandlyon?SERVICE=WFS&VERSION=2.0.0&request=GetFeature&typename=metropole-de-lyon:pub_pcrs.limitevoiriepcrs&outputFormat=application/json&SRSNAME=EPSG:3946&BBOX=…,EPSG:3946`, idem marcheescalierpcrs, murpcrs, seuilpcrs, railpcrs, affleurantpointpcrs, affleurantenveloppepcrs, proeminencebatipcrs, pilierparticulierpcrs, facadepcrs, arbrepcrs…).
- À la demande, sur le même site (seul `download.data.grandlyon.com` est joignable ; les adresses `data.grandlyon.com/files/…` y existent à l'identique) : photo aérienne 2023 à **5 cm** par dalles de 500 m (`/files/grandlyon/imagerie/ortho2023/ortho/tiff/500m_5cm_cc46/18420_51755_5cm_CC46.tif`), **laser 2023** classé, 30 à 100 points/m² (`/files/grandlyon/imagerie/mnt2023/lidar/laz/18420_51755.laz`), maquettes photographiées de tous les arrondissements et communes voisines (`/files/grandlyon/imagerie/2018/maquette/LYON_8EME_2018.zip`, `VILLEURBANNE_2018.zip`…).
- OpenStreetMap : `data/raw/rhone-alpes.osm.pbf` ; extrait élargi de tout Lyon : `/home/claude/raw/osm/lyon_entier.geojsonseq` (et `.osm.pbf`).

## 3. Le cœur commun (`src/coeur/`, `src/jeu/`)
`jeu` (aussi `ctx.jeu`) donne : `bus`, `entites`, `flux`, `W` (monde), `J` (joueur : x, y, z, cap, v, pied…), `marcheur`, `acteurs`, `vehicules`, `loi`, `partie` (argent, missions), `ui`, `son`, `entrees`, `save`, `heure`, `ambiance`.

**Systèmes.** Une équipe de jeu livre `src/<equipe>/systeme.js` : `export async function creer(jeu) { return { nom, maj(dt), ambiance?(etat), sauve?() -> objet, charge?(objet), dispose() } }`. L'équipe JEU les monte par `src/jeu/systemes.js` (table tolérante, comme `modules.js`) et range leur sauvegarde dans `save.<nom>`.

**Événements** (`jeu.bus`) : `tir {de, arme, x,y,z, dx,dy,dz, bruit}` · `impact {x,y,z, nx,ny,nz, matiere, type, force}` · `coup` (avant, annulable) · `degats` · `mort {cible, de, coup}` · `explosion {x,y,z, rayon, force, de}` · `feu` · `bruit {x,z, rayon, genre}` · `vitre {x,y,z, L,H, nx,nz}` · `crime {type, gravite, x,z, de, victime}` · `etoiles {n, avant, raison}` · `arrete` · `hopital` · `vol_vehicule {v, facon}` · `monte {v}` · `descend {v}` · `choc {v, avec, force}` · `mission {id, etat}` · `argent {delta, total, raison}` · `entre {interieur}` · `quitte {interieur}` · `heure {h}` · `jour {j}` · `ambiance {nom}` · `personnage {cle}` · `photo {…}` · `parle {qui, texte, voix, duree}`.

**Cibles et dégâts** : tout ce qui se touche s'inscrit dans `jeu.entites` (`src/coeur/entites.js`) ; les dégâts passent **toujours** par `entites.frappe(cible, coup)`. Rayon dans le décor : `jeu.W.rayon(o, d, portee)` -> `{ t, x,y,z, nx,ny,nz, matiere, quoi }` (sol, murs des immeubles avec leur hauteur, monuments, arbres, mobilier).

**Acteurs** (équipe MOUVEMENT, `src/gens/acteurs.js`) : tout personnage dirigé par une mission, la police ou un clan :
```js
const a = jeu.acteurs.cree({ avatar, habits, x, z, y, cap, camp, nom, vie, arme, voix });
a.va(x, z, { allure: 'marche'|'trot'|'course', arrive, abrite }) -> Promise<bool>;   a.suit(cible, d);  a.fuit(depuis, s);  a.arrete();
a.regarde(p);  a.vise(p);  a.tire();  a.recharge();  a.arme = 'pistolet';  a.frappe(cible);
a.posture = 'debout'|'accroupi'|'couvert'|'assis'|'mains_en_l_air'|'a_terre';   a.joue('telephone', { boucle, duree }) -> Promise;
a.parle(texte, { voix, duree });  a.monte(vehicule, place) -> Promise;  a.descend();  a.ejecte();  a.retire();  a.entite
```
**Véhicules** (équipe JEU) : `jeu.vehicules.pres(x, z, r)`, `.cree({ modele, couleur, x, z, cap, verrou, conducteur })`, `.vole(v)`, `.detruit(v)` ; chaque véhicule porte son `entite` (parties : pneu0..3, vitre, moteur, reservoir, caisse, passager).

**Loi** (équipe JEU) : `jeu.loi.crime({ type, gravite, x, z, victime })` ; les témoins, le signalement et les étoiles en découlent. Personne d'autre ne règle les étoiles directement, sauf une mission (`jeu.loi.etoiles(n)`).

**Interface** (équipe JEU) : `ui.toast`, `ui.sousTitre(nom, texte, s)`, `ui.message(nom, texte, couleur)`, `ui.objectif(texte)`, `ui.invite(touche, texte)`, `ui.fondu(titre, fn)`, `ui.roue({ titre, cases, choix })`, `ui.boutique({ titre, articles, achete })`, `ui.choix(titre, options) -> Promise`, `ui.panneau({ titre, contenu }) -> { ferme }`, `ui.jauge(cle, { valeur, couleur })`. Un seul style, celui de `src/jeu/interface/`.

**Missions** : récit en fonction génératrice, comme `src/jeu/missions.js`. L'équipe HISTOIRE écrit `src/histoire/`, l'équipe JEU enrichit `Recit`. Verbes : `m.va`, `m.dit` (téléphone), `m.appel`, `m.parle(acteur|clé, texte)`, `m.scene([{ camera, texte, action, duree }…])` (petite cinématique, passable), `m.acteur({…})`, `m.groupe([{…}…])`, `m.combat({ ennemis, vagues })`, `m.elimine(liste)`, `m.protege(a)`, `m.escorte(a, B)`, `m.file(v, { min, max })`, `m.poursuit(v)`, `m.vole(v)`, `m.conduit(v, B)`, `m.seme()`, `m.etoiles(n)`, `m.photo(sujet)`, `m.ramasse(objet)`, `m.pose(objet, p)`, `m.fouille(lieu)`, `m.epreuve('serrure'|'coffre'|'fils'|'code'|'percage', { niveau })`, `m.interieur(cle)`, `m.attend(cond)`, `m.chrono(s)`, `m.choix(titre, options)`, `m.personnage(cle)`, `m.decor({ heure, ambiance })`, `m.musique(nom)`, `m.echec(texte)`, point de reprise `m.point()`.

## 4. Machine de travail
`tools/verrou.sh` a changé : 2 places pour les essais courts, et `--fond` pour les longs calculs (1 place, basse priorité). Un essai court dure moins de 5 minutes ; au-delà, `--fond`. Photos : 960 × 540 et 2 à 4 vues à la fois suffisent pour juger ; plein écran seulement pour la fin. Après un redémarrage du serveur : `/home/claude/demarre.sh`.

## Exactitude
Règle du projet : `docs/EXACTITUDE.md`. Vrai d'abord, à sa place, à jour, rien d'inventé à la place d'un vrai, et on dit ce qui est vrai, déduit ou inventé.
