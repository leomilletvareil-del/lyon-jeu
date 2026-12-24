// La ville s'entend : des nappes d'ambiance (foule, terrasses, circulation, eau, parc, pluie, vent, métro, salles) réglées d'après ce qui est vraiment autour de l'oreille,
// des points sonores vrais (fontaines, bouches de métro, marchés, clochers : assets/son/lieux.json) et de petits événements au hasard (klaxon loin, chien, pigeons, sirène).
import { borne, lisse } from './mixage.js';
const MANGE = /restaurant|bouchon|brasserie|bistro|caf[eé]|bar\b|pub\b|pizz|cr[eê]perie|sushi|burger|kebab|glac/i;
/** nappes : paquet, son, volume de base, étouffée par la voiture */
const NAPPES = {
  rue: ['amb_rue', 0.62], terrasse: ['amb_terrasse', 0.6], marche: ['amb_marche', 0.8], place: ['amb_place', 0.4], trafic: ['amb_circulation', 0.55], loin: ['amb_loin', 0.4], quai: ['amb_quai', 0.55], parc: ['amb_parc', 0.5], vent: ['amb_vent', 0.45], haut: ['amb_vent_haut', 0.5],
  pluie: ['amb_pluie', 0.62], averse: ['amb_pluie_forte', 0.6], toit: ['amb_pluie_toit', 0.7], gouttes: ['amb_gouttes', 0.55], metro: ['amb_metro', 0.6], gare: ['amb_gare', 0.55], bistrot: ['amb_bistrot', 0.6], salle: ['amb_salle', 0.3], eglise: ['amb_eglise', 0.45], stade: ['amb_stade', 0.6],
};
export class Ville {
  constructor(jeu, sys) { this.jeu = jeu; this.sys = sys; this.n = new Map(); this.t = 0; this.pts = null; this.c = { nuit: 0, pluie: 0 }; this.hasard = { klaxon: 14, sirene: 90, chien: 40, pigeon: 9, oiseau: 6, voix: 25, volet: 30, moto: 35 }; this.cl = { h: -1, q: -1 }; this.fixes = []; }
  async charge() { try { const r = await fetch(`${this.jeu.base || ''}assets/son/lieux.json`); if (r.ok) this.pts = await r.json(); } catch { /* sans points */ } }
  /** ce qu'il y a autour : une fois toutes les 0,4 s */
  ecoute() {
    const j = this.jeu, W = j.W, J = j.J, A = j.R?.ambiance || {}, cam = j.camera.position, x = cam.x, z = cam.z, sol = W.solAt?.(x, z) ?? 0, c = this.c, h = j.heure ?? 12; let gens = 0, autos = 0, bus = 0;
    c.nuit = A.nuit || 0; c.pluie = A.pluie || 0; c.neige = A.neige || 0; c.vent = A.vent ? Math.hypot(A.vent.x || 0, A.vent.z || 0) || +A.vent || 0 : 2; c.h = h; c.voiture = !J.pied; c.dedans = !!W.salle; c.sous = !!W.souterrains?.dedans?.(x, z, cam.y); c.haut = lisse(34, 95, sol - (W.YEAU ?? -6)) * (c.dedans ? 0 : 1);
    for (const g of j.M?.gens?.foule?.proches?.(x, z, 26) || []) if (!g.mort) gens++; for (const v of j.vehicules?.pres?.(x, z, 70) || []) if (v.etat === 'roule' && Math.abs(v.v) > 1) { autos++; if (/bus|camion/.test(v.modele)) bus++; }
    const q = W.reseau?.proche?.(x, z, 26); c.pieton = !!(q && q.e.t >= 6); c.gros = q && q.e.t <= 2 ? 1 : 0; c.gens = gens; c.autos = autos; let eau = 60; for (let i = 0; i < 8; i++) for (const r of [10, 24, 42]) if (r < eau && W.surEau?.(x + Math.sin(i * 0.785) * r, z + Math.cos(i * 0.785) * r)) eau = r; if (W.surEau?.(x, z)) eau = 0; c.eau = eau;
    c.vert = !!W.gVert && !!this.dansVert(x, z); c.manger = this.tables(x, z); c.marche = this.marche(x, z, h); c.inte = j.systemes?.get?.('interieurs')?.courant || null; return c;
  }
  dansVert(x, z) { const G = this.jeu.W.gVert, l = G.pres?.(x, z) || G.en?.(x, z) || []; for (const v of l) if (dansAnneau(v.p, x, z)) return true; return false; }
  tables(x, z) { const D = this.jeu.W.devantures; if (!D?.get) return 0; let n = 0; const i0 = Math.floor(x / 8), j0 = Math.floor(z / 8); for (let i = -3; i <= 3; i++) for (let k = -3; k <= 3; k++) { const l = D.get((i0 + i) * 65536 + (j0 + k)); if (l) for (const c of l) if (MANGE.test(c[1])) n++; } return n; }
  marche(x, z, h) { if (!this.pts || h < 6 || h > 13.4) return 0; const d = ((this.jeu.jour ?? this.jeu.save?.jour ?? 1) % 7 + 7) % 7; let k = 0; for (const m of this.pts.R) if (m[4][d] === '1') k = Math.max(k, 1 - lisse(m[2], m[2] + 45, Math.hypot(m[0] - x, m[1] - z))); return k; }
  /** volume voulu de chaque nappe */
  regle(c) {
    const jour = 1 - c.nuit, sec = 1 - c.pluie * 0.75, hors = c.dedans ? 0 : 1, V = {}, nuitard = c.h > 1.5 && c.h < 5.5 ? 0.25 : 1; const nom = String(c.inte?.genre || c.inte?.cle || c.inte || '');
    V.rue = hors * lisse(1, 16, c.gens) * (c.pieton ? 1 : 0.55) * sec * nuitard; V.terrasse = hors * lisse(0, 7, c.manger) * sec * nuitard * (c.h > 11 && c.h < 15 ? 1 : c.h > 17.5 || c.h < 1.5 ? 1 : 0.35); V.marche = hors * c.marche; V.place = hors * jour * (c.pieton ? 0.5 : 0.15) * sec * (1 - V.rue * 0.7);
    V.trafic = hors * lisse(1, 15, c.autos) * (c.gros ? 1 : 0.7) * (1 - c.haut * 0.6); V.loin = hors * (0.45 + 0.55 * c.haut) * (0.6 + 0.4 * jour) * (1 - V.trafic * 0.5); V.quai = hors * (1 - lisse(6, 46, c.eau)) * (1 - V.trafic * 0.45); V.parc = hors * (c.vert ? 1 : 0.12) * lisse(6.2, 7.6, c.h) * (1 - lisse(17, 18.4, c.h)) * sec; V.vent = hors * lisse(1, 9, c.vent) * (c.vert ? 1 : 0.45); V.haut = hors * c.haut * lisse(1.5, 8, c.vent);
    V.pluie = hors * lisse(0.05, 0.7, c.pluie) * (c.voiture ? 0.35 : 1); V.averse = hors * lisse(0.75, 1, c.pluie) * (c.vent > 7 ? 0.8 : 0.25) * (c.voiture ? 0.3 : 1); V.toit = (c.voiture && this.jeu.cam?.mode === 'interieur' ? 1 : c.voiture ? 0.35 : 0) * lisse(0.1, 0.8, c.pluie) * hors;
    V.metro = /metro|station/.test(nom) ? 1 : 0; V.gouttes = /cave|traboule|carriere|galerie|egout/.test(nom) || c.sous ? 0.9 : 0; V.bistrot = /bouchon|bar|bistro|cafe|restaurant|cardon/.test(nom) ? 1 : 0; V.eglise = /eglise|cathedrale|basilique/.test(nom) ? 1 : 0; V.gare = /gare/.test(nom) ? 1 : 0; V.stade = /stade/.test(nom) ? 1 : 0; V.salle = c.dedans && !(V.metro + V.gouttes + V.bistrot + V.eglise + V.gare) ? 0.7 : 0; return V;
  }
  maj(dt) {
    const M = this.sys.mix; if (!M) return; if ((this.t -= dt) <= 0) {
      this.t = 0.4; const c = this.ecoute(), V = this.regle(c), cabine = c.voiture ? (this.jeu.cam?.mode === 'interieur' ? 0.3 : 0.62) : 1; for (const k in NAPPES) this.nappe(k, (V[k] || 0) * NAPPES[k][1] * (k === 'toit' ? 1 : cabine), c.voiture && k !== 'toit' ? 1700 : 14000); this.salle(c); this.points(c);
      for (const k in this.hasard) if ((this.hasard[k] -= 0.4) <= 0) this.petit(k, c); this.cloches(c);
    } for (const f of this.fixes) this.suitPoint(f);
  }
  /** deux lectures de la même boucle, décalées, une à gauche, une à droite : large et jamais pareil */
  async nappe(k, v, coupe) {
    let n = this.n.get(k); const B = this.sys.banque, M = this.sys.mix, ac = M.ac; if (!n) { if (v < 0.015 || !B.som) return; n = { v: 0, etat: 'charge' }; this.n.set(k, n); const L = B.variantes(NAPPES[k][0]); if (!L.length) { n.etat = 'absent'; return; } const b = await B.boucle(L[Math.floor(Math.random() * L.length)]); if (!b) { n.etat = 'absent'; return; } n.g = ac.createGain(); n.g.gain.value = 0; n.f = ac.createBiquadFilter(); n.f.type = 'lowpass'; n.f.frequency.value = coupe; n.f.connect(n.g).connect(M.lieux); n.s = [-0.75, 0.75].map((p, i) => { const s = ac.createBufferSource(), q = ac.createStereoPanner(); s.buffer = b; s.loop = true; s.playbackRate.value = 1 + (i ? 0.011 : -0.007); q.pan.value = p; s.connect(q).connect(n.f); s.start(0, (b.duration * (i ? 0.53 : 0) + Math.random() * 2) % b.duration); return s; }); n.etat = 'joue'; }
    if (n.etat !== 'joue') return; const t = ac.currentTime; if (Math.abs(v - n.v) > 0.004) { n.v = v; n.g.gain.setTargetAtTime(v, t, v > 0.01 ? 0.9 : 0.5); } n.f.frequency.setTargetAtTime(coupe, t, 0.3);
    if (v < 0.01) { if ((n.muet = (n.muet || 0) + 1) > 40) { for (const s of n.s) s.stop(); n.g.disconnect(); this.n.delete(k); } } else n.muet = 0;                           // seize secondes sans servir : on rend la mémoire
  }
  /** l'écho du lieu */
  salle(c) { const E = this.sys.mix.echo, nom = String(c.inte?.genre || c.inte?.cle || c.inte || ''); if (c.voiture) return E.va('voiture', 0.05); if (/traboule|galerie|egout|cave|carriere/.test(nom) || c.sous) return E.va(/cave|egout|carriere/.test(nom) ? 'cave' : 'traboule', 0.42); if (/eglise|cathedrale|basilique/.test(nom)) return E.va('eglise', 0.5); if (/gare|metro|station|banque|entrepot|garage|opera/.test(nom)) return E.va('grande', 0.36); if (c.dedans) return E.va('piece', 0.22); let k = 0.2; try { k = this.sys.S.etroit(this.jeu.J); } catch { /* murs pas encore là */ } E.va(k > 0.86 ? 'traboule' : k > 0.45 ? 'rue' : 'dehors', 0.1 + 0.26 * k); }
  // ---------- points fixes : on n'en joue que trois à la fois, les plus proches
  points(c) {
    if (!this.pts || !this.sys.banque.som) return; const p = this.jeu.camera.position, L = []; if (!c.dedans) { for (const [x, z] of this.pts.F) { const d = Math.hypot(x - p.x, z - p.z); if (d < 42) L.push({ id: 'F' + x, x, z, d, son: 'amb_fontaine', v: 0.75, r: 7 }); } if (c.h > 5 || c.h < 0.4) for (const [x, z] of this.pts.M) { const d = Math.hypot(x - p.x, z - p.z); if (d < 16) L.push({ id: 'M' + x, x, z, d, son: 'amb_metro', v: 0.4, r: 4, coupe: 1100 }); } }
    L.sort((a, b) => a.d - b.d); L.length = Math.min(L.length, 3); for (const f of [...this.fixes]) if (!L.some((l) => l.id === f.id)) { this.fixes.splice(this.fixes.indexOf(f), 1); f.g?.gain.setTargetAtTime(0, this.sys.mix.ac.currentTime, 0.3); setTimeout(() => { try { f.s?.stop(); f.g?.disconnect(); } catch { /* fini */ } }, 1500); }
    for (const l of L) if (!this.fixes.some((f) => f.id === l.id)) { this.fixes.push(l); this.pose(l); }
  }
  async pose(l) { const B = this.sys.banque, M = this.sys.mix, ac = M.ac, V = B.variantes(l.son); if (!V.length) return; const b = await B.boucle(V[Math.abs(Math.round(l.x)) % V.length]); if (!b || !this.fixes.includes(l)) return; l.s = ac.createBufferSource(); l.s.buffer = b; l.s.loop = true; l.g = ac.createGain(); l.g.gain.value = 0; l.p = ac.createStereoPanner(); l.f = ac.createBiquadFilter(); l.f.type = 'lowpass'; l.f.frequency.value = l.coupe || 12000; l.s.connect(l.f).connect(l.g).connect(l.p).connect(M.lieux); l.s.start(0, Math.random() * b.duration); }
  suitPoint(l) { if (!l.g) return; const M = this.sys.mix, y = this.jeu.camera.position.y, q = M.place(l.x, y, l.z), t = M.ac.currentTime; l.g.gain.setTargetAtTime(l.v / (1 + (q.d / l.r) ** 1.7) * (this.jeu.J.pied ? 1 : 0.4), t, 0.1); l.p.pan.setTargetAtTime(q.pan, t, 0.08); }
  // ---------- au hasard
  petit(k, c) {
    const R = Math.random, B = this.sys.banque, p = this.jeu.camera.position, loin = (d0, d1) => { const a = R() * 6.283, d = d0 + R() * (d1 - d0); return { x: p.x + Math.sin(a) * d, z: p.z + Math.cos(a) * d, y: p.y + 1 }; }, jour = c.nuit < 0.5, joue = (nom, o) => B.joue(nom, { dest: 'lieux', echo: 0.5, ...o });
    if (c.dedans || c.sous) { this.hasard[k] = 5; return; }
    switch (k) {
      case 'klaxon': this.hasard[k] = (jour ? 16 : 45) * (0.5 + R() * 1.6); if (c.autos > 0 || c.gros) joue('klaxon', { ...loin(70, 150), v: 0.5, r: 40, coupe: 1800 }); break;
      case 'sirene': this.hasard[k] = 150 + R() * 260; if (!(this.jeu.police?.etoiles > 0)) joue('sirene_deux_tons', { ...loin(160, 260), v: 0.35, r: 90, coupe: 1100, duree: 9 }); break;
      case 'chien': this.hasard[k] = 45 + R() * 120; joue('chien', { ...loin(35, 90), v: 0.4, r: 22, coupe: 2600 }); break;
      case 'pigeon': this.hasard[k] = 7 + R() * 22; if (jour && c.pluie < 0.3 && (c.pieton || c.vert)) joue(R() < 0.7 ? 'pigeon' : 'pigeons_envol', { ...loin(5, 16), v: 0.4, r: 7 }); break;
      case 'oiseau': this.hasard[k] = 5 + R() * 16; if (jour && c.pluie < 0.3) joue(c.eau < 50 && R() < 0.4 ? 'mouette' : c.vert ? (R() < 0.35 ? 'corneille' : 'merle') : 'moineaux', { ...loin(8, 32), v: 0.32, r: 14, duree: 6 }); break;
      case 'voix': this.hasard[k] = 25 + R() * 60; if (!jour && c.manger && c.h < 2.5) joue(R() < 0.5 ? 'rire_homme' : 'rire_femme', { ...loin(14, 40), v: 0.3, r: 12, coupe: 2400 }); break;
      case 'volet': this.hasard[k] = 30 + R() * 50; if (c.manger && ((c.h > 6.6 && c.h < 9.2) || (c.h > 18.6 && c.h < 20.4))) joue('rideau_fer', { ...loin(12, 45), v: 0.45, r: 16 }); else if (c.manger && R() < 0.5) joue('vaisselle', { ...loin(8, 25), v: 0.22, r: 8, coupe: 3500 }); break;
      case 'moto': this.hasard[k] = 40 + R() * 90; joue(R() < 0.6 ? 'moteur_scooter' : 'moteur_moto', { ...loin(80, 160), v: 0.4, r: 45, coupe: 1500, duree: 8 }); break;
    }
  }
  /** clochers vrais : l'heure sonne, la demie d'un coup ; midi et dix-neuf heures : l'angélus ; dimanche dix heures et demie : la volée */
  cloches(c) {
    if (!this.pts) return; const h = Math.floor(c.h), d = Math.floor((c.h - h) * 2), av = this.cl; if (av.h === h && av.q === d) return; const premier = av.h < 0; av.h = h; av.q = d; if (premier || (h < 7 && h > 0)) return;
    const p = this.jeu.camera.position, L = this.pts.E.map((e) => ({ e, d: Math.hypot(e[1] - p.x, e[2] - p.z) })).filter((o) => o.d < 620).sort((a, b) => a.d - b.d).slice(0, 3), n = d ? 1 : ((h + 11) % 12) + 1, dim = (((this.jeu.jour ?? 1) % 7) + 7) % 7 === 6;
    L.forEach(({ e, d: D }, i) => { const vite = 1.28 - lisse(28, 95, e[3]) * 0.55, V = this.sys.banque.variantes('cloche_grave'), nom = V[Math.abs(Math.round(e[1])) % Math.max(1, V.length)]; for (let k = 0; k < n; k++) this.sys.apres(i * 1.7 + D / 343 + k * (2.1 + i * 0.13), () => this.sys.banque.joue(nom, { exact: true, x: e[1], z: e[2], y: 45, v: 0.9, r: 95, vite, coupe: 6500 - D * 6, dest: 'lieux', echo: 0.7, dedans: 0.25 })); if ((dim && h === 10 && d) || (!d && (h === 12 || h === 19) && i === 0)) this.sys.apres(n * 2.3 + 3, () => this.sys.banque.joue('cloches_volee', { x: e[1], z: e[2], y: 45, v: 0.7, r: 95, vite, coupe: 6000 - D * 6, dest: 'lieux', echo: 0.7, duree: 24 })); });
  }
  dispose() { for (const n of this.n.values()) for (const s of n.s || []) try { s.stop(); } catch { /* fini */ } this.n.clear(); for (const f of this.fixes) try { f.s?.stop(); } catch { /* fini */ } this.fixes = []; }
}
function dansAnneau(p, x, z) { let o = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) o = !o; return o; }
