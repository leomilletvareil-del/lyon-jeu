// Photos de la rue réelle (relevé DEVANTURES) : devantures entières redressées, de près et de loin, et bandeaux d'enseigne seuls. Un seul atlas, rempli à la demande ; les plus loin cèdent leur place.
// Les images sont préparées dans un ouvrier (ouvrier_photos.js) et partent à la carte en octets : une image donnée telle quelle arrête Safari de 40 à 220 ms.
import * as THREE from 'three';
import { genre } from '../coeur/etc.js';
/** zones de l'atlas : pres = devantures nettes, loin = les mêmes en petit, bandeau = enseigne seule. l, h : taille d'une case ; nx, ny : cases ; pages : pages décodées gardées par l'ouvrier */
export const ATLAS = {
  haute: { L: 4096, H: 2816, pages: 4, pres: { l: 1024, h: 256, nx: 4, ny: 8 }, loin: { l: 256, h: 64, nx: 16, ny: 8 }, bandeau: { l: 512, h: 64, nx: 8, ny: 4 } },
  moyenne: { L: 4096, H: 2048, pages: 3, pres: { l: 1024, h: 256, nx: 4, ny: 6 }, loin: { l: 256, h: 64, nx: 16, ny: 4 }, bandeau: { l: 512, h: 64, nx: 8, ny: 4 } },
  legere: { L: 2048, H: 2048, pages: 1, pres: { l: 512, h: 128, nx: 4, ny: 12 }, loin: { l: 256, h: 64, nx: 8, ny: 4 }, bandeau: { l: 512, h: 64, nx: 4, ny: 4 } },
};
export const ZONES = ['pres', 'loin', 'bandeau'], M = 2; // marge de deux pixels dans chaque case
const NIVEAUX = 5, DXT5_SRGB = 0x8C4F;                            // la plus petite case (64 de haut) tombe à un bloc de 4
/** tables du nuanceur : [première case, cases par rangée, ordonnée du haut, 0] et [largeur, hauteur, marges] de chaque zone, en fractions de l'atlas */
export function tables(niveau) { const a = ATLAS[niveau] || ATLAS.haute, A = [], B = []; let y = 0, n = 0; for (const z of ZONES) { const q = a[z]; A.push(new THREE.Vector4(z === 'bandeau' ? 1000 : n, q.nx, y / a.H, 0)); B.push(new THREE.Vector4(q.l / a.L, q.h / a.H, M / q.l, M / q.h)); y += q.ny * q.h; n += q.nx * q.ny; } return { A, B }; }
export class Photos {
  /** lit(clé du secteur, zone, n) -> Promise<octets d'une page webp | null> ; ouvrier() -> l'ouvrier ouvrier_photos.js */
  constructor(renderer, lit, niveau = 'haute', aniso = 4, ouvrier = null) {
    const a = (this.a = ATLAS[niveau] || ATLAS.haute), gl = (this.gl = renderer.getContext()), st = renderer.state; this.r = renderer; this.lit = lit; this.serre = genre(gl) === 's3tc'; this.t = gl.createTexture();
    st.activeTexture(gl.TEXTURE0); st.bindTexture(gl.TEXTURE_2D, this.t); gl.texStorage2D(gl.TEXTURE_2D, NIVEAUX, this.serre ? DXT5_SRGB : gl.SRGB8_ALPHA8, a.L, a.H);
    for (const [n, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MAX_LEVEL, NIVEAUX - 1]]) gl.texParameteri(gl.TEXTURE_2D, n, v); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an && aniso > 1) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(aniso, renderer.capabilities.getMaxAnisotropy())); st.unbindTexture();
    this.texture = new THREE.ExternalTexture(this.t); this.texture.name = 'photos des devantures';
    this.z = {}; let y = 0, n = 0; for (const z of ZONES) { const q = a[z]; this.z[z] = { ...q, y, n0: z === 'bandeau' ? 0 : n, cases: Array(q.nx * q.ny).fill(null) }; y += q.ny * q.h; n += q.nx * q.ny; }
    this.par = new Map(); this.file = []; this.recu = []; this.enroute = 0; this.occupe = 0; this.vues = 0; this.connues = new Set(); this.vides = new Set(); this.att = new Map(); this.nn = 0;
    this.w = ouvrier?.() || null; if (this.w) { this.w.onmessage = ({ data: d }) => { const p = this.att.get(d.n); this.att.delete(d.n); p?.(d); }; this.w.onerror = (e) => { console.warn('boutiques, photos :', e.message || 'ouvrier arrêté'); for (const p of this.att.values()) p({ erreur: 'ouvrier arrêté' }); this.att.clear(); }; }
  }
  /** demande une image : { cle: secteur, zone, tex: [page, x, y, l, h] } ; pret(numéro de case) quand elle est là ; perdu() quand sa case est reprise */
  demande(id, cle, zone, tex, d, pret, perdu) { const e = this.par.get(id); if (e) { e.d = d; if (e.k >= 0) pret(e.k + this.z[e.zone].n0); return e; } const n = { id, cle, zone, tex, d, pret, perdu, k: -1, mort: false }; this.par.set(id, n); this.file.push(n); return n; }
  rend(id) { const e = this.par.get(id); if (!e) return; e.mort = true; this.par.delete(id); if (e.k >= 0) this.z[e.zone].cases[e.k] = null; }
  /** une case libre, ou celle de l'image la plus lointaine si elle est plus loin que d */
  place(zone, d) { const C = this.z[zone].cases; let k = C.indexOf(null); if (k >= 0) return k; let m = d + 6; k = -1; C.forEach((c, i) => { if (c.d > m) { m = c.d; k = i; } }); if (k >= 0) { const c = C[k]; c.k = -1; this.par.delete(c.id); C[k] = null; c.perdu?.(); } return k; }
  pose(m) { return new Promise((ok) => { m.n = ++this.nn; this.att.set(m.n, ok); this.w.postMessage(m); }); }
  /** une page à la fois : les cases qui la demandent, les plus proches d'abord, préparées dans l'ouvrier ; la page elle-même n'est envoyée que s'il ne l'a plus */
  async commande(L) {
    const { cle, zone, tex: [p] } = L[0], page = cle + '/' + zone + '/' + p, Z = this.z[zone], garde = this.a.pages, m = { page, garde, l: Z.l, h: Z.h, niveaux: NIVEAUX, serre: this.serre, cases: L.map((e) => e.tex.slice(1)) }; let r = null;
    if (this.connues.has(page)) r = await this.pose(m); if (!r || r.manque) { const octets = await this.lit(cle, zone, p).catch(() => null); if (!octets) { this.vides.add(page); return; } r = await this.pose({ ...m, octets }); }
    this.connues.delete(page); this.connues.add(page); while (this.connues.size > garde) this.connues.delete(this.connues.values().next().value); if (!r.r) throw new Error(r.erreur || 'page illisible'); r.r.forEach((N, i) => this.recu.push([L[i], N]));
  }
  /** appelée souvent : deux devantures au plus partent à la carte (moins d'un mégaoctet), et l'ouvrier prépare les suivantes */
  maj(vite = false) {
    for (let n = vite ? 12 : 2; n > 0 && this.recu.length;) if (this.envoie(...this.recu.shift())) n--;
    if (this.w && !this.enroute && this.recu.length < 3 && this.file.length) {
      this.file = this.file.filter((e) => !e.mort && !this.vides.has(e.cle + '/' + e.zone + '/' + e.tex[0])); this.file.sort((a, b) => a.d - b.d); const e0 = this.file[0], L = []; if (e0) this.file = this.file.filter((e) => { if (L.length < 6 && e.cle === e0.cle && e.zone === e0.zone && e.tex[0] === e0.tex[0]) { L.push(e); return false; } return true; });
      if (L.length) { this.enroute = 1; this.commande(L).catch((e) => { console.warn('boutiques, photos :', e.message); this.vides.add(e0.cle + '/' + e0.zone + '/' + e0.tex[0]); }).then(() => { this.enroute = 0; this.occupe = this.recu.length; }); }
    } this.occupe = this.enroute + this.recu.length;
  }
  envoie(e, N) {
    const Z = this.z[e.zone], k = e.mort ? -1 : this.place(e.zone, e.d); if (k < 0) { if (!e.mort) this.par.delete(e.id); return false; } const { gl } = this, st = this.r.state, x = (k % Z.nx) * Z.l, y = Z.y + Math.floor(k / Z.nx) * Z.h, regle = (n, v) => (st.pixelStorei ? st.pixelStorei(n, v) : gl.pixelStorei(n, v));
    st.activeTexture(gl.TEXTURE0); st.bindTexture(gl.TEXTURE_2D, this.t); if (!this.serre) { regle(gl.UNPACK_FLIP_Y_WEBGL, false); regle(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); regle(gl.UNPACK_ALIGNMENT, 4); }
    N.forEach((d, i) => { const l = Z.l >> i, h = Z.h >> i; if (this.serre) gl.compressedTexSubImage2D(gl.TEXTURE_2D, i, x >> i, y >> i, l, h, DXT5_SRGB, d); else gl.texSubImage2D(gl.TEXTURE_2D, i, x >> i, y >> i, l, h, gl.RGBA, gl.UNSIGNED_BYTE, d); }); st.unbindTexture();
    Z.cases[k] = e; e.k = k; this.vues++; e.pret(k + Z.n0); return true;
  }
  dispose() { this.w?.terminate(); this.att.clear(); this.recu.length = this.file.length = 0; this.gl.deleteTexture(this.t); this.texture.dispose(); this.par.clear(); }
}
