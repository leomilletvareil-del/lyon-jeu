# Équipe MOUVEMENT (ex-habitants) : foule, joueur à pied, acteurs, combat du corps, conducteurs

## Ce que le jeu appelle
```js
import { creer } from 'src/gens/index.js';
const G = await creer(ctx);                       // ctx du contrat
G.foule.regle({ graphe, attente, densite, peutTraverser, menace, vehicules });   // à tout moment, chaque champ est facultatif
const m = G.marcheur({ collision, vueLibre, avatar, habits });   m.place(x, z, cap);
// chaque image : m.maj(dt, entrees, camera)  puis  G.maj(dt, camera)
G.ambiance(R.ambiance);  G.stats;  G.dispose();
```
- `graphe = { noeuds: [[x,z]…], aretes: [{ a, b, points: [[x,z]…], largeur, type: 'trottoir'|'pietonne'|'passage'|'place' }] }`. Les passages ne sont empruntés que si `peutTraverser(arete)` répond vrai (l'objet donné revient tel quel) ; sinon on attend au bord, et on se presse si le feu change en route.
- `attente = [{ x, z, cap, type: 'terrasse'|'banc'|'vitrine'|'arret'|'serveur', y? }]`. Relue sans déranger les gens déjà installés (même place = même personne). Chaise : assise à 0,45 m du sol, `x, z` = milieu de l'assise.
- `vehicules` = tableau vivant `[{ x, z, cap, l, w, vx, vz }]` (l longueur, w largeur) : sert à s'écarter à temps, puis à ne jamais être à l'intérieur d'une voiture. `menace(x, z)` -> `null | { x, z, urgence 0..1 }` peut compléter (direction où fuir).
- `foule.klaxon(x, z, r)`, `foule.reagit('applaudit'|'proteste'|'salue'|'photo', x, z, r, duree)`, `foule.proches(x, z, r)`.
- Marcheur : `entrees = { avance, cote : -1..1, course : 0..1, regardX, regardY : radians à ajouter }`. `collision(x, z, rayon) -> {x, z}`, `vueLibre(x0,y0,z0, x1,y1,z1) -> 0..1`. États lisibles : `x, y, z, cap, v, camCap, mode ('pied'|'entre'|'voiture'|'sort')`.
- Commandes du corps lues par `m.maj` (celles de `En.marche()`) : `lent, saut, accroupi, couvert, vise, tire`, plus `frappe`, `esquive`. Voir « Le joueur ».
- `await m.entre(v)`, `await m.sort(v)` avec `v = { objet: Object3D, type?, places: { conducteur:{x,y,z}, volant?:{x,y,z,rayon,incline}, pieds? }, braquage (rad, + à gauche), portiere?(0..1) }`. Tout est en repère du véhicule (avant +z, gauche +x) ; volant, pieds, guidon sont donnés par rapport au bassin.
- `G.conducteurs.cree(v, { avatar?, habits? })` / `retire(h)` : automobilistes, `type: 'velo'` (`pedales` en radians) et `'scooter'`. Le corps suit la pente et le roulis de `objet`.
- `G.figures.cree({ avatar, habits, toujoursPres })` : une personne immobile à placer soi-même (`f.x, y, z, cap`, `f.etat.joue('salue')`), `figures.retire(f)`.

## Acteurs : `jeu.acteurs` (personnages dirigés) [en place]
Monté par `src/gens/systeme.js`. Tout personnage d'une mission, de la police, d'un clan ou de la vie de la rue passe par là.
```js
const a = jeu.acteurs.cree({ avatar, habits, x, z, y, cap, camp, nom, vie, arme, voix, gilet, invincible, genre, garde });   // null si 154 personnes sont déjà là (la foule cède sa place d'abord)
```
- `avatar` : identifiant (`'male-adult-07'`), liste séparée par des espaces (tirage), rôle (`'police'`, `'assaut'`, `'agent'`, `'secours'`, `'secouriste'`, `'pompier'`, `'serveur'`, `'joueur'`), `'homme'`, `'femme'`, ou rien. `habits` : voir plus bas ; `{}` = tenue d'origine, absent = tenue d'hiver au hasard. `garde: true` : le corps ne disparaît jamais tout seul.
- **Aller** : `await a.va(x, z, { allure: 'marche'|'trot'|'course'|m/s, arrive: 0.35, abrite, cap, face: {x, z} })` -> `true` arrivé, `false` remplacé, impossible ou mort. Contourne murs, poteaux, eau, voitures arrêtées et passants. `a.suit(cible, 2.2)`, `await a.fuit(depuis, 8)`, `a.arrete()`, `a.tourne(cap | {x, z})`, `a.place(x, z, cap)` (téléporte). Un nouvel ordre remplace le précédent.
- **Regard et arme** : `a.regarde(p)`, `a.vise(p)` (point, entité, acteur ou `jeu.J` ; suit la cible ; `null` pour cesser), `a.arme = 'pistolet' | null`, `a.tire()` (-> `jeu.armes.tireDe(a)`), `a.recule(force)` (recul, à appeler par ARMES), `await a.recharge()` (-> `jeu.armes.rechargeDe(a)`, qui rappelle le geste `await a.gesteRecharge(secondes)`), `await a.frappe(cible, 'poing' | 'pied')` (s'approche, frappe ; au contact -> `jeu.armes.meleeDe(a, arme)`), `a.vis.k` (0..1 : 1 = arme en joue).
- **Postures** : `a.posture = 'debout' | 'accroupi' | 'couvert' | 'assis' | 'mains_en_l_air' | 'a_terre'`.
- **Gestes** : `await a.joue(nom, { boucle, duree })`. Noms : telephone, texto, filme, boit, parapluie (haut du corps, on peut marcher), parle, parle2, parle3, ecoute, ecoute2, rit, proteste, fache, hausse, applaudit, salue, photo, attente, attente2, attente3, regarde, souffle, attable, assis, porte, et tout clip de `info.clips`. `a.finGeste()`.
- **Parole** : `await a.parle(texte, { voix, duree, a: cible })` : lèvres, mains, événement `parle { qui, nom, texte, voix, duree }`. Il n'affiche pas de sous-titre (c'est `m.parle` ou `ui.sousTitre`).
- **Véhicules** : `await a.monte(v, 'conducteur' | 'passager' | 'arG' | 'arD', { vite })`, `await a.descend()`, `a.ejecte({ force })` (tombe, puis se relève), `a.vehicule`, `a.placeV`.
- **Coups** : `a.entite` est inscrite dans `jeu.entites` (genre `'acteur'` ou celui demandé, `camp`, `vie`, `gilet`). Toujours passer par `jeu.entites.frappe(a.entite, coup)`. Parties touchées, exactes, sur la pose affichée : `tete, torse, bras, jambe`. Une balle secoue le bon côté, une balle dans la jambe fait boiter 14 s ; `explosion`, `choc` (voiture) et `objet` fort projettent le corps, qui se relève s'il vit. À 0 de vie : corps inerte, puis disparition hors champ après 75 s.
- **Suivre ce qui arrive** : `a.sur('mort' | 'tombe' | 'releve' | 'touche' | 'arrive', (coup) => …)`. États lisibles : `x, y, z, cap, v, mort, valide, inerte, vie, boite`. `a.tombe({ vx, vy, vz, tonus: 0..1, duree })`, `a.releve()`, `a.retire()`.
- `jeu.acteurs.liste`, `.pres(x, z, r, si?)`, `.chemins.cherche(x0, z0, x1, z1)` -> `[[x, z], …]`, `.chemins.voit(…)`, `.chemins.pose(x, z)` (point libre le plus proche).

- **Actions du corps** (captures) : `await a.saute(vers?)` (enjambe, grimpe ou saute ce qui est devant), `await a.roule(cap | point)`, `a.assied({ x, y, z, cap })`, `a.actions.agenouille(s)`, et par `a.joue(nom)` : ramasse, interagit, repare, accoude, danse, pousse, porte_caisse, lance, baisse, baisse_tient, sort_arme, pare. `await a.finAction()`.
- **Coups enchaînés** : `a.actions.frappe(undefined, cible, 'poing' | 'pied' | 'batte' | 'lame')`. `a.poigne` multiplie les dégâts.

### La foule est faite de cibles
Chaque passant a une entité (`genre: 'passant'`, `camp: 'civil'`, `p` = le passant léger) : se vise os par os, se blesse, meurt. Au premier coup il devient un acteur (même silhouette, même entité, `entite.acteur`), avec une humeur (`src/gens/civils.js`) : fuit, se bat à mains nues s'il est brave et que le joueur n'est pas armé, proteste, appelle, aide un blessé. `jeu.acteurs.adopte(p)` fait la même chose à la demande. Les autres paniquent sans quitter les trottoirs : `foule.alarme(x, z, { rayon, force, mode })` (`mode` : `court`, `fige`, `baisse`, `couche`, `filme`), branché tout seul sur `tir`, `explosion`, `degats`, `renverse`, `mort`. Un passant tenu en joue lève les mains tant que l'arme est pointée (événement `en_joue { e }`), puis s'enfuit. Sur un banc ou une chaise libre, l'invite « S'asseoir » apparaît. Événements émis : `cri { x, y, z, e, genre: 'peur' | 'douleur' | 'coup', sexe: 'h' | 'f' }`, `bouscule { e, v }`, `plouf { x, y, z, force, de }`, `impact { …, poing: true }`.
Le conducteur que le joueur sort de force (`civils.descend(v, 'force')` puis `a.ejecte_()`) reste au volant jusqu'à ce que la main l'attrape.

### Le joueur : `jeu.marcheur.r` (src/gens/marcheur.js, un `Corps`)
- Saut (touche tenue = une fois) : devant un obstacle de 0,45 à 1,3 m étroit, il l'enjambe ; jusqu'à 2,75 m il grimpe (suspension, traction) ; sinon il saute. En garde ou en joue : roulade dans la direction voulue. Chutes : réception, roulade si l'on court, dégâts au-delà de 3,4 m, corps inerte au-delà de 7 m. On marche sur les voitures, les toits bas, les murets.
- `couvert` : dos au mur ou accroupi derrière une voiture ou un muret (`r.couvertInfo` = `{ bas, nx, nz, bord, vise }` ou null), on longe, on se penche en visant, on ressort en s'écartant. Eau : nage, brasse, crawl en courant, plongée (accroupi), sortie par le bord (saut). `r.actions.echelle({ x, z, cap, y0, y1 })`, `r.actions.assied({ x, y, z, cap })`, `r.actions.geste(nom)`, `r.actions.agenouille(s)`, `r.actions.nom` (action en cours).
- `r.encaisse(coup)`, `r.meurt(coup)`, `r.tombe(vx, vz)`, `r.apparence({ avatar, habits })` (changer de corps ou de tenue), `r.changeVue('yeux' | 'epaule')` (tête cachée, corps visible, ombre entière), `r.selfie(true | false)` (bras tendu, caméra dans la main ; bouger la souris déplace le bras, marcher l'arrête), `r.fais('salue' | 'proteste' | 'hausse' | 'applaudit' | 'rit' | 'danse'…, secondes)`, `r.lanceGeste()`, `r.hauteurCible`, `r.enAir`, `r.souffle` (0..1), `r.boite` (secondes de boiterie).

### Points d'attache (joueur et acteurs)
`corps.attache(nom, m4?)` -> `Matrix4` dans le monde, à lire **après** `gens.maj` (la pose de l'image). Noms : `'mainD'`, `'mainG'`, `'epaule'`, `'oeil'`, `'holster'`, `'dos'`, `'ceinture'`. Repère d'un objet tenu : z = canon ou lame, y = haut, x = gauche, origine = creux de la paume (os 17 + 0,088 X + 0,026 Y + 0,004 Z). Pour le joueur : `jeu.marcheur.r.attache('mainD')`. En joue, la main droite est placée par calcul : l'axe z de `mainD` passe exactement par le point visé.
Façon de tenir : `src/gens/prises.js`, qui lit `src/armes/prises.js` (`PRISES[nom] = { tenue, gauche, epaule, chargeur, recharge, recul: { arriere, monte } }`).

## Comment ça marche
- **33 avatars**, tous adultes (12 femmes, 15 hommes dont deux personnes âgées, 1 agente, 1 policier, 1 agent d'assaut, 2 secouristes, 1 pompier), 2 squelettes de 56 os. Chacun porte en option manteau, écharpe, bonnet, sac à dos, sac, téléphone, parapluie ; 5 couleurs, 6 motifs et la longueur du manteau varient par personne, sans texture ni appel en plus.
- `figures.js` : un sommet n'est pas un attribut mais un texel. Le shader lit le maillage dans une texture d'entiers et la pose dans une autre (une ligne par personne). Tous les modèles d'un même niveau tiennent donc dans **un seul appel**. Près (< 9 m) : un appel par modèle, textures 1024 dans 13 emplacements réutilisés. Ombres : deux appels par cascade, avec un maillage rentré de 1 à 2 cm pour ne pas s'ombrer soi-même.
- `anim.js` : les poses sont calculées par le processeur (≈ 3 µs par personne), pas cuites. Raccords inertiels (la pose garde sa vitesse, l'écart avec le nouveau mouvement s'éteint : aucun fondu), couche du haut du corps (parler, téléphoner, tenir un parapluie en marchant), regard, cinématique inverse (volant, pédales, bras croisés, pieds sur les marches), jambes inclinées avec la pente.
- **Joueur et acteurs : correspondance de poses** (`allures.js`). `mouvements.pk` (2,1 Mo) contient 11 minutes de marches, courses, virages, départs et arrêts captés (+ miroirs), en quatre ensembles : N normal, V en garde ou en joue, A accroupi, B boiteux. Dix fois par seconde et à chaque changement de commande, on cherche l'instant qui ressemble le plus à la pose actuelle et au trajet voulu dans les 0,8 s ; blocs englobants, ≈ 30 µs par recherche. Vitesse et cap suivent des ressorts : le trajet prévu est exact.
- **Pieds** (`corps.appuis`) : un pied annoncé posé par la capture est cloué au sol, sur la bonne marche, semelle dans la pente ; il ne se décroche que si l'écart devient trop grand. Mesuré : glissement médian 0 à 0,3 cm par appui, réponse 50 à 117 ms, aucun saut de pose au-delà de la rotation naturelle du pied.
- **Actions** (`actions.js`, `decor.js`) : 45 gestes captés (ensemble G) ; le jeu décide de la trajectoire, mains et pieds sont posés par calcul sur les bords. `decor.js` connaît la hauteur des murs, voitures, toits bas et mobilier.
- **Foule** : chaque cycle a sa vitesse mesurée ; l'animation avance de la distance réellement parcourue (`foule.cadence`).
- **Corps inerte** (`inerte.js`) : 18 points, contraintes de distance et butées, 240 pas par seconde, 0,2 ms par corps en chute, rien une fois endormi.
- Visage (de près) : clignement, regard, mâchoire, sourire et sourcils.
- Les vêtements d'hiver sont fabriqués autour du corps (`habits.py`) : volume gonflé, jupe, col, simplification, poids repris du corps. Textures dessinées par `etoffes.py`.

## Régénérer
`tools/gens/tout.sh` (≈ 6 min) ou `tout.sh vite` sans relire les .glb. Données brutes : `/home/claude/raw/eq_gens/` (avatars, animations, reflets). Réglages par avatar : `tools/gens/garde_robe.py` ; clips : `anims_choix.py` (les .npz viennent de `anims_lit.py`). `tools/gens/_brut` est un lien vers les données brutes, utilisé par `planche_brute.js`.
Mouvements captés : `cd tools/gens/mvt && python3 base.py` (30 s) refait `mouvements.pk` à partir de `/home/claude/raw/eq_gens/mvt/` (100STYLE, CMU, Quaternius 1 et 2). Ajouter un geste : une ligne dans `actions.py`. Voir une capture : `python3 montre.py cmu:143_04:0:4 ual2:LayToIdle` puis `tools/gens/essai.sh clips - 9 planche`.
**Essais sans navigateur**, vrai code, planches image par image dans `shots/gens/film/` en quelques secondes : `tools/gens/essai.sh marche [scénarios] [film] [sauts]` (mesures), `actions saut|muret|haie|bloc|mur|chute|roulade|coups|eau|couvert|releve`, `acteurs`, `chutes`, `foule tir|coups|voiture film`, `voiture ejecte|monte`, `gestes nom,nom`, `joueur base|vise`, `profil`.
Mesure du processeur : `npx esbuild tools/gens/mesure.mjs --bundle --platform=node --format=esm --external:three --outfile=tools/gens/_m.mjs && node tools/gens/_m.mjs`.

## Limites
- La sixième partie des toits et tous les murets ne sont pas connus comme obstacles : on ne grimpe que ce que `W.murs`, `W.obstacles`, les véhicules et le relief décrivent (demande faite à RUES : `M.sol.murets`).
- Pas de capture d'échelle : bras et jambes calculés. Pas de saisie ni de mêlée au sol.
- La foule éloignée (hors panique) garde des cycles ; seuls le joueur et les acteurs ont la correspondance de poses.
- Trois corps en chute au plus coûtent 1 ms ; au-delà de quatorze corps au sol, les plus anciens hors champ s'en vont.
