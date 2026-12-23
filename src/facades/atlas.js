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
  /** envoie une page (réductions) dans une couche */
  envoie(k, L) {
    const { gl } = this, h = this.r.properties.get(this.tex).__webglTexture, st = this.r.state; st.activeTexture(gl.TEXTURE0); st.bindTexture(gl.TEXTURE_2D_ARRAY, h);
    st.pixelStorei?.(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
    L.forEach((d, i) => { const s = this.N >> i; if (this.fmt !== 'brut') gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, i, 0, 0, k, s, s, 1, this.f, d); else { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, i, 0, 0, k, s, s, 1, gl.RGBA, gl.UNSIGNED_BYTE, d); } });
  }
  /** mémoire vidéo réservée, en octets */
  get octets() { let s = 0; for (let i = 0; i < this.niveaux; i++) s += (this.N >> i) ** 2; return s * this.n * (this.fmt === 'brut' ? 4 : .5); }
  dispose() { this.tex.dispose(); }
}
