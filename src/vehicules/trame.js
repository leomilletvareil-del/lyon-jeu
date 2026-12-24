// Trame des données envoyées à la carte graphique : une ligne par véhicule, dans deux textures partagées par tous les dessins.
//   dynamique (4 texels, réécrits à chaque image) : 0 distance roulée, braquage, saleté, humidité · 1 phares, frein, clignotant, spécial (1 recul, 2 urgence) · 2 pneus à plat ×4 · 3 caisse : tangage, roulis, hauteur, –
//   fixe (256 texels, réécrits seulement quand quelque chose change) : voir FIXE ; NEON = lumière de la salle des transports, la nuit (rouge, vert, bleu, présente)
export const PIECES = ['caisse', 'capot', 'coffre', 'porte_avg', 'porte_avd', 'porte_arg', 'porte_ard', 'pc_av', 'pc_ar', 'retro_g', 'retro_d', 'volant', 'aileron', 'mobile1', 'mobile2', 'mobile3', 'battant_g', 'battant_d', 'mobile4', 'mobile5'];
export const VITRES = ['', 'pare_brise', 'lunette', 'avg', 'avd', 'arg', 'ard', 'cg', 'cd', 'opt_avg', 'opt_avd', 'opt_arg', 'opt_ard', 'toit', 'v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8', 'v9', 'v10', 'v11'];
export const OPTIONS = { barres: 1, galerie: 2, coffre_toit: 3, aileron: 4, antenne: 5, autocollants: 6, bache: 7, attelage: 8, gyrophare: 9, lumineux: 10, rames: 12, toit: 32 };
export const LARG = 256, LIGNES = 512, TREILLIS = [5, 3, 12], NOEUDS = 180;
export const FIXE = { COUL1: 0, COUL2: 1, IDENT: 2, ETAT: 3, CASSE: 4, ROUES: 5, GABARIT: 6, NEON: 7, ROUE: 8, PIECE: 16, IMPACT: 48, TREILLIS: 64, PIECE2: 244 };
/** place des deux texels d'une pièce (pivot + angle, axe + visible) : les seize premières ensemble, les suivantes au bout de la ligne */
export const texelPiece = (i) => (i < 16 ? FIXE.PIECE + i * 2 : FIXE.PIECE2 + (i - 16) * 2);
/** portes coulissantes : l'« angle » est une distance en mètres. 2 : porte latérale d'un fourgon, vers l'arrière ; 3 : vantaux d'une rame, vers l'avant ou l'arrière selon le signe ; 1 : porte ordinaire (axe.w dans la trame) */
export const glisse = (f, k) => (!f?.coulisse || !k.startsWith('porte_') ? 1 : f.coulisse[2] ? 3 : k.startsWith('porte_ar') ? 2 : 1);
export const MAX_IMPACTS = 16;
export const defs = Object.entries(FIXE).map(([k, v]) => `#define F_${k} ${v}`).join('\n') + '\n';
