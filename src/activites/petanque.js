// Pétanque : une vraie partie, sur les vrais terrains du centre, contre des habitués inventés. Physique : boules.js. Textes et adresse des joueurs : donnees/petanque.js.
// Un tour de jeu : viser (souris, stick ou doigt), tenir le bouton (le bras recule), lâcher quand la jauge passe sur la marque.
import * as THREE from 'three';
import { Terrain, neuve, pas, bouge, PAS, BUT, BOULE, FACONS, vitesse, lance, prevoit, compte } from './boules.js';
import { TERRAINS, JOUEURS } from './donnees/petanque.js';
import { axes } from '../gens/anim.js';
import { borne, lisse, mele, auHasard, gauss, euros } from './noyau.js';

const PAR_JOUEUR = 3, BRAS = 0.575, LACHER = 0.8, TIR = 3;       // boules chacun ; longueur du bras ; angle du bras au lâcher (rad) ; rang de la façon « tirer »
const COULEURS = [0xe9e4d8, 0x6f8fb8];
const MAINS = Array.from({ length: 41 }, (_, i) => { const a = -1.2 + i * 0.07; return axes([0, -Math.cos(a), Math.sin(a)], [1, 0, 0]); }), mainDe = (a) => MAINS[borne(Math.round((a + 1.2) / 0.07), 0, 40)];
const cm = (d) => (d < 1 ? `${Math.max(1, Math.round(d * 100))} cm` : `${d.toFixed(2).replace('.', ',')} m`);

class Partie {
  constructor(jeu, A, m, cle, but, bruits) {
    this.jeu = jeu; this.A = A; this.m = m; this.cle = cle; this.adv = JOUEURS[cle]; this.T = TERRAINS[this.adv.terrain]; this.but_ = but; this.B = bruits; this.pts = [0, 0]; this.main = Math.random() < 0.5 ? 0 : 1; this.menes = 0; this.boules = []; this.jack = null; this.sens = Math.random() < 0.5 ? 1 : -1; this.acc = 0; this.mode = 'large'; this.cam = null; this.t = 0; this.facon = 1; this.dits = {}; this.stats = { carreaux: 0, meilleur: 9 };
    this.gestes = [{ a: 0.3, w: 0 }, { a: 0.3, w: 0 }]; this.groupe = null; this.moi = jeu.marcheur?.r || null;
  }
  // ---------- repère : u vers le fond, w à droite
  pose(sens) {
    const T = this.T, cap = T.cap + (sens < 0 ? Math.PI : 0); this.s = Math.sin(cap); this.c = Math.cos(cap); this.cap = cap; this.x0 = T.x - this.s * (T.L / 2 - 1.6); this.z0 = T.z - this.c * (T.L / 2 - 1.6); this.y0 = this.jeu.W.h(this.x0, this.z0);
    let su = 0, sw = 0, nu = 0, nw = 0, m = 0, n = 0; const H = []; for (let i = 0; i <= 8; i++) for (let j = -1; j <= 1; j++) { const u = i * (T.L - 3) / 8, w = j * T.l * 0.4, y = this.sol(u, w); H.push([u, w, y]); m += y; n++; } m /= n; const um = H.reduce((s, q) => s + q[0], 0) / n; for (const [u, w, y] of H) { su += (u - um) * (y - m); nu += (u - um) ** 2; sw += w * (y - m); nw += w * w; } // pente réelle du terrain
    this.terrain = new Terrain({ sol: T.sol, penteU: borne(su / nu, -0.05, 0.05), penteW: borne(sw / nw, -0.05, 0.05), L: T.L - 2, l: T.l, graine: 7 + this.menes * 13, libre: !!T.libre, bord: 0.7 });
  }
  monde(u, w, h = 0, o = {}) { o.x = this.x0 + this.s * u - this.c * w; o.z = this.z0 + this.c * u + this.s * w; o.y = this.jeu.W.h(o.x, o.z, this.y0 + 0.6) + h; return o; }
  sol(u, w) { return this.jeu.W.h(this.x0 + this.s * u - this.c * w, this.z0 + this.c * u + this.s * w, this.y0 + 0.6); }
  hauteur(b) { return b.h - this.terrain.h(b.u, b.w); }

  // ---------- mise en place
  async installe() {
    const { jeu, A } = this, T = this.T; this.pose(this.sens); this.avant = { x: jeu.J.x, z: jeu.J.z, cap: jeu.J.cap }; const p = this.monde(0, 0); jeu.joueur.tp(p.x, p.z, this.cap, { pied: true }); const q = this.monde(-0.7, 1.5); this.a = this.m.acteur({ avatar: this.adv.avatar, nom: this.adv.nom, x: q.x, z: q.z, cap: this.cap - 0.6, camp: 'civil', invincible: true, garde: false, voix: this.adv.avatar.startsWith('f') ? 'passante' : 'passant' }); void T;
    this.public = []; for (const [u, w, g] of [[7.2, -T.l / 2 - 1.1, 1.5], [8.6, -T.l / 2 - 1.3, 1.3], [5.8, T.l / 2 + 1.2, -1.4]]) { const v = this.monde(u, w); if (jeu.W.batimentA(v.x, v.z)) continue; const s = this.m.acteur({ x: v.x, z: v.z, cap: this.cap + g, camp: 'civil', nom: '' }); if (s) { this.public.push(s); s.joue?.(auHasard(['attente', 'attente2', 'attente3']), { boucle: true })?.catch?.(() => {}); } }
    if (A.image) this.dessine(); A.ecran.ouvre({ score: true, crans: FACONS.map((f) => f.nom), plan: true, boutons: { a: 'Lancer', b: 'Voir le jeu' } }); A.cmd.prend({ quitte: () => (this.veutPartir = true) }); jeu.cameraPrise = (cam, dt, brut) => this.camera(cam, brut || dt); this.moi && (this.moi.vis.oui = false); this.score();
  }
  range() {
    const { jeu, A } = this; A.cmd.rend(); A.ecran.ferme(); if (jeu.cameraPrise) jeu.cameraPrise = null; jeu.cam.saut = true; for (const c of [this.moi, this.a]) if (c && 'brasForce' in c) c.brasForce = null; if (this.groupe) { jeu.scene.remove(this.groupe); this.groupe.traverse((o) => o.geometry?.dispose?.()); for (const m of this.mats || []) { m.map?.dispose(); m.bumpMap?.dispose(); m.dispose(); } } if (jeu.vitesse < 1) jeu.ralenti(1);
  }
  dessine() {
    const G = (this.groupe = new THREE.Group()), A = this.A; G.name = 'petanque'; this.jeu.scene.add(G); this.mats = []; const raies = (n) => { if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = 8; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 8, 256); g.fillStyle = '#555'; for (let i = 0; i < n; i++) g.fillRect(0, 128 + (i - (n - 1) / 2) * 13 - 2, 8, 4); const t = new THREE.CanvasTexture(c); return t; };
    this.geoB = new THREE.SphereGeometry(BOULE.r, 26, 18); this.geoJ = new THREE.SphereGeometry(BUT.r, 16, 12); this.mB = [0, 1].map((i) => { const m = A.matiere({ name: 'boule' + i, color: i ? 0x8d939c : 0xc9ccd0, metalness: 0.92, roughness: i ? 0.42 : 0.26, bumpMap: raies(i ? 2 : 5), bumpScale: 1.2 }); this.mats.push(m); return m; }); this.mJ = A.matiere({ name: 'cochonnet', color: 0xd8a13a, roughness: 0.6 }); this.mats.push(this.mJ);
    const anneau = (r0, r1, c, k) => { const m = A.lueur(c, { force: k }); this.mats.push(m); const o = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 48).rotateX(-Math.PI / 2), m); o.renderOrder = 4; o.visible = false; G.add(o); return o; };
    this.rond = anneau(0.235, 0.252, 0xe0482c, 0.9); this.donnee = anneau(0.10, 0.125, 0xffe2a8, 0.75); this.fin = anneau(0.05, 0.062, 0x9fc4ff, 0.6); this.cercles = Array.from({ length: PAR_JOUEUR * 2 }, () => anneau(0.055, 0.075, 0xffffff, 0.6)); const mp = A.lueur(0xffe9c0, { force: 0.55 }); this.mats.push(mp); this.points = new THREE.InstancedMesh(new THREE.CircleGeometry(0.016, 10).rotateX(-Math.PI / 2), mp, 90); this.points.frustumCulled = false; this.points.count = 0; this.points.renderOrder = 4; G.add(this.points);
    const ml = A.lueur(0xfff3d0, { force: 0.8 }); this.mats.push(ml); this.metre = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.012).rotateX(-Math.PI / 2), ml); this.metre.visible = false; this.metre.renderOrder = 5; G.add(this.metre);
  }
  objet(b) { if (!this.groupe) return; const o = new THREE.Mesh(b.but ? this.geoJ : this.geoB, b.but ? this.mJ : this.mB[b.eq]); o.castShadow = true; o.receiveShadow = true; b.o = o; this.groupe.add(o); }
  /** place les boules à l'image ; leur rotation suit la physique */
  montre(dt) {
    if (!this.groupe) return; const p = this.pt || (this.pt = {}), q = this.qr || (this.qr = new THREE.Quaternion()), ax = this.ax || (this.ax = new THREE.Vector3()); for (const b of this.jack ? [...this.boules, this.jack] : this.boules) { if (!b.o) continue; if (b.enMain) continue; if (b.repos && b.fixe && !b.air) continue; this.monde(b.u, b.w, this.hauteur(b) - 0.002, p); b.o.position.set(p.x, p.y, p.z); b.o.visible = !b.morte || b.tMorte > 0; const om = Math.hypot(b.ou, b.ow, b.oh); if (om > 0.01) { ax.set((this.s * b.ou - this.c * b.ow) / om, b.oh / om, (this.c * b.ou + this.s * b.ow) / om); q.setFromAxisAngle(ax, -om * dt); b.o.quaternion.premultiply(q); } b.fixe = b.repos; }
  }
  score(sous) { const r = [0, 1].map((e) => PAR_JOUEUR - this.boules.filter((b) => b.eq === e).length); this.A.ecran.score({ nom: this.m.jeu.personnages?.courant?.nom || 'Toi', points: this.pts[0], reste: r[0], total: PAR_JOUEUR, joue: this.tour === 0 }, { nom: this.adv.court, points: this.pts[1], reste: r[1], total: PAR_JOUEUR, joue: this.tour === 1 }, sous || `en ${this.but_} points`); }
  dit(genre, p = 1) { if (Math.random() > p || !this.a) return; const l = this.adv[genre]; if (!l?.length) return; let i = Math.floor(Math.random() * l.length); if (i === this.dits[genre]) i = (i + 1) % l.length; this.dits[genre] = i; const pu = this.terrain.pu, pw = this.terrain.pw, P = Math.hypot(pu, pw), bas = Math.abs(pw) > Math.abs(pu) ? (pw < 0 ? 'la droite' : 'la gauche') : pu < 0 ? 'le fond' : 'nous'; this.A.parle(this.a, l[i].replace('{pente}', P < 0.002 ? 'nulle' : `${(P * 100).toFixed(1).replace('.', ',')} pour cent`).replace('{bas}', bas).replace('{cm}', this.dCm || 'peu')); }

  // ---------- le geste : bras droit qui se balance ; l'angle 0 pend, positif devant
  arme(e, a, w = 1) { const g = this.gestes[e], c = e ? this.a : this.moi; g.a = a; g.w = w; if (!c || !(c.md || 'brasForce' in c)) return; if (w <= 0) { if (c.brasForce === g.f) c.brasForce = null; return; } if (!g.f) g.f = (md, mg, Q, P) => { md.poids = g.w; mg.poids = 0; md.cible[0] = P[45] - 0.03; md.cible[1] = P[46] - Math.cos(g.a) * BRAS; md.cible[2] = P[47] + Math.sin(g.a) * BRAS; md.main = mainDe(g.a); md.pole = [-0.35, -0.3, -1]; }; c.brasForce = g.f; }
  /** la main de e, dans le repère du terrain */
  paume(e) {
    const c = e ? this.a : this.moi, a = this.gestes[e].a; if (c?.os) try { const m = c.os(17), k = c.os(16), dx = m[0] - k[0], dy = m[1] - k[1], dz = m[2] - k[2], l = Math.hypot(dx, dy, dz); if (l > 0.12 && l < 0.45) { const q = 0.082 / l, x = m[0] + dx * q, y = m[1] + dy * q, z = m[2] + dz * q, u = (x - this.x0) * this.s + (z - this.z0) * this.c, w = -(x - this.x0) * this.c + (z - this.z0) * this.s, h = y - this.sol(u, w); if (Math.abs(u) < 2.5 && Math.abs(w) < 3 && h > 0.2 && h < 2.6) return { u, h, w }; } } catch { /* pas encore posé */ }
    const l = BRAS + 0.1; return { u: Math.sin(a) * l, h: 1.4 - Math.cos(a) * l, w: 0.18 };
  }
  /** place une boule dans la main */
  tient(b, e) { b.enMain = e; if (!b.o) return; const q = this.paume(e), p = this.monde(q.u, q.w, q.h); b.o.position.set(p.x, p.y, p.z); b.o.visible = true; }
  /** point de départ d'un lancer, toujours le même à un millimètre près : la prévision doit être juste */
  get depart() { return { u: 0.42, w: 0.17, h: 0.98 }; }

  // ---------- déroulement
  *joue() {
    const m = this.m; yield* m.promesse(this.jeu.ui.fondu(this.T.nom, () => this.installe(), 0.5)); this.mode = 'accueil'; this.dit('arrive'); yield* this.attend(2.6); this.A.ecran.note(this.main ? `${this.adv.court} a gagné le tirage` : 'Tu as gagné le tirage : lance le but', 2.6); yield* this.attend(1.2);
    while (Math.max(...this.pts) < this.but_) yield* this.mene(); yield* this.epilogue(); return this.pts[0] > this.pts[1];
  }
  *attend(s) { let t = 0; while (t < s) { t += this.m.dt; this.vit(); yield; } }
  /** à chaque image : physique, dessin, sortie demandée */
  /** pendant le tour de l'autre, tenir le bouton presse le jeu */
  get presse() { return this.tour === 1 && this.A.cmd.tient && (this.mode === 'lui' || this.mode === 'suit' || this.mode === 'tir') ? 2.6 : 1; }
  vit() { const dt = this.m.dt * this.presse; this.t += dt; this.A.ecran.choixVisible(this.mode === 'vise' || this.mode === 'pres'); this.physique(dt); this.montre(dt); this.plan(); if (this.veutPartir) { this.veutPartir = false; if (!this.demande) { this.demande = true; Promise.resolve(this.jeu.ui.choix('Laisser la partie en plan ?', [{ cle: 'non', texte: 'Continuer' }, { cle: 'oui', texte: 'Partir', detail: 'La mise reste sur la table.' }], { annulable: true })).then((r) => { this.demande = false; this.A.cmd.attendLache = true; if (r === 'oui') this.abandon = true; }); } } if (this.abandon) this.m.echec('Partie abandonnée. On en parlera.'); }
  physique(dt) {
    const L = this.jack ? [...this.boules, this.jack] : this.boules; for (const b of L) if (b.morte && b.tMorte > 0) b.tMorte -= dt; if (!bouge(L)) { this.acc = 0; return; } this.acc = Math.min(0.1, this.acc + dt); while (this.acc >= PAS) { this.acc -= PAS; pas(L, this.terrain, PAS, (g, f, a, b) => this.choque(g, f, a, b), Math.random); }
  }
  choque(g, f, a, b) { const p = this.monde(a.u, a.w); if (g === 'sol') { if (f > 0.5) this.B.gravier(a.but ? f * 0.3 : f, p.x, p.z); if (f > 2 && !a.but) this.jeu.R?.particules?.emet?.('poussiere', { x: p.x, y: p.y + 0.02, z: p.z, nx: 0, ny: 1, nz: 0, n: 0.12 * f }); } else { if (a.but || b.but) this.B.bois(Math.min(1, f / 4), p.x, p.z); else this.B.acier(f, p.x, p.z); this.touche = true; } }

  *mene() {
    this.menes++; for (const b of [...this.boules, this.jack]) if (b?.o) this.groupe.remove(b.o); this.boules = []; this.jack = null; this.sens = -this.sens; this.pose(this.sens); this.tour = this.main; this.score(); if (this.rond) { const p = this.monde(0, 0, 0.012); this.rond.position.set(p.x, p.y, p.z); this.rond.visible = true; for (const c of this.cercles) c.visible = false; }
    // le but, entre 6 et 10 mètres
    let essai = 0; do { const but = neuve(BUT, { but: true }); this.jack = null; this.objet(but); if (this.main === 0) yield* this.monTour(but); else yield* this.sonTour(but); if (this.jack && (this.jack.morte || this.jack.u < 5.6 || this.jack.u > 10.6)) { this.groupe?.remove(this.jack.o); this.jack = null; this.A.ecran.note(essai ? 'But posé à la main, à huit mètres' : 'But mal lancé : entre six et dix mètres', 2.2); yield* this.attend(1.4); } essai++; } while (!this.jack && essai < 2); if (!this.jack) { this.jack = neuve(BUT, { but: true, u: 8, w: 0, h: this.terrain.h(8, 0) + BUT.r }); this.objet(this.jack); }
    for (;;) { const e = this.aQui(); if (e === null) break; this.tour = e; this.score(); const b = neuve(BOULE, { eq: e }); this.objet(b); if (e === 0) yield* this.monTour(b); else yield* this.sonTour(b); if (this.jack.morte) break; }
    yield* this.bilan();
  }
  aQui() { const r = [0, 1].map((e) => PAR_JOUEUR - this.boules.filter((b) => b.eq === e).length); if (!r[0] && !r[1]) return null; if (!this.boules.length) return this.main; if (this.boules.length === 1) return r[1 - this.main] ? 1 - this.main : this.main; const c = compte(this.boules, this.jack), e = c.eq === null ? this.main : 1 - c.eq; return r[e] ? e : 1 - e; }
  /** qui est dans le rond, qui attend à côté */
  /** où l'adversaire regarde jouer : à hauteur du but, du côté libre */
  get cote() { const W = this.jeu.W; for (const [u, w] of [[4.1, 2.3], [4.1, -2.3], [2.6, 1.9], [2.6, -1.9]]) { const q = this.monde(u, w); if (!W.batimentA(q.x, q.z) && !W.batimentA(q.x + 0.5, q.z) && !W.batimentA(q.x, q.z + 0.5) && Math.abs(this.sol(u, w) - this.y0) < 0.45) return q; } return this.monde(-0.75, 1.35); }
  dansLeRond(e) { const p = this.monde(0, 0), q = e ? this.monde(-0.75, -1.35) : this.cote, J = this.jeu, moi = e ? q : p, lui = e ? p : q; J.joueur.tp(moi.x, moi.z, e ? this.cap + 0.75 : this.cap, { pied: true }); if (this.moi) this.moi.camCap = this.cap; this.a?.place?.(lui.x, lui.z, e ? this.cap : Math.atan2(p.x - lui.x, p.z - lui.z)); const v = this.jack ? this.monde(this.jack.u, this.jack.w) : this.monde(8, 0); this.a?.regarde?.(v); this.arme(1 - e, 0.2, 0); }

  *monTour(b) {
    const { A, m, jeu } = this, C = A.cmd, E = A.ecran, but = !!b.but, V = (this.visee ||= {}); this.dansLeRond(0); this.mode = 'vise'; this.saute = true; this.tour = 0; let f = but ? 0 : this.facon, p = 0, sens = 1, arme = false, tenu = 0, trem = Math.random() * 9, tAttend = 0, sale = true, tPrev = 0; const premier = !(A.faits.petanque > 0);
    const J = () => (this.jack ? { u: this.jack.u, w: this.jack.w } : { u: 8, w: 0 }); const regle = () => { const j = J(), D = Math.hypot(j.u, j.w - this.depart.w); V.dir = Math.atan2(j.w - this.depart.w, j.u - this.depart.u); V.d = f === TIR ? D - 0.35 : this.donneePour(f, D); sale = true; }; regle(); C.appui = false; C.attendLache = true;
    const h = [[C.nom('lance'), 'tenir, puis lâcher sur la marque'], ...(but ? [] : [[C.nom('cran'), 'façon de jouer'], [C.nom('second'), 'voir le jeu']]), ['', but ? 'Lance le but entre six et dix mètres.' : premier ? 'Vise l’endroit où la boule doit tomber : ensuite, elle roule.' : '']].filter((x) => x[1]); E.aide(h);
    for (;;) {
      const dt = m.dt; trem += dt; tAttend += dt; if (tAttend > 14 && !but) { tAttend = -12; this.dit('attend'); } const lent = arme ? 0.25 : this.mode === 'pres' ? 0.6 : 1; V.dir = borne(V.dir + (C.dx * 0.42 + C.x * dt * 0.10) * lent, -0.55, 0.55); V.d = borne(V.d + (-C.dy * 9 + C.y * dt * 2.4) * lent, 1.2, but ? 11 : 13); if (C.dx || C.dy || C.x || C.y) sale = true; this.mode = C.second && !arme ? 'pres' : 'vise';
      if (!but && !arme) { let n = f; if (C.cran) n = (f + C.cran + 4) % 4; if (C.chiffre >= 1 && C.chiffre <= 4) n = C.chiffre - 1; C.chiffre = 0; if (E.choisi !== null && E.choisi !== undefined) { n = E.choisi; E.choisi = null; } if (n !== f) { f = n; this.facon = n; const dir = V.dir; regle(); if (Math.abs(dir - V.dir) > 0.02) V.dir = dir; jeu.son?.('tic'); } E.cran(f); } const F = but ? { ...FACONS[1], angle: 0.7, retro: 2 } : FACONS[f], pres = Math.max(...this.pts) >= this.but_ - 1 ? 1.5 : 1, A0 = 0.0036 * pres * (1 + tenu * 0.7), sway = A0 * (Math.sin(trem * 1.9) + 0.55 * Math.sin(trem * 3.3 + 1)), v = vitesse(V.d - this.depart.u, F.angle, this.depart.h, this.terrain.pu), marque = borne((v - 2) / 9, 0.12, 0.92);
      if (C.appui) { arme = true; p = 0; sens = 1; tenu = 0; } if (arme) { tenu += dt; p += sens * dt * (0.62 + marque * 0.55) * pres ** 0.4; if (p >= 1) { p = 1; sens = -1; } if (p <= 0.04 && sens < 0) sens = 1; E.jauge(p, [marque - 0.022, marque + 0.022], F.nom || 'But'); this.arme(0, mele(0.45, -0.95, p)); } else { E.jauge(null); this.arme(0, 0.62, 1); }
      this.tient(b, 0); if ((tPrev -= dt) <= 0 && (sale || arme)) { tPrev = jeu.mobile ? 0.16 : 0.07; sale = false; this.apercu(b, V.dir, v, F, V.d, premier || (this.cle === 'truche' && this.menes < 4)); } this.deplaceDonnee(V.d, V.dir + sway);
      if (C.lache && arme) { let e = p - marque; const pile = Math.abs(e) < 0.022; if (pile) e *= 0.15; if (pile) { E.note('Pile', 0.8); this.B.note(1568, 0, 0.18, 0.05); } E.jauge(null); E.aide([]); this.cacheAide(); this.enJeu = b; yield* this.elan(0, mele(0.45, -0.95, p)); this.enJeu = null; yield* this.roule(b, 0, V.dir + sway + gauss() * 0.0012, v * (1 + borne(e * 0.5, -0.22, 0.22)), F, but); return; }
      this.vit(); yield;
    }
  }
  /** distance de chute qui amène la boule à D, pour une façon donnée, sur ce terrain */
  donneePour(f, D) { const F = FACONS[f], de = this.depart; let a = 0.8, b = Math.min(12, D + 0.5), d = D * [0.38, 0.6, 0.78, 1][f]; for (let i = 0; i < 9; i++) { d = (a + b) / 2; const q = prevoit([], neuve(), this.terrain, de, 0, vitesse(d - de.u, F.angle, de.h, this.terrain.pu), F); if (q[0].u > D) b = d; else a = d; } return d; }
  /** arc pointillé jusqu'à la chute, puis, pour les débutants, l'endroit où elle s'arrêterait sur un sol parfait */
  apercu(b, dir, v, F, d, tout) {
    if (!this.points) return; const tr = [], L = this.jack ? [...this.boules.filter((x) => x !== b), this.jack] : []; const M = prevoit(tout ? L : [], b, this.terrain, this.depart, dir, v, F, { trace: tr, max: tout ? 7 : 1.7 }), q = this.mat || (this.mat = new THREE.Matrix4()), p = {}; let n = 0, vol = true; for (let i = 0; i + 3 < tr.length && n < 90; i += 4) { if (vol && !tr[i + 3] && i > 8) vol = false; if (!vol && !tout) break; if (!vol && i % 12) continue; this.monde(tr[i], tr[i + 1], tr[i + 2] - this.terrain.h(tr[i], tr[i + 1]) + (vol ? 0 : -0.028), p); q.makeTranslation(p.x, p.y, p.z); this.points.setMatrixAt(n++, q); } this.points.count = n; this.points.instanceMatrix.needsUpdate = true; this.points.visible = true;
    this.fin.visible = !!tout; if (tout) { const z = M[M.length - 1]; this.monde(z.u, z.w, 0.012, p); this.fin.position.set(p.x, p.y, p.z); } void d;
  }
  deplaceDonnee(d, dir) { if (!this.donnee) return; const r = d - this.depart.u, p = this.monde(this.depart.u + r * Math.cos(dir), this.depart.w + r * Math.sin(dir), 0.013); this.donnee.position.set(p.x, p.y, p.z); this.donnee.visible = true; }
  cacheAide() { for (const k of ['points', 'donnee', 'fin']) if (this[k]) this[k].visible = false; }
  /** le bras revient de l'arrière et lâche */
  *elan(e, de) { let t = 0; const D = 0.24; this.B.souffle(0.6); while (t < D) { t += this.m.dt; const k = Math.min(1, t / D); this.arme(e, mele(de, LACHER, k * k)); if (this.enJeu) this.tient(this.enJeu, e); this.vit(); yield; } }

  /** la boule part : la physique joue, la caméra suit */
  *roule(b, e, dir, v, F, but = false) {
    const av = this.boules.length ? compte(this.boules, this.jack) : { eq: null }, places = this.boules.map((x) => [x, x.u, x.w]); b.enMain = undefined; b.jouee = !but; b.repos = false; lance(b, this.depart, dir, v, F); if (but) this.jack = b; else this.boules.push(b); this.touche = false; this.suivie = b; this.mode = !but && F === FACONS[TIR] ? 'tir' : 'suit'; this.score(); let t = 0, k = 0, ral = false;
    while ((t += this.m.dt) < 14) { k = Math.min(1, k + this.m.dt * 3); this.arme(e, mele(LACHER, 1.5, k), 1 - lisse(borne((t - 0.55) / 0.5, 0, 1))); if (this.mode === 'tir' && !ral && !this.touche) { const c = this.boules.reduce((m, x) => (x === b || x.morte ? m : Math.min(m, Math.hypot(x.u - b.u, x.w - b.w))), 9); if (c < 1.0 && b.air) { ral = true; this.jeu.ralenti(0.22, 0.7); } } this.vit(); if (!bouge([...this.boules, this.jack])) break; yield; } this.arme(e, 0.2, 0);
    if (b.morte) b.tMorte = 1.5; yield* this.attend(0.35); if (but) { this.A.ecran.note(`But à ${cm(b.u)}`, 1.6); return; } const ap = compte(this.boules, this.jack), d = ap.rang.find((q) => q.b === b)?.d; this.dCm = d !== undefined ? cm(d) : ''; if (e === 0 && d !== undefined && d < this.stats.meilleur) this.stats.meilleur = d; this.derniere = { e, d };
    const vises = places.filter(([x, u, w]) => x.eq !== e && (x.morte || Math.hypot(x.u - u, x.w - w) > 0.45)), carreau = vises.length && F === FACONS[TIR] && places.some(([x, u, w]) => vises.some((q) => q[0] === x) && !b.morte && Math.hypot(b.u - u, b.w - w) < 0.35); const pris = ap.eq === e && av.eq !== e;
    if (carreau) { this.A.ecran.note('Carreau !', 2.4); this.B.applaudit(this.public.length + 1, 0.7); for (const s of this.public) s.joue?.('applaudit', { duree: 2.4 })?.catch?.(() => {}); if (e === 0) { this.stats.carreaux++; this.A.fait('carreaux'); this.dit('carreau'); } else this.dit('tir_ok'); } else if (vises.length && F === FACONS[TIR]) { this.A.ecran.note(e ? `${this.adv.court} t’enlève une boule` : 'Boule sortie', 1.8); if (e) this.dit('tir_ok', 0.8); else this.dit('bien', 0.5); } else if (b.morte) { this.A.ecran.note('Boule perdue', 1.6); this.dit(e ? 'rate' : 'mal', 0.7); } else if (ap.eq === e) { this.A.ecran.note(`${e ? this.adv.court + ' a' : 'Tu as'} le point, à ${this.dCm}`, 2); this.dit(e ? 'point' : 'bien', pris ? 0.6 : 0.25); } else { this.A.ecran.note(`${this.dCm} : ${e ? 'tu gardes' : this.adv.court + ' garde'} le point`, 1.9); this.dit(e ? 'rate' : 'mal', d > 1.2 ? 0.65 : 0.2); }
    yield* this.attend(carreau ? 2.2 : 1.15);
  }

  // ---------- l'adversaire essaie ses coups avant de jouer
  *sonTour(b) {
    const { m } = this, but = !!b.but; this.dansLeRond(1); this.enJeu = b; this.tour = 1; this.mode = 'lui'; this.saute = true; this.A.ecran.aide(this.menes > 1 || this.boules.length > 2 ? [[this.A.cmd.nom('lance'), 'Tiens pour presser le jeu']] : []); this.dit('tour', but ? 0 : 0.35); let t = 0; const P = this.adv, attente = P.hate * (0.75 + Math.random() * 0.5); let coup = null; const g = but ? null : this.cherche(b); if (but) { const D = 6.6 + Math.random() * 2.8, F = { ...FACONS[1], angle: 0.7, retro: 2 }; coup = { F, dir: gauss() * 0.03, v: vitesse(D * 0.72, F.angle, this.depart.h, this.terrain.pu) }; }
    while (t < attente || !coup) { t += m.dt * this.presse; if (g && !coup) for (let i = 0; i < (this.presse > 1 ? 6 : 2) && !coup; i++) { const r = g.next(); if (r.done) coup = r.value; } this.arme(1, 0.62 + Math.sin(this.t * 1.3) * 0.05, lisse(t * 2)); this.tient(b, 1); this.vit(); yield; }
    t = 0; const T = 0.75 + Math.random() * 0.35; while (t < T) { t += m.dt * this.presse; this.arme(1, mele(0.62, -0.85, lisse(t / T))); this.tient(b, 1); this.vit(); yield; } yield* this.elan(1, -0.85); this.enJeu = null; const tir = coup.F === FACONS[TIR], [sv, sd] = tir ? P.tir : P.pointe; yield* this.roule(b, 1, coup.dir + gauss() * sd, coup.v * (1 + gauss() * sv), coup.F, but);
  }
  /** générateur : rend le meilleur coup après avoir essayé plusieurs idées, avec les erreurs que ce joueur sait qu'il fait */
  *cherche(b) {
    const P = this.adv, T = this.terrain, de = this.depart, L = [...this.boules, this.jack], j = this.jack, D = Math.hypot(j.u, j.w - de.w), dir0 = Math.atan2(j.w - de.w, j.u - de.u), idees = []; for (const f of P.facons) { const d = this.donneePour(f, D); yield; for (const [k, a] of [[0, 0], [0, 0.03], [0, -0.03], [-0.25, 0], [0.12, 0]]) idees.push({ F: FACONS[f], dir: dir0 + a, v: vitesse(d + k - de.u, FACONS[f].angle, de.h, T.pu) }); }
    const c = compte(this.boules, j); if (c.eq === 0 && c.rang[0].d < 0.75 && Math.random() < P.gout) for (const q of c.rang.filter((x) => x.eq === 0).slice(0, 2)) { const x = q.b, dd = Math.hypot(x.u - de.u, x.w - de.w); for (const k of [0, 0.05]) idees.push({ tir: true, F: FACONS[TIR], dir: Math.atan2(x.w - de.w, x.u - de.u), v: vitesse(dd + 0.035 + k, FACONS[TIR].angle, de.h, T.pu) }); }
    let best = null, bu = -1e9; for (const I of idees) { let s = 0; const n = 3; for (let i = 0; i < n; i++) { const [sv, sd] = I.tir ? P.tir : P.pointe, M = prevoit(L, { ...b, eq: 1, jouee: true }, T, de, I.dir + gauss() * sd, I.v * (1 + gauss() * sv), I.F); s += this.utilite(M); yield; } s = s / n + (I.tir ? P.gout * 0.5 - 0.25 : 0); if (s > bu) { bu = s; best = I; } } return best;
  }
  utilite(M) { const j = M.find((x) => x.but), B = M.filter((x) => !x.but); if (j.morte) return 0; const c = compte(B, j), d = Math.min(1.5, ...c.rang.filter((q) => q.eq === 1).map((q) => q.d)), lui = Math.min(1.5, ...c.rang.filter((q) => q.eq === 0).map((q) => q.d)); return (c.eq === 1 ? c.points : c.eq === 0 ? -c.points : 0) + (lui - d) * 0.6; }

  // ---------- fin de mène : on mesure, on compte
  *bilan() {
    const E = this.A.ecran; this.tour = null; this.mode = 'dessus'; E.aide([]); if (this.jack.morte) { E.note('But perdu : mène nulle', 2.2); yield* this.attend(2.4); return; } const c = compte(this.boules, this.jack); yield* this.attend(0.9); if (c.eq === null) { E.note('Mène nulle', 2); yield* this.attend(2); return; }
    const autre = c.rang.find((q) => q.eq !== c.eq); if (autre && autre.d - c.rang[0].d < 0.045) { this.dit('mesure'); E.note('On mesure', 1.6); for (const q of [c.rang[0], autre]) { this.mesure(q); yield* this.attend(0.2); E.note(`${q.eq ? this.adv.court : 'Toi'} : ${(q.d * 100).toFixed(1).replace('.', ',')} cm`, 1.7); yield* this.attend(1.7); } if (this.metre) this.metre.visible = false; }
    for (let i = 0; i < c.points; i++) { const b = c.rang[i].b; this.pts[c.eq]++; if (this.cercles) { const o = this.cercles[i], p = this.monde(b.u, b.w, 0.014); o.position.set(p.x, p.y, p.z); o.visible = true; } this.B.note(c.eq ? 392 - i * 30 : 659 * 1.122 ** (i * 2), 0, 0.35, 0.08); this.score(); E.note(`${i + 1} point${i ? 's' : ''} pour ${c.eq ? this.adv.court : 'toi'}`, 1.4); yield* this.attend(0.62); if (this.pts[c.eq] >= this.but_) break; } this.main = c.eq; yield* this.attend(1.2);
  }
  mesure(q) { if (!this.metre) return; const a = this.monde(this.jack.u, this.jack.w, 0.05), b = this.monde(q.b.u, q.b.w, 0.05), d = Math.hypot(b.x - a.x, b.z - a.z); this.metre.position.set((a.x + b.x) / 2, Math.max(a.y, b.y) + 0.03, (a.z + b.z) / 2); this.metre.scale.x = Math.max(0.01, d); this.metre.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x); this.metre.visible = true; }
  *epilogue() { const g = this.pts[0] > this.pts[1], nul = Math.min(...this.pts) === 0; this.mode = 'accueil'; this.saute = true; this.dansLeRond(0); this.a?.regarde?.(this.jeu.J); if (g) { this.B.applaudit(this.public.length + 2, 0.7); for (const s of this.public) s.joue?.('applaudit', { duree: 3 })?.catch?.(() => {}); } this.A.ecran.note(nul ? 'Fanny !' : g ? 'Gagné' : 'Perdu', 3); this.dit(nul ? (g ? 'fanny_toi' : 'fanny') : g ? 'perd' : 'gagne'); yield* this.attend(3.4); }

  // ---------- caméra
  camera(cam, dt) {
    const c = this.cam || (this.cam = { p: new THREE.Vector3(), v: new THREE.Vector3(), fov: 42 }), P = this.cP || (this.cP = {}), V = this.cV || (this.cV = {}), j = this.jack || { u: 8, w: 0 }, b = this.suivie; let fov = 42, k = 6; const pose = (u, w, h, vu, vw, vh) => { this.monde(u, w, h, P); this.monde(vu, vw, vh, V); };
    if (this.mode === 'vise') { const d = this.visee?.dir || 0; pose(-2.15 * Math.cos(d), 0.62 - 2.15 * Math.sin(d), 1.86, 6 * Math.cos(d), this.depart.w + 6 * Math.sin(d) + 0.05, 0.05); fov = 38; k = 9; }
    else if (this.mode === 'pres') { pose(j.u - 1.7, j.w + 0.5, 1.75, j.u + 0.15, j.w, 0); fov = 46; k = 7; }
    else if (this.mode === 'lui') { pose(3.1, 1.75, 1.42, -0.1, 0.1, 1.12); fov = 36; }
    else if (this.mode === 'accueil') { pose(3.4, 0.9, 1.5, -0.5, 0.25, 1.2); fov = 38; }
    else if (this.mode === 'suit' && b) { const loin = Math.min(1, b.u / Math.max(4, j.u - 1)), pr = lisse(borne((b.u - 1) / Math.max(2, j.u - 2.4), 0, 1)); pose(Math.min(mele(b.u - 2.6, j.u - 1.75, pr), b.u - 1.5), mele(b.w + 0.55, j.w + 0.75, pr), mele(1.5, 1.15, loin), mele(b.u + 0.4, (b.u + j.u) / 2, pr), mele(b.w, (b.w + j.w) / 2, pr), Math.max(0, this.hauteur(b) * 0.5)); fov = mele(44, 40, pr); k = 5; }
    else if (this.mode === 'tir' && b) { const x = j; pose(x.u + 0.35, x.w + 1.7, 0.42, x.u - 0.15, x.w, 0.12); fov = 40; k = 8; if (!this.touche) { this.monde(mele(b.u, x.u, 0.62), mele(b.w, x.w, 0.62), Math.min(0.6, this.hauteur(b) * 0.4), V); } }
    else if (this.mode === 'dessus') { pose(j.u - 0.9, j.w + 0.05, 2.6, j.u + 0.05, j.w, 0); fov = 44; k = 4; }
    else { const p = this.monde(-3, 2, 2.2, P); void p; this.monde(5, 0, 0.5, V); }
    if (this.saute || !c.pret) { this.saute = false; c.pret = true; c.p.set(P.x, P.y, P.z); c.v.set(V.x, V.y, V.z); c.fov = fov; } else { const q = 1 - Math.exp(-k * dt); c.p.x += (P.x - c.p.x) * q; c.p.y += (P.y - c.p.y) * q; c.p.z += (P.z - c.p.z) * q; c.v.x += (V.x - c.v.x) * q; c.v.y += (V.y - c.v.y) * q; c.v.z += (V.z - c.v.z) * q; c.fov += (fov - c.fov) * q; }
    cam.up.set(0, 1, 0); cam.position.copy(c.p); cam.lookAt(c.v); cam.fov = c.fov;
  }
  /** petit plan vu du dessus : le but au milieu, deux mètres autour */
  plan() {
    if ((this.tPlan = (this.tPlan || 0) - this.m.dt) > 0) return; this.tPlan = 0.1; const cv = this.A.ecran.plan; if (!cv) return; const g = cv.getContext('2d'), W = cv.width, H = cv.height, j = this.jack || { u: 8, w: 0 }, e = 96, X = (w) => W / 2 + (w - j.w) * e, Y = (u) => H * 0.46 - (u - j.u) * e; g.clearRect(0, 0, W, H); g.strokeStyle = 'rgba(245,241,232,.16)'; g.lineWidth = 2; for (const r of [0.5, 1, 1.5]) { g.beginPath(); g.arc(X(j.w), Y(j.u), r * e, 0, 7); g.stroke(); } if (!this.jack) return;
    const c = compte(this.boules, this.jack), n = c.rang[0]; for (const q of c.rang) { const x = X(q.b.w), y = Y(q.b.u); if (x < -10 || x > W + 10 || y < -10 || y > H + 10) continue; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fillStyle = '#' + COULEURS[q.eq].toString(16).padStart(6, '0'); g.fill(); g.lineWidth = q === n ? 4 : 2; g.strokeStyle = q === n ? '#ffd27a' : 'rgba(8,10,14,.8)'; g.stroke(); } g.beginPath(); g.arc(X(j.w), Y(j.u), 6, 0, 7); g.fillStyle = '#e0a03a'; g.fill(); if (n) { g.fillStyle = '#f5f1e8'; g.font = '600 26px Archivo, sans-serif'; g.textAlign = 'center'; g.fillText(`${n.eq ? this.adv.court : 'Toi'}, ${cm(n.d)}`, W / 2, H - 22); }
  }
}

export function creer(jeu, A, { bruits }) {
  const S = { battus: {} }; let P = null; const dehors = () => Object.keys(JOUEURS).filter((k) => !JOUEURS[k].secret).every((k) => S.battus[k]);
  const lance = (cle, { but = 7, mise = JOUEURS[cle].mise } = {}) => { const Q = JOUEURS[cle], T = TERRAINS[Q.terrain]; if (mise && !A.paie(-mise, `Pétanque : ${Q.nom}`)) { jeu.ui.toast(`Il faut ${euros(mise)} pour la mise. Reviens avec, ou joue pour l’honneur.`); return false; }
    return A.joue({ id: 'petanque', titre: 'Pétanque', de: null, *recit(m) { P = new Partie(jeu, A, m, cle, but, bruits); m.defait.push(() => { P?.range(); P = null; }); const g = yield* P.joue(); A.fait('petanque'); const st = P.stats, pts = P.pts; if (st.meilleur < 9) A.record('petanque_cm', Math.round(st.meilleur * 1000) / 10, 'bas'); jeu.bus.emet('activite', { genre: 'petanque', gagne: g, contre: cle, points: pts, carreaux: st.carreaux }); if (g) { S.battus[cle] = (S.battus[cle] || 0) + 1; A.fait('petanque_gagnees'); if (!Q.secret && S.battus[cle] === 1 && dehors()) setTimeout(() => jeu.ui.toast('On parle de toi. Il paraît qu’un muet joue la nuit, place Colbert.', 7), 5000); } const texte = `${pts[0]} à ${pts[1]} contre ${Q.nom}${st.carreaux ? `, ${st.carreaux} carreau${st.carreaux > 1 ? 'x' : ''}` : ''}`, gain = g ? mise * 2 : 0; A.banniere(g ? 'Partie gagnée' : 'Partie perdue', texte, gain); return { gain, texte, banniere: false }; } }); };
  const qui = (Q) => `${Q.nom}, ${/^(La Truche|Dédé)/.test(Q.titre) ? `dit${Q.titre.startsWith('La ') ? 'e' : ''} « ${Q.titre} »` : Q.titre.toLowerCase()}`;
  const propose = async (cle) => { const Q = JOUEURS[cle]; const r = await jeu.ui.choix(qui(Q), [{ cle: 'sept', texte: 'Une partie en 7 points', detail: Q.presente, prix: Q.mise }, { cle: 'treize', texte: 'La vraie : en 13 points', detail: 'Mise doublée.', prix: Q.mise * 2 }, { cle: 'honneur', texte: 'Pour l’honneur', detail: 'En 7 points, sans mise.' }], { annulable: true }); if (r === 'sept') lance(cle); else if (r === 'treize') lance(cle, { but: 13, mise: Q.mise * 2 }); else if (r === 'honneur') lance(cle, { mise: 0 }); };
  for (const [cle, Q] of Object.entries(JOUEURS)) { const T = TERRAINS[Q.terrain], d = Q.secret ? 2.4 : 0; A.epingle({ cle: 'petanque_' + cle, nom: T.nom, sous: () => `${qui(Q)}. ${Q.presente}${S.battus[cle] ? ` Battu${/^Marcelle|^Yasmine/.test(Q.nom) ? 'e' : ''} ${S.battus[cle]} fois.` : ''}`, ic: 'boule', x: T.x + d, z: T.z + d, r: 5, heure: Q.heure, si: () => !Q.secret || dehors(), texte: `Jouer aux boules avec ${Q.court}`, action: () => propose(cle) }); }
  return { lance, propose, get partie() { return P; }, joueurs: JOUEURS, terrains: TERRAINS, sauve: () => S, charge(o) { Object.assign(S.battus, o.battus || {}); } };
}
