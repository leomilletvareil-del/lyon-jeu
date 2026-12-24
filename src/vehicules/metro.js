// Métro : dans une station, une rame sort du tunnel, ouvre ses portes et repart. On peut y monter (touche E) : le quai s'éloigne, le tunnel défile, on descend à la station suivante.
// Le corps du joueur attend sur le quai pendant le trajet (les intérieurs y tiennent) ; seule la vue voyage.
import * as THREE from 'three';
export const RAME_METRO = [['metro', 17.5, 0], ['metro_inter', 0, 0], ['metro', -17.5, 1]];
/** demi-longueur d'une station, écart des lampes du tunnel, longueur de voûte dessinée, durée dans le noir, plancher au-dessus du rail (m, s) */
const DEMI = 30, PAS = 14, LONG = 196, TRAJET = 15, PLANCHER = 1.2, FIXE = { avance: 0, cote: 0, course: false, lent: false }, borne = (x, a, b) => (x < a ? a : x > b ? b : x);
/** ligne, terminus dans les deux sens, girouettes */
const LIGNE = { metro_croix_rousse: ['C', 'Cuire', 'Hôtel de Ville', 22, 23] }, LIGNE_D = ['D', 'Gare de Vaise', 'Gare de Vénissieux', 20, 21];
/** station suivante selon le sens de la rame ; les autres stations ne se visitent pas */
const SUITE = { metro_bellecour: { 1: ['metro_vieux_lyon', 'Vieux Lyon'] }, metro_vieux_lyon: { '-1': ['metro_bellecour', 'Bellecour'] }, metro_croix_rousse: { '-1': ['metro_bellecour', 'Bellecour', ', correspondance à Hôtel de Ville'] } };

export class Metro {
  constructor(jeu) { this.jeu = jeu; this.station = null; this.bord = null; this.fins = []; this.voute = null; this.bouches = null; if (jeu.invites) this.fins.push(jeu.invites.ajoute((J) => this.invite(J))); }
  // ---------- la station et sa rame
  ouvre(c) {
    const j = this.jeu, p = j.interieurs.points(c); if (!j.M.vehicules.modeles.metro || !p.quai_a || !p.quai_b || !p.tunnel_a || !p.tunnel_b) return; const A = p.quai_a, B = p.quai_b, nl = Math.hypot(B.x - A.x, B.z - A.z) || 1, nx = (B.x - A.x) / nl, nz = (B.z - A.z) / nl; let ux = p.tunnel_b.x - p.tunnel_a.x, uz = p.tunnel_b.z - p.tunnel_a.z; const k = ux * nx + uz * nz; ux -= k * nx; uz -= k * nz; // la voie passe entre les deux quais
    const S = (this.station = { c, x: (A.x + B.x) / 2, y: A.y - PLANCHER, z: (A.z + B.z) / 2, cap: Math.atan2(ux, uz), t: 6, etat: 'vide', s: -120, v: 0, sens: 1, ids: null, po: 0, nom: LIGNE[c] || LIGNE_D, ouverte: !!(p.bouche_a && p.bouche_b) }); // bouche_a, bouche_b dans le plan : les murs du bout sont percés au-dessus de la voie, on passe du quai au tunnel sans fondu
    j.M.vehicules.precharge(['metro', 'metro_inter']); this.poseBouches(S); const T = this.bord; if (!T?.passe) return;
    // on arrive par le tunnel, dans la même rame ; les lampes tombent au même endroit devant les vitres : rien ne saute
    S.ids = T.ids; S.sens = T.sens; S.etat = 'arrive'; S.v = 13; S.s = T.s - 4 - PAS * Math.ceil((T.s - 4 + 100) / PAS); T.passe = false; T.phase = 'arrive'; T.cap = this.cap(); const M = j.marcheur; M.montre?.(false); if ('lacet' in M) M.lacet = T.cap + T.rel; if (M.r && 'camTan' in M.r) M.r.camTan = T.tan; this.poseVoute(-DEMI - LONG, 0); this.noir(0); if (S.ouverte && this.bouches) this.bouches.visible = false;
  }
  ferme() { const S = this.station; this.station = null; if (S?.ids && S.ids !== this.bord?.ids) for (const i of S.ids) this.jeu.M.vehicules.flotte.retire(i); const b = this.bouches; this.bouches = null; if (b) { this.jeu.ctx.scene.remove(b); b.geometry.dispose(); b.material.dispose(); } }
  /** les deux bouches du tunnel, au bout des quais */
  poseBouches(S) {
    const f = new THREE.Shape(), l = 2.06, h = 4.35, r = .9; f.moveTo(-l, 0); f.lineTo(l, 0); f.lineTo(l, h - r); f.quadraticCurveTo(l, h, l - r, h); f.lineTo(-l + r, h); f.quadraticCurveTo(-l, h, -l, h - r); f.closePath(); const g = new THREE.ShapeGeometry(f, 5), P = g.attributes.position, n = P.count, a = new Float32Array(n * 6), I = [], ix = g.index.array;
    for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const s = k ? 1 : -1; a.set([P.getX(i) * -s, P.getY(i), s * (DEMI - .03)], (k * n + i) * 3); } for (let k = 0; k < 2; k++) for (const i of ix) I.push(k * n + i); g.dispose(); const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(a, 3)); G.setIndex(I); // chaque bouche ne se voit que du quai
    const m = (this.bouches = new THREE.Mesh(G, new THREE.MeshBasicMaterial({ color: 0x010101, fog: false }))); m.name = 'metro_bouches'; m.position.set(S.x, S.y, S.z); m.rotation.y = S.cap; this.jeu.ctx.scene.add(m);
  }
  cap() { const S = this.station; return S.cap + (S.sens < 0 ? Math.PI : 0); }
  maj(dt) {
    const j = this.jeu, c = j.J.salle, F = j.M.vehicules.flotte; if (!c || !/^metro_/.test(c) || !j.interieurs?.points) { if (this.bord && !this.bord.passe) this.lache(); if (this.station) this.ferme(); return; }
    if (this.station?.c !== c) { if (this.bord && !this.bord.passe) this.lache(); this.ferme(); this.ouvre(c); if (!this.station) return; }
    const S = this.station, T = this.bord; S.t -= dt; if (S.etat === 'vide' && S.t <= 0) { S.etat = 'arrive'; S.s = -95; S.v = 13; S.ids = RAME_METRO.map(([m]) => F.ajoute(m, undefined, { graine: .3 + S.sens * .1, salete: .15, usure: 0, girouette: S.nom[S.sens > 0 ? 3 : 4] })); j.son?.('metro'); }
    if (S.etat === 'arrive') { S.v = Math.min(13, Math.sqrt(Math.max(.05, 1.9 * Math.max(0, -S.s)))); S.s += S.v * dt; if (S.s > -.03) { S.s = 0; S.v = 0; S.etat = 'quai'; S.t = 20; j.son?.('portiere'); } } else if (S.etat === 'quai' && S.t <= 0) { S.etat = 'part'; j.son?.('portiere'); } else if (S.etat === 'part') { S.v = Math.min(14, S.v + 1.05 * dt); S.s += S.v * dt; if (S.s > 100 && !T) { for (const i of S.ids) F.retire(i); S.ids = null; S.etat = 'vide'; S.t = 28; S.sens *= -1; } }
    if (S.ids) { const but = S.etat === 'quai' && S.t < 19.2 && S.t > 2.4 ? 1 : 0; if (but !== S.po) { if (!S.po) S.cote = this.flanc() * S.sens; S.po = but ? Math.min(1, S.po + dt / 1.4) : Math.max(0, S.po - dt / 1.6); RAME_METRO.forEach(([, , ret], i) => F.coulisse?.(S.ids[i], S.cote > 0 !== !!ret ? 'g' : 'd', S.po * S.po * (3 - 2 * S.po))); } } else S.po = 0;
    if (T) this.voyage(dt);
    if (S.ids) { const cap = this.cap(), s = Math.sin(cap), k = Math.cos(cap); RAME_METRO.forEach(([, ds, ret], i) => { const d = S.s + ds; F.pose(S.ids[i], S.x + s * d, S.y, S.z + k * d, cap + (ret ? Math.PI : 0), { vitesse: S.v, conduit: !ret, frein: ret ? 1 : 0, phares: ret ? undefined : 1 }); }); }
  }
  /** quai où se tient le joueur : 1 à gauche de la voie, -1 à droite */
  flanc() { const S = this.station, J = this.jeu.J; return (J.x - S.x) * Math.cos(S.cap) - (J.z - S.z) * Math.sin(S.cap) > 0 ? 1 : -1; }
  // ---------- monter, voyager, descendre
  invite(J) {
    const S = this.station, T = this.bord; if (T) { const n = T.vers[1]; return T.phase === 'arrive' && S?.etat === 'quai' && S.po > .5 ? { d: 0, priorite: 3, texte: `Descendre : ${n}`, action: () => this.descend() } : { d: 0, priorite: 3, texte: `Prochaine station : ${n}`, action: () => { if (T.phase === 'tunnel') T.t = TRAJET; } }; }
    if (!S || S.etat !== 'quai' || S.po < .5 || !J.pied || Math.abs(J.y - S.y - PLANCHER) > 1.5 || Math.hypot(J.x - S.x, J.z - S.z) > DEMI) return null; const V = SUITE[S.c]?.[S.sens], bout = S.nom[S.sens > 0 ? 1 : 2]; if (!V) { const a = SUITE[S.c]?.[-S.sens]; return a ? { d: 2.4, texte: `Cette rame va vers ${bout} ; pour ${a[1]}, prends la suivante`, action: () => { S.t = Math.min(S.t, 3); } } : null; }
    return { d: .8, priorite: 1, texte: `Monter : métro ${S.nom[0]} vers ${bout} (${V[1]}${V[2] || ''})`, action: () => this.monte(V) };
  }
  monte(vers) {
    const S = this.station, j = this.jeu, J = j.J, M = j.marcheur, cap = this.cap(), u = (J.x - S.x) * Math.sin(cap) + (J.z - S.z) * Math.cos(cap); let i = 0; RAME_METRO.forEach(([, ds], k) => { if (Math.abs(ds - u) < Math.abs(RAME_METRO[i][1] - u)) i = k; }); const T = (this.bord = { i, x: 0, z: borne(u - RAME_METRO[i][1], -5.5, 5.5), vers, cap, ids: S.ids, sens: S.sens, s: 0, t: 0, rel: 0, tan: 0, phase: 'quai', passe: false, cam: null });
    S.t = Math.min(S.t, 4.4); j.piloteMarche = () => FIXE; M.montre?.(false); if ('lacet' in M) M.lacet = cap + .75 * this.flanc() * S.sens; if (M.r && 'camTan' in M.r) M.r.camTan = 0; T.cam = (c) => this.regarde(c); j.cameraPrise = T.cam; if (S.ouverte) { this.poseVoute(DEMI, LONG); this.bouches.visible = false; } j.son?.('portiere'); j.interieurs.prepare?.(vers[0])?.catch?.(() => {}); j.bus?.emet('monte_metro', { ligne: S.nom[0], de: S.c, vers: vers[0] });
  }
  /** place de l'œil le long de la voie, comptée depuis le milieu de la station */
  ou() { const T = this.bord; return this.station.s + RAME_METRO[T.i][1] + T.z; }
  voyage(dt) {
    const T = this.bord, S = this.station, j = this.jeu, avant = S.s + RAME_METRO[T.i][1] + 8.9; T.t += dt; { const M = j.marcheur; M.montre?.(false); T.rel = (M.lacet ?? T.cap) - this.cap(); T.tan = M.r?.camTan ?? 0; if (T.passe) T.s = S.s; }
    if (S.ouverte && T.phase === 'quai') { if (S.etat === 'part' && this.ou() > DEMI - 1) { T.phase = 'tunnel'; T.t = 0; this.noir(.7); } }
    else if (T.phase === 'quai' && S.etat === 'part' && avant > DEMI - S.v * .5) { T.phase = 'noir'; const go = () => { if (this.bord !== T || this.station !== S) return; T.phase = 'tunnel'; T.t = 0; S.s = DEMI + 14 - RAME_METRO[T.i][1]; S.v = Math.max(S.v, 9); this.poseVoute(DEMI, LONG); this.noir(0); }; if (j.ui?.fondu) j.ui.fondu('', go, .3); else go(); }
    else if (T.phase === 'noir') S.s = Math.min(S.s, DEMI - 9.2 - RAME_METRO[T.i][1] + 2); // le bout du quai ne traverse pas la voiture
    else if (T.phase === 'tunnel') { while (this.ou() > DEMI + 140) S.s -= PAS; if (T.t > TRAJET && !T.passe) { T.passe = true; T.s = S.s; T.cap = this.cap(); T.sens = S.sens; T.ids = S.ids; Promise.resolve(j.interieurs.entre(T.vers[0], { par: 'quai_a', fondu: false })).then((ok) => { if (ok === false && this.bord === T) this.lache(); }, () => { if (this.bord === T) this.lache(); }); } }
    else if (T.phase === 'arrive') { const d = this.ou(); if (T.dehors !== true && d > -DEMI - 1) { T.dehors = true; j.interieurs.lumiere?.(S.c, true); } if (this.voute && d > -DEMI + 9.5) this.voute.visible = false; if (S.etat === 'quai' && S.t < 3.2 && S.t > 0) this.descend(); }
  }
  regarde(c) { const T = this.bord, S = this.station; if (!T || !S) return; const M = this.jeu.marcheur, a = M.lacet ?? T.cap, h = borne(M.hauteur ?? 0, -.9, .6), cap = this.cap(), d = this.ou(), k = Math.min(1, S.v / 9), t = this.jeu.temps || 0, y = S.y + PLANCHER + 1.60 + Math.sin(t * 8.3) * .005 * k, b = Math.sin(t * 2.1) * .012 * k + T.x, x = S.x + Math.sin(cap) * d + Math.cos(cap) * b, z = S.z + Math.cos(cap) * d - Math.sin(cap) * b; c.up.set(0, 1, 0); c.position.set(x, y, z); c.fov = 66; c.lookAt(x + Math.sin(a) * Math.cos(h), y + Math.sin(h), z + Math.cos(a) * Math.cos(h)); }
  /** rend le corps au joueur, sans le déplacer */
  lache() { const T = this.bord, j = this.jeu; if (!T) return; this.bord = null; if (this.station?.ids !== T.ids) for (const i of T.ids || []) j.M.vehicules.flotte.retire(i); if (this.voute) this.voute.visible = false; if (this.bouches) this.bouches.visible = true; if (j.cameraPrise === T.cam) j.cameraPrise = null; j.piloteMarche = null; j.marcheur.montre?.(true); if (j.cam) j.cam.saut = true; }
  descend() {
    const T = this.bord, S = this.station, j = this.jeu; if (!T || !S) return; const cap = this.cap(), d = borne(this.ou(), -26, 26), g = this.flanc(), x = S.x + Math.sin(cap) * d + Math.cos(S.cap) * g * 2.95, z = S.z + Math.cos(cap) * d - Math.sin(S.cap) * g * 2.95; this.lache(); j.interieurs.lumiere?.(S.c, true); j.marcheur.place(x, S.y + PLANCHER, z, S.cap + (g > 0 ? Math.PI : 0)); /* le long du quai, la rame à main gauche */ Object.assign(j.J, { x, y: S.y + PLANCHER, z }); j.son?.('portiere'); j.bus?.emet('descend_metro', { station: S.c });
  }
  // ---------- le tunnel : une voûte droite, une lampe tous les quatorze mètres
  noir(s) { this.jeu.R?.interieur?.(true, { lumiere: .17, couleur: 0xffeed2, expo: 1, duree: s }); }
  poseVoute(z0, fond) {
    if (!this.voute) {
      const P = [], C = [], I = [], F = [[2.15, 0], [2.3, 1.2], [2.25, 2.6], [1.75, 3.9], [.8, 4.55], [-.8, 4.55], [-1.75, 3.9], [-2.25, 2.6], [-2.3, 1.2], [-2.15, 0], [-.85, 0], [-.85, .12], [-.75, .12], [-.75, 0], [.75, 0], [.75, .12], [.85, .12], [.85, 0], [2.15, 0]], k = F.length, n = LONG / 2;
      for (let i = 0; i <= n; i++) { const s = i * 2, u = ((s % PAS) + PAS) % PAS - PAS / 2, e = 1 / (1 + (u / 2) ** 2), joint = i % 3 ? 1 : .62; for (const [f, [w, h]] of F.entries()) { const rail = f > 9 && f < 18, sale = .80 + .40 * Math.abs(Math.sin(s * 12.9 + w * 78.2 + h * 37.7)), l = rail ? .10 + .20 * e : (h < .2 ? .016 : .028 + .50 * e * (w > .5 ? 1 : w > -.5 ? .5 : .30) * (h > 1 ? 1 : .5)) * sale * joint; P.push(w, h, s); C.push(l, l * .93, l * .80); } if (i) for (let f = 0; f < k - 1; f++) { const p = (i - 1) * k + f, r = p + k; I.push(p, r, p + 1, p + 1, r, r + 1); } }
      for (let s = PAS / 2; s < LONG; s += PAS) { const g = P.length / 3; for (const [a, b] of [[-.55, 0], [.55, 0], [.55, .11], [-.55, .11]]) { P.push(2.14, 2.95 + b, s + a); C.push(4.6, 4.3, 3.6); } I.push(g, g + 1, g + 2, g, g + 2, g + 3); }
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); G.setIndex(I); this.voute = new THREE.Mesh(G, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false })); this.voute.name = 'metro_voute'; this.voute.frustumCulled = false; const b = (this.fond = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), new THREE.MeshBasicMaterial({ color: 0x010101, side: THREE.DoubleSide, fog: false }))); b.position.y = 2; this.voute.add(b); this.jeu.ctx.scene.add(this.voute);
    }
    const S = this.station, cap = this.cap(), v = this.voute; v.position.set(S.x + Math.sin(cap) * z0, S.y, S.z + Math.cos(cap) * z0); v.rotation.y = cap; v.visible = true; this.fond.position.z = fond;
  }
  /** silhouettes : personne debout contre nous dans notre voiture */
  occupe(occ) { (this.station?.ids || []).forEach((i, k) => occ.set(i, (k ? 0 : 1) | (this.bord?.i === k ? 0 : 2))); }
  dispose() { if (this.bord) this.lache(); this.ferme(); for (const f of this.fins) f?.(); const v = this.voute; if (v) { this.jeu.ctx.scene.remove(v); v.geometry.dispose(); v.material.dispose(); this.fond.geometry.dispose(); this.fond.material.dispose(); } }
}
