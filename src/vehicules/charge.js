// Chargement des modèles à la demande : un fichier par carrosserie, plus la bibliothèque de roues et les accessoires de toit.
// Les niveaux de la circulation (L0, L1, L2) sont rangés dans deux grandes géométries communes ; le modèle détaillé (H) n'est décodé que pour le joueur.
import * as THREE from 'three';
import { chargeGLBTampon } from '../core/glb.js';
import { mesurePieces } from './debris.js';
import { prepareCoque } from './parties.js';
import { PIECES } from './trame.js';
import FICHES from './fiches.js';
import { conducteur, passagers } from './mannequins.js';
const v = new THREE.Vector3(), nm = new THREE.Matrix3();
/** maillage compressé -> tableaux prêts à ranger dans une Reserve ; positions en mètres */
export function tableaux(mesh) {
  const g = mesh.geometry, A = g.attributes, p = A.position, n = p.count, P = new Float32Array(n * 3), N = new Int8Array(n * 4); mesh.updateMatrixWorld(true); nm.getNormalMatrix(mesh.matrixWorld);
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; v.fromBufferAttribute(A.normal, i).applyMatrix3(nm).normalize(); N[i * 4] = Math.round(v.x * 127); N[i * 4 + 1] = Math.round(v.y * 127); N[i * 4 + 2] = Math.round(v.z * 127); }
  const q = (a, norme) => { const o = new Uint8Array(n * 4); if (a) for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) o[i * 4 + k] = norme ? Math.round(a.getComponent(i, k) * 255) : a.getComponent(i, k); return o; }, U = new Float32Array(n * 2); if (A.uv) for (let i = 0; i < n; i++) { U[i * 2] = A.uv.getX(i); U[i * 2 + 1] = A.uv.getY(i); }
  return { n, position: P, normal: N, aTeinte: q(A._teinte, true), aPbr: q(A._pbr, true), aCanal: q(A._canal, false), uv: U, index: g.index.array };
}
/** centres des optiques avant et arrière, d'après les feux portés par les sommets */
function lampes(m) {
  const P = m.position, C = m.aCanal, S = {}; let zav = -9, zar = 9; for (let i = 0; i < m.n; i++) { const c = C[i * 4], x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (z > zav) zav = z; if (z < zar) zar = z; if (c !== 1 && c !== 3) continue; const k = c + (x > .12 ? 'g' : x < -.12 ? 'd' : 'c'), s = S[k] ||= [0, 0, 0, 0]; s[0] += x; s[1] += y; s[2] += z; s[3]++; }
  const f = (k) => S[k] && S[k].slice(0, 3).map((q) => q / S[k][3]); return { av: [f('1g'), f('1d'), f('1c')].filter(Boolean), ar: [f('3g'), f('3d'), f('3c')].filter(Boolean), zav, zar };
}
const souffle = () => new Promise((ok) => setTimeout(ok, 0)); // rend la main entre deux maillages : un modèle qui arrive en route ne doit pas faire sauter d'image
const lit = async (buf, garde) => { const g = await chargeGLBTampon(buf), o = {}, l = []; g.scene.traverse((m) => { if (m.isMesh && (!garde || garde(m.name))) l.push(m); }); for (const m of l) { await souffle(); o[m.name] = tableaux(m); } return o; };
/** le même maillage sans une pièce : le disque flou du rotor ne doit pas faire d'ombre */
const sansPiece = (m, nom) => { const p = PIECES.indexOf(nom), I = m.index, k = []; for (let i = 0; i < I.length; i += 3) if (m.aCanal[I[i] * 4 + 2] !== p) k.push(I[i], I[i + 1], I[i + 2]); return { ...m, index: new Uint32Array(k) }; };
export class Chargeur {
  static fiche(n) { return FICHES[n]; }
  /** corps, vitres : réserves communes de la flotte */
  constructor(ctx, corps, vitres) { this.ctx = ctx; this.dossier = (ctx.base || '') + 'assets/vehicules/'; this.corps = corps; this.vitres = vitres; this.M = new Map(); this.roues = {}; this.roues3 = {}; this.toits = {}; this.octets = 0; this.details = new Map(); }
  async telecharge(nom, priorite = 0) { const u = this.dossier + nom + '.glb', fl = this.ctx.flux || this.ctx.jeu?.flux; const b = await (fl ? fl.telecharge(u, { priorite }) : fetch(u).then((r) => { if (!r.ok) throw new Error(`${u} : ${r.status}`); return r.arrayBuffer(); })); this.octets += b.byteLength; return b; }
  async communs() {
    const [r, a] = await Promise.all([this.telecharge('roues', 3), this.telecharge('accessoires', 3).catch(() => null)]); const R = await lit(r); this.bufRoues = R; for (const [k, m] of Object.entries(R)) if (k.endsWith('_2')) this.roues[k.slice(0, -2)] = this.corps.ajoute(m); else if (k.endsWith('_3')) this.roues3[k.slice(0, -2)] = m;
    if (a) for (const [k, m] of Object.entries(await lit(a))) this.toits[k] = Object.assign(this.corps.ajoute(m), { tab: m });
  }
  pret(nom) { const m = this.M.get(nom); return m?.pret ? m : null; }
  /** demande un modèle ; le même appel deux fois rend la même promesse */
  demande(nom, priorite = 0) {
    let m = this.M.get(nom); if (m) return m.p; const fiche = FICHES[nom]; if (!fiche) return Promise.reject(new Error('véhicule inconnu : ' + nom)); m = { nom, fiche, pret: false }; this.M.set(nom, m);
    m.p = this.telecharge(nom, priorite).then(async (b) => { m.buf = b; const o = await lit(b, (k) => !k.startsWith('H')); m.lampes = lampes(o.L0); m.L0 = this.corps.ajoute(o.L0); m.L1 = this.corps.ajoute(o.L1); m.L2 = this.corps.ajoute(o.L2); if (fiche.helico) m.O = this.corps.ajoute(sansPiece(o.L1, 'mobile4')); if (o.L0_v) m.V0 = this.vitres.ajoute(o.L0_v); { const f = { nom, ...fiche }, a = conducteur(f), b = passagers(f); if (a) m.homme = this.corps.ajoute(a); if (b) m.gens = this.corps.ajoute(b); } m.coque = prepareCoque({ P: o.L2.position, F: o.L2.index, C: o.L2.aCanal }); m.pieces = mesurePieces(o.L0); m.rayon = Math.hypot(fiche.longueur, fiche.hauteur) / 2 + .3; m.pret = true; return m; }).catch((e) => { this.M.delete(nom); console.warn('[vehicules]', e.message); throw e; });
    return m.p;
  }
  /** modèle détaillé, pour le joueur : { H, H_v } (ou null s'il n'existe pas) ; on garde les quatre derniers */
  async detail(nom) { if (this.details.has(nom)) { const d = this.details.get(nom); this.details.delete(nom); this.details.set(nom, d); return d; } const p = this.demande(nom, 2).then((m) => (m.fiche.tri.H ? lit(m.buf, (k) => k.startsWith('H')) : null)); this.details.set(nom, p); if (this.details.size > 4) this.details.delete(this.details.keys().next().value); return p; }
}
export { FICHES };
