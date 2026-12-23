// Effets partagés par tous les véhicules : ombre de contact sous la caisse, halos des feux, taches de lumière au sol. Un seul appel d'affichage chacun.
import * as THREE from 'three';
const QUAD = () => new THREE.PlaneGeometry(1, 1);
class Nappe { // instances d'un même quadrilatère, réécrites à chaque image
  constructor(scene, matiere, attrs, cap, ordre) { this.scene = scene; this.matiere = matiere; this.def = attrs; this.ordre = ordre; this.n = 0; this.fait(cap); }
  fait(cap) { if (this.mesh) { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); } this.cap = cap; const g = new THREE.InstancedBufferGeometry(), q = QUAD(); g.index = q.index; g.setAttribute('position', q.attributes.position); this.a = {}; for (const [k, t] of Object.entries(this.def)) { const b = new THREE.InstancedBufferAttribute(new Float32Array(cap * t), t).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); this.a[k] = b; } this.mesh = new THREE.Mesh(g, this.matiere); this.mesh.frustumCulled = false; this.mesh.renderOrder = this.ordre; this.mesh.name = 'vehicules_effet'; this.scene.add(this.mesh); }
  debut() { this.n = 0; }
  fin() { const m = this.mesh; m.geometry.instanceCount = this.n; m.visible = this.n > 0; if (this.n) for (const b of Object.values(this.a)) { b.clearUpdateRanges(); b.addUpdateRange(0, this.n * b.itemSize); b.needsUpdate = true; } }
  dispose() { this.scene.remove(this.mesh); this.mesh.geometry.dispose(); }
}
const BASE = { transparent: true, depthWrite: false, toneMapped: true };
export class Effets {
  constructor(scene, { legere = false } = {}) {
    this.kHalo = legere ? 2 : 1; // au niveau léger, pas d'éblouissement ajouté après coup : le halo fait tout
    const FORT = legere ? '1' : '0'; // … ni d'occlusion : l'ombre de contact est seule à poser la voiture sur le sol
    // ombre de contact : iA = centre + cap, iB = longueur, largeur, tangage, roulis. Elle déborde de 55 cm sous une voiture, de 20 cm et moitié moins sombre sous un deux-roues
    this.ombre = new Nappe(scene, new THREE.ShaderMaterial({ ...BASE, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, vertexShader: `attribute vec4 iA; attribute vec4 iB; varying vec2 vP; varying vec2 vT; varying float vD; void main() { vT = iB.xy; vec2 t = iB.xy + 2. * min(.55, iB.y * .45); vec3 p = vec3(-position.x * t.y, .028, position.y * t.x); vP = vec2(p.x, p.z); p.y += p.z * iB.z + p.x * iB.w; float c = cos(iA.w), s = sin(iA.w); vec3 w = iA.xyz + vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); vec4 m = viewMatrix * vec4(w, 1.); vD = -m.z; gl_Position = projectionMatrix * m; }`,
      fragmentShader: `varying vec2 vP; varying vec2 vT; varying float vD; void main() { float e = min(.55, vT.y * .45); vec2 h = vec2(vT.y, vT.x) * .5 - .545 * e; vec2 q = abs(vP) - h; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.); float a = smoothstep(1.127 * e, -.69 * e, d); a = (${FORT} == 1 ? smoothstep(1.35 * e, -.10 * e, d) : a * a) * mix(.45, .82, smoothstep(.7, 1.3, vT.y)) * smoothstep(140., 90., vD); gl_FragColor = vec4(0., 0., 0., a); }` }), { iA: 4, iB: 4 }, 128, 1);
    // halo de feu : iA = position + taille, iB = couleur + direction (angle), iC direction xz, force
    this.halo = new Nappe(scene, new THREE.ShaderMaterial({ ...BASE, premultipliedAlpha: true, blending: THREE.AdditiveBlending, vertexShader: `attribute vec4 iA; attribute vec3 iB; attribute vec3 iC; varying vec2 vP; varying vec3 vC; void main() { vP = position.xy * 2.; vec4 m = viewMatrix * vec4(iA.xyz, 1.); vec3 v = normalize(cameraPosition - iA.xyz); float f = max(0., dot(v, vec3(iC.x, 0., iC.y))); float d = -m.z; vC = iB * iC.z * (f * f * .9 + .02); float t = iA.w * (1. + .012 * d) * (.35 + .65 * f); m.xyz += normalize(-m.xyz) * .25; m.xy += position.xy * t; gl_Position = projectionMatrix * m; }`,
      fragmentShader: `varying vec2 vP; varying vec3 vC; void main() { float r = length(vP); if (r > 1.) discard; float a = pow(1. - r, 3.) * .55 + exp(-r * r * 60.) * .9; gl_FragColor = vec4(vC * a, 0.); #include <tonemapping_fragment>\n #include <colorspace_fragment>\n }`.replace('; #include', ';\n#include') }), { iA: 4, iB: 3, iC: 3 }, 128, 8);
    // tache des phares au sol : iA = position avant + cap, iB = tangage, roulis, force
    this.sol = new Nappe(scene, new THREE.ShaderMaterial({ ...BASE, premultipliedAlpha: true, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, vertexShader: `attribute vec4 iA; attribute vec4 iB; varying vec2 vP; varying float vF; void main() { vec3 p = vec3(-position.x * 13., .045, (position.y + .5) * 22. - .3); vP = vec2(p.x, p.z); vF = iB.z; p.y += p.z * iB.x + p.x * iB.y; float c = cos(iA.w), s = sin(iA.w); vec3 w = iA.xyz + vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: `varying vec2 vP; varying float vF; float l(vec2 p, float x) { p.x -= x; float w = .55 + p.y * .20; float a = exp(-pow(p.x / w, 2.)); return a * smoothstep(.2, 2.6, p.y) * smoothstep(21., 4., p.y) / (1. + p.y * .16); } void main() { float a = (l(vP, .62) + l(vP, -.62)) * vF; gl_FragColor = vec4(vec3(1., .93, .80) * a * .075, 0.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }), { iA: 4, iB: 4 }, 64, 2);
  }
  debut() { this.ombre.debut(); this.halo.debut(); this.sol.debut(); }
  poseOmbre(x, y, z, cap, L, l, tan, rou) { const o = this.ombre; if (o.n >= o.cap) o.fait(o.cap * 2), o.n = 0; const i = o.n++ * 4, A = o.a.iA.array, B = o.a.iB.array; A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = cap; B[i] = L; B[i + 1] = l; B[i + 2] = tan; B[i + 3] = rou; }
  poseHalo(x, y, z, t, r, v, b, dx, dz, f) { const o = this.halo; if (o.n >= o.cap) return; const n = o.n++, A = o.a.iA.array, B = o.a.iB.array, C = o.a.iC.array; A[n * 4] = x; A[n * 4 + 1] = y; A[n * 4 + 2] = z; A[n * 4 + 3] = t; B[n * 3] = r; B[n * 3 + 1] = v; B[n * 3 + 2] = b; C[n * 3] = dx; C[n * 3 + 1] = dz; C[n * 3 + 2] = f * this.kHalo; }
  poseSol(x, y, z, cap, tan, rou, f) { const o = this.sol; if (o.n >= o.cap) return; const i = o.n++ * 4, A = o.a.iA.array, B = o.a.iB.array; A[i] = x; A[i + 1] = y; A[i + 2] = z; A[i + 3] = cap; B[i] = tan; B[i + 1] = rou; B[i + 2] = f; }
  fin() { this.ombre.fin(); this.halo.fin(); this.sol.fin(); }
  dispose() { this.ombre.dispose(); this.halo.dispose(); this.sol.dispose(); }
}
