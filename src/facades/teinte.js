// Couleur des murs : la même pour les façades, le lointain, l'horizon et les rez-de-chaussée (boutiques).
// Les photos aériennes de 2018 sont prises au soleil : elles jaunissent tout. Mesuré sur 16 rues contre de vraies photos (Lab) : saturation 5 à 7 en vrai, 12,6 chez nous.
// Seuil doux : un mur pâle perd l'essentiel de son jaune, un ocre ou un rouge franc garde le sien, l'écart entre voisins reste.
/** LE réglage. 0 = couleurs des photos telles quelles ; 0.47 = mur moyen à moitié moins saturé ; plus haut = plus gris. */
export const JAUNE = .47;
/** part de couleur que gardent au moins les murs très pâles (sans elle ils virent au mauve à l'ombre), et léger retrait du rose */
const PALE = .42, ROSE = .98;
/** Écart entre murs pâles et murs colorés, quand la couleur vient d'un relevé de rue. Mesuré sur huit rues (saturation Lab des murs aux 25e, 50e, 75e et 90e centiles) : 4,4 6,8 10,1 16,7 en vrai ; 6,1 9,0 11,1 13,1 dans le jeu. Un mur pâle est donc plus gris encore ([0] fois sa couleur), un ocre ou un rose franc plus vif ([0] + [1]). */
export const ECART = [.72, .56];
export const TEINTE_F = /* glsl */`vec3 eclat(vec3 c) { float l = dot(c, vec3(.25, .65, .10)), s = (max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b))) / max(l, 1e-4); return max(vec3(l) + (c - l) * (${ECART[0].toFixed(2)} + ${ECART[1].toFixed(2)} * smoothstep(.26, .76, s)) * (1. - .22 * smoothstep(1.3, 2.2, s)), vec3(0.)); }
vec3 enduit(vec3 c) { float l = dot(c, vec3(.25, .65, .10)); vec3 r = c / max(l, 1e-4); float q = pow((max(r.r, max(r.g, r.b)) - min(r.r, min(r.g, r.b))) / ${JAUNE.toFixed(3)} + 1e-5, 1.5); return max(vec3(l) + (c - l) * max(q / (1. + q), ${PALE.toFixed(2)}), vec3(0.)) * vec3(${ROSE.toFixed(2)}, 1., 1.) * (.90 - .20 * smoothstep(.25, .80, l)); }`;
const lin = (v) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }, srgb = (v) => 255 * (v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055);
const marche = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, vif = (s) => (ECART[0] + ECART[1] * marche(.26, .76, s)) * (1 - .22 * marche(1.3, 2.2, s));
/** même calcul en JavaScript : [r, v, b] sRGB 0..255 -> albédo réel, sRGB 0..255 ; vraie : la couleur vient d'un relevé de rue, on ne la corrige pas */
export function enduit(c, vraie = false) { const q = c.map(lin), l = .25 * q[0] + .65 * q[1] + .10 * q[2], s = (Math.max(...q) - Math.min(...q)) / Math.max(l, 1e-4), a = (s / JAUNE) ** 1.5, g = vraie ? vif(s) : Math.max(a / (1 + a), PALE), t = Math.min(1, Math.max(0, (l - .25) / .55)), k = .90 - .20 * t * t * (3 - 2 * t); return q.map((v, i) => srgb(Math.min(1, Math.max(l + (v - l) * g, 0) * k * (i || vraie ? 1 : ROSE)))); }
