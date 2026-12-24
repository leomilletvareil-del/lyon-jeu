// Réserve d'images des vues moyenne et lointaine : un seul tableau de textures carrées de même côté, compressé en BC1 (ordinateurs) ou en ETC2 (iPhone, iPad, Android), en clair sinon.
import * as THREE from 'three';
import { genre, FORMAT_SRGB } from '../coeur/etc.js';
/** 's3tc' | 'etc' | null : compression lue par la carte graphique ; à passer telle quelle à l'ouvrier (options.bc) */
export function compression(renderer) { const gl = renderer?.getContext?.(); return gl ? genre(gl) : null; }
export class Reserve {
  constructor(renderer, cote, couches, niveaux = 6) {
    const gl = renderer.getContext(); Object.assign(this, { r: renderer, gl, cote, couches, niveaux, bc: compression(renderer), libres: Array.from({ length: couches }, (_, i) => couches - 1 - i) });
    const mips = Array.from({ length: niveaux }, (_, i) => ({ width: cote >> i, height: cote >> i, data: null })); let t;
    if (this.bc) { const etc = this.bc === 'etc'; t = new THREE.CompressedArrayTexture(mips, cote, cote, couches, etc ? THREE.RGB_ETC2_Format : THREE.RGB_S3TC_DXT1_Format, THREE.UnsignedByteType); this.f = etc ? FORMAT_SRGB : gl.getExtension('WEBGL_compressed_texture_s3tc_srgb').COMPRESSED_SRGB_S3TC_DXT1_EXT; }
    else { t = new THREE.DataArrayTexture(null, cote, cote, couches); t.mipmaps = mips; t.format = THREE.RGBAFormat; }
    t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.generateMipmaps = false; t.source.dataReady = false; t.needsUpdate = true; this.tex = t; renderer.initTexture(t);
  }
  prend() { return this.libres.length ? this.libres.pop() : -1; }
  rend(k) { if (k >= 0 && !this.libres.includes(k)) this.libres.push(k); }
  /** L : réductions successives (BC1, ETC ou RGBA) d'une image carrée de `cote` pixels */
  envoie(k, L) {
    const { gl, cote } = this, h = this.r.properties.get(this.tex).__webglTexture, st = this.r.state; if (!h) return; st.activeTexture(gl.TEXTURE0); st.bindTexture(gl.TEXTURE_2D_ARRAY, h); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
    for (let i = 0; i < Math.min(L.length, this.niveaux); i++) { const s = cote >> i; if (this.bc) gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, i, 0, 0, k, s, s, 1, this.f, L[i]); else gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, i, 0, 0, k, s, s, 1, gl.RGBA, gl.UNSIGNED_BYTE, L[i]); }
  }
  dispose() { this.tex.dispose(); }
}
/** texture seule envoyée par morceaux : les petits niveaux d'abord (l'image se voit tout de suite, un peu douce), puis les grands, bande par bande. La place est réservée d'un coup, la carte ne lit que ce qui est arrivé (net). */
export class TextureMorceaux {
  constructor(renderer, cote, depart, bc, aniso) {
    const gl = renderer.getContext(), T2 = gl.TEXTURE_2D; Object.assign(this, { r: renderer, gl, cote, depart, bc, niveaux: Math.log2(cote) - 1 });
    this.f = bc === 'etc' ? FORMAT_SRGB : bc ? gl.getExtension('WEBGL_compressed_texture_s3tc_srgb').COMPRESSED_SRGB_S3TC_DXT1_EXT : gl.SRGB8_ALPHA8; this.h = gl.createTexture(); this.lie(); gl.texStorage2D(T2, this.niveaux, this.f, cote, cote);
    gl.texParameteri(T2, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(T2, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(T2, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(T2, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(T2, gl.TEXTURE_MAX_LEVEL, this.niveaux - 1);
    const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameterf(T2, x.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(aniso, gl.getParameter(x.MAX_TEXTURE_MAX_ANISOTROPY_EXT))); this.net(depart);
    this.tex = new THREE.ExternalTexture(this.h); this.tex.colorSpace = THREE.SRGBColorSpace;
  }
  lie() { const { gl, r } = this, st = r.state; st.activeTexture(gl.TEXTURE0); st.bindTexture(gl.TEXTURE_2D, this.h); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null); }
  /** lignes y à y + h du niveau k */
  envoie(k, y, h, a) { const { gl } = this, w = this.cote >> k; if (!this.h) return; this.lie(); if (this.bc) gl.compressedTexSubImage2D(gl.TEXTURE_2D, k, 0, y, w, h, this.f, a); else gl.texSubImage2D(gl.TEXTURE_2D, k, 0, y, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); }
  /** le niveau k est complet : la carte peut s'en servir */
  net(k) { if (!this.h) return; this.lie(); this.gl.texParameterf(this.gl.TEXTURE_2D, this.gl.TEXTURE_MIN_LOD, k); this.depart = k; }
  /** grands niveaux encore à envoyer : [niveau, y, lignes, dernière bande du niveau ?], 256 Ko chacune une fois compressées */
  reste() { const L = []; for (let k = this.depart - 1; k >= 0; k--) { const c = this.cote >> k, h = Math.min(c, Math.max(32, 524288 / c)); for (let y = 0; y < c; y += h) L.push([k, y, h, y + h >= c]); } return L; }
  dispose() { if (!this.h) return; this.r.state.unbindTexture?.(); this.gl.deleteTexture(this.h); this.h = null; this.tex.dispose(); }
}
