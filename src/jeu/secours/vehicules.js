// Véhicules de secours : carrosseries profilées simples, utilisées seulement si src/vehicules manque ou échoue.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const PROFILS = {
  citadine: { L: 3.95, l: 1.74, r: 0.3, av: 1.24, ar: -1.21, c: [[-1.9, 0.26], [1.9, 0.26], [1.96, 0.55], [1.82, 0.8], [0.95, 0.95], [-1.75, 1.0], [-1.95, 0.8]], h: [[0.95, 0.93], [0.3, 1.46], [-1.4, 1.47], [-1.86, 0.98]] },
  berline: { L: 4.55, l: 1.82, r: 0.33, av: 1.38, ar: -1.34, c: [[-2.2, 0.27], [2.2, 0.27], [2.27, 0.55], [2.1, 0.78], [1.0, 0.92], [-1.3, 0.97], [-2.2, 0.95], [-2.27, 0.6]], h: [[0.98, 0.9], [0.2, 1.42], [-1.0, 1.43], [-1.8, 0.96]] },
  utilitaire: { L: 4.95, l: 1.95, r: 0.35, av: 1.6, ar: -1.45, c: [[-2.45, 0.3], [2.4, 0.3], [2.47, 0.62], [2.36, 0.98], [1.78, 1.1], [-2.47, 1.1]], h: [[1.78, 1.06], [1.15, 1.96], [-2.42, 1.98], [-2.45, 1.08]], tole: true },
  sportive: { L: 4.45, l: 1.92, r: 0.34, av: 1.32, ar: -1.26, c: [[-2.15, 0.22], [2.16, 0.22], [2.22, 0.44], [2.0, 0.64], [0.7, 0.8], [-1.2, 0.9], [-2.15, 0.92], [-2.22, 0.55]], h: [[0.6, 0.78], [-0.15, 1.21], [-0.9, 1.21], [-1.8, 0.89]] },
  bus: { L: 12, l: 2.55, r: 0.48, av: 3.7, ar: -2.9, c: [[-5.95, 0.32], [5.9, 0.32], [6, 1.1], [5.92, 3.05], [-5.95, 3.05]], h: null },
};
const teinte = (g, hex) => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const profil = (p, l, b, hex) => { const s = new THREE.Shape(p.map((q) => new THREE.Vector2(q[0], q[1]))), g = new THREE.ExtrudeGeometry(s, { depth: l - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 1 }); g.translate(0, 0, -(l - 2 * b) / 2); g.rotateY(-Math.PI / 2); return teinte(g, hex); };
const boite = (a, b, c, x, y, z, hex) => teinte(new THREE.BoxGeometry(a, b, c).translate(x, y, z), hex);

function construit(nom) {
  const p = PROFILS[nom], hl = p.l / 2, corps = [profil(p.c, p.l, 0.07, '#ffffff')], reste = [], roues = [];
  if (p.h) {
    corps.push(profil(p.h.map(([x, y]) => [x * 0.985, y]), p.l - 0.26, 0.04, '#ffffff')); const [a, b, c, d] = p.h, lv = p.l - 0.3;
    const vitre = (q) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]], 3)); g.computeVertexNormals(); return teinte(g, '#0b0e12'); };
    const w = lv / 2 - 0.08, e = 0.055; reste.push(vitre([[w, a[1] + 0.06, a[0] + e - 0.03], [w - 0.05, b[1] - 0.05, b[0] + e + 0.02], [-w + 0.05, b[1] - 0.05, b[0] + e + 0.02], [-w, a[1] + 0.06, a[0] + e - 0.03]]));
    if (!p.tole) reste.push(vitre([[-w, d[1] + 0.05, d[0] - e + 0.03], [-w + 0.05, c[1] - 0.05, c[0] - e - 0.02], [w - 0.05, c[1] - 0.05, c[0] - e - 0.02], [w, d[1] + 0.05, d[0] - e + 0.03]]));
    for (const s of [1, -1]) { const x = s * (p.l / 2 - 0.085), fin = p.tole ? 0.3 : d[0] + 0.25, q = [[x, a[1] + 0.07, a[0] - 0.18], [x, b[1] - 0.09, b[0] - 0.04], [x, c[1] - 0.09, p.tole ? 0.3 : c[0] + 0.05], [x, a[1] + 0.07, fin]]; reste.push(vitre(s > 0 ? q.reverse() : q)); corps.push(boite(0.13, 0.1, 0.2, s * (hl - 0.02), a[1] + 0.09, a[0] - 0.15, '#ffffff')); }
  } else { for (const s of [1, -1]) reste.push(boite(0.02, 1.2, 10.6, s * (hl + 0.005), 2.0, -0.1, '#0b0e12'), boite(0.02, 0.3, 11.4, s * (hl + 0.006), 0.95, 0, '#b3202a')); reste.push(boite(2.3, 1.6, 0.02, 0, 1.95, 6.0, '#0b0e12'), boite(1.6, 0.25, 0.03, 0, 2.85, 6.0, '#f2a51a')); }
  const av = p.L / 2, y = p.h ? 0.66 : 0.9;
  reste.push(boite(p.l - 0.1, 0.16, 0.12, 0, 0.36, av - 0.02, '#141517'), boite(p.l - 0.1, 0.16, 0.12, 0, 0.36, -av + 0.02, '#141517'), boite(p.l - 0.16, 0.12, p.L - 0.6, 0, 0.26, 0, '#101113'), boite(0.52, 0.11, 0.02, 0, 0.46, av + 0.05, '#e9e9e4'), boite(0.52, 0.11, 0.02, 0, 0.56, -av - 0.05, '#e9e9e4'));
  const roue = mergeGeometries([teinte(new THREE.CylinderGeometry(p.r, p.r, 0.22, 20).rotateZ(Math.PI / 2), '#101113'), teinte(new THREE.CylinderGeometry(p.r * 0.62, p.r * 0.62, 0.232, 10).rotateZ(Math.PI / 2), '#8f959b')]);
  for (const [x, z] of [[hl - 0.14, p.av], [-hl + 0.14, p.av], [hl - 0.14, p.ar], [-hl + 0.14, p.ar]]) roues.push([x, p.r, z]);
  const phare = (s, z, hex) => boite(0.36, 0.13, 0.08, s * (hl - 0.32), y + (z < 0 ? 0.12 : 0), z, hex);
  return { p, corps: mergeGeometries(corps), reste: mergeGeometries(reste), restRoues: mergeGeometries([...reste, ...roues.map(([a, b, c]) => roue.clone().translate(a, b, c))]), roue, roues, phares: mergeGeometries([phare(1, av + 0.015, '#ffffff'), phare(-1, av + 0.015, '#ffffff')]), feux: mergeGeometries([phare(1, -av - 0.015, '#ffffff'), phare(-1, -av - 0.015, '#ffffff')]) };
}
function deuxRoues(nom) {
  const sc = nom === 'scooter', g = [], r = sc ? 0.24 : 0.34, e = sc ? 0.62 : 0.53, tor = (z) => teinte(new THREE.TorusGeometry(r - 0.03, sc ? 0.055 : 0.022, 6, 20).rotateY(Math.PI / 2).translate(0, r, z), '#141517'); g.push(tor(e), tor(-e));
  if (sc) g.push(boite(0.34, 0.34, 0.75, 0, 0.55, -0.38, '#ffffff'), boite(0.3, 0.1, 0.6, 0, 0.32, 0.1, '#ffffff'), boite(0.36, 0.7, 0.12, 0, 0.7, 0.5, '#ffffff')); else g.push(boite(0.04, 0.05, 0.75, 0, 0.72, 0.05, '#ffffff'), boite(0.04, 0.5, 0.04, 0, 0.62, -0.25, '#ffffff'), boite(0.5, 0.04, 0.04, 0, 1.0, 0.45, '#222222'));
  const corps = teinte(new THREE.CapsuleGeometry(0.17, 0.42, 4, 10).rotateX(0.22).translate(0, 1.18, -0.12), '#39465a'), tete = teinte(new THREE.SphereGeometry(0.14, 12, 9).translate(0, 1.66, 0.02), sc ? '#e8e8e8' : '#d9a57c'), jb = [1, -1].map((s) => teinte(new THREE.CapsuleGeometry(0.075, 0.55, 3, 8).rotateX(-0.7).translate(s * 0.13, 0.68, 0.05), '#262a31'));
  const G = mergeGeometries([...g, corps, tete, ...jb]); return { p: { L: sc ? 1.9 : 1.75, l: 0.7, r }, corps: G, restRoues: null };
}

export async function creer(ctx) {
  const { scene } = ctx, M = {}, noms = Object.keys(PROFILS), MAX = 90; for (const n of noms) M[n] = construit(n); M.velo = deuxRoues('velo'); M.scooter = deuxRoues('scooter'); M.police = M.berline;
  const mk = (o) => ctx.mat.prepare(new THREE.MeshPhysicalMaterial(o)), peint = mk({ vertexColors: true, roughness: 0.32, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 }), det = mk({ vertexColors: true, roughness: 0.25, metalness: 0.1, side: THREE.DoubleSide });
  const lum = (c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: true }), mPh = lum(0x999999), mFe = lum(0x3a0608), bleu = lum(0x1840ff);
  const lots = {}, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), un = new THREE.Vector3(1, 1, 1), col = new THREE.Color(), loin = new THREE.Matrix4().makeTranslation(0, -500, 0);
  for (const n of Object.keys(M)) { const g = M[n], l = (lots[n] = { im: [], libres: [], n: 0, freins: null }); const add = (geo, mat) => { const im = new THREE.InstancedMesh(geo, mat, MAX); im.count = 0; im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true; scene.add(im); l.im.push(im); return im; }; add(g.corps, peint); if (g.restRoues) { add(g.restRoues, det); add(g.phares, mPh); l.freins = add(g.feux, lum(0xffffff)); } if (n === 'police') add(new THREE.BoxGeometry(1.1, 0.12, 0.28).translate(0, 1.5, -0.3), bleu); }
  const ids = new Map(); let suivant = 1;
  const flotte = { /* mêmes champs que la vraie flotte, vides */ v: [], P: [],
    ajoute(modele, couleur) { const nom = M[modele] ? modele : /camion|fourg/.test(modele) ? 'utilitaire' : 'berline', l = lots[nom], k = l.libres.length ? l.libres.pop() : l.n < MAX ? l.n++ : -1; const id = suivant++; ids.set(id, { nom, k }); if (k >= 0) { for (const im of l.im) { im.count = Math.max(im.count, l.n); im.setMatrixAt(k, loin); } l.im[0].setColorAt(k, col.set(couleur || '#ffffff')); l.im[0].instanceColor.needsUpdate = true; } return id; },
    pose(id, o) { const c = ids.get(id); if (!c || c.k < 0) return; const l = lots[c.nom]; e.set(-(o.tang || 0), o.cap, o.roul || 0); m4.compose(p.set(o.x, o.y, o.z), q.setFromEuler(e), un); for (const im of l.im) { im.setMatrixAt(c.k, m4); im.instanceMatrix.needsUpdate = true; } if (l.freins) { l.freins.setColorAt(c.k, col.setRGB(o.frein ? 1.6 : 0.2, 0.02, 0.02)); l.freins.instanceColor.needsUpdate = true; } },
    retire(id) { const c = ids.get(id); if (!c) return; ids.delete(id); if (c.k < 0) return; const l = lots[c.nom]; for (const im of l.im) { im.setMatrixAt(c.k, loin); im.instanceMatrix.needsUpdate = true; } l.libres.push(c.k); },
  };
  let nuit = 0;
  return {
    secours: true, modeles: Object.keys(M).filter((m) => m !== 'police'), flotte,
    joueur(modele, couleur) {
      const g = M[modele] || M.berline, groupe = new THREE.Group(); groupe.rotation.order = 'YXZ'; const pt = peint.clone(); pt.color.set(couleur); const caisse = new THREE.Group(); groupe.add(caisse);
      for (const [geo, m] of [[g.corps, pt], [g.reste, det]]) { if (!geo) continue; /* deux-roues : tout est dans le corps */ const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; caisse.add(o); }
      const mp = lum(0x999999), mf = lum(0x3a0608); if (g.phares) caisse.add(new THREE.Mesh(g.phares, mp), new THREE.Mesh(g.feux, mf));
      const roues = (g.roues || []).map(([x, y, z], i) => { const a = new THREE.Group(), b = new THREE.Mesh(g.roue, det); a.position.set(x, y, z); b.castShadow = true; a.add(b); a.userData = { y, av: i < 2, b }; groupe.add(a); return a; });
      const sp = new THREE.SpotLight(0xfff0d8, 0, 55, 0.55, 0.7, 1.3); sp.position.set(0, 0.75, g.p.L / 2 - 0.2); sp.target.position.set(0, 0.1, 16); caisse.add(sp, sp.target);
      return { groupe, gabarit: g.p, places: [{ x: 0.38, y: 0.5, z: 0.05, oeil: [0.37, g.p.tole ? 1.45 : 1.16, 0.15] }], portes: [], peins(c) { pt.color.set(c); },
        maj(dt, s) { for (let i = 0; i < 4; i++) { const a = roues[i], u = a.userData; if (u.av) a.rotation.y = s.braquage || 0; u.b.rotation.x = s.tour_roue || 0; a.position.y = u.y + (s.roues?.[i] || 0); } mf.color.setRGB(s.frein > 0 ? 1.8 : 0.1 + nuit * 0.5, 0.02, 0.02); const ph = s.phares ? 1 : 0; mp.color.setRGB(0.5 + ph * 2, 0.5 + ph * 1.9, 0.5 + ph * 1.6); sp.intensity = ph * nuit * 500; }, dispose() { pt.dispose(); mp.dispose(); mf.dispose(); } };
    },
    maj(dt) { this.t = (this.t || 0) + dt; bleu.color.setHex(Math.floor(this.t * 6) % 2 ? 0x1840ff : 0xa8bcff); }, ambiance(a) { nuit = a.nuit; mPh.color.setScalar(0.5 + a.nuit * 1.6); }, dispose() {},
  };
}
