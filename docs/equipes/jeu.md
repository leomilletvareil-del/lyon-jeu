# Équipe JEU : cœur commun, assemblage, conduite, loi, interface, missions

Tout ce qu'une autre équipe peut appeler est ici, avec les signatures exactes. Tout ce qui suit est **en place et essayé** (Node et navigateur), sauf mention contraire. Le journal est dans `docs/journal/jeu.md`.

## 1. Livrer un système de jeu
`src/<equipe>/systeme.js` :
```js
export async function creer(jeu) {
  return { nom: 'armes', maj(dt) {}, ambiance(etat) {}, sauve() { return { … }; }, charge(objet) {}, dispose() {} };
}
```
- Table : `src/jeu/systemes.js`. Équipes prévues, dans l'ordre de montage : `rendu` (LUMIÈRE), `gens` (MOUVEMENT), `vehicules`, `armes`, `interieurs`, `vie`, `activites`, `son`, `histoire`. Un fichier absent, qui plante au montage ou à répétition dans `maj` est ignoré avec un message ; le jeu continue. Une autre équipe : une ligne dans `demandes.md`.
- `maj(dt)` : une fois par image, après la physique et les règles, avant la caméra. `dt` est déjà ralenti si le jeu l'est. Moins de 1 ms, sans créer d'objets en régime.
- `sauve()` est appelé à chaque sauvegarde, le résultat va dans `save.<nom>` ; `charge(save.<nom>)` juste après `creer` s'il existe. `jeu.sauve()` force une sauvegarde.
- `jeu.systemes.get('armes')` : l'objet rendu par une autre équipe, ou `undefined`. Pour attendre que tout soit monté : `jeu.bus.une('pret', () => …)`. L'interface (`jeu.ui`), les commandes et le son existent déjà quand `creer(jeu)` est appelé.
- Une faute de syntaxe dans `src/<equipe>/` n'empêche plus d'assembler le jeu : `build.mjs` écarte le système fautif et le dit.

## 2. L'objet `jeu` (aussi `ctx.jeu`)
| Champ | Contenu |
|---|---|
| `bus` | événements, `src/coeur/bus.js` ; noms dans CONTRAT2 et au § 3 |
| `entites` | registre des cibles, `src/coeur/entites.js` ; `entites.frappe(cible, coup)` est la seule porte des dégâts |
| `flux` (`ctx.flux`) | file de téléchargement et travaux étalés ; pompé pendant le chargement, en jeu et en pause |
| `index` (`ctx.index`) | sommaire des secteurs, `index.a('sol', I, J)` |
| `W` (`ctx.monde`) | la ville : `h(x, z, y?)`, `rayon(…)`, `lieu(x, z)`, `batimentA(x, z)`, `murs`, `reseau`, `gps`, `gpsPied`, `surEau`, `voit(x0, z0, x1, z1)`, `surRue(x, z)`, `dedans(x, z, marge)`, `matiereSol(x, z)`, `itineraire('pied' \| 'voiture').cherche(x0, z0, x1, z1)`, `salle` (§ 9) |
| `J` | le joueur : `x, y, z, cap, v, vx, vz, pied, glisse, auto` ; `J.entite` = sa cible (`vie`, `vieMax`, `gilet`, `mort`, `invincible`) ; `J.vehicule` = véhicule conduit ou `null` |
| `marcheur` | le personnage à pied (interface de `src/jeu/apied.js`, `marcheur.r` = objet de MOUVEMENT) |
| `acteurs` | personnages dirigés (MOUVEMENT). Tant que l'équipe ne l'a pas livré : `src/jeu/secours/acteurs.js`, mêmes méthodes |
| `vehicules` | § 4 |
| `loi` | § 6 |
| `partie` | argent, missions, objectifs, lieux ; § 8 |
| `ui` | § 7 (sans page, sous Node : muet) |
| `son(nom, …)` | sons ponctuels ; l'équipe SON prend la suite par les événements |
| `entrees` | clavier, souris, manette, tactile ; § 5 |
| `save`, `sauve()` | l'objet sauvegardé |
| `heure` 0..24, `jour`, `ambiance`, `regleAmbiance(nom, s)` | temps et météo |
| `heureFigee` | vrai : l'horloge et le ciel s'arrêtent (décor de mission, photo) |
| `temps`, `vitesse`, `ralenti(k, s)` | secondes de jeu, échelle du temps |
| `sante` | `soigne(n)`, `protege(n)` (gilet) ; mort et arrestation : réveil dans l'hôpital ou la cellule de BOUTIQUES s'ils sont prêts |
| `physiques` | autres façons de se déplacer : `jeu.physiques.bateau = { pas(V, dt, cmd) }`, choisi par `modeles[nom].physique` ; `V` garde les champs de `Voiture` (`src/jeu/conduite.js`) |
| `bloque(cle)`, `debloque(cle)`, `figeUi` | rend ou prend la main sur le personnage (cinématique, menu) |
| `invites` | § 5, ce que propose la touche E |
| `instantane` | vrai pour les essais : pas d'animations de portière |

## 3. Événements ajoutés à ceux de CONTRAT2
`parle {qui, nom, acteur, texte, voix, cle, duree, fin}` : `cle` = clé du fichier son, `fin` = promesse que SON peut poser · `silence {}` parole coupée · `sms {qui, nom, texte, cle}` · `appel {qui, nom, actif}` · `crime {type, gravite, x, z, victime, annule}` · `temoin {e, p, fait: 'appelle' \| 'appele' \| 'intimide', duree}` · `etoiles {n, avant, raison}` · `vol_vehicule {v, facon, avant}` · `monte {v}`, `descend {v, saute}` · `renverse {v, e, vitesse}` · `choc {v, avec, force}` · `vitre {x, y, z, v, vitre}` · `feu {x, y, z, v}` · `hopital {prix, lieu}`, `arrete {amende, lieu}` · `reddition {oui}` · `meteo`, `ambiance {nom}`, `heure {h}`, `jour {j}` ·
`pret {}` tout est monté · `touche {nom, bas, annule}` § 5 · `sauve {save}` · `vehicule {v, etat}` naissance ou changement d'état · `retire_vehicule {v}` · `musique {nom}` · `scene {active}` · `pas_de_mission {}` · `soin {vie, gilet}` · `argent {delta, total, raison}` à chaque mouvement d'argent.

Explosion : émettre `explosion {x, y, z, rayon, force, de}` suffit. ARMES applique souffle et dégâts ; sans ARMES, le jeu applique lui-même des dégâts simples (il se tait si `jeu.systemes.get('armes')` existe).

## 4. Véhicules : `jeu.vehicules`
Un véhicule garde **le même objet** toute sa vie, qu'il roule, dorme, soit volé ou brûle.
```js
v = { modele, coul, plaque, x, y, z, cap, v, vx, vz, L, l, h, m, etat, entite, verrou, perso, mission,
      conducteur: null | true | acteur, passagers: [], vie: 0..100, pneus: [1,1,1,1], feu: 0 | secondes, cle,
      casse /* objet Casse de VÉHICULES, ou null */, identite /* plaque, jantes, options */, deux /* deux-roues */ }
etat : 'roule' (circulation) · 'gare' · 'pilote' (dirigé : police, mission, clan) · 'joueur' · 'epave'
```
- `pres(x, z, r, si?, out?)` tous les véhicules proches, celui du joueur compris ; `tous()` ; `joueur` ; `proche(x, z, r, si?)`.
- `cree({ modele, couleur, x, z, y?, cap, verrou?, conducteur?, perso?, mission?, garde? })` : posé là, garé. `garde: true` = ne disparaît pas quand on s'éloigne. `retire(v)`.
- `vole(v, { facon })` : le joueur monte (`facon` : `'libre'`, `'ejecte'`, `'fils'`, `'clef'`) ; promesse tenue au volant. Émet `vol_vehicule` si le véhicule n'est pas à lui.
- `dirige(v, ordre)` : met un pilote automatique avec la vraie physique. `ordre = { vers: {x, z} | route: [[x, z]…] | suit: cible, distance | fuit: cible, vitesse (m/s), style: 'calme' | 'presse' | 'furieux', arret: true, fini: () => … }`. `libere(v)` : rend le véhicule à l'état garé.
- `creve(v, i)`, `abime(v, degats, partie, de)`, `enflamme(v)`, `detruit(v, { de })`, `repare(v)`, `alarme(v, s)`, `verrouille(v, oui)`, `peint(v, couleur)`.
- `regle(v, 0..100)` fixe l'état ; `casseDe(v)` l'objet détaillé ; `local(v, x, y, z)` point du monde -> repère du véhicule. La circulation et le stationnement tirent leurs modèles de `V.tire()` (VÉHICULES).
- **Voitures garées** (`stationnement.js`) : vraies places, dans l'ordre : véhicules vus sur la photo aérienne (`sol/p`, RUES), places dessinées dans OpenStreetMap entre eux, bords des quais et avenues sous les arbres. Remplies à 89 % autour du joueur (165 m et 230 voitures au niveau haut, 95 m et 60 sur téléphone : table `NIV` de `jeu.js`). Chaque rue bordée resserre ses files (`reseau.axe(e, ax, lu)` : milieu et largeur de la partie roulée) ; les itinéraires des voitures suivent ce milieu.
- Un véhicule dirigé coincé plus de 5 s contourne ; au bout de 13 s, si le joueur ne le voit pas (`pilotes.vu`), il reprend plus loin sur sa route.
- Monter dans un véhicule : `jeu.monteDans(v)` choisit tout seul (éjecter, fracturer, fils, clef). Conducteurs éjectés, en colère ou affolés : `jeu.civils`.
- Parties de l'`entite` (sans la casse détaillée) : `pneu0..3` (0 avant gauche, 1 avant droite, 2 arrière gauche, 3 arrière droite), `vitre`, `moteur`, `reservoir`, `caisse`, `passager` (touche le conducteur).

## 5. Commandes et invites
Chaque appui passe par le bus avant d'être interprété : `jeu.bus.on('touche', (e) => { if (e.nom === 'recharge' && e.bas) { …; e.annule = true; } })`. `annule` empêche l'action par défaut.
| Nom | Clavier | Manette | À pied | En voiture |
|---|---|---|---|---|
| `action` | E, F | Y | agir, monter | descendre |
| `saut` | Espace | A | sauter, grimper | frein à main |
| `accroupi` | Ctrl gauche | stick gauche | s'accroupir | |
| `personnage` | K, Verr. maj | croix bas | changer de personnage | changer de personnage |
| `competence` | X (sans viser) | les deux sticks | talent du personnage | talent |
| `epaule` | X (en visant) | stick droit | changer d'épaule | |
| `couvert` | A (position Q) | RB | se plaquer | |
| `viser` | clic droit (tenu) | gâchette gauche | viser | viser |
| `tirer` | clic gauche (tenu) | gâchette droite | frapper, tirer | tirer |
| `recharge` | R | X | recharger | remettre sur la route |
| `roue` | Tab (tenu) | LB | roue des armes | roue des radios |
| `arme+`, `arme-` | molette | croix | arme suivante | |
| `chiffre1..9` | 1 à 9 | | arme directe | |
| `vue` | V, C | Select | première, troisième personne | caméra |
| `parler` | B | B | parler, provoquer ; tenu et recherché : mains en l'air (`jeu.seRend`) | |
| `photo` | G | | appareil photo | |
| `telephone`, `missions`, `carte`, `pause` | T, J, M, Échap | croix, Start | | |

Tenus : `jeu.entrees.marche()` = `{ avance, cote, course, lent, saut, accroupi, couvert, vise, tire }` (objet réutilisé) ; `conduite()` ; `combat()` = `{ vise, tire }`.

### Au doigt (`src/jeu/interface/tactile.js`)
Mêmes actions, mêmes événements `touche` : rien à faire de plus pour une équipe. Pouce gauche = `marche()` ou volant ; glisser à droite = regard ; les boutons suivent la situation (`jeu.J.pied`, arme en main lue dans `jeu.armes`, `jeu.loi.n`, talent et personnages lus dans `jeu.personnages`). L'invite courante devient un gros bouton clair : **écris un texte court et complet** (« Forcer la portière »). Pendant une fenêtre, tout s'efface ; pendant une scène, il reste « Passer ».
- `jeu.entrees.dernier` = `'clavier' | 'manette' | 'tactile'` ; `jeu.ui.nomTouche('competence')` = nom de la commande telle que ce joueur la voit (« X », « Les deux sticks », « Talent ») : ne jamais écrire une lettre en dur dans un conseil.
- Fenêtres : ce qui se clique se touche. Cibles d'au moins 44 points, `touch-action: pan-y` sur ce qui défile (ajouter la classe `dedans` ou `defile`), une fenêtre peut avoir `dehors()` = toucher à côté.
- Encoches : variables CSS `--sg`, `--sd`, `--sh`, `--sb` (gauche, droite, haut, bas). Styles propres au doigt : préfixe `.tactile`.

### Trois appareils
| | Niveau | Budget | Remarque |
|---|---|---|---|
| iPhone, Android, iPad simple | `legere`, `ctx.mobile = jeu.mobile = true` | 700 Mo tout compris | pas de S3TC : `src/coeur/etc.js` (`genre(gl)`, `etc1(d, w, h)`), pas de filtrage des textures flottantes 32 bits, 16 textures au plus par nuanceur |
| iPad à puce M | `moyenne` | 1,5 Go | reconnu au S3TC |
| ordinateur | `haute` ou `moyenne` selon la carte | | |

Touche E (`jeu.invites`) : `const fin = jeu.invites.ajoute((J) => null | { texte, d, action, touche?, priorite? })`. La fonction est appelée 8 fois par seconde ; `d` = distance en mètres, la plus proche l'emporte (priorité d'abord) ; `action()` est exécutée à l'appui. Point fixe : `jeu.invites.point({ x, z, r, texte, action, si? })` rend `{ retire }`.

## 6. Loi : `jeu.loi`
- `loi.crime({ type, gravite, x, z, victime?, de?, bruit? })` : on déclare ce qui s'est passé, le reste en découle (témoins, appel, signalement, étoiles). Types : `agression, meurtre, meurtre_police, tir, arme_visible, vol_vehicule, vol, braquage, cambriolage, choc, delit_fuite, renverse, explosion, incendie, vandalisme, intrusion`. `gravite` facultative (0,5 à 5).
- Lecture : `loi.n` (étoiles), `loi.etat` (`'calme' | 'poursuite' | 'recherche'`), `loi.signalement` (`{ tenue, vehicule, plaque, connu }`).
- Témoins : ceux qui voient sortent leur téléphone (5 à 10 s, icône au-dessus d'eux, point jaune sur la mini-carte) ; mort, mis en fuite ou approché arme en main = pas d'appel. `loi.temoins.l`.
- Forces : 1 étoile patrouille, 2 agents à pied, 3 tirs et barrages, 4 hélicoptère et groupe d'assaut (fictif), 5 tout. `loi.zone` = rayon de recherche ; `loi.forces.agents`, `.autos`.
- Réservé aux missions : `loi.etoiles(n)`, `loi.calme()`, `loi.muet = true` (rien n'est signalé).
- `loi.change('tenue' | 'vehicule' | 'plaque')` : à appeler par ACTIVITÉS quand le joueur se change, repeint, change de plaque.

## 7. Interface : `jeu.ui`
Un seul style (`src/jeu/interface/style.css`, variables `--encre`, `--doux`, `--verre`, `--accent`, `--rouge`). Ne pas créer d'autre boîte : demander ici.
```js
ui.toast(texte, s?)                          ui.message(nom, texte, couleur)            // SMS
ui.sousTitre(nom, texte, s)                  ui.objectif(texte | null, detail?)
ui.invite(touche, texte) / ui.invite(null)   ui.jauge(cle, { valeur: 0..1, texte, couleur, rang } | null)
await ui.choix(titre, ['oui', 'non'] | [{ cle, texte, detail, prix, bloque }], { annulable, secondes }) -> cle | null
const r = ui.roue({ titre, cases: [{ cle, nom, icone, detail, bloque }], choix: (cle) => …, courant })     // r.vise(dx, dy), r.valide(), r.ferme()
const b = ui.boutique({ titre, sous, articles: [{ cle, nom, detail, prix, icone, groupe, achete, bloque }], achete: (cle) => bool, apercu: (cle) => …, fini })   // b.maj(articles), b.ferme()
const p = ui.panneau({ titre, contenu: html | élément, boutons: [{ texte, action }], large, fini })         // p.el, p.ferme()
ui.fondu(titre, fn, s?)                      ui.banniere(titre, sous, gain?)            ui.titreMission(titre, qui)
ui.bandes(oui)                               // bandes noires de cinéma
```
Pendant `choix`, `roue`, `boutique`, `panneau`, le personnage ne bouge plus ; clavier, manette et doigt marchent partout.

- **Carte** : `jeu.epingles.push(() => [{ x, z, ic, c?, r?, nom, sous?, colle?, min?, action?, bouton? }])` : sur la mini-carte hors mission (relu deux fois par seconde), sur la grande carte sous le filtre « Activités », avec un bouton dans la fiche si `action` existe. Une liste qui échoue est retirée.
- **Téléphone** : `jeu.applis.push({ cle, nom, icone, neuf?, page() -> html ou [{ titre, sous, texte, image, bouton, action }], clic?(donnee, telephone) })`, placées après « Album ». Dans une page en HTML, `data-a="x:donnee"` appelle `clic('donnee')`. `jeu.tel` et `jeu.menu` sont le téléphone et le menu.

## 8. Missions
Inscrire (HISTOIRE, ACTIVITÉS, VIE), depuis `systeme.js` :
```js
jeu.partie.inscris({
  gens: { mado: { nom: 'Mado', couleur: '#6b5560', avatar: 'female-adult-02', habits: {}, voix: 'mado' } },
  missions: [{ id: 'h01', titre: '…', icone: 'T', de: 'mado', genre: 'histoire' | 'annexe' | 'voiture' | 'pied', desc: '…',
    depart: [x, z] | null, apres: ['h00'] | (save) => bool, une: true /* ne se rejoue pas */, heure: [20, 6], personnage: 'cle',
    *recit(m) { … return { gain: 500, texte: '…' }; } }],
});
```
Un récit est une fonction génératrice : elle avance d'un pas par image. **`yield*` devant un verbe = attendre qu'il soit fini.** Les verbes marqués ° agissent tout de suite même sans `yield*` (on peut alors continuer pendant qu'ils se déroulent) ; les autres n'ont d'effet qu'avec `yield*`.

| Verbe | Effet |
|---|---|
| `yield* m.va(p, { rayon, arret, pied, libre, texte })` | rejoindre `p = { x, z }` ou un acteur ou un véhicule |
| `m.dit(qui, texte, { cle })` ° | message du téléphone |
| `m.tais({ net })` ° | oublie les répliques en attente ; `net` coupe aussi la phrase en cours |
| `m.appel(qui, [lignes])` ° | appel téléphonique : sous-titres, la partie continue ; une ligne = texte de `qui`, ou `['moi', texte]` |
| `m.parle(qui, texte, { voix, duree, cle })` ° | réplique sous-titrée ; `qui` = acteur, clé de `gens` ou `'moi'`. Les répliques font la queue |
| `yield* m.scene([plan, …], { passable: true })` | cinématique ; plans ci-dessous |
| `m.acteur({ qui, avatar, habits, x, z, cap, camp, nom, vie, arme, voix, joue })` | crée un acteur (`jeu.acteurs.cree`) ; retiré à la fin de la mission sauf `garde: true` |
| `m.groupe([{…}, …])` | plusieurs acteurs -> tableau |
| `yield* m.combat({ ennemis: [{…}], vagues: [[…], …], texte, camp })` | les fait attaquer ; fini quand tous sont hors de combat |
| `yield* m.elimine(liste, { texte })` | attend que tous les acteurs ou véhicules de la liste soient hors de combat |
| `m.protege(a, 'texte d'échec')` ° | échec si `a` meurt ; `yield* m.escorte(a, B, { texte })` : il suit le joueur jusqu'à B |
| `yield* m.file(v, { min, max, vers, texte })` | filature : trop près = repéré, trop loin = perdu |
| `yield* m.poursuit(v, { but: 'arrete' | 'detruit' | 'touche', texte, limite })` | poursuite ; `v` fuit |
| `yield* m.vole(v, { texte })` | le joueur doit prendre `v` ; `yield* m.conduit(v, B, { texte, etat })` : l'amener à B |
| `m.vehicule({ modele, couleur, x, z, cap, verrou })` | dépose un véhicule de mission |
| `m.etoiles(n)` ° | police sur le dos ; `yield* m.seme()` : la semer |
| `yield* m.photo(sujet, { texte, note })` | photographier `{ nom, x, z, h }`, un acteur ou une clé de monument -> note |
| `yield* m.ramasse({ nom, genre, x, z })` | objet à prendre ; `yield* m.pose(objet, p)` : le déposer |
| `yield* m.fouille({ x, z }, { duree, texte })` | rester et fouiller |
| `yield* m.epreuve('serrure' | 'coffre' | 'fils' | 'code' | 'percage', { niveau: 1..3, essais })` | mini-jeu -> `true` ou `false` |
| `yield* m.interieur(cle, { texte, direct, par })` | guide jusqu'à la porte et attend que le joueur soit dedans ; `direct` : l'y met tout de suite. `yield* m.sort({ libre })` : le remet dehors, ou attend qu'il sorte |
| `yield* m.attend(cond | secondes)` | attendre |
| `m.chrono(s, { texte, echec })` °, `m.chrono(null)` | compte à rebours à l'écran |
| `yield* m.choix(titre, options, { secondes })` | -> clé choisie |
| `yield* m.personnage(cle)` | passer à un autre personnage |
| `m.decor({ heure, ambiance, foule, circulation })` ° | remis en état à la fin |
| `m.musique(nom)` ° | émet `musique` |
| `m.jauge(cle, {…})` ° , `m.ligne = '…'`, `m.extra = '…'` | texte d'objectif et détail |
| `m.point('nom')` ° | point de reprise |
| `m.echec(texte)` | arrête la mission |
| `m.chaque = (dt) => …` | surveillance à chaque image |
| `m.hasard()`, `m.auHasard(liste)`, `m.tire(min, max, de)` | tirages rejoués à l'identique après une reprise ; `tire` élargit sa recherche et rend toujours une adresse |

**Plan de cinématique** : `{ camera, texte, action, duree }`, tout est facultatif.
- `camera` : `{ cadre: 'face' | 'epaule' | 'duo' | 'profil' | 'large' | 'dessus', sur: acteur, avec: acteur, cote: 1 | -1, dist, h }` (cadre calculé, évite les murs), ou `{ de: [x, h, z], vers: [x, h, z], a: [x, h, z], fov }` (`h` au-dessus du sol ; `a` = position de fin, pour un travelling).
- `texte` : `['mado', 'Entre, mon grand.']` ou une liste de répliques. `action` : `(m) => …`, peut rendre une promesse. `duree` : secondes ; par défaut le temps des répliques.

**Reprise après un échec.** `m.point()` note où l'on en est (place, véhicule, armes, heure). Après un échec, le joueur choisit « Reprendre ». Le récit est rejoué depuis le début **en accéléré** : chaque verbe rend tout de suite le résultat obtenu la première fois, sans rien montrer ni attendre, jusqu'au dernier point. Ce qu'il faut respecter : créer acteurs et véhicules par `m.…`, tirer au hasard par `m.hasard()`, et attendre par `m.attend(…)` plutôt que par une boucle `while (…) yield` (tolérée, mais une boucle qui ne finit pas toute seule fait repartir du début).

## 9. Le monde
- `W.rayon(o, d, portee, out?)` -> `{ t, x, y, z, nx, ny, nz, matiere, quoi, objet }` ou `null`. `o`, `d` = `{ x, y, z }`, `d` de longueur 1. `quoi` : `sol, eau, mur, toit, arbre, mobilier, pont`. `matiere` : `asphalte, pave, dalle, gore, herbe, terre, eau, pierre, enduit, beton, verre, bois, metal, tuile, ardoise, zinc`. Passer `out` évite de créer un objet. Coût : quelques microsecondes.
- Facultatif, pour plus de précision : `M.boutiques.matiereA(x, y, z)` et `M.facades.matiereA(x, y, z)` -> `'verre' | 'bois' | …` ou `null` ; dans `obstacles()`, champs `h` (hauteur) et `matiere`.
- `W.salle` (posé par BOUTIQUES, `null` dehors) : `{ cle, dans(x, z, y), h(x, z, y), murs, rayon(o, d, portee), plafond }`. `W.h`, `W.rayon`, `W.voit`, la marche et la caméra le consultent d'abord. `dans(x, z)` sans hauteur doit répondre pour l'étage courant.
- **Affluence** (`apied.js`, `affluence(heure, commerces)`) : effectif de passants selon l'heure et le nombre de commerces à moins de 70 m ; `jeu.densiteFoule` (0 à 1, posé par `m.decor({ foule })`) le multiplie. `jeu.densiteCirculation` : même rôle pour les voitures.
- **Itinéraire à pied** (`partie.raccourcis`) : trottoirs et escaliers, sans les coudes inutiles sur les 120 premiers mètres (ligne droite dès qu'elle est libre).
- **`W.h(x, z, y)`** lit dans l'ordre : la pièce où l'on est, le sol dessiné (`M.sol.hauteur`, au millimètre), la chaussée d'un tunnel (`W.souterrains`, axes de LASER), puis le relief et les rampes (`raccordeTroncon` et `lisseTroncon` : un ressaut du relief en travers d'une rue devient une pente). Toujours donner `y` quand on le connaît : sous un pont ou dans une trémie, c'est lui qui choisit le bon étage.
- **Eau** : le module `gens` reçoit `mondeAPied(W)`, où le fond de l'eau est 4 m sous la surface : les personnages nagent. Les voitures lisent le vrai `W`.
- **Murets, parapets, garde-corps** (`parapets.js`) : ceux de `M.sol.murets`, à moins de 70 m du joueur, rangés dans `W.murs` avec leur hauteur (`W.murY`, `W.murB = -1`). `W.murs.rayon` (regard à plat) les ignore ; qui parcourt `W.murs.autour` doit lire `W.murY`. Relevés en travers d'une chaussée, ils ne bloquent personne.
- **Toute la ville** : `?ville` (constante `TOUTE_LA_VILLE` dans `index.js` pour l'ouvrir à tous, `?ville=0` pour revenir au centre). Réseau complet en mémoire (`assets/jeu/reseau.pk`, tunnels compris) ; murs, emprises, escaliers et commerces par secteur de 512 m (`secteurs.js`, chargés à 850 m, oubliés à 1 300 m). `W.dedans(x, z)` = secteur connu.
- **Tunnels** : tronçons `e.tunnel`, ouverts si `M.sol.version === 2`. `W.reseau.proche` ne les propose que si le joueur est dessous (`W.reseau.sousTerre`).
- **`ctx.cache(x0, z0, x1, z1, haut)`** : vrai quand cette boîte est entièrement derrière les murs de la rue (FAÇADES-3D) : ne pas la dessiner, garder son ombre.
- `ctx.monde.hAt(x, z, y?)` : hauteur où l'on roule et marche, **trottoirs compris** ; `solAt` = chaussée ; `pontAt` = tablier ou null.

### Fluidité : deux étages
1. `R.cadence` (LUMIÈRE) baisse la définition de l'image quand la carte graphique peine. 2. `jeu.regulateur` (`regulateur.js`) : si l'image reste sous 50 par seconde pendant 4 s alors que la définition est déjà au plus bas, ou si c'est le processeur qui est en retard, un cran de moins (trois au plus) : passants (`regulateur.f.foule`), voitures garées (`garees.part`), circulation (`circulation.part`), façades lointaines (`M.facades.portee(k)`). Un cran de plus après 25 s de marge. Rien ne disparaît sous les yeux.
**Aucun figement** : nuanceurs par `R.doux` (LUMIÈRE) ; au chargement, `src/jeu/chauffe.js` envoie les images une à une puis quelques images sont dessinées derrière l'écran jusqu'à ce que rien ne manque ; en jeu, tout travail passe par `flux.tache` (4 ms et 4 Mo envoyés à la carte par image, comptés par `src/coeur/envois.js`, `flux.lents` note les morceaux trop longs) ; après un déplacement sous un écran noir, `jeu.arrive()` attend l'image complète avec un budget dix fois plus grand (fait tout seul par `ui.fondu`).
**Lots** (`src/coeur/lots.js`, posé pour toutes les équipes, rien à changer chez vous) : three renvoyait à la carte la liste des morceaux visibles de chaque `BatchedMesh`, à chaque passe. Écrire dans une image dont la carte se sert encore oblige le jeu à l'attendre (jusqu'à cinq secondes vues sur Mac). Ici le numéro du dessin est le numéro du morceau, et un morceau caché a zéro sommet : image identique au point près (`tools/sims/lots_calcul.mjs`, `lots_essai.mjs`), plus aucun envoi. Conséquence : `_multiDrawCounts` contient des zéros, à garder en tête si vous le lisez ; l'ordre de dessin d'un lot opaque n'est plus trié. De même, toute petite `DataTexture` refaite à chaque image (squelettes, places des voitures) passe d'elle-même sur trois images à tour de rôle (`tournantes`), sauf si vous employez `updateRanges`. `?lots=0` remet la méthode de three.
**Perte de l'image** (`webglcontextlost`) : la partie est gardée ; sur ordinateur elle reprend seule au bout de 5 s, un niveau plus bas si la qualité est « auto ».
Mesure par passe et par objet : `tools/sims/passes.js` (`__passes()` dans la page). La première image après un saut est dessinée deux fois : ne pas la compter.

## 10. Modules d'affichage (rappel)
Le jeu appelle chaque module par `src/jeu/modules.js` (table tolérante, versions de secours dans `src/jeu/secours/`).
- `ctx = { THREE, R, renderer, scene, camera, mat, niveau, monde, base, ouvrier, boutiques, jeu, bus, flux, index }`.
- `ctx.ouvrier('src/<equipe>/ouvrier.js')` rend un `Worker` (module ES). Assemblés dans `dist/w/<equipe>.js` ; un second ouvrier s'appelle `ouvrier_nom.js` -> `dist/w/<equipe>_nom.js`. Dans l'ouvrier, les adresses de fichiers doivent être absolues.
- Méthodes facultatives : `force(position)` (tout monter autour d'un point), `mobilier.feux.regle(id, 'vert' | 'orange' | 'rouge')`, `obstacles(x, z, r)` -> `[{ x, z, r, h?, matiere?, leger, renverse?(q, dx, dz, vitesse) }]`, `boutiques.terrasses(x, z, r)`.
- Ordre par image : commandes, physique, circulation, loi, missions, systèmes, caméra, `maj` de chaque module, `R.maj`, `R.rend`.

## 11. Essais
`docs/TESTS.md`. Le plus rapide pour une équipe : `node tools/sims/missions.mjs h01` joue une mission sous Node, sans image, avec les versions de secours.
