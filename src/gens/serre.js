// Images des personnes compressées par la carte graphique elle-même : l'image décodée devient des blocs de 4 x 4 pixels, réductions comprises, sans repasser par le processeur (moins d'une milliseconde par page).
//   couleurs : BC7 (mode 6, dégradés propres sur les visages), sinon BC3 ; reliefs : BC3, composantes rangées à part (alpha = x, vert = y, rouge = rugosité, à relire `.agr`)
//   quatre fois moins de mémoire qu'en clair. Téléphones et appareils sans ces formats : `ok` est faux, tout reste en clair.
import * as THREE from 'three';
const SOMMET = /* glsl */`in vec3 position; void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const LIT = /* glsl */`precision highp float; precision highp int; precision highp sampler2D; uniform sampler2D uImage; uniform int uNiveau; uniform int uGenre; out uvec4 sortie; vec4 T[16];
void lit() { ivec2 b = ivec2(gl_FragCoord.xy) * 4, m = textureSize(uImage, uNiveau) - 1; for (int i = 0; i < 16; i++) { vec4 c = texelFetch(uImage, min(b + ivec2(i & 3, i >> 2), m), uNiveau);
  if (uGenre == 1) c.rgb = mix(c.rgb * 12.92, 1.055 * pow(max(c.rgb, vec3(1e-6)), vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c.rgb)); // lue en linéaire (réductions justes), rangée en sRGB
  if (uGenre == 2) c = vec4(c.b, c.g, 0.0, c.r); T[i] = clamp(c, 0.0, 1.0); } }`;
const BC7 = LIT + /* glsl */`
const int P[16] = int[16](0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64);
void arrondit(vec4 v, out uvec4 q, out uint p, out vec4 r) { // sept bits par canal et un bit commun aux quatre
  vec4 x = v * 255.0, a = clamp(floor(x * 0.5 + 0.5), 0.0, 127.0), b = clamp(floor((x - 1.0) * 0.5 + 0.5), 0.0, 127.0), ea = a * 2.0 - x, eb = b * 2.0 + 1.0 - x; if (dot(ea, ea) <= dot(eb, eb)) { q = uvec4(a); p = 0u; r = a * 2.0 / 255.0; } else { q = uvec4(b); p = 1u; r = (b * 2.0 + 1.0) / 255.0; } }
void main() { lit(); vec4 mo = vec4(0.0), lo = vec4(1.0), hi = vec4(0.0); for (int i = 0; i < 16; i++) { mo += T[i]; lo = min(lo, T[i]); hi = max(hi, T[i]); } mo /= 16.0;
  mat4 C = mat4(0.0); for (int i = 0; i < 16; i++) { vec4 d = T[i] - mo; C += outerProduct(d, d); } vec4 ax = hi - lo + 1e-5; { float n = 0.0; vec4 a0 = ax; for (int i = 0; i < 16; i++) { float k = dot(T[i] - mo, a0); if (abs(k) > n) { n = abs(k); ax = T[i] - mo; } } ax += 1e-6; } for (int k = 0; k < 7; k++) { vec4 v = C * ax; float l = length(v); if (l < 1e-9) break; ax = v / l; } ax = normalize(ax + 1e-9);
  float a = 1e9, b = -1e9; for (int i = 0; i < 16; i++) { float t = dot(T[i] - mo, ax); a = min(a, t); b = max(b, t); } vec4 e0 = clamp(mo + ax * a, 0.0, 1.0), e1 = clamp(mo + ax * b, 0.0, 1.0);
  uvec4 q0, q1; uint p0, p1; vec4 r0, r1; int I[16]; for (int tour = 0; tour < 2; tour++) { arrondit(e0, q0, p0, r0); arrondit(e1, q1, p1, r1); vec4 d = r1 - r0; float n = dot(d, d), aa = 0.0, bb = 0.0, ab = 0.0; vec4 xa = vec4(0.0), xb = vec4(0.0);
    for (int i = 0; i < 16; i++) { float t = n > 1e-9 ? clamp(dot(T[i] - r0, d) / n, 0.0, 1.0) : 0.0; int j = int(t * 15.0 + 0.5); if (j > 0 && abs(t * 64.0 - float(P[j - 1])) < abs(t * 64.0 - float(P[j]))) j--; else if (j < 15 && abs(t * 64.0 - float(P[j + 1])) < abs(t * 64.0 - float(P[j]))) j++; I[i] = j; float w = float(P[j]) / 64.0, u = 1.0 - w; aa += u * u; bb += w * w; ab += u * w; xa += T[i] * u; xb += T[i] * w; }
    if (tour == 0) { float k = aa * bb - ab * ab; if (k > 1e-4) { e0 = clamp((xa * bb - xb * ab) / k, 0.0, 1.0); e1 = clamp((xb * aa - xa * ab) / k, 0.0, 1.0); } } }
  if (I[0] > 7) { uvec4 q = q0; q0 = q1; q1 = q; uint p = p0; p0 = p1; p1 = p; for (int i = 0; i < 16; i++) I[i] = 15 - I[i]; }
  uvec4 o; o.x = 0x40u | q0.r << 7 | q1.r << 14 | q0.g << 21 | (q1.g & 15u) << 28; o.y = q1.g >> 4 | q0.b << 3 | q1.b << 10 | q0.a << 17 | q1.a << 24 | p0 << 31; o.z = p1 | uint(I[0]) << 1; o.w = 0u; for (int i = 1; i < 8; i++) o.z |= uint(I[i]) << (i * 4); for (int i = 8; i < 16; i++) o.w |= uint(I[i]) << ((i - 8) * 4); sortie = o; }`;
const BC3 = LIT + /* glsl */`
uvec3 q565(vec3 c) { return uvec3(c * vec3(31.0, 63.0, 31.0) + 0.5); } vec3 d565(uvec3 q) { uvec3 v = uvec3(q.r << 3 | q.r >> 2, q.g << 2 | q.g >> 4, q.b << 3 | q.b >> 2); return vec3(v) / 255.0; }
void main() { lit(); vec3 mo = vec3(0.0); float a0 = 0.0, a1 = 1.0; for (int i = 0; i < 16; i++) { mo += T[i].rgb; a0 = max(a0, T[i].a); a1 = min(a1, T[i].a); } mo /= 16.0; mat3 C = mat3(0.0); vec3 ax = vec3(1e-4); float n = 0.0; for (int i = 0; i < 16; i++) { vec3 d = T[i].rgb - mo; C += outerProduct(d, d); if (dot(d, d) > n) { n = dot(d, d); ax = d; } }
  for (int k = 0; k < 6; k++) { vec3 v = C * ax; float l = length(v); if (l < 1e-9) break; ax = v / l; } ax = normalize(ax + 1e-9); float a = 1e9, b = -1e9; for (int i = 0; i < 16; i++) { float t = dot(T[i].rgb - mo, ax); a = min(a, t); b = max(b, t); } vec3 e0 = clamp(mo + ax * b, 0.0, 1.0), e1 = clamp(mo + ax * a, 0.0, 1.0); uint c0 = 0u, c1 = 0u, ix = 0u;
  for (int tour = 0; tour < 2; tour++) { uvec3 q0 = q565(e0), q1 = q565(e1); c0 = q0.r << 11 | q0.g << 5 | q0.b; c1 = q1.r << 11 | q1.g << 5 | q1.b; if (c0 < c1) { uint t = c0; c0 = c1; c1 = t; uvec3 u = q0; q0 = q1; q1 = u; } vec3 r0 = d565(q0), r1 = d565(q1); vec3 Q[4]; Q[0] = r0; Q[1] = r1; Q[2] = (r0 * 2.0 + r1) / 3.0; Q[3] = (r0 + r1 * 2.0) / 3.0; ix = 0u; float aa = 0.0, bb = 0.0, ab = 0.0; vec3 xa = vec3(0.0), xb = vec3(0.0);
    for (int i = 0; i < 16; i++) { float m = 1e9; int k = 0; for (int j = 0; j < 4; j++) { vec3 d = T[i].rgb - Q[j]; float e = dot(d, d); if (e < m) { m = e; k = j; } } ix |= uint(k) << (i * 2); float u = k == 0 ? 1.0 : k == 1 ? 0.0 : k == 2 ? 2.0 / 3.0 : 1.0 / 3.0, w = 1.0 - u; aa += u * u; bb += w * w; ab += u * w; xa += T[i].rgb * u; xb += T[i].rgb * w; }
    if (tour == 0) { float k = aa * bb - ab * ab; if (k > 1e-4) { e0 = clamp((xa * bb - xb * ab) / k, 0.0, 1.0); e1 = clamp((xb * aa - xa * ab) / k, 0.0, 1.0); } else break; } }
  uint A0 = uint(a0 * 255.0 + 0.5), A1 = uint(a1 * 255.0 + 0.5), lo = 0u, hi = 0u; if (A0 > A1) for (int i = 0; i < 16; i++) { int t = int((float(A0) - T[i].a * 255.0) / float(A0 - A1) * 7.0 + 0.5); t = clamp(t, 0, 7); uint k = t == 0 ? 0u : t == 7 ? 1u : uint(t + 1); if (i < 8) lo |= k << (i * 3); else hi |= k << ((i - 8) * 3); }
  sortie = uvec4(A0 | A1 << 8 | (lo & 0xffffu) << 16, lo >> 16 | hi << 8, c0 | c1 << 16, ix); }`;
const F = { bc7: [THREE.RGBA_BPTC_Format, 0x8E8D, 0x8E8C], bc3: [THREE.RGBA_S3TC_DXT5_Format, 0x8C4F, 0x83F3] };
export class Serre {
  constructor(renderer) {
    this.r = renderer; const gl = (this.gl = renderer?.getContext?.()), a = gl?.getExtension?.('WEBGL_compressed_texture_s3tc'), b = gl?.getExtension?.('WEBGL_compressed_texture_s3tc_srgb'), non = new URLSearchParams(globalThis.location?.search || '').has('clair'); this.ok = !!(a && b && gl.PIXEL_PACK_BUFFER && !non); if (!this.ok) return;
    this.couleur = gl.getExtension('EXT_texture_compression_bptc') ? 'bc7' : 'bc3';
  }
  /** tableau de n images carrées de côté t. genre : 'couleur' (sRGB) ou 'relief' */
  tableau(t, n, genre) {
    const f = genre === 'relief' ? 'bc3' : this.couleur, L = []; for (let s = t; s >= 8; s >>= 1) { L.push({ width: s, height: s, data: null }); if (s & 7) break; } const x = new THREE.CompressedArrayTexture(L, t, t, n, F[f][0], THREE.UnsignedByteType);
    x.colorSpace = genre === 'relief' ? THREE.NoColorSpace : THREE.SRGBColorSpace; x.minFilter = THREE.LinearMipmapLinearFilter; x.magFilter = THREE.LinearFilter; x.wrapS = THREE.RepeatWrapping; x.wrapT = THREE.ClampToEdgeWrapping; x.generateMipmaps = false; x.anisotropy = 4; x.source.dataReady = false; x.needsUpdate = true; x.userData = { f, genre, niveaux: L.length }; return x;
  }
  /** une image décodée (ImageBitmap au côté du tableau) -> une couche. clair : couleurs rangées telles quelles dans un tableau de reliefs (cheveux) */
  envoie(bmp, tex, couche, clair = false) {
    const { r, gl } = this, { f, genre, niveaux } = tex.userData, S = this.scene || this.prepare(), M = this.mats[f], srgb = genre !== 'relief', t = tex.image.width, s = new THREE.Texture(bmp); s.flipY = false; s.premultiplyAlpha = false; s.unpackAlignment = 4; s.generateMipmaps = true; s.minFilter = THREE.LinearMipmapNearestFilter; s.magFilter = THREE.NearestFilter; s.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; s.needsUpdate = true;
    if (!r.properties.get(tex).__webglTexture) r.initTexture(tex); const h = r.properties.get(tex).__webglTexture, avant = r.getRenderTarget(), auto = r.autoClear, om = r.shadowMap.autoUpdate; r.autoClear = false; r.shadowMap.autoUpdate = false; this.mesh.material = M; M.uniforms.uImage.value = s; M.uniforms.uGenre.value = srgb ? 1 : clair ? 0 : 2;
    try {
      for (let i = 0; i < niveaux; i++) {
        const c = t >> i, b = (c + 3) >> 2, o = b * b * 16; M.uniforms.uNiveau.value = i; M.uniformsNeedUpdate = true; this.rt.viewport.set(0, 0, b, b); this.rt.scissor.set(0, 0, b, b); r.setRenderTarget(this.rt); r.render(S, this.cam);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.tampon); gl.readPixels(0, 0, b, b, gl.RGBA_INTEGER, gl.UNSIGNED_INT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        const st = r.state; st.activeTexture(gl.TEXTURE0); st.bindTexture(gl.TEXTURE_2D_ARRAY, h); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, this.tampon); gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY, i, 0, 0, couche, c, c, 1, F[f][srgb ? 1 : 2], o, 0); gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
      }
    } finally { r.setRenderTarget(avant); r.autoClear = auto; r.shadowMap.autoUpdate = om; M.uniforms.uImage.value = null; s.dispose(); }
  }
  prepare() {
    const gl = this.gl, mat = (fs) => new THREE.RawShaderMaterial({ name: 'gens-serre', glslVersion: THREE.GLSL3, vertexShader: SOMMET, fragmentShader: fs, uniforms: { uImage: { value: null }, uNiveau: { value: 0 }, uGenre: { value: 0 } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false }); this.mats = { bc7: mat(BC7), bc3: mat(BC3) };
    this.rt = new THREE.WebGLRenderTarget(256, 256, { format: THREE.RGBAIntegerFormat, type: THREE.UnsignedIntType, internalFormat: 'RGBA32UI', depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.mesh = new THREE.Mesh(g, this.mats.bc3); this.mesh.frustumCulled = false; this.cam = new THREE.Camera(); this.tampon = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.tampon); gl.bufferData(gl.PIXEL_PACK_BUFFER, 256 * 256 * 16, gl.STREAM_COPY); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); this.scene = new THREE.Scene(); this.scene.add(this.mesh); return this.scene;
  }
  dispose() { if (!this.scene) return; this.rt.dispose(); this.mats.bc7.dispose(); this.mats.bc3.dispose(); this.mesh.geometry.dispose(); this.gl.deleteBuffer(this.tampon); this.scene = null; }
}
