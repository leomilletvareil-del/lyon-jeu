// Gens vus à travers les vitres : conducteurs, passagers, voyageurs des bus et des rames. Ce sont de vrais corps figés (voyageurs.glb, fait par tools/vehicules/voyageurs.py), recopiés à chaque place ;
// les vrais personnages animés (passagers.js, équipe MOUVEMENT) prennent le relais tout près. Deux-roues, bateaux à rames, ou fichier absent : silhouettes calculées, ci-dessous.
// Silhouettes faites par le calcul d'après les ancrages de chaque fiche (bassin, mains, pieds, yeux) : conducteur, passagers, motard, cycliste.
// Elles remplacent les vrais personnages au-delà de leur portée : une voiture qui roule a toujours quelqu'un au volant. 300 à 700 triangles, dessinées avec la carrosserie.
/** matières : 22 veste, 23 pantalon, 24 casque, 25 cheveux, 26 peau (couleurs tirées de la graine du véhicule, glsl.js) ; 0 = couleur fixe */
const VESTE = 22, BAS = 23, CASQUE = 24, CHEVEUX = 25, PEAU = 26, NOIR = 0, NUMERO = 64; // NUMERO + n : n-ième personne du véhicule, pour que chacune ait ses propres habits
/** corps figés, par pose : BIB.assis[n] = { p: de près, l: de loin } */
const BIB = {}; export const garnit = (M) => { for (const [k, m] of Object.entries(M || {})) { const [pose, i, q] = k.split('_'); ((BIB[pose] ||= [])[+i] ||= {})[q] = m; } };
/** recopie des corps à leurs places : L = [[corps, bassin, en miroir ?]] */
function reunis(L, ombre) {
  const n = L.reduce((a, [m]) => a + m.n, 0), ni = L.reduce((a, [m]) => a + m.index.length, 0), q = { n, position: new Float32Array(n * 3), normal: new Int8Array(n * 4), aTeinte: new Uint8Array(n * 4), aPbr: new Uint8Array(n * 4), aCanal: new Uint8Array(n * 4), uv: new Float32Array(n * 2), index: new Uint32Array(ni) }; let v = 0, i = 0;
  L.forEach(([m, b, miroir], k) => {
    const s = miroir ? -1 : 1; for (let j = 0; j < m.n; j++) { const a = (v + j) * 3, c = (v + j) * 4; q.position[a] = m.position[j * 3] * s + b[0]; q.position[a + 1] = m.position[j * 3 + 1] + b[1]; q.position[a + 2] = m.position[j * 3 + 2] + b[2]; q.normal[c] = m.normal[j * 4] * s; q.normal[c + 1] = m.normal[j * 4 + 1]; q.normal[c + 2] = m.normal[j * 4 + 2]; q.aPbr[c + 3] = m.aPbr[j * 4 + 3] * ombre; q.aPbr[c] = m.aPbr[j * 4]; q.aCanal[c] = m.aCanal[j * 4]; q.aCanal[c + 3] = NUMERO + k; }
    q.aTeinte.set(m.aTeinte, v * 4); for (let j = 0; j < m.index.length; j += 3) { q.index[i + j] = m.index[j] + v; q.index[i + j + 1] = m.index[j + (miroir ? 2 : 1)] + v; q.index[i + j + 2] = m.index[j + (miroir ? 1 : 2)] + v; } v += m.n; i += m.index.length;
  }); return q;
}
const rang = (nom) => { let h = 7; for (const c of nom || '') h = (h * 31 + c.charCodeAt(0)) % 9973; return h; };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], croix = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norme = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix = (a, b, t) => add(a, sub(b, a), t);
class Modele {
  constructor(ombre = .8) { this.P = []; this.N = []; this.C = []; this.T = []; this.I = []; this.O = []; this.no = 0; this.ao = ombre; }
  s(p, n, cat, t = .1) { this.P.push(...p); this.N.push(...n); this.C.push(cat); this.T.push(cat === NOIR ? t : .5); this.O.push(NUMERO + this.no); return this.C.length - 1; }
  /** manchon entre anneaux { c, u, v, a, b } : centre, deux axes, deux rayons ; bouts fermés */
  manchon(R, k, cat) {
    const L = R.map((r, j) => { const q = R[Math.min(R.length - 1, j + 1)], o = R[Math.max(0, j - 1)], w = norme(sub(q.c, o.c)), pente = ((q.a + q.b) - (o.a + o.b)) / 2 / (Math.hypot(...sub(q.c, o.c)) || 1), l = []; for (let i = 0; i < k; i++) { const an = (i / k) * 6.28319, c = Math.cos(an), s = Math.sin(an); l.push(this.s(add(add(r.c, r.u, c * r.a), r.v, s * r.b), norme(add(add(add([0, 0, 0], r.u, c / r.a), r.v, s / r.b), w, -pente / Math.min(r.a, r.b))), cat)); } return l; });
    for (let j = 1; j < L.length; j++) for (let i = 0; i < k; i++) { const a = L[j - 1][i], b = L[j - 1][(i + 1) % k], c = L[j][i], d = L[j][(i + 1) % k]; this.I.push(a, b, c, b, d, c); }
    for (const [l, r, q] of [[L[0], R[0], R[1]], [L.at(-1), R.at(-1), R.at(-2)]]) { const w = norme(sub(r.c, q.c)), m = this.s(add(r.c, w, Math.min(r.a, r.b) * .55), w, cat); for (let i = 0; i < k; i++) { const a = l[i], b = l[(i + 1) % k]; if (l === L[0]) this.I.push(m, b, a); else this.I.push(m, a, b); } }
  }
  /** membre : cône arrondi de A à B */
  membre(A, B, ra, rb, cat, k = 6) { const w = norme(sub(B, A)), u = norme(croix(Math.abs(w[1]) > .9 ? [1, 0, 0] : [0, 1, 0], w)), v = croix(w, u); this.manchon([{ c: A, u, v, a: ra, b: ra }, { c: B, u, v, a: rb, b: rb }], k, cat); }
  /** ellipsoïde ; cat(x, y, z) choisit la matière de chaque face (coordonnées -1..1) */
  boule(c, r, cat, k = 9, m = 6) {
    const at = (i, j) => { const f = (j / m - .5) * Math.PI, a = (i / k) * 6.28319; return [Math.cos(f) * Math.sin(a), Math.sin(f), Math.cos(f) * Math.cos(a)]; };
    for (let j = 0; j < m; j++) for (let i = 0; i < k; i++) { const Q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], g = [0, 1, 2].map((d) => (Q[0][d] + Q[1][d] + Q[2][d] + Q[3][d]) / 4), [n, t] = [].concat(cat(...g)), I = Q.map((q) => this.s([c[0] + q[0] * r[0], c[1] + q[1] * r[1], c[2] + q[2] * r[2]], norme([q[0] / r[0], q[1] / r[1], q[2] / r[2]]), n, t)); if (j > 0) this.I.push(I[0], I[1], I[2]); if (j < m - 1) this.I.push(I[0], I[2], I[3]); if (j === 0) this.I.push(I[0], I[1], I[2]); }
  }
  /** tableaux prêts pour la réserve commune */
  rend() {
    const n = this.C.length, q = { n, position: new Float32Array(this.P), normal: new Int8Array(n * 4), aTeinte: new Uint8Array(n * 4), aPbr: new Uint8Array(n * 4), aCanal: new Uint8Array(n * 4), uv: new Float32Array(n * 2), index: new Uint32Array(this.I) };
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { q.normal[i * 4 + k] = Math.round(this.N[i * 3 + k] * 127); q.aTeinte[i * 4 + k] = Math.round(this.T[i] * 255); } q.aPbr[i * 4] = this.C[i] === NOIR ? 30 : 225; q.aPbr[i * 4 + 3] = Math.round(this.ao * 255); q.aCanal[i * 4] = this.C[i]; q.aCanal[i * 4 + 3] = this.O[i]; } return q;
  }
}
/** articulation entre A et B : segments l1 et l2, pliée vers `vers` */
function plie(A, B, l1, l2, vers) { const d = sub(B, A), D = Math.min(Math.hypot(...d), (l1 + l2) * .998), w = norme(d), a = (D * D + l1 * l1 - l2 * l2) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), p = norme(add(vers, w, -dot(vers, w))); return add(add(A, w, a), p, h); }
/** une personne. o : { bassin, yeux, mains, pieds, jambes, casque, debout } */
export function personne(M, o) {
  const B = o.bassin, Y = o.yeux, ep = add(mix(B, Y, .69), [0, 0, -.03]), cou = mix(B, Y, .82), k = o.simple ? 7 : 9, dos = norme(sub(ep, B)), u = [1, 0, 0], v = norme(croix(dos, u)), an = (t, a, b, z = 0) => ({ c: add(t < 1 ? mix(B, ep, t) : mix(ep, cou, t - 1), v, z), u, v, a, b });
  M.manchon([an(-.14, .165, .125), an(.18, .160, .120), an(.55, .168, .122, -.004), an(.88, .200, .118, -.006), an(1.06, .178, .092), an(1.42, .078, .070)], k, VESTE); M.membre(add(cou, [0, -.03, -.01]), add(cou, [0, .06, .012]), .052, .050, PEAU, 5);
  const T = add(Y, [0, .018, -.052]); if (o.casque) M.boule(add(T, [0, .01, 0]), [.122, .135, .148], (x, y, z) => (z > .35 && y > -.38 && y < .30 ? [NOIR, .09] : CASQUE), 10, 7); else M.boule(T, [.076, .116, .096], (x, y, z) => (y > .42 || z < -.05 && y > -.62 ? CHEVEUX : PEAU), k, o.simple ? 5 : 7);
  for (const s of [0, 1]) { const g = s ? -1 : 1, E = add(ep, [g * .192, -.015, 0]), W = o.mains[s], C = plie(E, W, .285, .275, [g * .75, -1, -.25]); M.membre(E, C, .060, .049, VESTE, o.simple ? 4 : 6); M.membre(C, mix(C, W, .92), .048, .035, VESTE, o.simple ? 4 : 6); if (!o.simple) M.boule(W, [.040, .040, .048], () => (o.casque ? [NOIR, .12] : PEAU), 6, 4); }
  if (o.pieds) for (const s of [0, 1]) { const g = s ? -1 : 1, H = add(B, [g * .085, -.03, .02]), F = add(o.pieds[s], [0, .07, -.03]), K = plie(H, F, .425, .425, o.debout ? [0, 0, 1] : [g * .30, .8, 1]); M.membre(H, K, .082, .058, BAS, 7); M.membre(K, F, .056, .042, BAS, 7); M.membre(add(F, [0, -.045, -.05]), add(F, [0, -.055, .15]), .045, .036, NOIR, 6); }
}
/** celui qui conduit. q : 'p' de près, 'l' de loin ; n : variante (0, 1, 2…), null quand il n'y en a pas d'autre */
export function conducteur(f, q = 'p', n = 0) {
  const c = f.conducteur; if (!c?.bassin || !c.mains || !c.yeux) return null; const haut = c.mains[0][1] - c.bassin[1] < .36 || c.mains[0][0] - c.bassin[0] > .25, L = BIB[haut ? 'haut' : 'volant'];
  if (L && !f.deuxRoues && !f.helico && (c.posture || 'assis') === 'assis') { const m = L[(rang(f.nom) + n) % L.length]?.[q]; if (m) return n < L.length ? reunis([[m, c.bassin]], .8) : null; } return n || q === 'l' ? null : silhouette(f);
}
function silhouette(f) { const c = f.conducteur, ouvert = !!f.deuxRoues, M = new Modele(ouvert ? .95 : .62); personne(M, { bassin: c.bassin, yeux: c.yeux, mains: c.mains, pieds: ouvert || f.eau ? c.pieds : null, casque: c.posture === 'moto' || c.posture === 'scooter', debout: c.posture === 'debout' }); return M.rend(); }
/** sièges des salles, tels que les outils de fabrication les posent (tools/vehicules/transport.py, rails.py) : rangs de zf vers zr, hors des portes */
const rangs = (zf, zr, pas, y, portes, ecart, X) => { const l = []; for (let z = zf; z > zr; z -= pas) for (const x of X) if (!portes.some((p) => Math.abs(z - p) < ecart) || (x > 0 && ecart === 1)) l.push([x, y, z]); return l; };
const T4 = [.90, .44, -.90, -.44], SALLES = {
  bus: () => rangs(3.075, -5.2, .80, .95, [4.675, .425, -4.375], 1, [.92, .47, -.92]), trolleybus: (f) => rangs(f.longueur / 2 - 2.9, -f.longueur / 2 + .75, .80, .95, [f.longueur / 2 - 1.3, f.longueur / 2 - 5.55], 1, [.92, .47, -.92]), trolleybus_ar: (f) => rangs(f.longueur / 2 - .75, -f.longueur / 2 + .75, .80, .95, [f.longueur / 2 - 1.1, f.longueur / 2 - 5.25], 1, [.92, .47, -.92]),
  marche: () => [], tram_tete: () => rangs(.30, -2.85, .86, .95, [.25], 1.05, T4), tram_nacelle: () => rangs(3.0, -3.1, .86, .95, [1.95, -1.95], 1.05, T4), tram_bogie: () => rangs(1.3, -1.4, .86, .95, [], 1.05, T4),
  train_tete: () => rangs(7.15, -10.2, .94, 1.85, [4.6, -5.1], 1.05, [1.12, .66, -1.12, -.66]), train_inter: () => rangs(9.7, -9.8, .94, 1.85, [5.6, -5.6], 1.05, [1.12, .66, -1.12, -.66]),
  metro: () => rangs(6.35, -8.15, .92, 1.75, [5.05, -.05, -5.15], 1.05, [1.12, .66, -1.12, -.66]), metro_inter: () => rangs(8.0, -8.15, .92, 1.75, [5.1, 0, -5.1], 1.05, [1.12, .66, -1.12, -.66]), funiculaire: () => rangs(3.95, -4.05, .90, 1.39, [2.25, -2.25], 1.05, [.94, .48, -.94, -.48]),
};
/** un bus, une rame : une seule disposition de voyageurs par modèle */
export const aSalle = (nom) => !!SALLES[nom];
/** places prises dans une salle, dans l'ordre où passagers() les dessine (la k-ième se cache par flotte.masque) : [{ pose, qui, b: bassin, miroir }] */
export function occupees(f, n = 0) {
  const salle = SALLES[f.nom]?.(f), L = [], r = rang(f.nom) + n; if (!salle || !BIB.assis || !BIB.debout) return L; salle.forEach((b, i) => { if (((i + r) * 7919 + 13) % 10 < 5) L.push({ pose: 'assis', qui: i * 7 + r + (i >> 3), b, miroir: ((i * 5 + r) & 3) === 1 }); });
  let k = 0; for (const [nom, b] of Object.entries(f.places || {})) if (/^debout/.test(nom)) L.push({ pose: 'debout', qui: r + k++, b, miroir: !!(k & 1) }); return L;
}
/** ceux qui l'accompagnent : à l'avant droit d'une voiture ; un siège sur deux, et quelques-uns debout, dans un bus ou un tram */
export function passagers(f, q = 'p', n = 0) {
  const salle = SALLES[f.nom]?.(f), P = f.places || {}; if (f.deuxRoues || (!salle && !P.avd)) return null; const r = rang(f.nom) + n;
  if (BIB.assis && BIB.passager && BIB.debout) {
    if (salle) return reunis(occupees(f, n).map((p) => { const l = BIB[p.pose]; return [l[p.qui % l.length][q], p.b, p.miroir]; }), .8); const c = BIB.passager[r % BIB.passager.length]; return reunis([[c[q], P.avd]], .8);
  }
  if (n || q === 'l') return null; const M = new Modele(.62);
  const un = (b, debout, i) => { M.no++; personne(M, { simple: !!salle, bassin: b, yeux: [b[0], b[1] + (debout ? .60 : .68), b[2] + .01], mains: debout ? [[b[0] + .22, b[1] + .80, b[2] + .10], [b[0] - .20, b[1] - .02, b[2] + .08]] : [[b[0] + .10, b[1] + .10, b[2] + .30], [b[0] - .10, b[1] + .10, b[2] + .28 + (i % 3) * .03]], pieds: debout ? [[b[0] + .09, b[1] - .90, b[2] + .04], [b[0] - .09, b[1] - .90, b[2] - .02]] : null, debout }); };
  if (salle) { salle.forEach((b, i) => { if ((i * 7919 + 13) % 10 < 5) un(b, false, i); }); for (const [k, b] of Object.entries(P)) if (/^debout/.test(k)) un(b, true, 0); } else un(P.avd, false, 0); return M.rend();
}
