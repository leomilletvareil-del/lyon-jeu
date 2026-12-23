// Vitrines et fenêtres : étoile au premier coup, puis effondrement en éclats. Chaque carreau cassé est un maillage animé par la carte graphique (aucun calcul par image).
import * as THREE from 'three';
const GRAV = 9.81, alea = Math.random;
/** découpe un rectangle L x H (centré) en éclats rayonnant autour de (cx, cy) : [[x, y]…] par éclat */
export function brise(L, H, cx, cy, hasard = alea) {
  const n = 13 + Math.floor(hasard() * 6), ang = []; for (let i = 0; i < n; i++) ang.push(((i + (hasard() - 0.5) * 0.75) / n) * Math.PI * 2); const rays = [0]; let r = 0.05 + hasard() * 0.03, mx = Math.hypot(Math.max(cx + L / 2, L / 2 - cx), Math.max(cy + H / 2, H / 2 - cy)); while (r < mx) { rays.push(r); r *= 1.75 + hasard() * 0.5; } rays.push(mx * 1.05);
  const jit = ang.map(() => rays.map((q, k) => (k === 0 || k === rays.length - 1 ? q : q * (0.84 + hasard() * 0.32)))), P = (i, k) => { const a = ang[i % n], q = jit[i % n][k]; return [cx + Math.cos(a) * q, cy + Math.sin(a) * q]; }, out = [];
  const coupe = (p, ax, s, lim) => { const o = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], da = s * a[ax] - lim, db = s * b[ax] - lim; if (da <= 0) o.push(a); if (da * db < 0) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return o; };
  for (let k = 0; k < rays.length - 1; k++) for (let i = 0; i < n; i++) { let p = k ? [P(i, k), P(i, k + 1), P(i + 1, k + 1), P(i + 1, k)] : [[cx, cy], P(i, 1), P(i + 1, 1)]; for (const [ax, s, lim] of [[0, 1, L / 2], [0, -1, L / 2], [1, 1, H / 2], [1, -1, H / 2]]) if (p.length) p = coupe(p, ax, s, lim); if (p.length < 3) continue; let a = 0; for (let j = 0; j < p.length; j++) { const u = p[j], v = p[(j + 1) % p.length]; a += u[0] * v[1] - v[0] * u[1]; } if (Math.abs(a) < 1e-4) continue; const m = Math.floor(p.length / 2); if (Math.abs(a) > 0.35 && p.length > 3) { out.push([p[0], ...p.slice(1, m + 1)].length > 2 ? [p[0], ...p.slice(1, m + 1)] : p); if (m < p.length - 1) out.push([p[0], ...p.slice(m)]); } else out.push(p); }
  return out;
}
export class Vitres {
  constructor({ ctx, W, bus = null, R = null, M = null, max = 10 }) { this.M = M; this.ctx = ctx; this.W = W; this.bus = bus; this.R = R; this.max = max; this.l = []; this.etats = new Map(); this.t = 0; if (ctx?.mat) this.mat = this.fabrique(); this.o = { x: 0, y: 0, z: 0 }; this.d = { x: 0, y: 0, z: 0 }; this.out = {}; this.fin = bus?.on?.('vitre', (e) => { if (e.facades) this.eclate({ ...e, y: e.y ?? e.yc }, e.x, e.y ?? e.yc, e.z, 4); }); }
  fabrique() {
    const m = new THREE.MeshStandardMaterial({ name: 'eclats_verre', color: 0xbfd6cf, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.30, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.6 }); this.uT = { value: 0 };
    m.onBeforeCompile = (s) => { s.uniforms.uTv = this.uT; s.vertexShader = 'attribute vec3 aC; attribute vec4 aV; attribute vec4 aR; attribute vec3 aB; varying vec3 vB; varying float vFin; uniform float uTv;\nvec3 tourneV( vec3 v, vec3 k, float a ) { float c = cos( a ), s = sin( a ); return v * c + cross( k, v ) * s + k * dot( k, v ) * ( 1. - c ); }\n' + s.vertexShader.replace('#include <beginnormal_vertex>', `float tV = max( 0., uTv - aV.w ); float solV = aR.w; float fixe = step( 900., aV.w ); if ( fixe > .5 ) tV = 0.;
        float a0 = aV.y * tV - ${(GRAV / 2).toFixed(3)} * tV * tV, yV = aC.y + a0, tS = tV; if ( yV < solV + .012 ) { float D = aV.y * aV.y + ${(2 * GRAV).toFixed(2)} * max( aC.y - solV - .012, 0. ); tS = ( aV.y + sqrt( max( D, 0. ) ) ) / ${GRAV.toFixed(2)}; }
        float chu = tV > tS && fixe < .5 ? 1. : 0., aV2 = length( aR.xyz ) * min( tV, tS ); vec3 kV = normalize( aR.xyz + 1e-4 ); vec3 objectNormal = tourneV( normal, kV, aV2 );
        if ( chu > .5 ) objectNormal = vec3( aR.x * .02, 1., aR.z * .02 );`).replace('#include <begin_vertex>', `vec3 rV = position - aC; vec3 transformed;
        if ( chu > .5 ) { float g = min( 1., ( tV - tS ) * 5. ), d = length( vec2( aV.x, aV.z ) ); vec3 u = normalize( cross( vec3( 0., 1., 0. ), normal ) ), pl = vec3( dot( rV, u ), 0., rV.y ), cc = aC + vec3( aV.x, 0., aV.z ) * ( tS + g * .22 ); transformed = vec3( cc.x, solV + .006 + fract( aR.x * 7.3 ) * .012, cc.z ) + vec3( pl.x * cos( aR.y ) - pl.z * sin( aR.y ), 0., pl.x * sin( aR.y ) + pl.z * cos( aR.y ) ); }
        else transformed = aC + vec3( aV.x, 0., aV.z ) * tV + vec3( 0., a0, 0. ) + tourneV( rV, kV, aV2 ); vB = aB; vFin = 1.;`);
      s.fragmentShader = 'varying vec3 vB; varying float vFin;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `{ vec3 w = fwidth( vB ); vec3 e3 = smoothstep( vec3( 0. ), w * 1.6, vB ); float bord = 1. - min( e3.x, min( e3.y, e3.z ) ); float sp = clamp( max( outgoingLight.r, max( outgoingLight.g, outgoingLight.b ) ), 0., 1. ); outgoingLight = mix( outgoingLight, outgoingLight * vec3( .75, 1.05, .95 ) + vec3( .05, .09, .08 ) * ( .25 + sp ), bord * .8 ); diffuseColor.a = clamp( diffuseColor.a + bord * .45 + sp * .45, 0., .95 ); }\n#include <opaque_fragment>`); };
    m.customProgramCacheKey = () => 'eclats_verre'; this.ctx.mat.prepare(m, { mouille: false }); return m;
  }
  /** contour du carreau touché, en sondant la matière du mur autour du point : { x, y, z (centre), L, H, nx, nz } */
  carreau(m) {
    const vrai = this.M?.boutiques?.vitreA?.(m.x, m.y, m.z); if (vrai) return vrai; const f = m.objet?.fenetre; if (f?.L) return { x: f.x, y: f.yc ?? f.y, z: f.z, L: f.L, H: f.H, nx: f.nx, nz: f.nz }; // carreau exact : BOUTIQUES, FAÇADES-3D ; sinon on sonde
    const q = m.objet; if (q?.L && q?.H) return { x: q.x, y: q.y, z: q.z, L: q.L, H: q.H, nx: q.nx ?? m.nx, nz: q.nz ?? m.nz }; const n = Math.hypot(m.nx, m.nz) || 1, nx = m.nx / n, nz = m.nz / n, tx = nz, tz = -nx, { o, d, out } = this; d.x = -nx; d.y = 0; d.z = -nz;
    const verre = (a, h) => { o.x = m.x + nx * 0.5 + tx * a; o.y = m.y + h; o.z = m.z + nz * 0.5 + tz * a; const r = this.W.rayon(o, d, 0.9, out); return !!r && r.matiere === 'verre' && r.quoi !== 'sol'; }, va = (f, max) => { let a = 0; while (a < max && f(a + 0.2)) a += 0.2; return a + 0.08; };
    const g = va((a) => verre(a, 0), 1.8), dr = va((a) => verre(-a, 0), 1.8), ha = va((a) => verre(0, a), 2.0), ba = va((a) => verre(0, -a), 2.0), u = (g - dr) / 2; return { x: m.x + tx * u, y: m.y + (ha - ba) / 2, z: m.z + tz * u, L: g + dr, H: ha + ba, nx, nz };
  }
  /** balle, éclat, coup : le carreau s'étoile puis tombe. force 1 = balle de pistolet ; tout de suite si force >= 3 */
  touche(m, force = 1) {
    const cle = this.cle(m); let e = this.etats.get(cle); if (!e) { const c = this.carreau(m); e = { ...c, force: 0, casse: false }; for (const k of this.cles(c)) this.etats.set(k, e); if (this.etats.size > 4000) this.etats.clear(); } if (e.casse) { const v = this.M?.boutiques?.vitres?.(e.x, e.y, e.z, 0.3)?.find((q) => Math.hypot(q.x - e.x, q.z - e.z) < 0.3); if (!v || v.brisee) return false; e.casse = false; e.force = 0; } e.force += force; const P = this.R?.particules;
    if (e.force < 1.6 + Math.min(2.2, e.L * e.H * 0.28)) { this.R?.impact?.('verre', { x: m.x, y: m.y, z: m.z, nx: m.nx, ny: m.ny || 0, nz: m.nz, force: 0.8, calibre: 1.2 }); this.bus?.emet('fele', { x: m.x, y: m.y, z: m.z }); return false; }
    e.casse = true; this.eclate(e, m.x, m.y, m.z, force); P?.emet('eclats_verre', { x: m.x, y: m.y, z: m.z, nx: -m.nx, ny: 0.2, nz: -m.nz, n: 2.5, force: 1.3 }); this.bus?.emet('vitre', { x: e.x, y: e.y, z: e.z, L: e.L, H: e.H, nx: e.nx, nz: e.nz, de: m.de }); return true;
  }
  cle(m) { return `${Math.round(m.x / 0.5)}_${Math.round(m.y / 0.7)}_${Math.round(m.z / 0.5)}`; }
  cles(c) { const l = []; for (let a = -c.L / 2; a <= c.L / 2; a += 0.25) for (let h = -c.H / 2; h <= c.H / 2; h += 0.35) l.push(this.cle({ x: c.x + c.nz * a, y: c.y + h, z: c.z - c.nx * a })); return new Set(l); }
  /** effondrement visible */
  eclate(c, px, py, pz, force = 1) {
    if (!this.mat) return; const tx = c.nz, tz = -c.nx, cx = (px - c.x) * tx + (pz - c.z) * tz, cy = py - c.y, S = brise(c.L, c.H, Math.max(-c.L / 2, Math.min(c.L / 2, cx)), Math.max(-c.H / 2, Math.min(c.H / 2, cy))), pos = [], nor = [], aC = [], aV = [], aR = [], aB = [], sol = this.W.hAt(c.x + c.nx * 0.5, c.z + c.nz * 0.5, c.y); const t0 = this.t;
    for (const p of S) {
      let gx = 0, gy = 0; for (const q of p) { gx += q[0]; gy += q[1]; } gx /= p.length; gy /= p.length; const bord = p.some((q) => Math.abs(Math.abs(q[0]) - c.L / 2) < 0.004 || Math.abs(Math.abs(q[1]) - c.H / 2) < 0.004), D = Math.hypot(gx - cx, gy - cy), reste = bord && D > 0.35 && alea() < 0.42, avant = (alea() < 0.5 ? -1 : 1) * (0.15 + alea() * 0.5) + (alea() < 0.75 ? -1 : 0.5) * force * 0.7 * Math.exp(-D * 1.6), late = ((gx - cx) / (D + 0.2)) * (0.25 + 0.7 * Math.exp(-D * 2)) * (0.5 + alea());
      const V = [-c.nx * -avant + tx * late, 0.2 + ((gy - cy) / (D + 0.2)) * 0.7 * Math.exp(-D * 2), -c.nz * -avant + tz * late, reste ? 9999 : t0 + D * 0.05 + alea() * 0.10 + (gy > c.H * 0.2 ? alea() * 0.35 : 0)], w = reste ? 0 : 2 + alea() * 9, R = [(alea() - 0.5) * w, (alea() - 0.5) * w * 0.7, (alea() - 0.5) * w, sol], C = [c.x + tx * gx, c.y + gy, c.z + tz * gx];
      for (let i = 1; i < p.length - 1; i++) [p[0], p[i], p[i + 1]].forEach((q, k) => { pos.push(c.x + tx * q[0], c.y + q[1], c.z + tz * q[0]); nor.push(c.nx, 0, c.nz); aC.push(...C); aV.push(...V); aR.push(...R); const b = [0, 0, 0]; b[k] = 1; if (p.length > 3) { if (i > 1) b[2] = Math.max(b[2], k === 0 ? 1 : b[2]), k === 1 && (b[2] = 1); if (i < p.length - 2) { if (k === 0 || k === 2) b[1] = 1; } } aB.push(...b); });
    }
    const g = new THREE.BufferGeometry(), at = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), k)); at('position', pos, 3); at('normal', nor, 3); at('aC', aC, 3); at('aV', aV, 4); at('aR', aR, 4); at('aB', aB, 3); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(c.x, c.y - c.H / 2, c.z), Math.max(c.L, c.H) + 2.5); const o = new THREE.Mesh(g, this.mat); o.renderOrder = 6; o.receiveShadow = true; o.name = 'vitre_cassee'; this.ctx.scene.add(o); this.l.push({ o, t: t0 }); if (this.l.length > this.max) this.oublie(0); return o;
  }
  oublie(i) { const q = this.l.splice(i, 1)[0]; q.o.removeFromParent(); q.o.geometry.dispose(); }
  maj(dt) { this.t += dt; if (this.uT) this.uT.value = this.t; for (let i = this.l.length - 1; i >= 0; i--) if (this.t - this.l[i].t > 240) this.oublie(i); }
  /** après une explosion : les vitrines autour (les fenêtres des étages, c'est FAÇADES-3D, qui prévient par `vitre { facades: true }`) */
  souffle(x, y, z, r) {
    const L = this.M?.boutiques?.vitres?.(x, y + 1.2, z, r); let n = 0; if (L?.length) { for (const v of L) v.d = Math.hypot(v.x - x, v.z - z); L.sort((p, q) => p.d - q.d); for (const v of L) { if (n >= 7) break; if (v.brisee || (x - v.x) * v.nx + (z - v.z) * v.nz < -0.4) continue; if (this.touche({ x: v.x, y: v.y, z: v.z, nx: v.nx, ny: 0, nz: v.nz, objet: v }, 9 * (1 - v.d / (r + 2)) + 3)) n++; } return n; }
    const { o, d, out } = this; for (let i = 0; i < 26 && n < 5; i++) { const a = (i / 26) * 6.283; o.x = x; o.y = y + 0.6; o.z = z; d.x = Math.sin(a); d.y = 0.7 / r; d.z = Math.cos(a); const l = Math.hypot(d.x, d.y, d.z); d.x /= l; d.y /= l; d.z /= l; const m = this.W.rayon(o, d, r, out); if (m && m.matiere === 'verre' && !m.objet?.fenetre && this.touche({ ...m }, 9 * (1 - m.t / r) + 3)) n++; } return n;
  }
  dispose() { this.fin?.(); while (this.l.length) this.oublie(0); this.mat?.dispose(); }
}
