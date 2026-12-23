// Mobilier urbain : lampadaires, feux, bancs, potelets, arceaux, corbeilles, abribus, panneaux, plaques de rue…
// Modèles : public/assets/rues/mobilier.pk (tools/sol/modeles.py). Positions : public/ville/sol/mobilier.pk (tools/sol/mobilier.py).
// Un seul BatchedMesh pour tout ce qui est plein : un appel de dessin, chaque objet écarté s'il sort du champ.
import { neuf } from '../sol/bascule.js';
import * as THREE from 'three';
import { chargePaquet } from '../core/paquet.js';

const PORTEE = { candelabre: 330, candelabre_double: 420, mat_crosse: 420, mat_place: 330, console: 260, abribus: 320, colonne: 320, kiosque: 320, sanisette: 260, feu: 260, silo: 200, totem_metro: 260, sucette: 220, poteau_panneau: 170, banc: 130, banc_droit: 130, banc_pierre: 150, velo_station: 150, armoire: 140, arceau: 110, potelet: 120, corbeille: 120 };
const FACTEUR = { haute: 1, moyenne: 0.7, legere: 0.45 }, CASE = 48;
// obstacle pour le jeu : [rayon, léger (se renverse)]
const SOLIDE = { candelabre: [0.26, 0], candelabre_double: [0.36, 0], mat_crosse: [0.13, 0], mat_place: [0.13, 0], banc: [0.55, 1], banc_droit: [0.5, 1], banc_pierre: [0.6, 0], corbeille: [0.25, 1], arceau: [0.22, 1], potelet: [0.08, 1], borne_pierre: [0.22, 0], velo_station: [0.4, 1], feu: [0.09, 1], poteau_panneau: [0.05, 1], poteau_arret: [0.07, 1], totem_metro: [0.2, 0], boite_lettres: [0.3, 1], abribus: [1.2, 0], sucette: [0.5, 0], colonne: [0.75, 0], horodateur: [0.18, 1], borne_incendie: [0.15, 0], armoire: [0.45, 1], silo: [0.75, 0], sanisette: [1.5, 0], kiosque: [1.4, 0], fontaine: [0.18, 0] };
// lampes d'un modèle : [x, y, z, intensité, portée, spot vers le bas]
const LAMPES = { candelabre: [[0, 3.85, 0, 0.8, 20, 0]], candelabre_double: [[-0.68, 4.55, 0, 0.7, 22, 0], [0.68, 4.55, 0, 0.7, 22, 0], [0, 5.2, 0, 0.6, 22, 0]], mat_crosse: [[0, 6.6, 1.9, 1.25, 27, 1]], mat_place: [[0, 4.35, 0, 0.85, 20, 0]], console: [[0, -0.3, 0.82, 0.6, 18, 0]], abribus: [[0, 2.3, 0, 0.35, 7, 1]] };
const CHAUD = 0xffc182;

export async function creer(ctx) {
  if (neuf(ctx)) return (await import('./ville.js')).creerVille(ctx);
  const { scene, niveau, mat, R } = ctx, base = ctx.base || '', k0 = FACTEUR[niveau] ?? 1;
  const [pkM, pkV, cadres] = await Promise.all([chargePaquet(base + 'assets/rues/mobilier.pk'), chargePaquet(base + 'ville/sol/mobilier.pk'), fetch(base + 'assets/rues/panneaux.json').then((r) => r.json())]);
  const metaM = await pkM.json('meta'), objets = await pkV.json('objets'), T = new Float32Array(await pkV.bin('inst')), feuxL = await pkV.json('feux'), panL = await pkV.json('panneaux'), plaL = await pkV.json('plaques');
  const G = new THREE.Group(); G.name = 'mobilier'; scene.add(G); const uNuit = { value: 0 };

  // ---------- matière unique : couleur, rugosité, métal et lueur par sommet ----------
  const matiere = new THREE.MeshStandardMaterial({ name: 'mobilier', vertexColors: true, roughness: 1, metalness: 1, side: THREE.DoubleSide });
  matiere.onBeforeCompile = (s) => {
    s.uniforms.uNuit = uNuit;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aFin; varying vec3 vFin;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFin = aFin;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFin; uniform float uNuit;').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFin.x;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFin.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vFin.z * mix(0.25, 7.0, uNuit);');
  };
  matiere.customProgramCacheKey = () => 'mobilier'; mat.prepare(matiere);

  // ---------- modèles ----------
  const noms = Object.keys(metaM), geos = {}; let nv = 0, ni = 0;
  for (const nom of noms) {
    geos[nom] = [];
    for (let k = 0; k < 2; k++) {
      const [n, m] = metaM[nom][k], b = await pkM.bin(`${nom}_${k}`), q = new Int16Array(b, 0, n * 3), o = (n * 6 + 3) & ~3, a = new Uint8Array(b, o, n * 9), s = new Int8Array(b, o, n * 9), I = new Uint16Array(b, (o + n * 9 + 3) & ~3, m);
      const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), F = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { for (let c = 0; c < 3; c++) { P[i * 3 + c] = q[i * 3 + c] / 1000; N[i * 3 + c] = s[i * 9 + c] / 127; C[i * 3 + c] = (a[i * 9 + 4 + c] / 255) ** 2.2; } F[i * 3] = a[i * 9 + 3] / 255; F[i * 3 + 1] = a[i * 9 + 7] / 255; F[i * 3 + 2] = a[i * 9 + 8] / 255; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aFin', new THREE.BufferAttribute(F, 3)); g.setIndex(new THREE.BufferAttribute(I.slice(), 1)); geos[nom].push(g); nv += n; ni += m;
    }
  }
  const MAX = { haute: 5200, moyenne: 2600, legere: 1000 }[niveau] || 3000, lot = new THREE.BatchedMesh(MAX, nv, ni, matiere); lot.name = 'mobilier'; lot.castShadow = niveau !== 'legere'; lot.receiveShadow = true; lot.frustumCulled = false; lot.sortObjects = false;
  const id = {}; for (const nom of noms) id[nom] = geos[nom].map((g) => lot.addGeometry(g)); G.add(lot);

  // ---------- positions, rangées en cases ----------
  const L = [], cases = new Map(), vers = (x, z) => Math.floor(x / CASE) * 4096 + Math.floor(z / CASE);
  const ajoute = (nom, x, y, z, cap, plus) => { const o = { nom, x, y, z, cap, i: L.length, tombe: 0, ...plus }; L.push(o); const c = vers(x, z); let a = cases.get(c); if (!a) cases.set(c, (a = [])); a.push(o); return o; };
  for (const nom in objets) { if (!geos[nom]) continue; const [d, n] = objets[nom]; for (let i = d; i < d + n; i++) ajoute(nom, T[i * 4], T[i * 4 + 1], T[i * 4 + 2], T[i * 4 + 3]); }
  for (const [code, x, y, z, cap, h] of panL) ajoute('poteau_panneau', x, y - (2.76 - h - 0.62), z, cap, { code });

  // ---------- feux : caissons dans le lot, lentilles dans un maillage à part ----------
  const parFeu = new Map(), tetes = []; for (const [f, x, y, z, cap] of feuxL) { const o = ajoute('feu', x, y, z, cap, { feu: f }); tetes.push(o); if (!parFeu.has(f)) parFeu.set(f, { etat: 'rouge', tetes: [] }); parFeu.get(f).tetes.push(o); }
  const NL = Math.min(tetes.length, 170) * 8, disque = new THREE.CircleGeometry(1, 14), lentMat = new THREE.MeshBasicMaterial({ name: 'lentilles', toneMapped: true }); mat.prepare(lentMat);
  const lent = new THREE.InstancedMesh(disque, lentMat, Math.max(8, NL)); lent.frustumCulled = false; lent.count = 0; lent.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(Math.max(8, NL) * 3), 3); G.add(lent);
  const OPT = [[0, 3.08, 0.268, 0.1, 'rouge'], [0, 2.8, 0.268, 0.1, 'orange'], [0, 2.52, 0.268, 0.1, 'vert'], [0, 1.67, 0.183, 0.045, 'rouge'], [0, 1.55, 0.183, 0.045, 'orange'], [0, 1.43, 0.183, 0.045, 'vert'], [-0.312, 2.46, 0, 0.075, 'pr'], [-0.312, 2.24, 0, 0.075, 'pv']];
  const VIF = { rouge: [5.5, 0.28, 0.16], orange: [5.5, 2.3, 0.12], vert: [0.25, 4.6, 1.9], pr: [4.2, 0.22, 0.14], pv: [0.2, 3.6, 1.5] }, ETEINT = { rouge: [0.045, 0.006, 0.006], orange: [0.05, 0.028, 0.004], vert: [0.006, 0.035, 0.02], pr: [0.04, 0.006, 0.006], pv: [0.006, 0.03, 0.018] };
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), q5 = new THREE.Quaternion(), v3 = new THREE.Vector3(), e3 = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0); let montrees = [];
  const teint = (o, k) => { const et = parFeu.get(o.feu).etat; for (let j = 0; j < 8; j++) { const c = OPT[j][4], on = c === et || (c === 'pr' && et !== 'pieton' && et !== 'rouge') || (c === 'pv' && (et === 'pieton' || et === 'rouge')) || (c === 'rouge' && et === 'pieton'); lent.instanceColor.setXYZ(k + j, ...(on ? VIF : ETEINT)[c]); } };
  const lentilles = (px, pz) => {
    montrees = tetes.filter((o) => !o.tombe && Math.hypot(o.x - px, o.z - pz) < 230 * k0).slice(0, NL >> 3); let k = 0;
    for (const o of montrees) { o.k = k; q4.setFromAxisAngle(Y, o.cap); for (let j = 0; j < 8; j++) { const [x, y, z, r] = OPT[j]; v3.set(x, y, z).applyQuaternion(q4); q5.copy(q4); if (j > 5) q5.setFromAxisAngle(Y, o.cap - Math.PI / 2); m4.compose(v3.set(v3.x + o.x, v3.y + o.y, v3.z + o.z), q5, e3.set(r, r, r)); lent.setMatrixAt(k + j, m4); } teint(o, k); k += 8; }
    lent.count = k; lent.instanceMatrix.needsUpdate = lent.instanceColor.needsUpdate = true;
  };
  const feux = { liste: feuxL, regle(f, etat) { const e = parFeu.get(f); if (!e || e.etat === etat) return; e.etat = etat; for (const o of e.tetes) if (o.k >= 0 && montrees[o.k >> 3] === o) teint(o, o.k); lent.instanceColor.needsUpdate = true; }, etat: (f) => parFeu.get(f)?.etat };

  // ---------- panneaux, affiches, plaques : quelques milliers de rectangles fusionnés ----------
  const image = async (u) => { const im = await createImageBitmap(await (await fetch(base + 'assets/rues/' + u)).blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), t = new THREE.Texture(im); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return [t, im.width, im.height]; };
  const [[tPan, wP, hP], [tPla, wQ, hQ]] = await Promise.all([image('panneaux.webp'), image('plaques.webp')]);
  const nappe = () => ({ p: [], n: [], u: [] }), rect = (g, x, y, z, cap, dx, dy, dz, l, h, c, W, H) => { // centre local (dx, dy, dz), face vers +z local
    const a = Math.sin(cap), b = Math.cos(cap), P = (u, v) => [x + (dx + u) * b + dz * a, y + dy + v, z - (dx + u) * a + dz * b], q = [P(-l / 2, -h / 2), P(l / 2, -h / 2), P(l / 2, h / 2), P(-l / 2, h / 2)], u0 = c[0] / W, u1 = (c[0] + c[2]) / W, v0 = (c[1] + c[3]) / H, v1 = c[1] / H, uv = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
    for (const i of [0, 1, 2, 0, 2, 3]) { g.p.push(...q[i]); g.n.push(a, 0, b); g.u.push(...uv[i]); } };
  const gPan = nappe(), gAf = nappe(), gPla = nappe(), gVe = nappe(), DOS = { stop: 'dos_octogone', cedez: 'dos_triangle', interdit: 'dos_disque', stationnement: 'dos_disque', livraison: 'dos_disque' };
  for (const [code, x, y, z, cap, h, l] of panL) { rect(gPan, x, y, z, cap, 0, h + l / 2 - 0.1, 0.036, l, l, cadres.panneaux[code], wP, hP); rect(gPan, x, y, z, cap + Math.PI, 0, h + l / 2 - 0.1, -0.03, l, l, cadres.panneaux[DOS[code] || 'dos_carre'], wP, hP); }
  let na = 0; for (const o of L) {
    if (o.nom === 'sucette') { rect(gAf, o.x, o.y, o.z, o.cap, 0, 1.56, 0.103, 1.2, 1.76, cadres.panneaux['affiche' + (na++ % 4)], wP, hP); rect(gAf, o.x, o.y, o.z, o.cap + Math.PI, 0, 1.56, 0.103, 1.2, 1.76, cadres.panneaux['affiche' + (na++ % 4)], wP, hP); }
    if (o.nom === 'abribus') {
      const a = Math.sin(o.cap), b = Math.cos(o.cap), at = (dx, dz) => [o.x + dx * b + dz * a, o.y, o.z - dx * a + dz * b];
      for (const s of [1, -1]) rect(gAf, ...at(1.9 + s * 0.073, 0), o.cap + (s * Math.PI) / 2, 0, 1.27, 0, 1.14, 1.72, cadres.panneaux['affiche' + (na++ % 4)], wP, hP);
      rect(gVe, o.x, o.y, o.z, o.cap, -0.95, 1.22, -0.65, 1.8, 2.05, [0, 0, 1, 1], 1, 1); rect(gVe, o.x, o.y, o.z, o.cap, 0.95, 1.22, -0.65, 1.8, 2.05, [0, 0, 1, 1], 1, 1); rect(gVe, ...at(-1.9, 0), o.cap + Math.PI / 2, 0, 1.22, 0, 1.25, 2.05, [0, 0, 1, 1], 1, 1);
    }
  }
  for (const [nom, x, y, z, cap] of plaL) { const c = cadres.plaques[nom]; if (c) rect(gPla, x, y, z, cap, 0, 0, 0, 0.62, 0.39, c, wQ, hQ); }
  const fige = (g, m, ombre) => { const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute(g.n, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(g.u, 2)); const o = new THREE.Mesh(b, m); o.castShadow = ombre; o.receiveShadow = true; o.matrixAutoUpdate = false; G.add(o); return o; };
  fige(gPan, mat.prepare(new THREE.MeshStandardMaterial({ name: 'panneaux', map: tPan, alphaTest: 0.5, roughness: 0.45, metalness: 0.1 })), true);
  const mAf = mat.prepare(new THREE.MeshStandardMaterial({ name: 'affiches', map: tPan, emissiveMap: tPan, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.25 })); fige(gAf, mAf, false);
  fige(gPla, mat.prepare(new THREE.MeshStandardMaterial({ name: 'plaques', map: tPla, roughness: 0.3, metalness: 0.05 })), false);
  { const v = mat.get('verre').clone(); v.side = THREE.DoubleSide; v.opacity = 0.16; v.name = 'verre_abribus'; v.color.set(0x9fb2ae); fige(gVe, v, false); }

  // ---------- lumières de la nuit ----------
  if (R?.lampes?.ajoute) { const l = []; for (const o of L) for (const [dx, dy, dz, i, p, spot] of LAMPES[o.nom] || []) { const a = Math.sin(o.cap), b = Math.cos(o.cap); l.push({ x: o.x + dx * b + dz * a, y: o.y + dy, z: o.z - dx * a + dz * b, couleur: CHAUD, intensite: i, portee: p, ...(spot ? { dir: [0, -1, 0], angle: 1.25, douceur: 0.6 } : {}) }); } R.lampes.ajoute(l); }

  // ---------- ce qui entoure la caméra ----------
  const libres = [], pris = new Map(); let cx = 1e9, cz = 1e9; const chute = [];
  const matrice = (o) => { q4.setFromAxisAngle(Y, o.cap); if (o.tombe) { q5.setFromAxisAngle(o.axe, o.tombe); q4.premultiply(q5); } return m4.compose(v3.set(o.x + (o.gx || 0), o.y, o.z + (o.gz || 0)), q4, e3.set(1, 1, 1)); };
  function entoure(px, pz) {
    cx = px; cz = pz; const Rm = 430 * k0, vus = [], c = Math.ceil(Rm / CASE), i0 = Math.floor(px / CASE), j0 = Math.floor(pz / CASE);
    for (let i = i0 - c; i <= i0 + c; i++) for (let j = j0 - c; j <= j0 + c; j++) { const a = cases.get(i * 4096 + j); if (a) for (const o of a) { const d = Math.hypot(o.x - px, o.z - pz); if (d < (PORTEE[o.nom] || 140) * k0) { o.d = d; vus.push(o); } } }
    if (vus.length > MAX) { vus.sort((a, b) => a.d - b.d); vus.length = MAX; }
    const garde = new Set(vus); for (const [o, k] of pris) if (!garde.has(o)) { lot.setVisibleAt(k, false); libres.push(k); pris.delete(o); }
    for (const o of vus) {
      const n = o.d < 38 * (0.5 + k0 / 2) ? 0 : 1; let k = pris.get(o);
      if (k === undefined) { if (libres.length) { k = libres.pop(); lot.setGeometryIdAt(k, id[o.nom][n]); lot.setVisibleAt(k, true); } else k = lot.addInstance(id[o.nom][n]); lot.setMatrixAt(k, matrice(o)); pris.set(o, k); o.n = n; } else if (o.n !== n) { lot.setGeometryIdAt(k, id[o.nom][n]); o.n = n; }
    }
    lentilles(px, pz);
  }
  const api = {
    feux, groupe: G,
    maj(dt, camera) {
      const p = camera.position; if (Math.hypot(p.x - cx, p.z - cz) > 9) entoure(p.x, p.z);
      for (let i = chute.length - 1; i >= 0; i--) { const o = chute[i]; o.va += (6 + 9 * o.tombe) * dt; o.tombe = Math.min(1.5, o.tombe + o.va * dt); o.gx += o.dx * dt * 1.2; o.gz += o.dz * dt * 1.2; const k = pris.get(o); if (k !== undefined) lot.setMatrixAt(k, matrice(o)); if (o.tombe >= 1.5) chute.splice(i, 1); }
    },
    async pret(x, z) { entoure(x, z); }, async force(p) { entoure(p.x, p.z); },
    /** obstacles pour la conduite et la marche, autour d'un point */
    obstacles(x, z, r = 90) { const out = [], c = Math.ceil(r / CASE), i0 = Math.floor(x / CASE), j0 = Math.floor(z / CASE); for (let i = i0 - c; i <= i0 + c; i++) for (let j = j0 - c; j <= j0 + c; j++) { const a = cases.get(i * 4096 + j); if (a) for (const o of a) { const s = SOLIDE[o.nom]; if (s && !o.tombe && Math.hypot(o.x - x, o.z - z) < r) out.push({ x: o.x, z: o.z, r: s[0], leger: !!s[1], cle: 'mob' + o.i, renverse: (_, dx, dz, v) => api.renverse(o, dx, dz, v) }); } } return out; },
    renverse(o, dx, dz, v = 5) { if (!o || o.i === undefined || o.tombe) return; o.tombe = 0.02; o.va = 1 + v * 0.35; o.dx = dx * v * 0.4; o.dz = dz * v * 0.4; o.gx = o.gz = 0; o.axe = new THREE.Vector3(dz, 0, -dx).normalize(); chute.push(o); if (o.feu !== undefined) lentilles(cx, cz); },
    ambiance(e) { uNuit.value = e.nuit; mAf.emissiveIntensity = 0.9 * e.nuit; },
    dispose() { scene.remove(G); lot.dispose(); lent.dispose(); },
  };
  return api;
}
