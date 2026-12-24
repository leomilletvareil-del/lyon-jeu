// Circulation, véhicules garés, police… : trois niveaux de détail, un appel de dessin par niveau quel que soit le nombre de modèles. Les listes sont réécrites à chaque image.
import * as THREE from 'three';
import { meteo, temps } from './matieres.js';
import { Lot } from './lots.js';
import { FIXE, OPTIONS, PIECES, texelPiece, glisse } from './trame.js';
import { MODELES, finition, JANTES, metsPeinture, teinteDe } from './catalogue.js';
import { Casse } from './casse.js';
import { Traine } from './traine.js';
import { habille } from './atelier.js';
const SEUILS = { haute: [20, 58, 420, 75], moyenne: [12, 38, 300, 45], legere: [7, 24, 190, 0] };
const _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _m = new THREE.Matrix4(), _f = new THREE.Frustum(), _sp = new THREE.Sphere(), _t = new THREE.Matrix4();
const hz = (g, k) => { const x = Math.sin(g * 1271.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
/** transports dont la salle est éclairée la nuit, quand ils roulent */
const ECLAIRES = /^(bus|trolleybus|tram_|train_|metro|funiculaire|marche)/;
/** écrit la ligne fixe d'un véhicule : peinture, identité, gabarit, roues, articulations */
export function ecritIdentite(reg, l, v, d = MODELES[v.modele] || {}) {
  const f = v.fiche, T = FIXE; metsPeinture(reg, l, v); let bits = 0; for (const o of v.options) if (OPTIONS[o]) bits += 2 ** OPTIONS[o]; reg.met(l, T.IDENT, v.graine, d.livree || 0, bits, v.usure || 0);
  const j = v.teinteJante; reg.met(l, T.ROUES, f.rouesW || .22, j ? j[0] : -1, j ? j[1] : 0, j ? j[2] : 0); reg.met(l, T.GABARIT, f.largeur, f.hauteur, f.longueur, 0); { const e = ECLAIRES.test(v.modele); reg.met(l, T.NEON, e ? .95 : 0, e ? .90 : 0, e ? .80 : 0, e ? 1 + (v.girouette === undefined ? 0 : 1 + v.girouette) : 0); } for (let i = 0; i < 8; i++) { const r = f.roues?.[i]; if (r) reg.met(l, T.ROUE + i, r[0], r[1], r[2], r[3] || f.rayonRoue); else reg.met(l, T.ROUE + i, 0, 0, 0, 0); }
  if (f.deuxRoues) reg.met(l, T.CASSE, 0, 0, 0, 1); if (f.pedalier) reg.met(l, T.ROUE + 6, ...f.pedalier); // « roue » 7 : manivelles, qui tournent avec le développement du vélo
  if (d.toit && f.toit) reg.met(l, T.ROUE + 7, f.toit[0], f.toit[1], f.toit[2], .33);
  for (let i = 0; i < PIECES.length; i++) { const p = f.pieces?.[PIECES[i]], k = texelPiece(i); if (p) { reg.met(l, k, p.pivot[0], p.pivot[1], p.pivot[2], i === 11 ? p.rapport ?? -5.5 : i === 13 && f.deuxRoues ? p.angle : 0); reg.met(l, k + 1, p.axe[0], p.axe[1], p.axe[2], f.helico && PIECES[i] === 'mobile4' ? 0 : glisse(f, PIECES[i])); } else { reg.met(l, k, 0, 0, 0, 0); reg.met(l, k + 1, 0, 1, 0, 1); } }
}
/** tire au sort ce qui distingue un véhicule de son voisin : jantes, options, usure */
export function personnalise(modele, graine, fiche, o = {}) {
  const d = MODELES[modele] || {}, opt = new Set(d.options || []); if (o.options) for (const k of o.options) opt.add(k); else for (const [k, p] of Object.entries(d.hasard || {})) if (hz(graine, k.length * 7 + k.charCodeAt(0)) < p) opt.add(k);
  const js = JANTES[d.jantes || 'voiture'] || [], jante = o.jante || (js.length && hz(graine, 3) < .45 ? js[Math.floor(hz(graine, 4) * js.length)] : fiche.style), v = hz(graine, 8);
  return { options: opt, jante, usure: o.usure ?? (d.age ? Math.max(0, hz(graine, 5) * d.age) : v > .93 ? (v - .93) * 6 : 0), salete: o.salete ?? .10 + .60 * hz(graine, 7) ** 2, teinteJante: o.teinteJante || (hz(graine, 9) < .14 ? [.015, .015, .017] : null) };
}
/** Ce qu'on dessine à la place d'un modèle pas encore chargé : le plus semblable des modèles présents (même genre, taille proche), à sa place et à sa couleur ; null s'il n'y en a pas, et alors on ne dessine rien du tout (ni ombre, ni feux). */
export function doublure(charge, v) {
  const d = MODELES[v.modele] || {}, fiche = charge.constructor.fiche, f = v.fiche; let nom = null, s = .45; if (!f) return null;
  for (const [k, m] of Object.entries(MODELES)) { if (m.cache || m.livree || m.toit || !m.deuxRoues !== !d.deuxRoues || (m.physique || 'voiture') !== (d.physique || 'voiture') || !charge.pret(m.fichier)) continue; const g = fiche(m.fichier), e = Math.abs(Math.log(g.longueur / f.longueur)) + Math.abs(Math.log(g.hauteur / f.hauteur)); if (e < s) { s = e; nom = k; } }
  if (!nom) return null; const g = fiche(MODELES[nom].fichier); return { ...personnalise(nom, v.graine, g), id: v.id, l: v.l, modele: nom, graine: v.graine, peinture: v.peinture, fiche: g, mod: charge.pret(MODELES[nom].fichier) };
}
/** ombre de contact d'un véhicule : gabarit posé au sol [longueur, largeur], ou null (bateau, engin en vol) */
export function emprise(f, modele, y, sol) { const u = MODELES[modele]?.usage; if (u === 'eau') return null; if (u === 'air') return sol === undefined || y - sol < .5 ? [Math.min(f.longueur, 3.4), 1.7] : null; return [f.longueur, f.largeur * (f.deuxRoues ? .8 : .93)]; }
export class Flotte {
  constructor(ctx, reg, charge, corps, vitres, mats, effets) {
    this.ctx = ctx; this.reg = reg; this.charge = charge; this.effets = effets; this.v = []; this.libres = []; this.nombre = 0; this.urg = []; this.gy = new Map(); this.seuils = SEUILS[ctx.niveau] || SEUILS.haute; this.stats = { proches: 0, moyens: 0, lointains: 0, triangles: 0 }; const sc = ctx.scene;
    this.P = [new Lot(sc, corps, mats.vernis, reg, 256), new Lot(sc, corps, mats.simple, reg, 196), new Lot(sc, corps, mats.loin, reg, 400)]; this.V = new Lot(sc, vitres, mats.vitre, reg, 64, { ordre: 3 }); this.O = this.seuils[3] ? new Lot(sc, corps, mats.loin, reg, 144, { ombre: true, nom: 'vehicules_ombre' }) : null; this.debris = []; const W = ctx.monde; this.sol = W?.h ? (x, z, y) => W.h(x, z, y) : null;
  }
  /** Ajoute un véhicule ; couleur : '#rrggbb' ou { couleur, finition, couleur2, motif }. opts : { graine, salete, options, jante, usure, casse } */
  ajoute(modele, couleur, opts = {}) {
    let d = MODELES[modele]; if (!d) { modele = 'compacte'; d = MODELES.compacte; } const id = this.libres.length ? this.libres.pop() : this.v.length, l = this.reg.prend(), graine = opts.graine ?? hz(this.tirages = (this.tirages || 0) + 1, 1), fiche = this.charge.constructor.fiche(d.fichier);
    const v = (this.v[id] = { id, modele, l, fichier: d.fichier, fiche, graine, ...personnalise(modele, graine, fiche, opts), peinture: opts.peinture || finition(teinteDe(d, couleur, graine)), mod: this.charge.pret(d.fichier), doublure: null, vu: false, x: 0, y: -999, z: 0, cap: 0, niv: 2, dist: 0, tan: 0, rou: 0, casse: opts.casse || null, girouette: opts.girouette, M: new Float32Array(16), D: new Float32Array(16) });
    if (opts.tuning) habille(v, opts.tuning); if (l >= 0) { ecritIdentite(this.reg, l, v); if (v.casse) v.casse.lie(v, this.reg); }
    if (!v.mod) { v.doublure = doublure(this.charge, v); if (v.doublure && l >= 0) ecritIdentite(this.reg, l, v.doublure, d); this.charge.demande(d.fichier, opts.priorite || 0).then((m) => { if (this.v[id] !== v) return; v.mod = m; if (v.doublure) { v.doublure = null; if (l >= 0) { ecritIdentite(this.reg, l, v); v.casse?.lie(v, this.reg); } } }, () => {}); } v.D[2] = v.salete; this.nombre++; if (d.suite) v.traine = new Traine(this, modele, couleur, v); return id;
  }
  /** vantaux coulissants d'une rame : c = 'g' ou 'd', k = 0 fermés … 1 ouverts */
  coulisse(id, c, k) { const v = this.v[id], P = v?.fiche.pieces; if (!P || v.l < 0) return; for (const n of ['porte_av', 'porte_ar']) { const p = P[n + c]; if (p) this.reg.met(v.l, texelPiece(PIECES.indexOf(n + c)), p.pivot[0], p.pivot[1], p.pivot[2], p.angle * k); } }
  /** ouvre une pièce mobile (volet d'un camion-magasin) : k = 0 fermée … 1 ouverte */
  articule(id, nom, k) { const v = this.v[id], p = v?.fiche.pieces?.[nom], i = PIECES.indexOf(nom); if (p && v.l >= 0 && i >= 0) this.reg.met(v.l, texelPiece(i), p.pivot[0], p.pivot[1], p.pivot[2], p.angle * k); }
  /** cache des voyageurs figés (vrais personnages assis à leur place) : bas = places 0 à 19, haut = 20 à 39, un bit par place (mannequins.js, occupees) */
  masque(id, bas, haut = 0) { const v = this.v[id]; if (!v || v.l < 0 || (v.mb || 0) === bas && (v.mh || 0) === haut) return; v.mb = bas; v.mh = haut; this.reg.met(v.l, FIXE.ROUES, v.fiche.rouesW || .22, -1, bas, haut); }
  /** change les réglages de garage (atelier.js) d'un véhicule déjà posé */
  rhabille(id, T) { const v = this.v[id]; if (!v) return; habille(v, T, false); if (v.l < 0) return; ecritIdentite(this.reg, v.l, v); if (v.casse) v.casse.lie(v, this.reg); }
  /** ce véhicule a-t-il une carrosserie à l'écran ? Tant que c'est non, personne ne doit s'asseoir dedans. */
  dessine(id) { const v = this.v[id]; return !!v && v.l >= 0 && !!(v.mod || v.doublure); }
  /** casse d'un véhicule, créée au premier besoin */
  casse(id) { const v = this.v[id]; if (!v) return null; if (!v.casse) { v.casse = new Casse(v.fiche, v.modele); v.casse.lie(v, this.reg); } return v.casse; }
  pose(id, x, y, z, cap, o) {
    const v = this.v[id]; if (!v) return; if (v.vu) { const dx = x - v.x, dz = z - v.z; let d = Math.hypot(dx, dz); if (d < 4) { if (dx * Math.sin(cap) + dz * Math.cos(cap) < 0) d = -d; v.dist = (v.dist + d) % 6283; } }
    v.vu = true; v.x = x; v.y = y; v.z = z; v.cap = cap; const D = v.D; v.tan = o?.tangage || 0; v.rou = o?.roulis || 0; if (v.fiche.deuxRoues) { const seul = !o || (o.conduit !== undefined ? !o.conduit : o.vitesse === undefined); D[15] = seul && v.fiche.pieces?.mobile1 ? 1 : 0; const couche = seul && v.casse?.couche; if (couche) { v.rou = couche * 1.30; y += .17; D[15] = 0; } else if (D[15] && !v.rou) v.rou = -.14; } D[0] = v.dist; D[1] = o?.braquage || 0; v.conduit = !!o && (o.conduit !== undefined ? !!o.conduit : o.vitesse !== undefined); v.pf = o?.phares; if (o?.rotor !== undefined) v.rotor = o.rotor; D[5] = +(o?.frein || 0) > 0 ? 1 : 0; const c = o?.clignotant; D[6] = c === 'gauche' || c === 1 ? 1 : c === 'droite' || c === -1 ? -1 : c === 'detresse' || c === 2 ? 2 : 0; D[7] = o?.urgence ? 2 : (o?.vitesse || 0) < -.2 || o?.recul ? 1 : 0;
    let dy = 0, dt = 0, dr = 0; const k = v.casse; if (k) { const p = k.pneus; if (p[0] + p[1] + p[2] + p[3] > 0) { const h = v.fiche.rayonRoue * .17; dy = -(p[0] + p[1] + p[2] + p[3]) * h / 4; dt = -(p[0] + p[1] - p[2] - p[3]) * h / 2 / v.fiche.empattement; dr = v.fiche.voie ? -(p[0] + p[2] - p[1] - p[3]) * h / 2 / v.fiche.voie : 0; } for (let i = 0; i < 4; i++) D[8 + i] = p[i]; }
    D[12] = dt; D[13] = dr; D[14] = dy + (v.assiette || 0); _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(-v.tan, cap, v.rou)), _s); v.M.set(_m.elements); if (v.traine) v.traine.pose(x, y, z, cap, o, this.sol);
  }
  retire(id) { const v = this.v[id]; if (v) { v.traine?.retire(); this.reg.rend(v.l); v.casse?.delie(); this.v[id] = null; this.libres.push(id); this.nombre--; } }
  /** rotors d'un hélicoptère (rotor : 0..1) : pales, anticouple, disque flou au régime de vol */
  rotors(v, dt) { const f = v.fiche.pieces, R = this.reg, r = v.rotor || 0; if (!f?.mobile2 || (!r && !v.rotorAv)) return; v.rotorAv = r; const a = (v.aRotor = ((v.aRotor || 0) + dt * r * 41) % 6.2832); for (const [k, g] of [['mobile2', a], ['mobile3', (a * 7) % 6.2832], ['mobile4', 0]]) { const p = f[k], i = texelPiece(PIECES.indexOf(k)); if (!p) continue; R.met(v.l, i, p.pivot[0], p.pivot[1], p.pivot[2], g); R.met(v.l, i + 1, p.axe[0], p.axe[1], p.axe[2], k === 'mobile4' && r < .55 ? 0 : 1); } }
  /** nombre de roues réellement dessinées (celles qui sont arrachées n'y sont plus) */
  roues(lot, v, bib) { const g = bib[v.jante] || bib[v.fiche.style]; if (!g) return; const n = v.fiche.roues?.length || 0, a = v.casse?.rouesParties; for (let i = 0; i < n; i++) if (!a || !a[i]) lot.met(g, v.l, i + 1); }
  /** rampe lumineuse, lumineux de taxi : dessinés comme une « roue » n° 8 qui ne tourne pas */
  toit(lot, v) { const t = MODELES[v.modele]?.toit; if (t) lot.met(this.charge.toits[t], v.l, 8); }
  maj(dt, camera, joueurs = null) {
    camera.updateMatrixWorld(); _f.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth); const e = camera.matrixWorld.elements, cx = e[12], cy = e[13], cz = e[14], [s0, s1, s2, so] = this.seuils, nuit = Math.max(meteo.nuit.value, meteo.pluie.value > .3 ? .4 : 0), auto = nuit > .3 ? 2 : 1, ef = this.effets, zoom = 50 / Math.max(12, camera.fov || 50), R = this.reg, P = this.P, bib = this.charge.roues; let n0 = 0, n1 = 0, n2 = 0, caches = 0; const voile = this.cache && Math.abs(cx - (this.ox ?? 1e9)) + Math.abs(cy - this.oy) + Math.abs(cz - this.oz) < 6; this.ox = cx; this.oy = cy; this.oz = cz; // après un saut de caméra, on dessine tout une fois
    for (const p of P) p.debut(); this.V.debut(); this.O?.debut();
    for (const v of this.v) {
      const b = v && (v.doublure || v); if (!v || !v.vu || !b.mod || v.l < 0) continue; const dx = v.x - cx, dy = v.y - cy, dz = v.z - cz, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > s2) continue; const m = b.mod, f = b.fiche, D = v.D, mort = v.casse?.mort; if (D[7] > 1.5 && !mort && d < 110) this.urg.push([d, v, v.x, v.y, v.z, v.cap]); D[4] = mort ? 0 : v.pf === undefined ? (v.conduit ? auto : 0) : 1 + Math.min(2, +v.pf); if (v.casse) v.casse.maj(dt, v); if (f.helico) this.rotors(v, dt);
      R.M.set(v.M, v.l * 16); R.D.set(D, v.l * 16); if (this.O && d < so) { this.O.met(m.O || (d < 20 + f.longueur ? m.L1 : m.L2), v.l); if (f.deuxRoues && !mort && this.occupes?.get(v.id) & 1) this.O.met(m.homme, v.l); }
      _sp.center.set(v.x, v.y + f.hauteur / 2, v.z); _sp.radius = m.rayon; if (!_f.intersectsSphere(_sp)) continue; if (voile && d > 14) { const r = f.longueur * .55; if (this.cache(v.x - r, v.z - r, v.x + r, v.z + r, v.y + f.hauteur + .3)) { caches++; continue; } } const q = d / zoom - f.longueur * .35, h = v.niv === 0 ? 1.12 : 1, h1 = v.niv <= 1 ? 1.1 : 1, n = q < s0 * h ? 0 : q < s1 * h1 ? 1 : 2; v.niv = n;
      const occ = mort ? 0 : this.occupes?.get(v.id) || 0; if (occ) { const w = Math.floor(v.graine * 997), k = n ? 1 : 0; if (occ & 1 && m.hommes && (n < 2 || f.deuxRoues)) { const l = m.hommes[k]; P[n].met(l[w % l.length], v.l); } if (occ & 2 && m.gens && n < 2) { const l = m.gens[k]; P[n].met(l[(w >> 2) % l.length], v.l); } }
      if (n === 0) { n0++; P[0].met(m.L0, v.l); if (f.style) this.roues(P[0], b, bib); this.toit(P[0], v); this.V.met(m.V0, v.l); } else if (n === 1) { n1++; P[1].met(m.L1, v.l); this.toit(P[1], v); } else { n2++; P[2].met(m.L2, v.l); }
      if (d < 130) { const g = emprise(f, v.modele, v.y, f.helico && this.sol ? this.sol(v.x, v.z, v.y) : undefined); if (g) ef.poseOmbre(v.x, v.y, v.z, v.cap, g[0], g[1], v.tan, v.rou); }
      if (!mort && (D[4] > 1.5 && nuit > .2 || D[5])) this.eclaire(v, d, nuit, m.lampes);
    }
    for (const j of joueurs || []) if (j.D?.[7] > 1.5 && j.groupe?.visible && !j.casse?.mort) { const g = j.groupe; this.urg.push([0, j, g.position.x, g.position.y, g.position.z, g.rotation.y]); } this.gyros(nuit, cx, cz);
    for (const x of this.debris) x.dessine(this, cx, cy, cz, dt); if (this.chauffe > 0) this.rode(cx, cy, cz); for (const p of P) p.fin(); this.V.fin(); this.O?.fin(); this.stats = { proches: n0, moyens: n1, lointains: n2, caches, triangles: P[0].tri + P[1].tri + P[2].tri + this.V.tri };
  }
  /** pendant le chargement : chaque matière dessine un triangle minuscule, pour que la carte graphique prépare tout d'avance */
  rode(cx, cy, cz) {
    this.chauffe--; const g = this.charge.M.values().next().value, e = this.effets; if (!g?.pret) return; const un = { debut: g.L2.debut, nombre: 3 }, v = g.V0 && { debut: g.V0.debut, nombre: 3 }; for (const l of [...this.P, ...(this.O ? [this.O] : [])]) if (!l.n) l.met(un, 0); if (v && !this.V.n) this.V.met(v, 0);
    for (const q of this.reserveJoueur || []) { if (!q.res.i) { q.res.v = q.res.i = 0; } q.lot.debut(); q.lot.met({ debut: 0, nombre: 3 }, 0); q.lot.fin(); q.lotV.debut(); q.lotV.met({ debut: 0, nombre: 3 }, 0); q.lotV.fin(); if (this.chauffe === 0) for (const l of [q.lot, q.lotV]) { l.debut(); l.fin(); } } e.poseHalo(cx, cy - 60, cz, .001, 0, 0, 0, 0, 1, 0); e.poseOmbre(cx, cy - 60, cz, 0, .001, .001, 0, 0); e.poseSol(cx, cy - 60, cz, 0, 0, 0, 0);
  }
  /** lumière bleue que les gyrophares jettent sur la rue, au rythme exact de leurs éclats : les trois véhicules d'urgence les plus proches */
  gyros(nuit, cx, cz) {
    const L = this.urg, R = this.ctx.R, vus = new Set(); if (!L.length && !this.gy.size) return; L.sort((a, b) => a[0] - b[0]); const T = temps.value * 1.9, f = (t) => { t -= Math.floor(t); return t < .07 || (t > .13 && t < .20) || (t > .26 && t < .33); };
    L.forEach(([d, v, x, y, z, cap], i) => {
      const F = v.fiche, g = T + v.graine, k = f(g) ? 1 : f(g + .5) ? -1 : 0, s = Math.sin(cap), c = Math.cos(cap), zt = F.toit ? F.toit[2] : F.longueur * .14, w = F.deuxRoues ? .12 : .52, px = x + c * w * k + s * zt, pz = z - s * w * k + c * zt, py = y + F.hauteur + (F.toit ? .12 : .02);
      if (k) { const l = Math.hypot(cx - px, cz - pz) || 1; this.effets.poseHalo(px, py, pz, 1.5, .05, .16, 1, (cx - px) / l, (cz - pz) / l, .16 + .60 * nuit); }
      if (i > 2 || !R?.eclair) return; vus.add(v); let e = this.gy.get(v); if (!e) { e = R.eclair({ x: px, y: py, z: pz, couleur: 0x1540ff, rayon: 17, intensite: 0, duree: 1e9 }); this.gy.set(v, e); } e.x = px; e.y = py + .25; e.z = pz; e.intensite = k ? 3.2 : 0;
    });
    for (const [v, e] of this.gy) if (!vus.has(v)) { e.arrete(); this.gy.delete(v); } L.length = 0;
  }
  eclaire(v, d, nuit, l) {
    const s = Math.sin(v.cap), c = Math.cos(v.cap), ef = this.effets, D = v.D, k = v.casse?.feux || 0, h = (p, t, r, g, b, sens, f) => { const [x, y, z] = p; ef.poseHalo(v.x + c * x + s * z, v.y + y + z * v.tan, v.z - s * x + c * z, t, r, g, b, s * sens, c * sens, f); }, ok = (p, i) => !(k & (1 << (i + (p[0] > 0 ? 0 : 1)))); if (!l) return;
    if (D[4] > 1.5 && nuit > .2) { if (d < 260) for (const p of l.av) if (ok(p, 0)) h(p, 1.5, 1, .94, .82, 1, .5 * nuit); if (d < 160) for (const p of l.ar) if (ok(p, 2)) h(p, .8, 1, .05, .02, -1, .12 * nuit); if (d < 90 && (k & 3) !== 3 && !this.ctx.R?.phares?.proches.has(v.id)) ef.poseSol(v.x + s * l.zav, v.y + l.zav * v.tan, v.z + c * l.zav, v.cap, v.tan, v.rou, nuit); }
    if (D[5] && d < 160) for (const p of l.ar) if (ok(p, 2)) h(p, 1.0, 1, .04, .02, -1, .05 + .35 * nuit);
  }
  dispose() { for (const e of this.gy.values()) e.arrete(); this.gy.clear(); for (const p of this.P) p.dispose(); this.V.dispose(); this.O?.dispose(); }
}
export { _t };
