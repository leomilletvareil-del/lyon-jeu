// Éclairage de la nuit : des centaines de lampes, triées dans une grille au sol autour de la caméra et lues par les shaders dans une seule petite texture.
import * as THREE from 'three';
import { COMMUN } from './glsl.js';
import { LUM } from './effets/eclairs.js'; // intensité 1 = un lampadaire de rue courant
const G = 44, LARG = 256, MAX = 640, PAR = 8, DEB = Math.ceil(G * G * 2 / LARG) * LARG; // 44 x 44 cases, 8 lampes par case
const tmp = new THREE.Color();
export function creerLampes(R, U, niveau) {
  const CASE = niveau === 'legere' ? 9 : 12, haut = Math.ceil((DEB + MAX * 3) / LARG), d = new Float32Array(LARG * haut * 4), t = new THREE.DataTexture(d, LARG, haut, THREE.RGBAFormat, THREE.FloatType);
  t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; U.lyLampesT.value = t; U.lyGrille.value.set(0, 0, 1 / CASE, 0);
  // halos : un rectangle face caméra par lampe, tous dessinés d'un coup (les lampadaires lointains restent des points de lumière)
  const NH = { haute: 1600, moyenne: 900, legere: 400 }[niveau], hg = new THREE.InstancedBufferGeometry(); hg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); hg.setIndex([0, 1, 2, 0, 2, 3]);
  const hp = new THREE.InstancedBufferAttribute(new Float32Array(NH * 4), 4), hc = new THREE.InstancedBufferAttribute(new Float32Array(NH * 3), 3), hd = new THREE.InstancedBufferAttribute(new Float32Array(NH * 4), 4); for (const a of [hp, hc, hd]) a.setUsage(THREE.DynamicDrawUsage); hg.setAttribute('lieu', hp); hg.setAttribute('teinte', hc); hg.setAttribute('sens', hd); hg.instanceCount = 0;
  const relais = { value: 0 }; // 1 : au-delà de 400 m, les points de lueurs.js remplacent les halos
  const halo = new THREE.Mesh(hg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, haut: { value: 720 }, relais }, toneMapped: false,
    vertexShader: `attribute vec4 lieu, sens; attribute vec3 teinte; varying vec2 vQ; varying vec3 vT; varying float vP; varying highp vec3 vLyM; uniform vec4 lyTemps; uniform float haut, relais;
    void main() { vec3 v = cameraPosition - lieu.xyz; float d = length( v ); v /= d; float pf = projectionMatrix[ 1 ][ 1 ] * haut * .5 / d, r = lieu.w, mini = 2.2 / pf; float rr = max( r, mini ); vec4 p = viewMatrix * vec4( lieu.xyz + v * min( .35, d * .3 ), 1. ); p.xy += position.xy * rr; gl_Position = projectionMatrix * p; vP = r / rr; vQ = position.xy; vLyM = lieu.xyz;
      float o = sens.w < -1.5 ? 1. : mix( .10, 1., smoothstep( sens.w - .35, 1., dot( v, sens.xyz ) ) ); vT = teinte * o * lyTemps.y * min( 1., ( r * r ) / ( rr * rr ) * 2.5 ) * smoothstep( .8, 3., d ) * ( 1. - relais * smoothstep( 330., 470., d ) ); }`,
    fragmentShader: COMMUN + `varying vec2 vQ; varying vec3 vT; varying float vP; void main() { float r = length( vQ ); if ( r > 1. ) discard; float a = mix( exp( - r * r * 3.5 ) * ( 1. - r ) * 1.1, pow( 1. - r, 3. ) * .16 + exp( - r * r * 60. ) * 1.6, smoothstep( .45, 1., vP ) ); gl_FragColor = vec4( vT * a * ( 1. - lyAir( cameraPosition, vLyM ).a * .8 ), 1. ); ${niveau === 'legere' ? '\n#include <colorspace_fragment>\n' : ''} }` }));
  halo.frustumCulled = false; halo.layers.set(1); halo.renderOrder = 9600; halo.visible = false; halo.name = 'halos'; R.scene.add(halo); let vh = -1;
  const poseHalos = (camera) => { const p = camera.position; let l = [...toutes].filter((x) => x.actif && x.halo > 0 && x.intensite > 0); if (l.length > NH) { for (const x of l) x._d = (x.x - p.x) ** 2 + (x.z - p.z) ** 2; l.sort((a, b) => a._d - b._d); l.length = NH; }
    l.forEach((x, i) => { hp.setXYZW(i, x.x, x.y, x.z, .75 * Math.sqrt(x.halo)); const f = 5 * Math.min(x.intensite, 3) * Math.sqrt(x.halo); hc.setXYZ(i, x.r * f, x.g * f, x.b * f); hd.setXYZW(i, x.dx, x.dy, x.dz, x.cosE); }); hg.instanceCount = l.length; hp.needsUpdate = hc.needsUpdate = hd.needsUpdate = true; };
  const toutes = new Set(), poids = new Float32Array(G * G * PAR), nb = new Uint8Array(G * G); let sale = true, cx = 1e9, cz = 1e9, nuitVue = 0, deJour = 0;
  const norme = (l) => {
    const c = l.couleur ?? 0xffc98a; if (Array.isArray(c)) tmp.fromArray(c); else tmp.set(c);
    const o = { x: l.x, y: l.y, z: l.z, r: tmp.r, g: tmp.g, b: tmp.b, portee: (l.portee ?? 22) * ((l.portee ?? 22) > 12 && niveau !== 'legere' ? 1.25 : 1), intensite: l.intensite ?? 1, actif: l.actif ?? true, halo: l.halo ?? 1, cone: l.cone ?? 0, dx: 0, dy: -1, dz: 0, cosE: -2, cosI: -1, jour: l.jour ?? 0 };
    if (l.dir) { [o.dx, o.dy, o.dz] = l.dir; const n = Math.hypot(o.dx, o.dy, o.dz) || 1; o.dx /= n; o.dy /= n; o.dz /= n; const a = l.angle ?? .5; o.cosE = Math.cos(a); o.cosI = Math.cos(a * (1 - (l.douceur ?? .5))); }
    return o;
  };
  const L = {
    toutes, version: 0, relais,
    /** éclairement moyen (luminance) que donnent les lampes en un point : sert à l'oeil du niveau léger, qui ne relit pas l'image */
    eclairement(x, y, z) { /* y : hauteur du sol */ let e = 0; for (const l of toutes) { if (!l.actif || l.intensite <= 0) continue; const k = l.jour + (1 - l.jour) * nuitVue; if (k <= .003) continue; const dx = l.x - x, dz = l.z - z, p2 = l.portee * l.portee; if (dx > l.portee || dx < -l.portee || dz > l.portee || dz < -l.portee) continue; const d2 = dx * dx + dz * dz + (l.y - y) ** 2, q = d2 / p2; if (q >= 1) continue; const f = (1 - q * q) * Math.sqrt(.24 + .6 * Math.max(l.y - y, 0) / Math.sqrt(d2 + .01)); e += (.2126 * l.r + .7152 * l.g + .0722 * l.b) * l.intensite * k * f * f / (d2 + Math.min(14, .03 * p2)); } return e * LUM * 1.6; },
    /** [{x,y,z,couleur,portee,intensite, dir?,angle?,douceur?, halo?,cone?, jour?}] -> poignée { lampes, retire(), change() }. Les objets de `lampes` peuvent être modifiés puis change() appelé. */
    ajoute(liste) { const l = liste.map(norme); for (const x of l) { toutes.add(x); if (x.jour > 0) deJour++; } sale = true; L.version++; return { lampes: l, change() { sale = true; L.version++; }, retire() { for (const x of l) if (toutes.delete(x) && x.jour > 0) deJour--; sale = true; L.version++; } }; },
    maj(camera, nuit) { // une lampe `jour: 1` (vitrine profonde, parking, intérieur) éclaire en permanence ; les autres suivent la nuit
      halo.visible = nuit > .02 && toutes.size > 0; if (nuit < .02 && !deJour) { U.lyGrille.value.w = 0; nuitVue = 0; return; } if (Math.abs(nuit - nuitVue) > .015 || (nuit === 1) !== (nuitVue === 1)) { nuitVue = nuit; sale = true; } const p = camera.position; halo.material.uniforms.haut.value = R.renderer.domElement.height;
      if (halo.visible && (vh !== L.version || (toutes.size > NH && sale))) { vh = L.version; poseHalos(camera); }
      if (!sale && Math.abs(p.x - cx) < CASE * .5 && Math.abs(p.z - cz) < CASE * .5) return;
      sale = false; cx = p.x; cz = p.z; const x0 = Math.floor(cx / CASE - G / 2) * CASE, z0 = Math.floor(cz / CASE - G / 2) * CASE, cote = G * CASE;
      d.fill(-1, 0, DEB * 4); nb.fill(0); const cand = [];
      for (const l of toutes) { if (!l.actif || l.intensite <= 0) continue; l._k = l.jour + (1 - l.jour) * nuitVue; if (l._k <= .003) continue; const q = l.portee; if (l.x + q < x0 || l.z + q < z0 || l.x - q > x0 + cote || l.z - q > z0 + cote) continue; cand.push(l); l._d = (l.x - cx) ** 2 + (l.z - cz) ** 2; }
      if (cand.length > MAX) { cand.sort((a, b) => a._d - b._d); cand.length = MAX; }
      cand.forEach((l, i) => {
        const k = (DEB + i * 3) * 4, f = l.intensite * LUM * 1.6 * l._k, s = l.cosI > l.cosE ? 1 / Math.max(l.cosI - l.cosE, 1e-3) : 1;
        d[k] = l.x; d[k + 1] = l.y; d[k + 2] = l.z; d[k + 3] = 1 / (l.portee * l.portee); d[k + 4] = l.r * f; d[k + 5] = l.g * f; d[k + 6] = l.b * f; d[k + 7] = s; d[k + 8] = l.dx; d[k + 9] = l.dy; d[k + 10] = l.dz; d[k + 11] = l.cosE;
        const q = l.portee, i0 = Math.max(0, Math.floor((l.x - q - x0) / CASE)), i1 = Math.min(G - 1, Math.floor((l.x + q - x0) / CASE)), j0 = Math.max(0, Math.floor((l.z - q - z0) / CASE)), j1 = Math.min(G - 1, Math.floor((l.z + q - z0) / CASE));
        for (let j = j0; j <= j1; j++) for (let c = i0; c <= i1; c++) {
          const ex = Math.max(Math.abs(x0 + (c + .5) * CASE - l.x) - CASE / 2, 0), ez = Math.max(Math.abs(z0 + (j + .5) * CASE - l.z) - CASE / 2, 0), e2 = ex * ex + ez * ez; if (e2 >= q * q) continue;
          const kc = j * G + c, w = l.intensite * (1 - e2 / (q * q)) / (e2 + 9); let n = nb[kc], pl = n;
          if (n < PAR) nb[kc]++; else { pl = 0; for (let a = 1; a < PAR; a++) if (poids[kc * PAR + a] < poids[kc * PAR + pl]) pl = a; if (poids[kc * PAR + pl] >= w) continue; }
          poids[kc * PAR + pl] = w; d[kc * 8 + pl] = DEB + i * 3;
        }
      });
      // la plus forte d'abord : les niveaux moyen et léger n'en lisent que six ou quatre par case (sinon, des carrés de lumière se dessinent au sol)
      for (let c = 0; c < G * G; c++) for (let n = nb[c], i = 1; i < n; i++) { const w = poids[c * PAR + i], v = d[c * 8 + i]; let j = i - 1; for (; j >= 0 && poids[c * PAR + j] < w; j--) { poids[c * PAR + j + 1] = poids[c * PAR + j]; d[c * 8 + j + 1] = d[c * 8 + j]; } poids[c * PAR + j + 1] = w; d[c * 8 + j + 1] = v; }
      L.vues = cand.length; U.lyGrille.value.set(x0, z0, 1 / CASE, cand.length ? G : 0); t.needsUpdate = true;
    },
  };
  return L;
}
