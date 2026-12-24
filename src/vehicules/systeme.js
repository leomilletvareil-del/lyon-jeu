// Système de jeu de l'équipe VÉHICULES : branche nos physiques (bateaux, hélicoptère, deux-roues, tenue de route par modèle), amarre les bateaux, fait vivre houle, sillages et rotors.
import * as bateau from './physique/bateau.js';
import * as helico from './physique/helico.js';
import * as moto from './physique/moto.js';
import * as voiture from './physique/voiture.js';
import { regle } from './physique/conduites.js';
import { AMARRES, amarre } from './amarres.js';
import { Sillage } from './sillage.js';
import { Rails } from './rails.js';
import { Marche } from './marche.js';
import { Taxi } from './taxi.js';
import { Atelier, KLAXONS } from './atelier.js';
export async function creer(jeu) {
  const W = jeu.W, M = jeu.M.vehicules, D = M.modeles || {}, estBateau = (m) => D[m]?.physique === 'bateau', estHelico = (m) => D[m]?.physique === 'helico', cmdH = {}; let t = 0, sillage = null, dernier = null; const amarres = [];
  // ---------- physiques : choisies par le jeu d'après modeles[nom].physique
  const route = { pas(V, dt, e) { regle(V); return voiture.pas(V, dt, e); } }; Object.assign(jeu.physiques, { voiture: route, camion: route, articule: route, moto: { pas(V, dt, e) { regle(V); return moto.pas(V, dt, e); } } }); jeu.physiques.velo = jeu.physiques.moto; jeu.physiques.bateau = bateau; jeu.physiques.helico = { pas: (V, dt, e) => helico.pas(V, dt, commandes(e)) };
  /** hélicoptère : avancer et tourner comme en voiture ; Espace monte, Ctrl descend. À la manette : gâchettes = monter, descendre ; stick = avancer, tourner */
  function commandes(e) {
    if (e.monte !== undefined) return e; const En = jeu.entrees, k = En?.k, g = En?.g, c = cmdH, pad = En?.dernier === 'manette'; c.vite = !!e.boost; c.cote = 0; if (pad && g) { c.avance = Math.abs(g.ly || 0) > .12 ? -g.ly : 0; c.lacet = -(g.x || 0); c.monte = (g.gaz || 0) - (g.frein || 0); } else { c.avance = (e.gaz || 0) - (e.frein || 0); c.lacet = e.volant || 0; c.monte = (e.main ? 1 : 0) - (k?.accroupi ? 1 : 0); } return c;
  }
  // un bateau arrêté flotte : le jeu le poserait sur le fond de la rivière
  const G = jeu.garees; if (G?.redresse) { const sol = G.redresse.bind(G); G.redresse = (c, y) => { if (!estBateau(c.modele)) return sol(c, y); const n = bateau.niveauEau(W, c.x, c.z); if (n === null) return sol(c, y); c.y = n; c.tang = c.roul = 0; }; }
  /** bateaux à quai : créés quand on approche, gardés ensuite */
  const veille = () => { const { x, z } = jeu.J; for (const a of AMARRES) { if (a.fait || !D[a.modele] || Math.hypot(a.x - x, a.z - z) > 420) continue; a.fait = true; const d = D[a.modele], p = amarre(W, a.x, a.z, d.largeur, d.longueur, amarres); if (!p) continue; try { const v = jeu.vehicules.cree({ modele: a.modele, couleur: a.couleur, x: p.x, z: p.z, y: W.YEAU, cap: p.cap + (a.sens ? Math.PI : 0), garde: true, verrou: false }); amarres.push({ x: p.x, z: p.z, long: d.longueur, v }); } catch (e) { console.warn('[vehicules] amarre', a.modele, e.message); } } }; for (const a of AMARRES) a.fait = false; let tv = 0;
  if (M.flotte) M.flotte.cache = (x0, z0, x1, z1, h) => !!jeu.M.facades?.cache?.(x0, z0, x1, z1, h); // derrière les murs de la rue : pas dessiné, mais son ombre reste
  /** montgolfières : v.bruleur (0 à 1, écrit par la mission) allume les deux brûleurs, et la toile luit par en dessous */
  let tb = 0; const ballons = new Map(), ballon = (b, q, dt) => {
    const f = b.id >= 0 ? M.flotte?.v?.[b.id] : null, k = f ? Math.min(1, Math.max(0, b.bruleur || 0)) : 0, R = jeu.ctx.R, P = R?.particules; q.k += (k - q.k) * Math.min(1, dt * (k > q.k ? 9 : 4)); if (f) f.D[3] = q.k * (.92 + .08 * Math.sin(t * 23)); const s = Math.sin(b.cap), c = Math.cos(b.cap), y = (b.y || 0) + 2.62;
    if (q.k > .03 && f) { if (!q.s && P?.source && P.recettes?.flammes) q.s = [.22, -.22].map((x) => ({ x, e: P.source('flammes', { x: b.x, y: -90, z: b.z, debit: 0, taille: 1 }) })); if (!q.l && R?.lampes?.ajoute) q.l = R.lampes.ajoute([{ x: b.x, y: y + 3, z: b.z, couleur: 0xffa24c, portee: 24, intensite: 0, halo: 0, jour: .2 }]); for (const u of q.s || []) { u.e.x = b.x + c * u.x; u.e.y = y; u.e.z = b.z - s * u.x; u.e.debit = 30 * q.k; u.e.taille = .5 + .8 * q.k; } if (q.l) { const p = q.l.lampes[0]; p.x = b.x; p.y = y + 3; p.z = b.z; p.intensite = q.k * (2.4 + .4 * Math.sin(t * 19)); q.l.change(); } }
    else { for (const u of q.s || []) u.e.arrete(); q.s = null; q.l?.retire(); q.l = null; if (!f) ballons.delete(b); }
  };
  const taxi = new Taxi(jeu), marche = new Marche(jeu), rails = new Rails(jeu); if (M.flotte?.pose && M.flotte.dessine) rails.charge().catch((e) => console.warn('[vehicules] rails', e.message));
  // ---------- quelqu'un au volant de tout ce qui roule : silhouettes (mannequins.js) là où le jeu n'assoit pas un vrai personnage
  const occ = new Map(), forces = new Set(); let to = 0; if (M.flotte) M.flotte.occupes = occ;
  const occupe = () => {
    occ.clear(); const reels = jeu.occupants?.l, moi = jeu.vehicules?.joueur, V = M.flotte.v || {}; for (const l of [jeu.circulation?.cars || [], jeu.pilotes?.l || []]) for (const c of l) {
      if (!c.conducteur || !(c.id >= 0) || c === moi) continue; let b = reels?.has(c) || c.conducteur.fig ? 0 : 1; if (/^(bus|trolleybus)/.test(c.modele) || (!c.passagers?.length && (c.id * 7919 + 13) % 10 < 4 && !rails.passagers.l.has('v' + c.id))) b |= 2; if (b) occ.set(c.id, b); for (const q of V[c.id]?.traine?.l || []) occ.set(q.id, 2); }
    for (const i of forces) occ.set(i, 1); rails.occupe(occ); marche.occupe(occ);
  };
  const atelier = new Atelier(jeu);
  const S = {
    nom: 'vehicules', rails, atelier, marche, taxi, /** notes de l'avertisseur choisi au garage : [[fréquence, début, durée]…], null = celui de série */ klaxon: () => KLAXONS[jeu.J.pied ? null : jeu.vis?.o?.tuning?.klaxon] || null, occupes: forces, amarres, amarre: (modele, x, z, o = {}) => { const d = D[modele]; if (!d) return null; const p = amarre(W, x, z, d.largeur, d.longueur, amarres); return p && jeu.vehicules.cree({ modele, x: p.x, z: p.z, y: W.YEAU, cap: p.cap, garde: true, ...o }); }, houle: (x, z) => bateau.houle(x, z, t, W.vent ?? .35).y,
    maj(dt) {
      t += dt; rails.maj(dt); marche.maj(dt); taxi.maj(dt); atelier.maj(dt); if ((to -= dt) <= 0 && M.flotte) { to = .1; occupe(); } if ((tv -= dt) <= 0) { tv = 1.5; veille(); } const J = jeu.J, V = jeu.V, v = jeu.vehicules.joueur, o = jeu.vis?.o, H = (x, z) => W.YEAU + bateau.houle(x, z, V.tEau || t, W.vent ?? .35).y;
      if ((tb -= dt) <= 0) { tb = .7; for (const b of jeu.vehicules.tous?.() || []) if (b.modele === 'montgolfiere' && !ballons.has(b)) ballons.set(b, { k: 0, s: null, l: null }); } for (const [b, q] of ballons) ballon(b, q, dt);
      // ceux qui dorment à quai se balancent
      for (const c of G?.l || []) { if (!estBateau(c.modele) || c === v) continue; const d = Math.hypot(c.x - J.x, c.z - J.z); if (d > 160 || c.id < 0) continue; const s = Math.sin(c.cap), k = Math.cos(c.cap), a = c.L * .33, b = c.l * .4, q = Math.min(1, 7 / c.L), n = bateau.niveauEau(W, c.x, c.z) ?? c.y, w = W.vent ?? .35, y1 = bateau.houle(c.x + s * a, c.z + k * a, t, w).y, y2 = bateau.houle(c.x - s * a, c.z - k * a, t, w).y, y3 = bateau.houle(c.x + k * b, c.z - s * b, t, w).y, y4 = bateau.houle(c.x - k * b, c.z + s * b, t, w).y; c.y = n + (y1 + y2 + y3 + y4) * .25 * q; c.tang = Math.atan2(y1 - y2, 2 * a) * q; c.roul = Math.atan2(y3 - y4, 2 * b) * q * .8; jeu.parc.pose(c.id, c); }
      if (!v) { dernier = null; if (sillage?.m.visible) sillage.maj(dt, 1e6, 1e6, 0, 0, 1, H); return; } if (v !== dernier) { dernier = v; if (!estHelico(v.modele) && o) o.rotor = 0; }
      { // gomme brûlée au ras du sol, sous les roues qui glissent ; poussière ocre sur le gore et la terre
        const P = jeu.ctx.R?.particules, gl = !jeu.J.pied && V.contact > .5 && !V.coule && !estBateau(v.modele) && !estHelico(v.modele) ? Math.max(V.glisse > .3 ? V.glisse : 0, V.patine > .25 ? .4 + V.patine : 0) : 0; if (P && gl > .3 && V.vitesse > 1.5 && (S.tg = (S.tg || 0) - dt * (12 + 26 * gl)) <= 0) {
          S.tg = 1; const s = Math.sin(V.cap), k = Math.cos(V.cap), n = V.solN, terre = n && n[0] < .8 && n[1] < .3 && n[2] > .01, mou = jeu.ctx.R.ambiance?.mouille || 0, av = V.patine > .25 && V.f.pont < .4 ? 1 : -1, u = av * V.f.emp * .5, w = (Math.random() < .5 ? 1 : -1) * V.f.voie * .5;
          P.emet('fumee_pneu', { x: V.x + s * u + k * w, y: V.y + .10, z: V.z + k * u - s * w, vx: V.vx * .22, vy: .25, vz: V.vz * .22, n: .5, taille: .55 + .55 * gl, opacite: (.45 + .75 * gl) * (1 - .75 * mou), ...(terre ? { couleur: [.46, .33, .22] } : null) }); } }
      if (estBateau(v.modele)) { sillage ||= new Sillage(jeu.ctx.scene); const f = V.ecume || 0, s = Math.sin(V.cap), k = Math.cos(V.cap); sillage.maj(dt, V.x - s * v.L * .46, V.z - k * v.L * .46, V.cap, f, v.l, H, 1 - .8 * (jeu.ctx.R?.ambiance?.nuit || 0)); const E = jeu.ctx.R?.particules; if (E && f > .25 && (S.te = (S.te || 0) - dt) <= 0) { S.te = .05; for (const q of [1, -1]) E.emet('ecume', { x: V.x + s * v.L * .22 + k * v.l * .42 * q, y: H(V.x, V.z) + .1, z: V.z + k * v.L * .22 - s * v.l * .42 * q, vx: V.vx * .35 + k * q * (1 + f * 2.4), vy: .8 + f * 1.6, vz: V.vz * .35 - s * q * (1 + f * 2.4), n: 1 + Math.round(f * 2) }); } }
      else if (sillage?.m.visible) sillage.maj(dt, 1e6, 1e6, 0, 0, 1, H);
      if (estHelico(v.modele) && o) { o.rotor = V.rotor || 0; if (J.pied) { V.arret = true; V.rotor = Math.max(0, (V.rotor || 0) - dt / 7); if (V.rotor < .05) V.pret = false; } else V.arret = false; const E = jeu.ctx.R?.particules; if (E && V.rotor > .6 && (V.altitude ?? 9) < 7 && (S.ts = (S.ts || 0) - dt) <= 0) { S.ts = .06; const a = Math.random() * 6.283, r = 3.5 + Math.random() * 2; E.emet(W.surEau(V.x, V.z) ? 'ecume' : 'poussiere', { x: V.x + Math.cos(a) * r, y: (V.pl ?? V.y) + .15, z: V.z + Math.sin(a) * r, vx: Math.cos(a) * 6, vy: .6, vz: Math.sin(a) * 6, n: 1 }); } }
    },
    /** scènes préparées pour le tour de photos : essai: ['vehicules', 'quai' | 'rue' | 'moto' | 'helico' | 'zodiac' | 'casse'] ; rend { de, vers, fov, avant } */
    async essai(nom, o = {}) { if (!rails.dans && !rails.sousTerre?.bord && taxi.c?.etat !== 'roule') jeu.cameraPrise = null; const { essais } = await import('./essais.js'), r = await essais[nom]?.(jeu, S, o); if (r?.de) { const h = W.h(r.de[0], r.de[1]); jeu.cameraPrise = (c) => { c.position.set(r.de[0], h + r.de[2], r.de[1]); c.fov = r.fov || 58; c.lookAt(r.vers[0], h + r.vers[2], r.vers[1]); c.updateMatrixWorld(true); }; } return r; },
    sauve: () => null, dispose() { for (const [b, q] of ballons) { b.id = -1; ballon(b, q, 0); } taxi.dispose(); marche.dispose(); rails.dispose(); atelier.dispose(); sillage?.dispose(); },
  };
  return S;
}
