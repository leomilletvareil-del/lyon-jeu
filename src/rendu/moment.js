// La lumière d'un moment : calcul pur (ni écran ni carte graphique), commun au jeu et aux essais hors ligne (tools/rendu/essai_ciel.mjs).
//   moment({ jour, heure, lune, meteo, eclair }, atmosphere) -> directions, éclairements, couleurs de l'air et des nuages, développement
import { JOUR, COUVERT } from './ambiances.js';
const RAD = Math.PI / 180, LAT = 45.76 * RAD; export const ECART = 1.69; // midi solaire à 13 h 41 en été
// des trois longueurs d'onde calculées (680, 550, 440 nm) aux couleurs de l'écran, blanc = soleil de midi (ajustement sur des spectres de ciels)
export const K = [[.7115, .5785, -.1739], [-.0560, 1.2225, .0238], [-.0805, .1165, 1.2810]], vraie = (v) => K.map((r) => Math.max(r[0] * v[0] + r[1] * v[1] + r[2] * v[2], 0));
/** l'horizon est relevé de 30 % : ville claire, brume de chaleur (même terme dans le shader du ciel) */ export const HORIZON = .30;
export const lum = (c) => .2126 * c[0] + .7152 * c[1] + .0722 * c[2], mel = (a, b, k) => (typeof a === 'number' ? a + (b - a) * k : a.map((x, i) => x + (b[i] - x) * k)), pal = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
/** direction d'un astre [est, haut, sud] : jour de l'année, heure solaire, écart d'âge (0 = soleil, 0,5 = pleine lune) */
export function astre(jour, solaire, age = 0) { const dec = 23.44 * RAD * Math.sin(2 * Math.PI * ((jour - 81) / 365.25 + age)), H = 15 * RAD * (solaire - 12) - 2 * Math.PI * age; return [-Math.cos(dec) * Math.sin(H), Math.sin(LAT) * Math.sin(dec) + Math.cos(LAT) * Math.cos(dec) * Math.cos(H), -(Math.sin(dec) * Math.cos(LAT) - Math.cos(dec) * Math.sin(LAT) * Math.cos(H))]; }
export const jourA = (el) => { let i = 0; while (i < JOUR.length - 2 && el > JOUR[i + 1].el) i++; const a = JOUR[i], b = JOUR[i + 1], k = Math.min(1, Math.max(0, (el - a.el) / (b.el - a.el))), o = {}; for (const q in a) o[q] = mel(a[q], b[q], k); return o; };
/** tirage du ciel : clarté, gamma (< 1 éclaircit le zénith), saturation. Même formule dans le shader. */
export const tirage = (c, vu) => { const l = Math.max(lum(c), 1e-5), g = vu[0] * (l * 2) ** (vu[1] - 1); return c.map((x) => Math.max(l + (x - l) * vu[2], 0) * g); };
export function moment(E, atmo) {
  const M = E.meteo, sol = astre(E.jour, E.heure - ECART), lune = astre(E.jour, E.heure - ECART, E.lune), el = Math.asin(sol[1]) / RAD, D = jourA(el), trouble = M.aod / .0048, A = atmo.lumiere(trouble, el), nu = pal(3, -9, el); // nu : part de la nuit dans la lumière
  // couche de nuages : le soleil disparaît, la lumière devient grise et vient d'en haut
  const voile = pal(.55, .85, M.nuages) * (.35 + .65 * M.nappe), Es0 = vraie(A.sol), Ec0 = vraie(A.ciel), En0 = vraie(A.nuage), Eh0 = vraie(A.haut), tot = lum(Es0) * Math.max(sol[1], 0) + lum(Ec0), gris = [.97, 1, 1.06].map((x) => x * tot * (.42 - .14 * M.orage)), Esb = mel(Es0.map(() => lum(Es0)), Es0, D.chaud), Es = Esb.map((x) => x * (1 - .985 * voile)), blancs = M.nuages * (1 - voile) * .16 * tot, Ec = Ec0.map((x, i) => mel(x + blancs * [1, 1, 1.02][i], gris[i], voile));
  const ref = lum(Es) * Math.max(sol[1], .62) + lum(Ec), cible = D.cible * mel(1, COUVERT.cible, voile) * (1 - .34 * M.orage), ech = Math.min(cible * Math.PI / Math.max(ref, 1e-6), 900 * cible);
  // nuit : lune et lueur de la ville, en unités d'image
  const il = Math.max(0, (1 - Math.cos(2 * Math.PI * E.lune)) / 2) ** 1.4, ml = nu * il * pal(-.02, .16, lune[1]) * (1 - .97 * voile), El = [.060, .078, .112].map((x) => x * ml), En = [.112, .128, .168].map((x) => x * nu * (1 - .3 * voile)), ville = nu * nu;
  const jour = Es.map((x) => x * ech), nuitee = lum(jour) < lum(El) || sol[1] < -.03, dir = nuitee ? lune : sol, F = nuitee ? El : jour.map((x) => x * pal(-.03, .015, sol[1])), Ci = Ec.map((x, i) => x * ech + En[i]);
  const Eh = F.map((x, i) => x * Math.max(dir[1], 0) + Ci[i]), pierre = [.45, .415, .36], bat = Math.min(1, Math.max(dir[1], 0) / .55), alb = mel([.20, .185, .165], [.62, .64, .68], M.neige * .8), fg = gris.map((x) => x * ech / Math.PI), rase = Math.sqrt(Math.max(1 - dir[1] * dir[1], 0));
  const horizon = [.040, .046, .062], lueur = [.085, .052, .030], hz = A.hz.map((h) => tirage(vraie(h).map((x) => x * ech * (1 - voile)), D.vu).map((x, i) => x * (1 + HORIZON) + fg[i] * voile * 1.05 + nu * horizon[i] * (1 - voile * .6) + ville * lueur[i] * .8));
  const Nu = (c, q) => c.map((x, i) => (x * ech * q * pal(-6.5, -.5, el) + El[i] * 1.35) / Math.PI), ns = mel(1, .55, voile), aube = pal(4.3, 5.8, E.heure) * pal(9., 7.1, E.heure) * (1 - Math.min(1, M.vent / 7)) * (1 - M.pluie), br = Math.max(M.brouillard, aube * .24) + M.neige * .10; // toujours un peu de brume au-dessus de la Saône au lever du jour
  const image = {}; for (const q of ['cle', 'vif', 'expo', 'contraste', 'pied', 'sat', 'blanc', 'ombres', 'hautes', 'bal', 'halo', 'local', 'monte']) image[q] = COUVERT[q] !== undefined ? mel(D[q], mel(COUVERT[q], D[q], nu * .7), voile) : D[q]; if (voile > .01) image.cle = Math.max(image.cle * (1 - .25 * voile), D.cle * .7);
  const froid = mel(D.froid, 1, voile * .6); return { el, D, froid, trouble, voile, nu, ville, ech, sol, lune, dir, nuitee, Es: F, Ec: Ci, Eh, jour, El, alb, image, hz,
    solEnv: Eh.map((x, i) => x * alb[i] / Math.PI + ville * [.030, .019, .011][i]), rebond: pierre.map((p, i) => p * [1.50, 1.40, 1.24][i] * (Ci[i] * .42 + F[i] * .26 * bat + ville * [.45, .33, .218][i] * (1 - .25 * voile)) / Math.PI), rebondDir: pierre.map((p, i) => p * F[i] * rase * .34 * bat / Math.PI),
    cielP: ech * (1 - voile), nuitZ: [.0125, .0185, .0370].map((x, i) => x * nu * (1 - voile) + fg[i] * voile * .85), nuitH: horizon.map((x, i) => x * nu * (1 - voile * .6) + fg[i] * voile * 1.05),
    brouillard: [br * br * .020, 1 / (22 + 46 * br)], brumeF: Eh.map((x, i) => (x * .52 + F[i] * .10) / Math.PI * (1 - .45 * nu) + ville * [.046, .037, .029][i]), // la nuit, l'air reste plus sombre que ce qu'on voit au travers : sinon une colline devient un aplat clair
   
    nuSol: Nu(En0, 1.10 * ns), nuSolH: Nu(Eh0, 1.10), nuCiel: Ec0.map((x, i) => (x * ech * 1.15 + En[i] * .8 + (E.eclair || 0) * [5, 5.6, 7][i]) / Math.PI), nuBas: Eh.map((x, i) => x * alb[i] * 1.2 / Math.PI + ville * [.115, .070, .038][i]), nuAir: (.35 + M.aod * 3.4) * mel(1, .75, voile),
    rais: M.rais * (.25 + .75 * pal(40, 9, el)) * pal(.01, .05, sol[1]) * (1 - voile) * (nuitee ? 0 : 1),
    ambNuit: Math.min(1, Math.max(D.nuit, voile * (.10 + .14 * M.pluie + .12 * M.orage))) };
}
