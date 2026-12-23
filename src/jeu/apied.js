// Lien entre le jeu et les personnages (src/gens ou secours) : le joueur à pied, la foule, les conducteurs des véhicules proches.
import * as THREE from 'three';
import { Marcheur as Simple } from './secours/gens.js';

/** véhicule vu par les personnages : siège, volant, portière */
export function siege(objet, modele, places, portes) {
  const c = places?.conducteur; if (!c) return null; const p = c.isObject3D ? c.position : { x: c.bassin[0], y: c.bassin[1], z: c.bassin[2] }, u = c.isObject3D ? c.userData : null, rel = (v) => (Array.isArray(v) ? [v[0] - p.x, v[1] - p.y, v[2] - p.z] : [v.x, v.y, v.z]), type = { velo: 'velo', scooter: 'scooter', moto: 'scooter', debout: 'scooter' }[u?.posture || c.posture] || (/^velo/.test(modele) ? 'velo' : /^(scooter|moto)/.test(modele) ? 'scooter' : 'voiture');
  const mains = u ? u.mains?.map(rel) : c.mains?.map(rel), pieds = u ? u.pieds?.map(rel) : c.pieds?.map(rel), vol = u ? u.volant && rel(u.volant) : c.volant && rel(c.volant), P = { conducteur: { x: p.x, y: p.y, z: p.z } };
  if (type === 'voiture') { if (vol) P.volant = { x: vol[0], y: vol[1], z: vol[2], rayon: mains ? Math.abs(mains[0][0] - mains[1][0]) / 2 + 0.01 : 0.18, incline: 0.42 }; if (pieds?.length === 2) P.pieds = pieds; } else if (mains?.length === 2) { P.guidon = mains; if (type === 'scooter' && pieds?.length === 2) P.pieds = pieds; }
  return { objet, type, places: P, braquage: 0, pedales: 0, portiere: portes?.avg ? (k) => (k > 0.04 ? portes.avg.ouvre(k) : portes.avg.ferme()) : undefined };
}

/** personnage du joueur, avec une seule interface quel que soit le module présent */
export async function creerMarcheur(G, ctx, collision) {
  let r = null; const W = ctx.monde;
  if (G.marcheur && !G.secours) try { r = G.marcheur({ collision: (x, z, ray) => { const q = r ? { x: r.x, y: r.y, z: r.z } : { x, y: W.h(x, z), z }; if (Math.hypot(x - q.x, z - q.z) > 2) return { x, z }; collision.bouge(q, x - q.x, z - q.z, ray); r.touche = q.mur; return q; }, vueLibre: (x0, y0, z0, x1, y1, z1) => collision.vue(x0, z0, x1, z1) }); } catch (e) { console.error('[jeu] Marcheur en panne, secours :', e.stack); }
  if (!r) { const m = new Simple({ ctx, collision }); m.montre(false); return Object.assign(m, { reel: false, installe() { m.montre(false); }, get touche() { return m.p.mur; } }); }
  const pos = new THREE.Vector3(); let av = 0, tLeve = 0; const leve_ = (md, mg, Q, P) => { const w = Math.min(1, (performance.now() - tLeve) / 330), k = 0.02 * Math.sin(performance.now() / 600), y = P[16] + 0.1 + k; for (const m of [md, mg]) { const s = m === md ? -1 : 1; m.poids = w; m.cible[0] = s * 0.3; m.cible[1] = y; m.cible[2] = P[17] + 0.07; m.pole = [s, -0.5, -0.1]; m.main = null; } };
  const A = {
    reel: true, r, position: pos, pas: false, get cap() { return r.cap; }, get lacet() { return r.camCap; }, set lacet(v) { r.camCap = v; }, get hauteur() { return -r.camTan; }, get touche() { return r.touche; }, get occupe() { return r.mode === 'entre' || r.mode === 'sort'; },
    leve() { if (r.libere) { r.libere(); return; } if (r.mode === 'voiture') { r.C.libere(r.fig); r.e.ik = r.jambes; r.e.racine = null; r.e.poings = null; r.e.lacet = r.e.tangage = 0; r.voiture = null; r.e.joue('souffle', { fondu: 0 }); } r.mode = 'pied'; r.anime = null; r.attentes.length = 0; },
    place(x, y, z, cap) { A.leve(); r.place(x, z, cap); r.y = y; r.synchro(); r.fig.visible = true; pos.set(x, y, z); },
    montre(v) { if (r.mode !== 'voiture') r.fig.visible = v; },
    /** mains en l'air devant la police : les poignets montent au-dessus des épaules en un tiers de seconde */
    mainsEnLair(oui) {
      if (r.mainsEnLair) return r.mainsEnLair(oui); if (!oui) { if (r.brasForce === leve_) r.brasForce = null; return; } if (!('brasForce' in r) && !r.md) return; if (r.vis) r.vis.oui = false; tLeve = performance.now(); r.brasForce = leve_;
    },
    maj(dt, e, cam) { r.maj(dt, e, cam); pos.set(r.x, r.y, r.z); av += (r.vr || 0) * dt; A.pas = false; const p = r.v > 2.6 ? 1.25 : 0.72; if (av > p && r.mode === 'pied') { av = 0; A.pas = true; } },
    camera: null, /* la caméra est posée par maj */
    /** assoit tout de suite le joueur au volant */
    installe(v) { if (!v) { r.fig.visible = false; return; } A.leve(); const h = r.C.prepare(v, r.fig); r.mode = 'voiture'; r.v = r.vr = 0; r.voiture = v; r.C.assoit(h); r.fig.visible = true; },
    entre: (v, o) => (v ? r.entre(v, o) : null), sort: (v) => (v && r.mode === 'voiture' ? r.sort(v) : null), dispose() { r.dispose(); },
  }; return A;
}

/** conducteurs visibles : cyclistes et scooters proches, automobilistes tout près */
export class Occupants {
  constructor(G, parc, niveau) { this.C = G.conducteurs; this.parc = parc; this.l = new Map(); this.max = this.C ? { haute: [10, 60, 8, 24], moyenne: [6, 40, 4, 14], legere: [3, 22, 0, 0] }[niveau] : null; this.t = 0; }
  maj(dt, cars, cam, pilotes = []) {
    if (!this.max) return; const [n2, d2, n4, d4] = this.max; this.t -= dt; const cx = cam.position.x, cz = cam.position.z;
    if (this.t <= 0) { this.t = 0.25; const a = [], b = []; for (const l of [cars, pilotes]) for (const c of l) { if (!c.conducteur || c.conducteur.fig || this.parc.mod.flotte?.dessine?.(c.id) === false) continue; const d = Math.hypot(c.x - cx, c.z - cz); if (c.deux || c.modele === 'velo' || c.modele === 'scooter') { if (d < d2) a.push([d, c]); } else if (d < d4 && c.modele !== 'bus' && c.modele !== 'police') b.push([d, c]); } const tri = (l, n) => l.sort((p, q) => p[0] - q[0]).slice(0, n).map((q) => q[1]), v = new Set([...tri(a, n2), ...tri(b, n4)]); for (const [c, h] of this.l) if (!v.has(c)) { this.C.retire(h.h); this.l.delete(c); } let nés = 0; for (const c of v) if (!this.l.has(c) && nés < 1) { const D = this.parc.mod.modeles?.[c.modele]; if (!D?.conducteur) continue; const o = new THREE.Object3D(); o.rotation.order = 'YXZ'; const s = siege(o, c.modele, { conducteur: D.conducteur }); if (!s) continue; this.suit(c, o, s); const h = this.C.cree(s); if (h) { this.l.set(c, { h, o, s }); nés++; } else break; } }
    for (const [c, q] of this.l) this.suit(c, q.o, q.s);
  }
  suit(c, o, s) { o.position.set(c.x, c.y || 0, c.z); o.rotation.set(-(c.tang || 0), c.cap, c.roul || 0); s.braquage = c.braq || 0; s.pedales = (c.tour || 0) * 0.42; }
  oublie(c) { const q = this.l.get(c); if (q) { this.C.retire(q.h); this.l.delete(c); } }
}

/** réseau de trottoirs déduit des rues, si l'équipe rues n'en fournit pas : { noeuds, aretes } */
export function trottoirs(W, edges = W.edges) {
  const N = [], A = [], bouts = new Map(), nd = (x, z) => (N.push([x, z]), N.length - 1); const ajoute = (k, n, a) => { let l = bouts.get(k); if (!l) bouts.set(k, (l = [])); l.push([a, n]); };
  for (const e of edges) {
    if (e.t < 1 || e.t > 9 || e.len < 7 || (e.t <= 1 && !e.name)) continue; const pie = e.t >= 8 || e.t === 6, n = e.pts.length / 2, cotes = pie ? [0] : [1, -1];
    for (const s of cotes) { const off = s * (e.width / 2 + 1.15), P = []; let libre = true; for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = e.pts[b * 2] - e.pts[a * 2], dz = e.pts[b * 2 + 1] - e.pts[a * 2 + 1], l = Math.hypot(dx, dz) || 1; P.push([e.pts[i * 2] - (dz / l) * off, e.pts[i * 2 + 1] + (dx / l) * off]); } const q = P[P.length >> 1]; if (!pie && W.batimentA(q[0], q[1])) libre = false; if (!libre) continue; const na = nd(...P[0]), nb = nd(...P[P.length - 1]); A.push({ a: na, b: nb, points: P, largeur: pie ? Math.max(1.6, e.width * 0.8) : 1.9, type: pie ? 'pietonne' : 'trottoir' }); const A0 = W.nodes[e.a], B0 = W.nodes[e.b2]; ajoute(e.a, na, Math.atan2(P[0][0] - A0.x, P[0][1] - A0.z)); ajoute(e.b2, nb, Math.atan2(P[P.length - 1][0] - B0.x, P[P.length - 1][1] - B0.z)); }
  }
  for (const [k, l] of bouts) { if (l.length < 2) continue; l.sort((p, q) => p[0] - q[0]); const feu = W.nodes[k].feux; for (let i = 0; i < l.length; i++) { const j = (i + 1) % l.length; if (l.length === 2 && i) break; const a = l[i][1], b = l[j][1], d = Math.hypot(N[a][0] - N[b][0], N[a][1] - N[b][1]); if (d > 0.3 && d < 26) A.push({ a, b, points: [N[a], N[b]], largeur: 2.2, type: d > 4.5 && W.nodes[k].t <= 5 ? 'passage' : 'trottoir', feu: feu ? k : undefined }); } }
  return { noeuds: N, aretes: A };
}

/** Trottoirs autour du joueur, quand toute la ville est ouverte : ceux de l'équipe RUES là où ils existent, sinon déduits des rues. Refait quand on s'éloigne. */
class Alentours {
  constructor(W, r = 420) { this.W = W; this.r = r; this.x = 1e9; this.z = 1e9; this.g = null; const P = W.reseau.pietons; this.P = P; this.cases = new Map(); this.faits = new Set(); if (P) P.aretes.forEach((a, i) => { const p = a.points[a.points.length >> 1], k = Math.floor(p[0] / 64) * 100000 + Math.floor(p[1] / 64); let l = this.cases.get(k); if (!l) this.cases.set(k, (l = [])); l.push(i); this.faits.add(k); }); }
  change(x, z) { return Math.hypot(x - this.x, z - this.z) > this.r * 0.35; }
  graphe(x, z) {
    this.x = x; this.z = z; const r = this.r, N = [], A = [], nv = new Map(), nd = (i) => { let k = nv.get(i); if (k === undefined) nv.set(i, (k = N.push(this.P.noeuds[i]) - 1)); return k; };
    for (let i = Math.floor((x - r) / 64); i <= Math.floor((x + r) / 64); i++) for (let j = Math.floor((z - r) / 64); j <= Math.floor((z + r) / 64); j++) for (const k of this.cases.get(i * 100000 + j) || []) { const a = this.P.aretes[k]; A.push({ ...a, a: nd(a.a), b: nd(a.b) }); }
    const E = new Set(), R = this.W.reseau; R.hash.autour(x, z, r, (id) => { const e = R.edges[Math.floor(R.hash.meta[id] / 4096)], m = (e.pts.length >> 2) * 2; if (!this.faits.has(Math.floor(e.pts[m] / 64) * 100000 + Math.floor(e.pts[m + 1] / 64))) E.add(e); }); if (E.size) { const g = trottoirs(this.W, E), n = N.length; N.push(...g.noeuds); for (const a of g.aretes) A.push({ ...a, a: a.a + n, b: a.b + n }); }
    return (this.g = { noeuds: N, aretes: A });
  }
}

/** du monde selon l'heure et l'endroit : plein dans les rues marchandes l'après-midi, presque personne sur les pentes la nuit */
const HEURES = [[0, 0.32], [1.5, 0.14], [5, 0.08], [7, 0.4], [9, 0.7], [12, 1], [14, 1], [17.5, 1.1], [19.5, 0.95], [21.5, 0.6], [24, 0.32]];
export function affluence(h, commerces) { let i = 1; while (i < HEURES.length - 1 && HEURES[i][0] < h) i++; const [a, u] = HEURES[i - 1], [b, v] = HEURES[i]; return (u + (v - u) * Math.min(1, Math.max(0, (h - a) / (b - a)))) * (0.4 + 0.7 * Math.min(1, commerces / 24)); }
/** relie la foule aux véhicules et aux feux */
export function brancheFoule(jeu, G, Q) {
  const F = G.foule; if (!F?.regle || G.secours) return null; const W = jeu.W, J = jeu.J, veh = []; let t = 0, tC = 0, nC = 20;
  const local = W.ville ? new Alentours(W) : null, g = local ? local.graphe(J.x, J.z) : W.reseau.pietons || trottoirs(W), attente = [...(W.reseau.arrets || [])];
  jeu.attente = (l) => F.regle({ attente: [...attente.filter((a) => Math.hypot(a.x - J.x, a.z - J.z) < 150), ...l.map((a) => ({ ...a, type: a.type || 'terrasse' }))] });
  F.regle({ graphe: g, attente, densite: Q.foule, vehicules: veh, peutTraverser: (a) => { const c = jeu.circulation; if (a.phase === 0 || a.phase === 1) return c.etatFeu(a.phase) === 'rouge'; if (a.feu !== undefined && a.feu !== null) return c.vert === -1 && !c.orange; return true; }, menace: null });
  return (dt) => { t -= dt; if (t > 0) return; t = 0.1; if (local?.change(J.x, J.z)) F.regle({ graphe: local.graphe(J.x, J.z) }); const A = jeu.R.ambiance; if ((tC -= 0.1) <= 0) { tC = 2; nC = 0; for (const c of W.carte.commerces) if (Math.abs(c[2] - J.x) < 70 && Math.abs(c[3] - J.z) < 70) nC++; } F.regle({ densite: Q.foule * (jeu.regulateur?.f.foule ?? 1) * affluence(jeu.heure ?? 14, nC) * (jeu.densiteFoule ?? 1) * (1 - (A.pluie || 0) * 0.4) }); let n = 0; const met = (c, vx, vz) => { const o = veh[n] || (veh[n] = {}); n++; o.x = c.x; o.z = c.z; o.cap = c.cap; o.l = c.L; o.w = c.l; o.vx = vx; o.vz = vz; }; const px = J.x, pz = J.z; if (!J.pied || jeu.V.vitesse > 0.2) { const V = jeu.V; met({ x: V.x, z: V.z, cap: V.cap, L: V.f.L, l: V.f.l }, V.vx, V.vz); } for (const l of [jeu.circulation.cars, jeu.pilotes.l]) for (const c of l) if (Math.abs(c.x - px) < 80 && Math.abs(c.z - pz) < 80) met(c, c.vx ?? Math.sin(c.cap) * c.v, c.vz ?? Math.cos(c.cap) * c.v); for (const c of jeu.garees.alentour(px, pz, 45)) met(c, 0, 0); veh.length = n; };
}

