// Les armes que l'on voit : chargement des modèles, pièces mobiles (culasse, pompe, verrou, barillet, chien, chargeur, détente), accessoires montés, versions de loin en instances.
//   const A = await Arsenal.cree(ctx);   const m = await A.montre('pistolet', { accessoires: ['silencieux'], teinte });   m.groupe (Object3D, repère de l'arme) ; m.tir(); m.recharge(1.7, vide); m.maj(dt); m.point('bouche', v3)
import * as THREE from 'three';
import { chargeGLB, chargeGLBTampon } from '../core/glb.js';
import { creerMatiere, chargeDetails, regleTeinte } from './matiere.js';
import { TEINTES } from './catalogue.js';
import POINTS from './points.js';
import { PRISES } from './prises.js';
const LUEURS = { impulsion: [0x59b4ff, 5], bombe: [0xff2a12, 7], lampe: [0xfff1d8, 9], laser: [0xff1a10, 9], point_rouge: [0xff2010, 4] };
// mouvement de chaque pièce : course (m) ou angle (rad) ; culasse : recul le long du canon
export const JEU = {
  pistolet: { culasse: 0.031, canon: 0.004, chien: -0.9, detente: 0.35, chargeur: [0, -0.16, -0.034] }, gros_pistolet: { culasse: 0.040, chien: -1.1, detente: 0.35, chargeur: [0, -0.18, -0.027] }, revolver: { barillet: Math.PI / 3, chien: -0.95, detente: 0.45, tombe: 0.052 }, impulsion: { detente: 0.35, chargeur: [0, 0.01, 0.10] },
  pm: { culasse: 0.055, detente: 0.35, chargeur: [0, -0.20, 0] }, pompe: { pompe: 0.088, culasse: 0.060, detente: 0.35 }, assaut: { culasse: 0.045, levier: 0.045, detente: 0.35, chargeur: [0, -0.20, 0.05] }, carabine: { culasse: 0.045, detente: 0.35, chargeur: [0, -0.14, 0] },
  precision: { verrou: [1.05, 0.082], detente: 0.35, chargeur: [0, -0.13, 0] }, mitrailleuse: { culasse: 0.040, couvercle: 1.25, detente: 0.35, chargeur: [0.16, -0.12, 0], bande: [0.10, 0.02, 0] }, lance_grenades: { barillet: Math.PI / 3, detente: 0.35 }, lance_roquettes: { detente: 0.35, chargeur: [0, 0, 0.40] },
};
const CEINTURE = [0.02, -0.34, 0.02]; // où la main gauche va chercher le chargeur neuf (repère de l'arme, voir gaucheRecharge dans src/gens/corps.js)
const lisse = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const PIECE = (cle, p) => POINTS[cle]?.pivots?.[p] || [0, 0, 0];

const ACCESSOIRES = new Set(['point_rouge', 'lunette', 'silencieux', 'lampe', 'laser']);
export class Arsenal {
  static async cree(ctx, dossier = (ctx.base || '') + 'assets/armes/') { const a = new Arsenal(ctx, dossier); await a.prepare(); return a; }
  constructor(ctx, dossier) { this.ctx = ctx; this.dossier = dossier; this.cache = new Map(); this.pret = false; this.vues = new Set(); this.prets = []; this.fichiers = new Map(); this.tour = 0; this.enCours = 0; }
  async prepare() { this.details = await chargeDetails(this.dossier + 'details.webp', this.ctx.renderer || this.ctx.R?.renderer); this.pret = true; }
  existe(cle) { return !!POINTS[cle]; }
  /** le fichier d'une arme, gardé tel quel (100 à 250 Ko) : une arme rangée puis reprise n'attend pas le réseau */
  fichier(cle) { if (!this.fichiers.has(cle)) this.fichiers.set(cle, fetch(this.dossier + cle + '.glb').then((r) => { if (!r.ok) throw new Error(cle + '.glb : ' + r.status); return r.arrayBuffer(); }).catch((e) => { this.fichiers.delete(cle); throw e; })); return this.fichiers.get(cle); }
  /** géométries et masque d'une arme (partagés) */
  charge(cle) {
    if (!this.cache.has(cle)) this.cache.set(cle, this.fichier(cle).then((b) => chargeGLBTampon(b)).then((g) => { const P = {}; let masque = null; g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (!o.isMesh) return; const q = o.geometry; if (!o.matrixWorld.equals(ID)) deplace(q, o.matrixWorld); if (!q.attributes.uv) q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2)); P[o.name] = q; masque ||= o.material.aoMap; }); if (masque) { masque.anisotropy = 4; masque.colorSpace = THREE.NoColorSpace; } const d = { cle, P, masque, fiche: g.parser.json.asset.extras?.fiche || {} }; this.prets.push(d); return d; }).catch((e) => { this.cache.delete(cle); throw e; }));
    const p = this.cache.get(cle); p.then((d) => { d.vu = ++this.tour; }, () => {}); return p;
  }
  /** toutes les pièces en un seul maillage : armes des autres personnages (un appel de dessin au lieu de six) */
  fusion(d) {
    if (d.tout) return d.tout; const G = Object.entries(d.P).filter(([n]) => n !== 'verre' && n !== 'tesson').map((x) => x[1]); let nv = 0, ni = 0; for (const g of G) { nv += g.attributes.position.count; ni += g.index.count; } const g = new THREE.BufferGeometry(), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); for (const [n, k] of [['position', 3], ['normal', 3], ['uv', 2], ['_mat', 4]]) { const s0 = G[0].attributes[n], a = new (n === '_mat' ? Uint8Array : Float32Array)(nv * k); let o = 0; for (const h of G) { const b = h.attributes[n]; for (let i = 0; i < b.count; i++, o += k) { a[o] = b.getX(i); a[o + 1] = b.getY(i); if (k > 2) a[o + 2] = b.getZ(i); if (k > 3) a[o + 3] = b.getW(i); } } void s0; g.setAttribute(n, new THREE.BufferAttribute(a, k)); }
    let o = 0, v0 = 0; for (const h of G) { const a = h.index.array; for (let i = 0; i < a.length; i++) I[o++] = a[i] + v0; v0 += h.attributes.position.count; } g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); return (d.tout = g);
  }
  async montre(cle, o = {}) { this.enCours++; try { const d = await this.charge(cle), acc = []; for (const k of o.accessoires || []) if (k !== 'chargeur_long' && this.existe(k)) acc.push([k, await this.charge(k).catch(() => null)]); const m = new ArmeVue(this, d, acc, o); this.vues.add(m); return m; } finally { this.enCours--; } }
  libere(m) { this.vues.delete(m); m.dispose(); }
  /** Mémoire de la carte graphique : 5 Mo par arme à feu. On n'y garde que les armes qu'on voit et les deux dernières servies ; les autres sont rendues en entier et refaites depuis leur fichier quand on les reprend
      (JEU ferme les images déjà envoyées, src/jeu/regime.js : une texture seulement rendue ne pourrait plus y retourner) */
  menage(garde = 2) {
    if (this.enCours) return; const vus = new Set(); for (const m of this.vues) for (const d of m.sources) vus.add(d); let n = 0;
    for (const d of this.prets.filter((d) => !vus.has(d)).sort((a, b) => b.vu - a.vu)) { if (!ACCESSOIRES.has(d.cle) && n++ < garde) continue; d.masque?.dispose(); for (const g of Object.values(d.P)) g.dispose(); d.tout?.dispose(); this.cache.delete(d.cle); this.prets.splice(this.prets.indexOf(d), 1); }
  }
  dispose() { for (const m of [...this.vues]) this.libere(m); this.details?.dispose(); }
}
const ID = new THREE.Matrix4(), v = new THREE.Vector3(), q0 = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
/** déquantifie : applique la matrice du nœud aux positions (les normales n'en ont pas besoin : échelle uniforme) */
function deplace(g, m) { const p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); a[i * 3] = v.x; a[i * 3 + 1] = v.y; a[i * 3 + 2] = v.z; } g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.computeBoundingSphere(); g.computeBoundingBox(); }

export class ArmeVue {
  constructor(A, d, acc, o) {
    this.A = A; this.cle = d.cle; this.d = d; this.jeu = JEU[d.cle] || {}; this.groupe = new THREE.Group(); this.groupe.name = 'arme_' + d.cle; this.pieces = {}; this.mats = []; this.t = 0; this.tT = 9; this.tP = 9; this.R = null; this.tourne = 0; this.vise = 0; this.ouvert = false; this.reste = o.reste ?? 1; this.acc = acc.map((x) => x[0]); this.sources = [d, ...acc.map((x) => x[1]).filter(Boolean)];
    const teinte = d.fiche.teinte, l = LUEURS[d.cle], mat = (this.mat = creerMatiere(A.ctx, A.details, { masque: d.masque, teinte, usure: (o.usure ?? 0.45) * (d.fiche.usure ?? (d.cle === 'grenade' || d.cle === 'fumigene' ? 0.25 : 1)), lueur: l?.[0], force: l?.[1] })); this.mats.push(mat); this.teinteBase = teinte; this.regleTeinte(o.teinte);
    if (o.simple) { this.met('tout', A.fusion(d), mat, [0, 0, 0]); if (d.P.verre) this.met('verre', d.P.verre, this.vitre(d), [0, 0, 0]); } else for (const [n, g] of Object.entries(d.P)) this.met(n, g, n === 'verre' ? this.vitre(d) : mat, PIECE(d.cle, n));
    for (const [k, a] of acc) if (a) { const p = this.ancre(k); if (!p) continue; const L = LUEURS[k], m = creerMatiere(A.ctx, A.details, { masque: a.masque, usure: 0.35, lueur: L?.[0], force: L?.[1] }); this.mats.push(m); const G = new THREE.Group(); G.position.set(...p); for (const [n, g] of Object.entries(a.P)) { const x = new THREE.Mesh(g, n === 'verre' ? this.vitre(a) : m); x.castShadow = n !== 'verre'; x.receiveShadow = true; G.add(x); } (k === 'point_rouge' || k === 'lunette' ? this.pieces.culasse && /pistolet/.test(d.cle) && d.cle === 'pistolet' ? this.pieces.culasse.o : this.groupe : this.groupe).add(G); if (G.parent !== this.groupe) { const c = PIECE(d.cle, 'culasse'); G.position.set(p[0] - c[0], p[1] - c[1], p[2] - c[2]); } this.pieces['+' + k] = { o: G, p: G.position.clone() }; }
    if (o.accessoires?.includes('chargeur_long') && this.pieces.chargeur) this.pieces.chargeur.o.scale.y = 1.32; this.silence = o.accessoires?.includes('silencieux');
  }
  vitre(d) { const m = creerMatiere(this.A.ctx, this.A.details, { masque: d.masque, transparent: true, opacite: 0.42, double: true, usure: 0 }); this.mats.push(m); return m; }
  met(n, g, mat, p) { const o = new THREE.Group(), x = new THREE.Mesh(g, mat); o.position.set(...p); x.position.set(-p[0], -p[1], -p[2]); x.castShadow = !mat.transparent; x.receiveShadow = true; if (mat.transparent) x.renderOrder = 5; o.add(x); this.groupe.add(o); this.pieces[n] = { o, p: o.position.clone() }; }
  ancre(k) { const P = POINTS[this.cle]?.points || {}; return { point_rouge: P.lunette, lunette: P.lunette, silencieux: P.silencieux || P.bouche, lampe: P.dessous, laser: P.dessous }[k]; }
  regleTeinte(k) { const t = TEINTES[k]; regleTeinte(this.mat.userData.u, t?.c || this.teinteBase || null, t?.metal || 0); }
  /** point nommé de l'arme dans le repère du monde (bouche, ejection, visee, main_g…) */
  point(n, out = new THREE.Vector3()) { const p = n === 'bouche' && this.silence ? [0, 0, 0.165].map((x, i) => x + (POINTS[this.cle].points.bouche?.[i] || 0)) : POINTS[this.cle]?.points?.[n]; out.set(...(p || [0, 0, 0])); this.groupe.updateWorldMatrix(true, false); return out.applyMatrix4(this.groupe.matrixWorld); }
  axe(out = new THREE.Vector3()) { this.groupe.updateWorldMatrix(true, false); return out.setFromMatrixColumn(this.groupe.matrixWorld, 2).normalize(); }
  /** un coup part. dernier : la culasse reste ouverte */
  tir({ dernier = false, pompe = 0 } = {}) { this.tT = 0; this.ouvert = dernier; this.tP = pompe ? -pompe : 9; if (this.jeu.barillet) this.tourne++; }
  /** duree en secondes ; vide : la culasse repart à la fin ; coup : une cartouche à la fois */
  recharge(duree, { vide = false, coup = false } = {}) { this.R = { t: 0, d: duree, vide, coup }; }
  annule() { this.R = null; }
  maj(dt) {
    this.t += dt; this.tT += dt; this.tP += dt; const P = this.pieces, J = this.jeu, t = this.tT, R = this.R; let c = t < 0.022 ? t / 0.022 : t < 0.085 ? 1 - (t - 0.022) / 0.063 : 0, chien = 0, ouv = 0;
    if (this.ouvert && t > 0.022) c = 1; if (R) { R.t += dt; const k = R.t / R.d; if (R.vide && k < 0.86) c = 1; else if (R.vide) { c = 1 - lisse(0.86, 0.90, k); this.ouvert = false; } if (k >= 1) { this.R = null; this.ouvert = false; } ouv = lisse(0.04, 0.16, k) * (1 - lisse(0.84, 0.96, k)); }
    if (P.culasse && typeof J.culasse === 'number') { let k = c; if (J.pompe) k = this.course; P.culasse.o.position.z = P.culasse.p.z - J.culasse * (k || 0); } if (P.levier) P.levier.o.position.z = P.levier.p.z - J.levier * (R?.vide ? lisse(0.80, 0.86, R.t / R.d) * (1 - lisse(0.88, 0.92, R.t / R.d)) : 0); if (P.canon && J.canon) P.canon.o.position.z = P.canon.p.z - J.canon * c;
    if (J.pompe) { const p = this.tP; this.course = p > 0 && p < 0.42 ? (p < 0.17 ? lisse(0, 0.17, p) : 1 - lisse(0.20, 0.40, p)) : R?.vide && !R.coup ? lisse(0.6, 0.75, R.t / R.d) * (1 - lisse(0.8, 0.95, R.t / R.d)) : 0; if (P.pompe) P.pompe.o.position.z = P.pompe.p.z - J.pompe * this.course; }
    if (P.verrou) { const p = this.tP, r = J.verrou[0], l = J.verrou[1], a = p > 0 && p < 0.95 ? lisse(0, 0.18, p) * (1 - lisse(0.74, 0.92, p)) : 0, b = p > 0 && p < 0.95 ? lisse(0.18, 0.40, p) * (1 - lisse(0.50, 0.74, p)) : 0; P.verrou.o.rotation.z = -r * a; P.verrou.o.position.z = P.verrou.p.z - l * b; this.course = b; }
    if (P.chien) { chien = t < 0.03 ? 0 : J.barillet ? 0 : 1; if (J.barillet) chien = this.vise * 0.0; P.chien.o.rotation.x = J.chien * (J.barillet ? (t < 0.02 ? 1 - t / 0.02 : 0) + (t > 0.16 && this.arme ? 1 : 0) : chien); }
    if (P.barillet) { const but = -this.tourne * J.barillet; this.angB = (this.angB ?? 0) + (but - (this.angB ?? 0)) * Math.min(1, dt * 28); P.barillet.o.rotation.z = this.angB; if (J.tombe) { P.barillet.o.position.x = P.barillet.p.x + J.tombe * ouv * 0.72; P.barillet.o.position.y = P.barillet.p.y - J.tombe * ouv * 0.5; } else P.barillet.o.position.x = P.barillet.p.x + 0.07 * ouv; }
    if (P.detente) P.detente.o.rotation.x = J.detente * (t < 0.05 ? 1 : Math.max(0, 1 - (t - 0.05) * 9)); if (P.couvercle) P.couvercle.o.rotation.x = J.couvercle * ouv;
    // chargeur : tombe, puis un neuf remonte avec la main gauche
    if (P.chargeur && J.chargeur) { const o = P.chargeur.o, p = P.chargeur.p, D = J.chargeur; if (R && !R.coup) { const k = R.t / R.d; if (k < 0.32) { const a = lisse(0.10, 0.32, k), g = a * a; o.position.set(p.x + D[0] * a, p.y + D[1] * a - 0.9 * g * a, p.z + D[2] * a); o.visible = k < 0.31; } else { const m = D[2] < 0.3 && PRISES[this.cle]?.chargeur, a = 1 - lisse(0.45, 0.80, k); o.visible = k > 0.45; if (m) o.position.set(p.x + (CEINTURE[0] - m[0]) * a, p.y + (CEINTURE[1] - m[1]) * a, p.z + (CEINTURE[2] - m[2]) * a); else o.position.set(p.x + D[0] * a, p.y + D[1] * a, p.z + D[2] * a); } if (P.bande) { P.bande.o.visible = k > 0.7 || k < 0.1; } } else { o.visible = !(this.cle === 'lance_roquettes' && this.reste <= 0); o.position.copy(p); if (P.bande) P.bande.o.visible = this.reste > 0; } }
  }
  /** usure visible, 0 neuf … 1 */
  regleUsure(x) { for (const m of this.mats) m.userData.u.aUsure.value = x; }
  dispose() { this.groupe.removeFromParent(); for (const m of this.mats) m.dispose(); }
}

/** Armes des autres vues de loin (≈ 400 triangles) : une instance par arme, un appel par modèle présent. */
export class Lointaines {
  constructor(A, max = 24) { this.A = A; this.max = max; this.g = new Map(); this.l = new Map(); this.groupe = new THREE.Group(); this.groupe.name = 'armes_loin'; A.ctx.scene.add(this.groupe); }
  async charge() { const g = await chargeGLB(this.A.dossier + 'loin.glb'); g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { if (o.isMesh) { if (!o.matrixWorld.equals(ID)) deplace(o.geometry, o.matrixWorld); const n = o.geometry.attributes.position.count; if (!o.geometry.attributes.uv) o.geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); this.g.set(o.name, o.geometry); } }); this.mat = creerMatiere(this.A.ctx, this.A.details, { usure: 0.3 }); return this; }
  debut() { for (const m of this.l.values()) m.count = 0; }
  met(cle, matrice) { let m = this.l.get(cle); if (!m) { const g = this.g.get(cle); if (!g) return; m = new THREE.InstancedMesh(g, this.mat, this.max); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; m.count = 0; m.name = 'armes_loin'; this.l.set(cle, m); this.groupe.add(m); } if (m.count < this.max) m.setMatrixAt(m.count++, matrice); }
  fin() { for (const m of this.l.values()) { m.visible = m.count > 0; if (m.count) m.instanceMatrix.needsUpdate = true; } }
  dispose() { this.groupe.removeFromParent(); for (const m of this.l.values()) m.dispose(); this.mat?.dispose(); }
}
void q0; void X; void Z;
