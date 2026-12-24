# Journal de l'équipe FAÇADES-3D

## 23 décembre, 21 h
**Copie de travail** : `/home/claude/f3d-dev/` (seuls `src/facades/`, `lab/facades.js`, `lab/toits.js` y sont vrais). `publie.sh` contrôle et recopie dans le projet ; `essai_ferme.sh <nom> <dossier> '<lots>'` envoie mes fichiers de travail à la ferme **sans rien publier ni copier** (ils remplacent ceux du projet dans un index git temporaire ; refait par `essai_ferme.py` si `tools/ferme/images.sh` change).
**Publié (dernière fois à 21 h 40)** : couleur des murs (`teinte.js`), tuiles étalonnées `co: 1` (proches, lointain, horizon), façade de Saint-Polycarpe au départ du jeu (`eglise.js`), bandes noires aux angles, 1 008 murs vides sur les pentes ; dessin groupé, voile, lointain et ombres allégés, `portee(k)`, `cache(…)`, `voileTout(groupe)`, un gros envoi par image, pas d'images rapprochées en roulant, traînées de pluie et grain des murs. Horizon des neuf arrondissements refait (31 847 immeubles, 667 000 triangles, 2,1 Mo).
**Mesures** (`appels.mjs`, niveau haut, ombres comprises, façades seules) : Jacobins 239 appels et 2,03 M -> 59 et 0,84 M ; Bellecour 35 et 0,32 M ; du haut de la Croix-Rousse 82 et 1,36 M. Téléphone, République : 16 et 407 000 -> 11 et 121 000.
**À reprendre** : essai `facades3d-e4-212756` sur la ferme (images du vrai jeu, triangles par équipe, trajets à 110 km/h) : `tools/ferme/reprend.sh facades3d-e4-212756 /tmp/f3d/e4`. Les 223 secteurs composés `v_` remplacés par de vraies façades sont dans `raw/eq_facades3d/v/`.
**Mesurer** : `tools/kit-facades/appels.mjs --detail` (appels et triangles par point de vue), `essai_voile.mjs` (rien de visible n'est caché), `trajet_quais.mjs` (110 km/h, débit limité), `trajet.mjs --km 8` (fuites). Les quatre tournent sur la ferme : `{"outil":"tools/kit-facades/…","args":[…],"garde":"shots/rien"}`. Dans `/home/claude/f3d-dev` : `rayon_pixel.mjs` dit quelle surface on voit à un pixel, `perce_coin.mjs`, `verif_tout.mjs`, `verif_sens.mjs`.
**Pièges**
- `flux.telecharge` rend le même tampon à tous : copier avant de donner à un ouvrier.
- Une page et son ouvrier doivent avoir la même version (la console prévient).
- Pas d'accents graves dans les commentaires des shaders (chaînes de gabarit).
- Le niveau `haute` se juge sur la ferme ; la machine locale est trop chargée pour mesurer des durées.
