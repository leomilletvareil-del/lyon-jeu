# Équipe véhicules

## Ce que fait le module
`src/vehicules/index.js` dessine le véhicule du joueur (modèle détaillé, portes, volant, dégâts) et la flotte (circulation + garés) en instances, trois niveaux de détail.
Toute une voiture (tôle, jantes, sièges, feux) tient dans **une seule matière et un seul appel** : chaque sommet porte sa teinte, sa rugosité, son métal, son vernis, son occlusion et le numéro du feu auquel il appartient (`_TEINTE`, `_PBR`, `_CANAL`). Les vitres sont un second appel.

## Interface
```js
import { creer, MODELES, PEINTURES, peintureAuHasard } from '../vehicules/index.js';
const V = await creer(ctx);                       // ctx.base + 'assets/vehicules/*.glb'

const j = V.joueur('compacte', '#a3171c');         // ajoute j.groupe à la scène
j.groupe.position / .rotation                      // posé par le jeu : avant = +z, sol y = 0
j.maj(dt, { vitesse, braquage, frein, accel, roulis, tangage, clignotant, phares, degats, tour_roue, salete, urgence, recul, moteur })
j.places   // conducteur, passager, vueInterieure, vueCapot (Object3D dans la caisse)
j.portes   // { avg, avd } : { ouvre(0..1), ferme(), ouverture }   (berline, compacte, break, suv, citadine, sportive)
j.choc({x,y,z}, {x,y,z}, force)                    // bosse locale, repère du véhicule, force 0..1
j.repare(); j.couleur('#…'); j.change(modele, couleur); j.etat // { degats 0..1, fumee 0..1 }
j.dispose()

const id = V.flotte.ajoute('citadine', '#8b8e92', { graine?, salete? });
V.flotte.pose(id, x, y, z, cap, { tangage, roulis, vitesse, braquage, frein, clignotant, phares, urgence, conduit });
V.flotte.retire(id);  V.flotte.stats               // { proches, moyens, lointains, triangles }
V.modeles[nom]  // { longueur, largeur (sans rétroviseurs), hauteur, empattement, voie, rayonRoue, roues, conducteur, passager, triangles, jouable, titre, deuxRoues }
V.maj(dt, camera)   // une fois par image, après les pose() et j.maj()
V.ambiance(etat)    // { nuit, mouille, pluie }
```
Conventions : `braquage` en radians, positif = à gauche ; `tangage` positif = nez vers le haut ; `roulis` positif = côté gauche plus haut ; `clignotant` 1/'gauche', -1/'droite', 2/'detresse' ; `phares` absent = automatique (nuit, pluie), 0 = feux de jour, 1 = croisement, 2 = route ; `moteur: false` = tout éteint. Dans la flotte, un véhicule sans `vitesse` ni `conduit` est garé : feux éteints. Les roues tournent d'après la distance parcourue entre deux `pose`.
`degats` : 0..1 (ou 0..100). `j.etat.fumee` > 0 à partir de 60 % : au jeu de dessiner la fumée.

### Conducteur (équipe habitants)
`places.conducteur` : position du bassin, regard +z. `userData` : `mains` [gauche, droite], `pieds`, `volant` (centre), tous relatifs au bassin ; `inclinaisonDossier` (rad) ; `posture` 'assis' | 'scooter' | 'velo'. Pour la flotte : mêmes valeurs dans `V.modeles[nom].conducteur` (repère du véhicule).

## Modèles
Jouables : `compacte`, `berline`, `citadine`, `suv`, `utilitaire`, `sportive`. Circulation en plus : `break`, `ancienne`, `taxi` (berline + lumineux), `police` (SUV + bandes + rampe bleue), `bus` (girouette à LED, ligne tirée au sort parmi de vraies lignes), `scooter`, `velo`. Les véhicules sans version détaillée restent conduisibles (niveau proche de la flotte).
Livrées, accessoires et couleurs : `src/vehicules/catalogue.js`. Plaques (AA-123-AA, 69), compteurs, girouettes, mots : `atlas.js`, dessinés au lancement ; l'immatriculation dépend de la graine.

## Régénérer
```bash
# sources : /home/claude/raw/eq_vehicules/cand/*.glb (adresses dans docs/credits/vehicules.md) ; pip install embreex numba scipy
tools/vehicules/tout.sh                    # tout ; ou : tools/vehicules/tout.sh compacte bus
python3 tools/vehicules/modeles.py suv --apercu /tmp    # planche rapide sans navigateur
node tools/vehicules/banc.mjs              # coût processeur, triangles, appels (60 mobiles + 250 garés)
node tools/photo.mjs lab/voitures.js compacte_avant,rue,rue_nuit,rue_pluie,degats [--p m=compacte]
```
`famille.py` : berline, compacte, break, SUV tirés d'une même carrosserie par déformation douce. `generique.py` : citadine, ancienne, utilitaire, sportive, scooter, vélo. `bus.py` : modèle original. `roues.py`, `habitacle.py` : générateurs. `compresse.mjs` : niveaux de détail, compression, `src/vehicules/fiches.js`.
