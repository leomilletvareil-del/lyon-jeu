// Relief réel de Lyon.
//   ville/relief/loin.pk   : toute la ville au pas de 16 m, toujours en mémoire
//   ville/relief/r_I_J.pk  : un secteur de 512 m au pas de 2 m, chargé autour du joueur
// Contenu d'un secteur : meta {I, J, pas, n, ech, eau?}, h Int16 (n x n, bords compris : n = 257), p Int16 facultatif (tablier des ponts, -32768 = rien),
//   t Int8 facultatif (distance signée à la bordure de trottoir, pas 1 m, unité 2 cm, m x m avec m = (n-1)*pas+1, > 0 côté trottoir), k Uint8 (hauteur du trottoir en mm, n x n).
// Tant que les secteurs ne sont pas fabriqués, l'ancien fichier unique ville/relief.pk (centre) sert de secours.
import { chargePaquet } from './paquet.js';
import { secteurDe, origineSecteur, COTE_SECTEUR } from './const.js';
const RIEN = -32768;

class Grille {
  constructor(m, h, p, t, k) { this.x0 = m.x0; this.z0 = m.z0; this.pas = m.pas; this.nx = m.nx; this.nz = m.nz; this.ech = m.ech; this.eau = m.eau; this.h = h; this.p = p; this.t = t; this.k = k; this.n1 = (m.nx - 1) * m.pas + 1; this.nz1 = (m.nz - 1) * m.pas + 1; }
  lit(t, x, z) {
    let u = (x - this.x0) / this.pas, v = (z - this.z0) / this.pas; const nx = this.nx; u = Math.min(Math.max(u, 0), nx - 1.001); v = Math.min(Math.max(v, 0), this.nz - 1.001);
    const i = u | 0, j = v | 0, a = u - i, b = v - j, q = j * nx + i, A = t[q], B = t[q + 1], C = t[q + nx], D = t[q + nx + 1];
    if (t === this.p && (A === RIEN || B === RIEN || C === RIEN || D === RIEN)) { const m = Math.max(A, B, C, D); return m === RIEN ? null : m * this.ech; }
    return ((A * (1 - a) + B * a) * (1 - b) + (C * (1 - a) + D * a) * b) * this.ech;
  }
  /** surplus de hauteur du trottoir : 0 sur la chaussée, environ 0,13 m au-delà de la bordure, 0,02 m sur les bateaux */
  marche(x, z) {
    const T = this.t; if (!T) return 0; const n = this.n1, u = Math.min(Math.max(x - this.x0, 0), n - 1.001), v = Math.min(Math.max(z - this.z0, 0), this.nz1 - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, q = j * n + i;
    const d = ((T[q] * (1 - a) + T[q + 1] * a) * (1 - b) + (T[q + n] * (1 - a) + T[q + n + 1] * a) * b) * 0.02; if (d <= 0) return 0;
    return (this.k[((v / this.pas + 0.5) | 0) * this.nx + ((u / this.pas + 0.5) | 0)] / 1000) * Math.min(1, d / 0.08);
  }
}
const tab = async (pk, nom, T) => (pk.a(nom) ? new T(await pk.bin(nom)) : null);

/** base : dossier « ville/ » ; opts : { flux, index } (src/coeur/flux.js, src/core/index_ville.js) */
export async function chargeRelief(base = 'ville/', { flux = null, index = null } = {}) {
  const S = new Map(), cours = new Map(); let loin = null, unique = null;
  const parSecteur = !!index?.secteurs('relief/r').length;
  if (parSecteur) { const pk = await chargePaquet(base + 'relief/loin.pk', flux, { garde: false }); const m = await pk.json('meta'); loin = new Grille(m, await tab(pk, 'h', Int16Array), await tab(pk, 'p', Int16Array), null, null); }
  else { const pk = await chargePaquet(base + 'relief.pk', flux, { garde: false }); const m = await pk.json('meta'); unique = new Grille(m, await tab(pk, 'h', Int16Array), await tab(pk, 'p', Int16Array), await tab(pk, 't', Int8Array), await tab(pk, 'k', Uint8Array)); loin = unique; }
  const secteur = (I, J) => {
    const c = I + '_' + J; if (S.has(c)) return Promise.resolve(S.get(c)); if (cours.has(c)) return cours.get(c); if (!parSecteur || !index.a('relief/r', I, J)) return Promise.resolve(null);
    const [x0, z0] = origineSecteur(I, J), p = chargePaquet(`${base}relief/r_${c}.pk`, flux, { x: x0 + 256, z: z0 + 256, priorite: 2, garde: false }).then(async (pk) => { const m = await pk.json('meta'), n = m.n; const g = new Grille({ x0, z0, pas: m.pas, nx: n, nz: n, ech: m.ech, eau: m.eau }, await tab(pk, 'h', Int16Array), await tab(pk, 'p', Int16Array), await tab(pk, 't', Int8Array), await tab(pk, 'k', Uint8Array)); S.set(c, g); return g; }).finally(() => cours.delete(c));
    cours.set(c, p); return p;
  };
  let dI = 1e9, dJ = 1e9, dG = null;                                     // dernier secteur lu : évite de chercher à chaque appel
  const grille = (x, z) => { if (unique) return unique; const I = Math.floor((x + 1280) / COTE_SECTEUR), J = Math.floor((z + 2176) / COTE_SECTEUR); if (I === dI && J === dJ && dG !== loin) return dG; dI = I; dJ = J; return (dG = S.get(I + '_' + J) || loin); };
  const solAt = (x, z) => { const g = grille(x, z); return g.lit(g.h, x, z); };
  const pontAt = (x, z) => { const g = grille(x, z); return g.p ? g.lit(g.p, x, z) : null; };
  const marche = (x, z) => grille(x, z).marche(x, z);
  /** hauteur du sol où l'on roule et marche, trottoirs compris : le pont s'il y en a un et qu'on n'est pas dessous (y = hauteur actuelle, facultative) */
  const hAt = (x, z, y = Infinity) => { const g = grille(x, z); if (g.p) { const q = g.lit(g.p, x, z); if (q !== null && y > q - 2) return q; } return g.lit(g.h, x, z) + g.marche(x, z); };
  return {
    meta: unique ? { x0: unique.x0, z0: unique.z0, pas: unique.pas, nx: unique.nx, nz: unique.nz, ech: unique.ech, eau: unique.eau } : { x0: loin.x0, z0: loin.z0, pas: loin.pas, nx: loin.nx, nz: loin.nz, ech: loin.ech, eau: loin.eau },
    hAt, solAt /* niveau de la chaussée, sans trottoir */, pontAt, marche, parSecteur,
    /** vrai si le relief fin est là */ fin: (x, z) => !!unique || grille(x, z) !== loin,
    /** charge le relief fin autour d'un point */ prepare: (x, z, r = 300) => { if (unique) return Promise.resolve(); const [a, b] = secteurDe(x - r, z - r), [c, d] = secteurDe(x + r, z + r), L = []; for (let I = a; I <= c; I++) for (let J = b; J <= d; J++) L.push(secteur(I, J)); return Promise.all(L); },
    /** oublie ce qui est loin */ libere: (x, z, r = 1400) => { for (const [c, g] of S) if (Math.hypot(g.x0 + 256 - x, g.z0 + 256 - z) > r + 360) { S.delete(c); if (dG === g) dG = null, (dI = 1e9); } },
    eauAt: (x, z) => grille(x, z).eau ?? null,
  };
}
