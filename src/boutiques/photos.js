// Bandeaux d'enseigne photographiés (relevé DEVANTURES, champ dv.tex) : un atlas de 128 cases de 512 x 64, remplies à la demande, les plus loin cèdent leur place.
import * as THREE from 'three';
import { Quad } from '../rendu/quad.js';
export const CASES = { l: 512, h: 64, nx: 4, ny: 32 };
export class Photos {
  /** page(cle, n) -> Promise<ImageBitmap | null> */
  constructor(renderer, page, aniso = 4) {
    this.r = renderer; this.page = page; this.rt = new THREE.WebGLRenderTarget(CASES.l * CASES.nx, CASES.h * CASES.ny, { depthBuffer: false, type: THREE.UnsignedByteType, format: THREE.RGBAFormat, colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); this.texture = this.rt.texture; this.texture.anisotropy = aniso; this.texture.mipmapsAutoUpdate = false; this.n = CASES.nx * CASES.ny; this.cases = Array(this.n).fill(null); this.par = new Map(); this.pages = new Map(); this.file = []; this.occupe = 0;
    this.u = { c: { value: null }, z: { value: new THREE.Vector4() } }; this.q = new Quad('uniform sampler2D c; uniform vec4 z; varying vec2 vUv; void main(){ gl_FragColor = vec4( texture2D( c, z.xy + vec2( vUv.x, 1. - vUv.y ) * z.zw ).rgb, 1. ); }', this.u);
  }
  /** demande un bandeau : { cle: secteur, tex: [page, x, y, l, h] } ; pret(numéro de case) quand il est là ; perdu() quand sa case est reprise */
  demande(id, cle, tex, d, pret, perdu) { const e = this.par.get(id); if (e) { e.d = d; if (e.k >= 0) pret(e.k); return e; } const n = { id, cle, tex, d, pret, perdu, k: -1, mort: false }; this.par.set(id, n); this.file.push(n); return n; }
  rend(id) { const e = this.par.get(id); if (!e) return; e.mort = true; this.par.delete(id); if (e.k >= 0) this.cases[e.k] = null; }
  /** une case libre, ou celle du bandeau le plus lointain s'il est plus loin que d */
  place(d) { let k = this.cases.indexOf(null); if (k >= 0) return k; let m = d + 6; k = -1; this.cases.forEach((c, i) => { if (c.d > m) { m = c.d; k = i; } }); if (k >= 0) { const c = this.cases[k]; c.k = -1; c.perdu?.(); this.par.delete(c.id); this.cases[k] = null; } return k; }
  async image(cle, p) { const n = cle + '/' + p; let q = this.pages.get(n); if (!q) { q = this.page(cle, p).then((b) => { if (!b) return null; const t = new THREE.Texture(b); t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }).catch(() => null); this.pages.set(n, q); if (this.pages.size > 6) { const v = this.pages.keys().next().value; this.pages.get(v).then((t) => { t?.dispose(); t?.image?.close?.(); }); this.pages.delete(v); } } return q; }
  maj() {
    if (!this.file.length || this.occupe) return; this.file.sort((a, b) => a.d - b.d); const L = this.file.splice(0, 8).filter((e) => !e.mort); if (!L.length) return; this.occupe = 1;
    Promise.all(L.map((e) => this.image(e.cle, e.tex[0]))).then((T) => {
      const r = this.r, av = r.getRenderTarget(); let n = 0; L.forEach((e, i) => { const t = T[i]; if (!t || e.mort) return; const k = this.place(e.d); if (k < 0) { this.par.delete(e.id); return; } const [, x, y, l, h] = e.tex, W = t.image.width, H = t.image.height; this.u.c.value = t; this.u.z.value.set((x + .5) / W, (y + .5) / H, (l - 1) / W, (h - 1) / H); this.rt.viewport.set((k % CASES.nx) * CASES.l, Math.floor(k / CASES.nx) * CASES.h, CASES.l, CASES.h); this.rt.scissor.copy(this.rt.viewport); this.rt.scissorTest = true; r.setRenderTarget(this.rt); this.q.rend(r); this.cases[k] = e; e.k = k; n++; }); r.setRenderTarget(av);
      if (n) { const gl = r.getContext(), w = r.properties.get(this.texture).__webglTexture; r.state.bindTexture(gl.TEXTURE_2D, w); gl.generateMipmap(gl.TEXTURE_2D); r.state.unbindTexture(); for (const e of L) if (e.k >= 0 && !e.mort) e.pret(e.k); }
    }).finally(() => { this.occupe = 0; });
  }
  dispose() { this.rt.dispose(); this.q.dispose(); for (const p of this.pages.values()) p.then((t) => t?.dispose()); this.pages.clear(); this.par.clear(); }
}
