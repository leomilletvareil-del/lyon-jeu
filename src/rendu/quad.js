// Passe plein écran.
import * as THREE from 'three';
const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
export class Quad {
  constructor(frag, uniforms = {}, vert = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4( position.xy, 0., 1. ); }', options = {}) {
    this.m = new THREE.ShaderMaterial({ uniforms, vertexShader: vert, fragmentShader: frag, depthTest: false, depthWrite: false, toneMapped: false, ...options });
    this.o = new THREE.Mesh(geo, this.m); this.o.frustumCulled = false; this.o.matrixAutoUpdate = false; this.u = uniforms; Quad.tous.add(this);
  }
  rend(renderer) { const a = renderer.autoClear; renderer.autoClear = false; renderer.render(this.o, cam); renderer.autoClear = a; }
  dispose() { this.m.dispose(); Quad.tous.delete(this); }
}
/** toutes les passes, pour les fabriquer avant la partie */
Quad.tous = new Set(); Quad.cam = cam;
