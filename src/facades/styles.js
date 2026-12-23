// Ce que l'architecture lyonnaise impose quand les données ne le disent pas : matière du mur, menuiseries, volets, ferronneries.
import { C, tirage } from './maille.js';
const CADRES = { blanc: [226, 224, 216], creme: [208, 198, 176], gris: [150, 152, 148], brun: [92, 66, 46], vert: [74, 88, 76], anthracite: [58, 61, 64], blanchi: [196, 192, 182] };
const VOLETS = [[150, 146, 134], [128, 130, 124], [172, 160, 138], [106, 114, 106], [78, 92, 82], [124, 102, 78], [92, 70, 52], [156, 158, 154], [98, 108, 118], [140, 132, 118], [110, 84, 62], [184, 180, 170]];
/** motifs de ferronnerie : 1 barreaux, 2 fonte à volutes, 3 losanges et rosaces, 4 arceaux, 5 art déco, 6 tôle ou verre, 7 simple barre d'appui */
export const S = {
  renaissance: { tab: .30, cadre: ['brun', 'blanchi', 'creme', 'brun'], van: 2, cols: 2, rangs: 4, enc: 'meneau', larg: .20, sail: .025, volet: [0, 0, 0, 1], garde: [0, 0, 7], cor: 'genoise' },
  classique: { tab: .25, cadre: ['blanc', 'blanchi', 'creme', 'gris', 'blanc'], van: 2, cols: 1, rangs: 4, enc: 'chambranle', larg: .17, sail: .035, volet: [2, 3, 1, 3, 2, 0], garde: [1, 3, 7, 1, 3], cor: 'corniche' },
  haussmann: { tab: .28, cadre: ['blanc', 'blanchi', 'gris', 'creme'], van: 2, cols: 1, rangs: 3, enc: 'chambranle', larg: .19, sail: .055, volet: [3, 3, 1, 3], garde: [2, 2, 4, 2], cor: 'modillons' },
  canut: { tab: .20, cadre: ['blanc', 'blanchi', 'gris', 'brun'], van: 2, cols: 2, rangs: 6, enc: 'plat', larg: .15, sail: .02, volet: [0, 0, 0, 0, 2], garde: [7, 7, 1, 0], cor: 'genoise' },
  art_deco: { tab: .20, cadre: ['blanc', 'creme', 'gris'], van: 2, cols: 1, rangs: 2, enc: 'plat', larg: .12, sail: .03, volet: [4, 4, 3], garde: [5, 5, 1], cor: 'corniche' },
  moderne: { tab: .16, cadre: ['blanc', 'blanc', 'anthracite', 'brun'], van: 2, cols: 1, rangs: 1, enc: 0, larg: .08, sail: 0, volet: [4, 4, 4, 0], garde: [1, 6, 1], cor: 'plate' },
  contemporain: { tab: .20, cadre: ['anthracite', 'anthracite', 'gris', 'blanc'], van: 1, cols: 1, rangs: 1, enc: 0, larg: 0, sail: 0, volet: [0, 4, 0], garde: [6, 1, 6], cor: 'plate' },
};
export const style = (b) => S[b.st] || S.classique;
const pris = (L, g, d = 0) => L[(g >>> d) % L.length];
/** À Lyon les murs sont enduits et lisses, même quand la structure est en pierre : l'appareil ne se voit que sur les grandes façades percées sous le Second Empire. */
const PIERRE = /République|Président Carnot|Palais de la Bourse/;
export function coucheMur(b, f, g) {
  if (f.mp) return C.peinture;                                                       // mur peint : l'image, telle quelle
  if (f.m && C[f.m] !== undefined) return C[f.m];                                  // matière donnée par les données, si un jour elle l'est
  if (f.c === 0) return b.st === 'haussmann' && PIERRE.test((f.r || '') + (b.adr || '')) ? C.pierre_grise_assise : b.st === 'art_deco' && g % 3 === 0 || b.st === 'contemporain' && g % 3 === 0 ? C.beton : b.an < 1880 && (g >>> 3) % 3 === 0 ? C.enduit_vieux : C.enduit;
  return f.c === 2 ? ((g >>> 6) % 5 === 0 && b.an < 1900 ? C.moellon : C.enduit_vieux) : (b.an > 1950 ? C.enduit : C.enduit_vieux);
}
/** rez-de-chaussée : pierre de taille dans les immeubles bourgeois, enduit ailleurs */
export const coucheBas = (b, g) => (b.an > 1945 ? C.beton : b.st === 'haussmann' || (b.st === 'classique' && (g >>> 7) % 2) || (b.st === 'renaissance' && (g >>> 7) % 3 === 0) ? C.pierre_doree_assise : C.enduit_vieux);
const VT = { persienne: 1, jalousie: 2, lambrequin: 3, roulant: 4 }, GT = { balconnet: 1, garde: 1 };
export function reglagesOuverture(b, f, g) {
  const s = style(b), motif = pris(s.garde, g, 9), voletIm = pris(s.volet, g, 12), cadreIm = CADRES[pris(s.cadre, g, 16)], voletC = pris(VOLETS, g, 19), ys = [...new Set(f.ou.map((o) => Math.round(o[2] * 2)))].sort((p, q) => p - q);
  const et = []; for (const y of ys) if (!et.length || y - et[et.length - 1][0] > 2) et.push([y, y]); else et[et.length - 1][1] = y;
  const etage = (y) => { const q = Math.round(y * 2); for (let i = 0; i < et.length; i++) if (q <= et[i][1]) return i; return et.length - 1; };
  return (o, n) => {
    const [type, u, y, w, h, op = {}] = o, e = etage(y), log = (g ^ Math.imul(e + 1, 2654435761) ^ Math.imul(Math.floor(u / 6.5) + 1, 40503)) >>> 0, r = tirage(log), rf = tirage(log ^ Math.imul(n + 1, 668265263)), haut = e === et.length - 1 && et.length > 2;
    const R = { type, u, y, w, h, e, nEt: et.length, haut, log, a: +op.a || 0, tab: s.tab, larg: s.larg, sail: s.sail };
    const change = r() < (b.an < 1945 ? .22 : .1);                                  // logement rénové : double vitrage sans petits bois
    R.van = w < .75 ? 1 : w > 2 ? Math.min(4, Math.round(w / .75)) : s.van; R.cols = change ? 1 : w / R.van > .42 ? s.cols : 1;
    R.rangs = change ? 1 : Math.max(1, Math.min(8, Math.round(s.rangs * h / (b.st === 'canut' ? 2.7 : 2.1)))); R.imposte = !change && h > 2.35 && s.rangs > 1 ? 1 : 0;
    if (type === 'l') { R.van = 1; R.cols = 1; R.rangs = Math.max(1, Math.min(3, Math.round(h / .5))); R.imposte = 0; }
    R.cadre = change ? (r() < .8 ? CADRES.blanc : CADRES.anthracite) : cadreIm; R.change = change;
    R.volet = type === 'l' ? 0 : op.v === undefined ? voletIm : VT[op.v] || 0;
    const q = rf(); R.vf = R.volet === 0 ? 0 : op.vf !== undefined ? +op.vf : q < .60 ? .04 + .08 * rf() : q < .94 ? .15 + .45 * rf() : .92 + .08 * rf();   // peu de volets fermés en plein jour
    R.cv = op.cv ? op.cv : change && r() < .5 ? VOLETS[r() * VOLETS.length | 0] : voletC;
    R.garde = type === 'l' ? 0 : op.b === undefined ? (s.garde.length ? motif : 0) : GT[op.b] ? (motif || 1) : 0; R.balconnet = op.b === 'balconnet';
    if (type === 'pf' && !R.garde && y > 0) R.garde = motif || 1;
    R.enc = op.e === undefined ? (s.enc === 'chambranle' && e === 0 && b.st === 'haussmann' ? pris(['fronton', 'corniche', 'chambranle', 'corniche'], g, 22) : s.enc) : op.e || 0;
    R.rideau = Math.floor(r() * 4); R.nu = R.garde === 7 && y > 0;
    return R;
  };
}
export const codeFenetre = (R) => [(R.van - 1) | (R.cols - 1) << 2 | (R.rangs - 1) << 3 | R.imposte << 6, R.volet | R.garde << 3 | R.rideau << 6];
/** hasard d'une fenêtre : 10 bits pour le logement (lampe, rideaux), 4 pour la fenêtre. Le même de loin et de près : rien ne change quand on approche. */
export const aleaFenetre = (R, n) => ((R.log >>> 3 & 1023) << 4) | (Math.imul(n + 1, 7) & 15);
