// Photos de la rue réelle (relevé DEVANTURES) : devantures entières redressées, de près et de loin, et bandeaux d'enseigne seuls. Un seul atlas, rempli à la demande ; les plus loin cèdent leur place.
import * as THREE from 'three';
import { Quad } from '../rendu/quad.js';
/** zones de l'atlas : pres = devantures nettes, loin = les mêmes en petit, bandeau = enseigne seule. l, h : taille d'une case ; nx, ny : cases */
export const ATLAS = {
  haute: { L: 4096, H: 4096, pages: 5, pres: { l: 1024, h: 256, nx: 4, ny: 12 }, loin: { l: 256, h: 64, nx: 16, ny: 12 }, bandeau: { l: 512, h: 64, nx: 8, ny: 4 } },
  moyenne: { L: 4096, H: 2048, pages: 3, pres: { l: 1024, h: 256, nx: 4, ny: 6 }, loin: { l: 256, h: 64, nx: 16, ny: 4 }, bandeau: { l: 512, h: 64, nx: 8, ny: 4 } },
  legere: { L: 2048, H: 2048, pages: 1, pres: { l: 512, h: 128, nx: 4, ny: 12 }, loin: { l: 256, h: 64, nx: 8, ny: 4 }, bandeau: { l: 512, h: 64, nx: 4, ny: 4 } },
};
export const ZONES = ['pres', 'loin', 'bandeau'], M = 2; // marge de deux pixels dans chaque case
/** tables du nuanceur : [première case, cases par rangée, ordonnée du haut, 0] et [largeur, hauteur, marges] de chaque zone, en fractions de l'atlas */
export function tables(niveau) { const a = ATLAS[niveau] || ATLAS.haute, A = [], B = []; let y = 0, n = 0; for (const z of ZONES) { const q = a[z]; A.push(new THREE.Vector4(z === 'bandeau' ? 1000 : n, q.nx, y / a.H, 0)); B.push(new THREE.Vector4(q.l / a.L, q.h / a.H, M / q.l, M / q.h)); y += q.ny * q.h; n += q.nx * q.ny; } return { A, B }; }
export class Photos {
  /** page(cle du secteur, zone, n) -> Promise<ImageBitmap | null> */
  constructor(renderer, page, niveau = 'haute', aniso = 4) {
    const a = (this.a = ATLAS[niveau] || ATLAS.haute); this.r = renderer; this.page = page;
    this.rt = new THREE.WebGLRenderTarget(a.L, a.H, { depthBuffer: false, type: THREE.UnsignedByteType, format: THREE.RGBAFormat, colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); this.texture = this.rt.texture; this.texture.anisotropy = aniso; this.texture.mipmapsAutoUpdate = false;
    this.z = {}; let y = 0, n = 0; for (const z of ZONES) { const q = a[z]; this.z[z] = { ...q, y, n0: z === 'bandeau' ? 0 : n, cases: Array(q.nx * q.ny).fill(null) }; y += q.ny * q.h; n += q.nx * q.ny; }
    this.par = new Map(); this.pages = new Map(); this.file = []; this.occupe = 0; this.vues = 0;
    this.u = { c: { value: null }, z: { value: new THREE.Vector4() }, g: { value: new THREE.Vector4() } }; // la marge répète le bord ; la transparence (vitrages) est gardée
    this.q = new Quad('uniform sampler2D c; uniform vec4 z, g; varying vec2 vUv; void main(){ vec2 t = clamp( ( vec2( vUv.x, 1. - vUv.y ) - g.xy ) / ( 1. - 2. * g.xy ), 0., 1. ); gl_FragColor = texture2D( c, z.xy + t * z.zw ); }', this.u);
  }
  /** demande une image : { cle: secteur, zone, tex: [page, x, y, l, h] } ; pret(numéro de case) quand elle est là ; perdu() quand sa case est reprise */
  demande(id, cle, zone, tex, d, pret, perdu) { const e = this.par.get(id); if (e) { e.d = d; if (e.k >= 0) pret(e.k + this.z[e.zone].n0); return e; } const n = { id, cle, zone, tex, d, pret, perdu, k: -1, mort: false }; this.par.set(id, n); this.file.push(n); return n; }
  rend(id) { const e = this.par.get(id); if (!e) return; e.mort = true; this.par.delete(id); if (e.k >= 0) this.z[e.zone].cases[e.k] = null; }
  /** une case libre, ou celle de l'image la plus lointaine si elle est plus loin que d */
  place(zone, d) { const C = this.z[zone].cases; let k = C.indexOf(null); if (k >= 0) return k; let m = d + 6; k = -1; C.forEach((c, i) => { if (c.d > m) { m = c.d; k = i; } }); if (k >= 0) { const c = C[k]; c.k = -1; this.par.delete(c.id); C[k] = null; c.perdu?.(); } return k; }
  async image(cle, zone, p) {
    const n = cle + '/' + zone + '/' + p; let q = this.pages.get(n); if (q) { this.pages.delete(n); this.pages.set(n, q); return q; }
    q = this.page(cle, zone, p).catch(() => null); this.pages.set(n, q);
    while (this.pages.size > this.a.pages) { const v = this.pages.keys().next().value; if (v === n) break; this.pages.get(v).then((b) => b?.close?.()); this.pages.delete(v); } return q;
  }
  /** la page décodée reste en mémoire ordinaire : seules les devantures voulues partent à la carte, deux par appel (un à deux mégaoctets), jamais les seize de la page d'un coup */
  maj(vite = false) {
    if (this.lot) return this.suite(vite ? 12 : 2); if (!this.file.length || this.occupe) return; this.file = this.file.filter((e) => !e.mort); if (!this.file.length) return; this.file.sort((a, b) => a.d - b.d); const e0 = this.file[0], L = []; // une page à la fois : toutes les cases qui la demandent, les plus proches d'abord
    this.file = this.file.filter((e) => { if (L.length < 12 && e.cle === e0.cle && e.zone === e0.zone && e.tex[0] === e0.tex[0]) { L.push(e); return false; } return true; }); this.occupe = 1;
    this.image(e0.cle, e0.zone, e0.tex[0]).then((b) => { if (b) { this.lot = { L, b, i: 0, faits: [], attend: false }; return; } for (const e of L) this.par.delete(e.id); this.occupe = 0; }).catch((e) => { console.warn('boutiques, photos :', e.message); this.occupe = 0; });
  }
  suite(n) {
    const Q = this.lot; if (Q.attend) return; const E = Q.L.slice(Q.i, Q.i + n).filter((e) => !e.mort); Q.i += n; Q.attend = true;
    Promise.all(E.map(({ tex: [, x, y, l, h] }) => createImageBitmap(Q.b, x, y, l, h, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))).then((C) => {
      const r = this.r, av = r.getRenderTarget(); E.forEach((e, i) => {
        const b = C[i], Z = this.z[e.zone], k = e.mort ? -1 : this.place(e.zone, e.d); if (k < 0) { this.par.delete(e.id); b.close?.(); return; } const W = b.width, H = b.height, t = new THREE.Texture(b); t.flipY = false; t.premultiplyAlpha = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true;
        this.u.c.value = t; this.u.z.value.set(.5 / W, .5 / H, (W - 1) / W, (H - 1) / H); this.u.g.value.set(M / Z.l, M / Z.h, 0, 0); this.rt.viewport.set((k % Z.nx) * Z.l, Z.y + Math.floor(k / Z.nx) * Z.h, Z.l, Z.h); this.rt.scissor.copy(this.rt.viewport); this.rt.scissorTest = true; r.setRenderTarget(this.rt); this.q.rend(r); t.dispose(); b.close?.(); Z.cases[k] = e; e.k = k; Q.faits.push(e); });
      r.setRenderTarget(av); if (Q.i < Q.L.length) { Q.attend = false; return; }
      if (Q.faits.length) { const gl = r.getContext(), w = r.properties.get(this.texture).__webglTexture; r.state.bindTexture(gl.TEXTURE_2D, w); gl.generateMipmap(gl.TEXTURE_2D); r.state.unbindTexture(); this.vues += Q.faits.length; for (const e of Q.faits) if (e.k >= 0 && !e.mort) e.pret(e.k + this.z[e.zone].n0); } this.lot = null; this.occupe = 0;
    }).catch((e) => { console.warn('boutiques, photos :', e.message); for (const q of Q.L) if (q.k < 0) this.par.delete(q.id); this.lot = null; this.occupe = 0; });
  }
  dispose() { this.rt.dispose(); this.q.dispose(); for (const p of this.pages.values()) p.then((b) => b?.close?.()); this.pages.clear(); this.par.clear(); }
}
