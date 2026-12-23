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
/** texture seule à partir des réductions rendues par l'ouvrier */
export function textureSeule(im, bc, aniso) {
  const mips = im.L.map((data, i) => ({ data, width: im.cote >> i, height: im.cote >> i })); let t;
  if (bc) t = new THREE.CompressedTexture(mips, im.cote, im.cote, bc === 'etc' ? THREE.RGB_ETC2_Format : THREE.RGB_S3TC_DXT1_Format, THREE.UnsignedByteType);
  else { t = new THREE.DataTexture(mips[0].data, im.cote, im.cote, THREE.RGBAFormat); t.mipmaps = mips; }
  t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.anisotropy = aniso; t.needsUpdate = true; return t;
}
