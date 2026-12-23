// Traits lumineux des balles et rayon du laser : quelques rubans face caméra, un seul appel. La balle est un point qui file ; le trait court derrière elle.
import * as THREE from 'three';
const MAX = 96;
export class Traits {
  constructor(R) {
    this.R = R; this.n = 0; const g = (this.g = new THREE.InstancedBufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }; this.a = at('iA', 4); this.b = at('iB', 4); this.c = at('iC', 4); g.instanceCount = 0; this.l = []; this.libres = [];
    const m = (this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: {},
      vertexShader: `attribute vec4 iA, iB, iC; varying vec2 vQ; varying vec3 vC; void main() { vec3 p = mix( iA.xyz, iB.xyz, position.y ), d = normalize( iB.xyz - iA.xyz ), v = normalize( cameraPosition - p ), c = normalize( cross( d, v ) ); float L = length( cameraPosition - p ); p += c * position.x * max( iA.w, L * .0011 ); vQ = position.xy; vC = iC.rgb * min( 1., iA.w / ( L * .0011 ) + .25 ); gl_Position = projectionMatrix * viewMatrix * vec4( p, 1. ); }`,
      fragmentShader: `varying vec2 vQ; varying vec3 vC; void main() { float a = ( 1. - vQ.x * vQ.x ); a *= a; gl_FragColor = vec4( vC * a * smoothstep( 0., .35, vQ.y ) * smoothstep( 1., .97, vQ.y ), 1. ); }` }));
    this.o = new THREE.Mesh(g, m); this.o.frustumCulled = false; this.o.layers.set(1); this.o.renderOrder = 9400; this.o.name = 'traits'; this.o.visible = false; R.scene.add(this.o);
  }
  /** de la bouche au point touché */
  ajoute(x0, y0, z0, x1, y1, z1, a) { const L = Math.hypot(x1 - x0, y1 - y0, z1 - z0); if (L < 4 || this.l.length > MAX - 4) return; const o = this.libres.pop() || {}; o.x = x0; o.y = y0; o.z = z0; o.dx = (x1 - x0) / L; o.dy = (y1 - y0) / L; o.dz = (z1 - z0) / L; o.L = L; o.s = 1.2 + Math.random() * 4; o.v = Math.min(260, (a?.vit || 500) * 0.42); o.q = a?.plombs ? 2.5 : 6; o.k = a?.sourd ? 0.25 : a?.plombs ? 0.5 : 1; this.l.push(o); }
  maj(dt) {
    let n = 0; const A = this.a.array, B = this.b.array, C = this.c.array, nuit = 0.6 + 0.4 * (this.R.ambiance.nuit || 0); for (let i = this.l.length - 1; i >= 0; i--) { const o = this.l[i]; o.s += o.v * dt; if (o.s - o.q > o.L) { this.l.splice(i, 1); this.libres.push(o); continue; } const e = Math.min(o.s, o.L), b = Math.max(0.8, o.s - o.q); if (e <= b) continue; A[n * 4] = o.x + o.dx * b; A[n * 4 + 1] = o.y + o.dy * b; A[n * 4 + 2] = o.z + o.dz * b; A[n * 4 + 3] = 0.008; B[n * 4] = o.x + o.dx * e; B[n * 4 + 1] = o.y + o.dy * e; B[n * 4 + 2] = o.z + o.dz * e; C[n * 4] = 5.5 * o.k * nuit; C[n * 4 + 1] = 3.4 * o.k * nuit; C[n * 4 + 2] = 1.5 * o.k * nuit; n++; }
    this.g.instanceCount = n; this.o.visible = n > 0; if (n) for (const a of [this.a, this.b, this.c]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }
  dispose() { this.o.removeFromParent(); this.g.dispose(); this.m.dispose(); }
}
