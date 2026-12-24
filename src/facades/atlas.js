// Réserve d'images de façades : un seul tableau de textures pour toute la ville (couches fixes = lointain, couches tournantes = proche), compressé en BC1 (ordinateurs) ou en ETC (téléphones).
import * as THREE from 'three';
import { genre, FORMAT_SRGB } from '../coeur/etc.js';
export class Atlas {
  constructor(renderer, N, couches, niveaux = 7) {
    const gl = renderer.getContext(); this.r = renderer; this.gl = gl; this.N = N; this.n = couches; this.niveaux = niveaux;
    // ?etc dans l'adresse : comme sur un téléphone, pour les essais
    const veutEtc = new URLSearchParams(globalThis.location?.search || '').has('etc') && gl.getExtension('WEBGL_compressed_texture_etc'), fmt = (this.fmt = veutEtc ? 'etc' : genre(gl) || 'brut'), etc = fmt === 'etc';
    const mips = Array.from({ length: niveaux }, (_, i) => ({ width: N >> i, height: N >> i, data: null }));
    let t; if (this.fmt !== 'brut') { t = new THREE.CompressedArrayTexture(mips, N, N, couches, etc ? THREE.RGB_ETC2_Format : THREE.RGB_S3TC_DXT1_Format, THREE.UnsignedByteType); this.f = etc ? FORMAT_SRGB : gl.getExtension('WEBGL_compressed_texture_s3tc_srgb').COMPRESSED_SRGB_S3TC_DXT1_EXT; }
    else { t = new THREE.DataArrayTexture(null, N, N, couches); t.mipmaps = mips; t.format = THREE.RGBAFormat; }
    t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.generateMipmaps = false; t.source.dataReady = false; t.needsUpdate = true; this.tex = t;
    renderer.initTexture(t);
  }
  /** une page (réductions) pour une place { c: couche, q: coin 0 à 3, ou -1 = la couche entière }, découpée en petits envois de moins de 300 Ko : une page entière d'un coup fige l'image 50 à 100 ms (mesuré sur un Mac). Rend la liste des envois à faire, un par image */
  tranches({ c: k, q = -1 }, L) {
    const o = [], petits = [], N = q < 0 ? this.N : this.N / 2; L.forEach((d, i) => { const s = N >> i, X = q < 0 ? 0 : (q & 1) * s, Y = q < 0 ? 0 : (q >> 1) * s, n = Math.round(d.byteLength / 262144); if (n < 1) { petits.push([k, i, X, Y, 0, s, s, d]); return; } const h = Math.max(4, Math.ceil(s / n / 4) * 4); for (let y = 0; y < s; y += h) { const b = [k, i, X, Y, y, s, Math.min(h, s - y), d]; o.push(() => this.bande(...b)); } });
    if (petits.length) o.push(() => { for (const b of petits) this.bande(...b); }); return o;
  }
  /** lignes y à y + H (largeur s) du niveau i de la couche k, à partir du coin X, Y */
  bande(k, i, X, Y, y, s, H, d) {
    const { gl } = this, h = this.r.properties.get(this.tex).__webglTexture, st = this.r.state, brut = this.fmt === 'brut', t = brut ? s * 4 : s / 2, u = brut ? y : y / 4 * 4, D = d.subarray(u * t, (u + H) * t); st.activeTexture(gl.TEXTURE0); st.bindTexture(gl.TEXTURE_2D_ARRAY, h);      // 4 bits par pixel : une ligne fait s / 2 octets
    st.pixelStorei?.(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
    if (!brut) gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, i, X, Y + y, k, s, H, 1, this.f, D); else { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, i, X, Y + y, k, s, H, 1, gl.RGBA, gl.UNSIGNED_BYTE, D); }
  }
  /** la page d'un coup (essais) */
  envoie(p, L) { for (const f of this.tranches(p, L)) f(); }
  /** mémoire vidéo réservée, en octets */
  get octets() { let s = 0; for (let i = 0; i < this.niveaux; i++) s += (this.N >> i) ** 2; return s * this.n * (this.fmt === 'brut' ? 4 : .5); }
  dispose() { this.tex.dispose(); }
}
/** Les couches du lointain : une page occupe une couche entière de près, un coin de couche (deux fois moins fine, quatre fois moins de mémoire) au loin. */
export class Places {
  constructor(n) { this.entieres = Array.from({ length: n }, (_, i) => n - 1 - i); this.coins = []; }
  prend(entiere) {
    if (entiere) return this.entieres.length ? { c: this.entieres.pop(), q: -1 } : null;
    if (!this.coins.length) { if (!this.entieres.length) return null; const c = this.entieres.pop(); for (const q of [3, 2, 1, 0]) this.coins.push({ c, q }); } return this.coins.pop();
  }
  rend(p) { if (p.q < 0) { this.entieres.push(p.c); return; } this.coins.push(p); if (this.coins.filter((o) => o.c === p.c).length === 4) { this.coins = this.coins.filter((o) => o.c !== p.c); this.entieres.push(p.c); } }
  /** combien de pages peuvent encore entrer */
  reste(entiere) { return entiere ? this.entieres.length : this.entieres.length * 4 + this.coins.length; }
}
