// Repère commun : x = est, y = haut, z = sud, en mètres. Origine : statue de Louis XIV, place Bellecour.
// y = altitude NGF - Y0 (Bellecour ≈ 0, Saône ≈ -6, Fourvière ≈ +120).
export const Y0 = 168;
export const VILLE = { x0: -4700, x1: 5200, z0: -5650, z1: 5600 };       // tout Lyon (9 arrondissements) : la zone à viser
export const ZONE = { x0: -1100, x1: 1000, z0: -2000, z1: 720 };          // centre, première zone faite ; à remplacer partout par le sommaire de la ville (index_ville.js)
export const TX0 = -1280, TZ0 = -2176, TUILE = 128, NTX = 19, NTZ = 24;   // tuiles de 128 m ; NTX, NTZ, NSX, NSZ ne valent que pour le centre : ne plus s'en servir, les indices peuvent être négatifs
export const SECT = 4, NSX = 5, NSZ = 6;                                  // secteurs de 4 x 4 tuiles (512 m) = 1 fichier
export const tuileDe = (x, z) => [Math.floor((x - TX0) / TUILE), Math.floor((z - TZ0) / TUILE)];
export const origineTuile = (i, j) => [TX0 + i * TUILE, TZ0 + j * TUILE]; // coin nord-ouest
export const cleTuile = (i, j) => i + '_' + j;
export const secteurDe = (x, z) => [Math.floor((x - TX0) / (TUILE * SECT)), Math.floor((z - TZ0) / (TUILE * SECT))];
export const origineSecteur = (I, J) => [TX0 + I * TUILE * SECT, TZ0 + J * TUILE * SECT];
export const COTE_SECTEUR = TUILE * SECT;                                 // 512 m
