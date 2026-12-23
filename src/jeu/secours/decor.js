// Décor de secours : sol, eau, façades et arbres très simples, pour que le jeu tourne même si un module d'équipe manque.
import * as THREE from 'three';

/** sol : le relief en grandes mailles, coloré ; l'eau : un plan */
export async function sol(ctx) {
  const { scene, monde: W, mat } = ctx, m = W.meta, pas = 8, T = 256, G = new THREE.Group(); scene.add(G);
  const asp = mat.get('asphalte_use');
  for (let x0 = m.x0; x0 < m.x0 + (m.nx - 1) * m.pas - 1; x0 += T) for (let z0 = m.z0; z0 < m.z0 + (m.nz - 1) * m.pas - 1; z0 += T) {
    const n = T / pas, pos = [], uv = [], idx = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = x0 + i * pas, z = z0 + j * pas; pos.push(x, W.solAt(x, z) - 0.03, z); uv.push(x, z); }
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; idx.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const o = new THREE.Mesh(g, asp); o.receiveShadow = true; o.matrixAutoUpdate = false; G.add(o);
  }
  // chaussées et places
  const ruban = (e) => { const n = e.pts.length / 2, pos = [], uv = [], idx = [], L = e.width / 2; let k = 0; const mets = (x, z, dx, dz) => { for (const s of [-1, 0, 1]) { const px = x - dz * L * s, pz = z + dx * L * s; pos.push(px, (e.b ? W.hAt(px, pz) : W.h(px, pz)) + 0.03, pz); uv.push(px, pz); } if (k) for (const a of [0, 1]) { const q = (k - 1) * 3 + a; idx.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); } k++; }; for (let i = 0; i < n - 1; i++) { const ax = e.pts[i * 2], az = e.pts[i * 2 + 1], bx = e.pts[i * 2 + 2], bz = e.pts[i * 2 + 3], l = Math.hypot(bx - ax, bz - az) || 1, c = Math.max(1, Math.ceil(l / 5)); for (let j = i ? 1 : 0; j <= c; j++) mets(ax + ((bx - ax) * j) / c, az + ((bz - az) * j) / c, (bx - ax) / l, (bz - az) / l); } return { pos, uv, idx }; };
  const cases = new Map(); for (const e of W.edges) { if (e.t > 8 && !e.b) continue; const k = Math.floor(e.pts[0] / 256) + ',' + Math.floor(e.pts[1] / 256) + ',' + (e.t >= 6 ? 'pave' : 'asphalte'); let c = cases.get(k); if (!c) cases.set(k, (c = { pos: [], uv: [], idx: [], m: e.t >= 6 ? 'pave' : 'asphalte' })); const r = ruban(e), b = c.pos.length / 3; for (const v of r.pos) c.pos.push(v); for (const v of r.uv) c.uv.push(v); for (const v of r.idx) c.idx.push(v + b); }
  for (const c of cases.values()) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(c.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(c.uv, 2)); g.setIndex(c.idx); g.computeVertexNormals(); const M2 = mat.variante(c.m, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: THREE.DoubleSide }); const o = new THREE.Mesh(g, M2); o.receiveShadow = true; o.matrixAutoUpdate = false; G.add(o); }
  const eau = new THREE.Mesh(new THREE.PlaneGeometry(3200, 3800).rotateX(-Math.PI / 2), mat.prepare(new THREE.MeshStandardMaterial({ color: 0x3d5350, roughness: 0.12, metalness: 0.1 }))); eau.position.set(-60, W.YEAU, -640); G.add(eau);
  return { secours: true, maj() {}, ambiance() {}, dispose() { scene.remove(G); } };
}

/** façades : volumes simples tirés des emprises */
export async function facades(ctx) {
  const { scene, monde: W, mat } = ctx, cases = new Map(), G = new THREE.Group(); scene.add(G); const TE = [0xd9c3a0, 0xcdb08a, 0xe0cfb4, 0xc9a07c, 0xd8b79a, 0xbfae94, 0xe3d7c2, 0xc58f73].map((c) => new THREE.Color(c)), toit = new THREE.Color(0xa35f45);
  for (const b of W.immeubles) { const k = Math.floor(b.p[0] / 128) + ',' + Math.floor(b.p[1] / 128); let c = cases.get(k); if (!c) cases.set(k, (c = [])); c.push(b); }
  const mur = mat.variante('enduit', { vertexColors: true, side: THREE.DoubleSide }), tui = mat.variante('tuile_canal', {});
  let n = 0;
  for (const l of cases.values()) {
    const pos = [], col = [], uv = [], nor = [], tp = [], tu = [];
    for (const b of l) {
      const p = b.p, m = p.length / 2; let y0 = 1e9; for (let i = 0; i < m; i++) y0 = Math.min(y0, W.solAt(p[i * 2], p[i * 2 + 1])); const y1 = (b.y0 > -900 ? b.y0 : y0) + b.h, c = TE[Math.abs(Math.round(p[0] * 7 + p[1] * 3)) % TE.length]; y0 -= 1;
      for (const r of [p, ...b.trous]) for (let i = 0, q = r.length / 2; i < q; i++) { const j = (i + 1) % q, ax = r[i * 2], az = r[i * 2 + 1], bx = r[j * 2], bz = r[j * 2 + 1], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L; pos.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y0, az, bx, y1, bz, ax, y1, az); uv.push(0, y0, L, y0, L, y1, 0, y0, L, y1, 0, y1); for (let k = 0; k < 6; k++) { col.push(c.r, c.g, c.b); nor.push(nx, 0, nz); } }
      const V = []; for (let i = 0; i < m; i++) V.push(new THREE.Vector2(p[i * 2], p[i * 2 + 1])); const T = b.trous.map((t) => { const o = []; for (let i = 0; i < t.length; i += 2) o.push(new THREE.Vector2(t[i], t[i + 1])); return o; }); try { const f = THREE.ShapeUtils.triangulateShape(V, T), A = V.concat(...T); for (const t of f) for (const k of t) { tp.push(A[k].x, y1, A[k].y); tu.push(A[k].x, A[k].y); } } catch { /* contour douteux */ }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); const o = new THREE.Mesh(g, mur); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; G.add(o);
    const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3)); h.setAttribute('uv', new THREE.Float32BufferAttribute(tu, 2)); const no = new Float32Array(tp.length); for (let i = 1; i < no.length; i += 3) no[i] = 1; h.setAttribute('normal', new THREE.BufferAttribute(no, 3)); const t = new THREE.Mesh(h, mat.variante('tuile_canal', { side: THREE.DoubleSide })); t.matrixAutoUpdate = false; G.add(t);
    if (++n % 12 === 0) await new Promise((r) => setTimeout(r));
  }
  return { secours: true, maj() {}, ambiance() {}, dispose() { scene.remove(G); }, batimentA: W.batimentA };
}

export async function vegetation(ctx) {
  const { scene, monde: W, mat } = ctx, a = new Int16Array(await W.paquet.bin('arbres')), n = a.length / 2, M = 700, tr = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.2, 3, 7).translate(0, 1.5, 0), mat.get('bois'), M), fe = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(2.4, 2).scale(1, 1.15, 1).translate(0, 5.2, 0), mat.get('herbe'), M); for (const o of [tr, fe]) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; scene.add(o); }
  let px = 1e9, pz = 1e9; const m4 = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { const x = a[i * 2] / 10, z = a[i * 2 + 1] / 10; W.poteaux.push({ x, z, r: 0.22, leger: false }); W.obstacles.ajoute(x, z, x, z, W.poteaux.length - 1); }
  return { secours: true, maj(dt, cam) { if (Math.hypot(cam.position.x - px, cam.position.z - pz) < 40) return; px = cam.position.x; pz = cam.position.z; let k = 0; for (let i = 0; i < n && k < M; i++) { const x = a[i * 2] / 10, z = a[i * 2 + 1] / 10; if (Math.hypot(x - px, z - pz) > 260) continue; const s = 0.8 + ((i * 37) % 10) * 0.05; m4.makeScale(s, s, s); m4.setPosition(x, W.solAt(x, z), z); tr.setMatrixAt(k, m4); fe.setMatrixAt(k++, m4); } tr.count = fe.count = k; tr.instanceMatrix.needsUpdate = fe.instanceMatrix.needsUpdate = true; }, ambiance() {}, dispose() {} };
}

/** mobilier : lampadaires et feux tricolores */
export async function mobilier(ctx) {
  const { scene, monde: W, mat } = ctx, F = W.reseau.feux, pot = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.08, 3.4, 8).translate(0, 1.7, 0), mat.get('fonte'), Math.max(1, F.length)), lam = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshBasicMaterial(), Math.max(1, F.length)), m4 = new THREE.Matrix4(), c = new THREE.Color();
  F.forEach((f, i) => { const p = f.e.pts; let k = 0; while (k < f.e.cum.length - 2 && f.e.cum[k + 1] < f.s) k++; const dx = p[k * 2 + 2] - p[k * 2], dz = p[k * 2 + 3] - p[k * 2 + 1], l = Math.hypot(dx, dz) || 1, o = f.e.width / 2 + 0.6, x = f.x - (dz / l) * o, z = f.z + (dx / l) * o, y = W.h(x, z); m4.makeTranslation(x, y, z); pot.setMatrixAt(i, m4); m4.makeTranslation(x, y + 3.2, z); lam.setMatrixAt(i, m4); lam.setColorAt(i, c.set(0xff2010)); W.poteaux.push({ x, z, r: 0.09, leger: true, tombe: false, i }); W.obstacles.ajoute(x, z, x, z, W.poteaux.length - 1); });
  pot.frustumCulled = lam.frustumCulled = false; pot.castShadow = true; scene.add(pot, lam);
  return { secours: true, maj() {}, ambiance() {}, dispose() {}, feux: { regle(id, etat) { lam.setColorAt(id, c.set(etat === 'vert' ? 0x20ff60 : etat === 'orange' ? 0xffa010 : 0xff2010)); lam.instanceColor.needsUpdate = true; } } };
}
