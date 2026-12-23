// Registre : les lignes de données des véhicules dessinés (flotte, joueur, débris), en trois textures flottantes communes à tous les dessins.
import * as THREE from 'three';
import { LARG, LIGNES, FIXE, TREILLIS, NOEUDS } from './trame.js';
const tex = (l, h) => { const t = new THREE.DataTexture(new Float32Array(l * h * 4), l, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };
export class Registre {
  constructor() { this.matrices = tex(64, LIGNES / 16); this.dyn = tex(64, LIGNES / 16); this.fixe = tex(LARG, LIGNES); this.M = this.matrices.image.data; this.D = this.dyn.image.data; this.F = this.fixe.image.data; this.libres = Array.from({ length: LIGNES }, (_, i) => LIGNES - 1 - i); this.sales = new Set(); this.complet = true; this.fixe.onUpdate = () => { this.complet = false; }; this.uniformes = { uDyn: { value: this.dyn }, uFixe: { value: this.fixe } }; }
  prend() { const l = this.libres.pop(); if (l === undefined) return -1; this.F.fill(0, l * LARG * 4, (l + 1) * LARG * 4); this.D.fill(0, l * 16, l * 16 + 16); for (let k = 0; k < 16; k++) this.F[(l * LARG + FIXE.PIECE + k * 2 + 1) * 4 + 3] = 1; this.sale(l); return l; }
  rend(l) { if (l >= 0) this.libres.push(l); }
  /** écrit un texel de la ligne fixe */
  met(l, t, a, b, c, d) { const i = (l * LARG + t) * 4, F = this.F; F[i] = a; F[i + 1] = b; F[i + 2] = c; F[i + 3] = d; this.sales.add(l); }
  lit(l, t, c) { return this.F[(l * LARG + t) * 4 + c]; }
  sale(l) { this.sales.add(l); }
  copie(de, vers) { this.F.copyWithin(vers * LARG * 4, de * LARG * 4, (de + 1) * LARG * 4); for (let i = 0; i < 16; i++) this.D[vers * 16 + i] = this.D[de * 16 + i]; this.sale(vers); }
  /** treillis : tableau de NOEUDS × 3 déplacements (m), ou null */
  treillis(l, T) { const i0 = (l * LARG + FIXE.TREILLIS) * 4, F = this.F; if (!T) F.fill(0, i0, i0 + NOEUDS * 4); else for (let k = 0; k < NOEUDS; k++) { F[i0 + k * 4] = T[k * 3]; F[i0 + k * 4 + 1] = T[k * 3 + 1]; F[i0 + k * 4 + 2] = T[k * 3 + 2]; } this.sales.add(l); }
  /** à appeler à chaque pas du jeu. Plusieurs pas peuvent passer avant qu'une image soit dessinée : un envoi complet reste dû tant que la carte ne l'a pas reçu (onUpdate), sinon les lignes écrites entre-temps restent vides et les carrosseries invisibles. */
  envoie() {
    this.matrices.needsUpdate = true; this.dyn.needsUpdate = true; if (!this.sales.size) return; const f = this.fixe;
    if (this.sales.size + f.updateRanges.length > LIGNES / 3) this.complet = true; if (this.complet) f.clearUpdateRanges(); else for (const l of this.sales) f.addUpdateRange(l * LARG * 4, LARG * 4); f.needsUpdate = true; this.sales.clear();
  }
  /** la carte a tout oublié (contexte perdu puis rendu, courant sur téléphone) : tout renvoyer */
  renvoie() { this.complet = true; for (const t of [this.fixe, this.matrices, this.dyn]) { t.clearUpdateRanges(); t.needsUpdate = true; } }
  dispose() { this.matrices.dispose(); this.dyn.dispose(); this.fixe.dispose(); }
}
export { TREILLIS };
