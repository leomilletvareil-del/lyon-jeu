# Journal de l'équipe FAÇADES-3D

## 23 décembre, 21 h
**Copie de travail** : `/home/claude/f3d-dev/` (seuls `src/facades/`, `lab/facades.js`, `lab/toits.js` y sont vrais). `publie.sh` contrôle et recopie dans le projet ; `essai_ferme.sh <nom> <dossier> '<lots>'` envoie mes fichiers de travail à la ferme **sans rien publier** (copie du projet par liens durs dans `/home/claude/f3d-essai`).
**Publié à 17 h 07** : couleur des murs (`teinte.js` ; 16 vues : 12,4 -> 6,5, vrai 6,9), tuiles étalonnées `co: 1`, façade de Saint-Polycarpe au départ du jeu (`eglise.js`), bandes noires aux angles (mon fond de devanture traversait la façade voisine), 1 008 murs vides sur les pentes, marches entre façades décalées.
**En copie de travail, à publier après l'essai `facades3d-e3`** : dessin groupé, voile, détails et ombres du lointain allégés, `portee(k)`, `cache(…)`, un gros envoi par image, traînées de pluie et grain des murs.
**En cours** : `/tmp/f3d/vol_hor3.log` (horizon des neuf arrondissements aux couleurs étalonnées ; ancien fichier dans `raw/eq_facades3d/horizon_avant.pk`).
**Mesurer** : `tools/kit-facades/appels.mjs --detail` (appels et triangles par point de vue), `essai_voile.mjs` (rien de visible n'est caché), `trajet_quais.mjs` (110 km/h, débit limité), `trajet.mjs --km 8` (fuites). Les quatre tournent sur la ferme : `{"outil":"tools/kit-facades/…","args":[…],"garde":"shots/rien"}`. Dans `/home/claude/f3d-dev` : `rayon_pixel.mjs` dit quelle surface on voit à un pixel, `perce_coin.mjs`, `verif_tout.mjs`, `verif_sens.mjs`.
**Pièges**
- `flux.telecharge` rend le même tampon à tous : copier avant de donner à un ouvrier.
- Une page et son ouvrier doivent avoir la même version (la console prévient).
- Pas d'accents graves dans les commentaires des shaders (chaînes de gabarit).
- Le niveau `haute` se juge sur la ferme ; la machine locale est trop chargée pour mesurer des durées.
