// Réserve d'images de façades : un seul tableau de textures pour toute la ville (couches fixes = lointain, couches tournantes = proche), compressé en BC1.
import * as THREE from 'three';
export class Atlas {
  constructor(renderer, N, couches, niveaux = 7) {
    const gl = renderer.getContext(); this.r = renderer; this.gl = gl; this.N = N; this.n = couches; this.niveaux = niveaux;
    const e = gl.getExtension('WEBGL_compressed_texture_s3tc'), es = gl.getExtension('WEBGL_compressed_texture_s3tc_srgb'); this.s3tc = !!(e && es);
    const mips = Array.from({ length: niveaux }, (_, i) => ({ width: N >> i, height: N >> i, data: null }));
    let t; if (this.s3tc) { t = new THREE.CompressedArrayTexture(mips, N, N, couches, THREE.RGB_S3TC_DXT1_Format, THREE.UnsignedByteType); this.f = es.COMPRESSED_SRGB_S3TC_DXT1_EXT; }
    else { t = new THREE.DataArrayTexture(null, N, N, couches); t.mipmaps = mips; t.format = THREE.RGBAFormat; }
    t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.generateMipmaps = false; t.source.dataReady = false; t.needsUpdate = true; this.tex = t;
    renderer.initTexture(t);
  }
  /** envoie une page (réductions) dans une couche */
  envoie(k, L) {
    const { gl } = this, h = this.r.properties.get(this.tex).__webglTexture, st = this.r.state; st.activeTexture(gl.TEXTURE0); st.bindTexture(gl.TEXTURE_2D_ARRAY, h);
    st.pixelStorei?.(gl.UNPACK_ALIGNMENT, 4); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
    L.forEach((d, i) => { const s = this.N >> i; if (this.s3tc) gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, i, 0, 0, k, s, s, 1, this.f, d); else { gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, i, 0, 0, k, s, s, 1, gl.RGBA, gl.UNSIGNED_BYTE, d); } });
  }
  dispose() { this.tex.dispose(); }
}
