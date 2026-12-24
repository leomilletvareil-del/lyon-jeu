// Le joueur : au volant (physique, voiture détaillée, portières) et à pied (marcheur), avec sa cible dans jeu.entites.
import { Voiture } from './conduite.js';
import { chocs } from './stationnement.js';
import { collisionPieton } from './pieton.js';
import { creerMarcheur, siege } from './apied.js';
import { borne, ecartAngle, lisse, pointSur, mele } from './outils.js';

const DT = 1 / 120, t4 = [0, 0, 0, 0];
const etat = () => ({ x: 0, y: 0, z: 0, cap: 0, solT: 0, solR: 0, tang: 0, roul: 0 });
const NEUTRE = { gaz: 0, frein: 0, volant: 0, main: true, boost: false }, IMMOBILE = { avance: 0, cote: 0, course: false, lent: false };

export async function creerJoueur(jeu, part) {
  const { W, M, R, parc, save, scene, camera, entites, vehicules, cam, reperes, ctx } = jeu;
  const J = jeu.J, V = (jeu.V = new Voiture(W, save.car || 'berline')), vis = (jeu.vis = { o: null, siege: null, oeil: null, capot: null, assis: false }), E = {}, A = etat(), B = etat(); let acc = 0, eventuel = null, neufs = false;
  // ---------- cible : à pied une personne, au volant c'est la voiture qui encaisse
  J.entite = entites.ajoute({ genre: 'joueur', camp: 'joueur', x: J.x, y: 0, z: J.z, cap: J.cap, vx: 0, vz: 0, r: 0.3, h: 1.78, vie: 100, vieMax: 100, gilet: 0, giletMax: 100, mort: false, invincible: false, parties: null, touche: null });
  Object.defineProperty(J, 'auto', { get: () => vehicules.joueur }); Object.defineProperty(J, 'vehicule', { get: () => (J.pied ? null : vehicules.joueur) }); Object.defineProperty(J, 'vie', { get: () => J.entite.vie });

  // ---------- marcheur
  const tampon = [], proches = (x, z, r) => { tampon.length = 0; return vehicules.pres(x, z, r, null, tampon); };
  const collision = (jeu.collision = collisionPieton(W, proches)), marcheur = (jeu.marcheur = await creerMarcheur(M.gens, ctx, collision)); marcheur.montre?.(false);

  // ---------- voiture dessinée
  const redessine = () => {
    const v = vehicules.joueur; if (v && vis.o) v.identite = vehicules.garde(v); if (vis.o) { scene.remove(vis.o.groupe); vis.o.dispose?.(); vis.o = null; } if (!v) return; const o = (vis.o = parc.joueur(v.modele, v.coul, v.identite)); if (o.casse) v.casse = o.casse; o.groupe.rotation.order = 'YXZ'; if (!o.groupe.parent) scene.add(o.groupe);
    V.fiche(v.modele, parc.fiche(v.modele)); for (let i = 0; i < 4; i++) V.pneus[i] = v.pneus[i];
    const pl = o.places || {}, vi = pl.vueInterieure; vis.oeil = vi ? vi.position.toArray() : pl[0]?.oeil || (pl.conducteur ? [pl.conducteur.position.x, pl.conducteur.position.y + 0.66, pl.conducteur.position.z + 0.12] : null); vis.capot = pl.vueCapot ? pl.vueCapot.position.toArray() : null; vis.siege = siege(o.caisse || o.groupe, v.modele, pl, o.portes); if (vis.siege) { vis.siege.longueur = V.f.L; vis.siege.largeur = V.f.l; }
    if (vis.assis) marcheur.installe(vis.siege); J.modele = v.modele; J.casse = V.f.casse; J.L = V.f.L; J.l = V.f.l;
  };
  const copie = (o) => { o.x = V.x; o.y = V.y; o.z = V.z; o.cap = V.cap; o.solT = V.solT; o.solR = V.solR; o.tang = V.tang; o.roul = V.roul; };
  const pose = (x, z, cap, y) => { V.place(x, z, cap, y); copie(A); copie(B); neufs = true; acc = 0; reperes.coupeTraces(); synchro(); };
  /** recopie la physique dans le véhicule du registre */
  const synchro = () => { const v = vehicules.joueur; if (!v) return; v.x = V.x; v.y = V.y; v.z = V.z; v.cap = V.cap; v.v = V.vitesse; v.vx = V.vx; v.vz = V.vz; v.tang = V.tang; v.roul = V.roul; v.braq = V.braquage; v.tour = V.tour; };

  // ---------- changer de véhicule
  /** attache un véhicule au joueur (sans animation) */
  const attache = (v) => { if (vehicules.joueur === v) return; laisse(); const { x, y, z, cap } = v; v.identite = vehicules.garde(v); vehicules.detache(v); parc.retire(v.id); v.id = -1; vehicules.joueur = v; v.eteint = false; v.conducteur = null; v.choc = null; vehicules.etat(v, 'joueur'); redessine(); pose(x, z, cap, y); };
  /** laisse la voiture actuelle garée sur place */
  const laisse = () => { const v = vehicules.joueur; if (!v) return; synchro(); v.identite = vehicules.garde(v); vehicules.joueur = null; if (vis.o) { scene.remove(vis.o.groupe); vis.o.dispose?.(); vis.o = null; } jeu.garees.accueille(v, v.cle ?? 'v' + ++vehicules.n); vehicules.etat(v, v.vie <= 0 ? 'epave' : 'gare'); return v; };
  /** la voiture du joueur, achetée au garage : une seule existe à la fois */
  const maVoiture = (ici = null) => {
    const v0 = jeu.perso, p = ici || { x: V.x, z: V.z, cap: V.cap, y: V.y }; if (vehicules.joueur && vehicules.joueur !== v0) laisse(); if (v0) { if (vehicules.joueur === v0) laisse(); vehicules.retire(v0); }
    const v = (jeu.perso = vehicules.cree({ modele: save.car, couleur: save.color, x: p.x, z: p.z, y: p.y, cap: p.cap, perso: true, camp: 'joueur' })); attache(v); return v;
  };
  const voieLibre = (x, z) => !(W.batimentA(x, z) || W.murs.rayon(V.x, V.z, x + (x - V.x) * 0.15, z + (z - V.z) * 0.15) < 1 || Math.abs(W.h(x, z, V.y) - V.y) > 0.8);
  /** descend ; saute : même en roulant */
  const sort = ({ saute = false } = {}) => {
    if (J.pied) return false; const f0 = Math.sin(V.cap), f1 = Math.cos(V.cap); let ok = null, k = -1; for (const [u, w] of [[0.15, V.f.l / 2 + 0.55], [0.15, -V.f.l / 2 - 0.55], [-V.f.L / 2 - 0.6, 0], [V.f.L / 2 + 0.6, 0], [-1.2, V.f.l / 2 + 0.5]]) { k++; const x = V.x + f0 * u + f1 * w, z = V.z + f1 * u - f0 * w; if (voieLibre(x, z)) { ok = [x, z, k]; break; } }
    if (!ok) { jeu.ui.toast('Pas la place d’ouvrir la portière.'); return false; } const vite = V.vitesse > 3.2; if (!saute || !vite) { V.vx = V.vz = V.w = V.vf = 0; synchro(); } cam.enchaine(0.8); J.pied = true; vis.assis = false; jeu.son?.('portiere'); jeu.ui.mode?.(true); jeu.bus.emet('descend', { v: vehicules.joueur, saute: vite });
    if (marcheur.reel && !(ok[2] > 0) && vis.siege && !vite && !jeu.instantane) { marcheur.lacet = V.cap; marcheur.sort(vis.siege); } else { marcheur.place(ok[0], W.h(ok[0], ok[1], V.y), ok[1], V.cap); marcheur.montre(true); if (vite) { marcheur.r?.tombe?.(V.vx, V.vz); entites.frappe(J.entite, { type: 'chute', degats: borne((V.vitesse - 5) * 2.2, 0, 60), dx: f0, dy: 0, dz: f1, force: V.vitesse }); } } return true;
  };
  /** veut descendre en roulant : la voiture freine et l'on descend à l'arrêt ; demandé une seconde fois, on saute en marche */
  let tQuitte = 0; const FREINE = { gaz: 0, frein: 1, volant: 0, main: false, boost: false }, quitte = () => { if (J.pied || V.coule > 0 || jeu.figeUi) return false; if (tQuitte > 0) { tQuitte = 0; return sort({ saute: true }); } tQuitte = 3.4; return true; };
  /** monte dans un véhicule. facon : 'libre' | 'ejecte' | 'fils' | 'clef' ; promesse tenue au volant */
  const prends = async (v, { facon = 'libre' } = {}) => {
    if (!v || v.etat === 'epave' || v.feu > 0 || !J.pied || marcheur.occupe) return false; const moi = v === vehicules.joueur || v.perso, avant = v.etat, conducteur = v.conducteur; if (v !== vehicules.joueur) attache(v); if (!v.perso) v.vole = true; if (v === jeu.perso) v.garde = true;
    const fini = () => { cam.enchaine(0.8); cam.saut = true; J.pied = false; vis.assis = true; jeu.son?.('demarre'); jeu.ui.mode?.(false); V.fige = facon === 'fils' ? 0.9 : 0.3; jeu.bus.emet('monte', { v }); if (!moi && !v.mission) jeu.bus.emet('vol_vehicule', { v, facon, avant, conducteur }); }; jeu.son?.('portiere');
    if (marcheur.reel && vis.siege && !jeu.instantane) { V.fige = 9; const ok = await marcheur.entre(vis.siege, { facon }); V.fige = 0; if (!ok) return false; fini(); return true; } marcheur.installe(vis.siege); fini(); return true;
  };
  /** jeté hors du véhicule (explosion) */
  const expulse = () => { if (J.pied) return; J.pied = true; vis.assis = false; jeu.ui.mode?.(true); marcheur.place(V.x, W.h(V.x, V.z, V.y), V.z, V.cap); marcheur.montre(true); vehicules.joueur = null; if (vis.o) { scene.remove(vis.o.groupe); vis.o.dispose?.(); vis.o = null; } };
  const installe = () => { J.pied = false; vis.assis = true; marcheur.installe(vis.siege); jeu.ui.mode?.(false); };

  // ---------- au volant
  /** abîme un autre véhicule là où il est touché */
  const bosse = (a, jx, jz, rx, rz, force, de) => { const C = vehicules.casseDe(a); if (!C) { if (force > 5) vehicules.perd(a, (force - 4) * 1.5, de); return; } const s = Math.sin(a.cap), c = Math.cos(a.cap), l = Math.hypot(jx, jz) || 1; C.choc({ x: rx * c - rz * s, y: 0.55, z: rx * s + rz * c }, { x: (jx * c - jz * s) / l, y: 0, z: (jx * s + jz * c) / l }, borne((force - 2) / 22, 0.03, 1.1)); a.agresseur = de || a.agresseur; vehicules.lis(a); };
  const pousse = (a, jx, jz, rx, rz, force) => {
    if (a.V) { a.V.vx += jx / a.V.f.masse; a.V.vz += jz / a.V.f.masse; a.V.w += ((jx * rz - jz * rx) / a.V.inertie) * 0.35; } else jeu.circulation.pousse(a, jx, jz, rx, rz, force);
    if (force > 3.5) bosse(a, jx, jz, rx, rz, force, J.entite); if (a.garee && !a.perso && force > 2.5) vehicules.alarme(a, 9); if (a.police && force > 3 && a.etat === 'pilote') jeu.chocPolice = Math.max(jeu.chocPolice || 0, force);
  };
  const physique = (dt, cmd, ev) => {
    const v = vehicules.joueur; if (J.pied || !cmd) { cmd = NEUTRE; tQuitte = 0; } else if (tQuitte > 0) { tQuitte -= dt; if (V.vitesse < 3) { tQuitte = 0; sort(); cmd = NEUTRE; } else { FREINE.volant = cmd.volant; cmd = FREINE; } } V.adherence = (1 - 0.32 * (R.ambiance.mouille || 0) * 0.9) * (jeu.savon ? 0.38 : 1); acc += dt; let n = 0;
    if (v && !(J.pied && V.vitesse < 0.05 && V.contact > 0.99 && jeu.temps > 1 && !V.choc)) {
      const autres = proches(V.x, V.z, 14); while (acc >= DT && n++ < 16) { Object.assign(A, B); const P = jeu.physiques?.[V.f.physique], r = P ? P.pas(V, DT, cmd) : V.pas(DT, cmd); if (r) eventuel = r; const t = chocs(V, autres, pousse, v); if (t && t.force > 0.8) ev.touche = t; copie(B); acc -= DT; } if (n >= 16) acc = 0; synchro();
    } else { acc = 0; if (v && (v.vx || v.vz || v.v)) synchro(); } if (neufs) { neufs = false; copie(A); copie(B); }
    evenements(ev); affichage(dt);
  };
  /** désarçonné d'un deux-roues : roule au sol avec l'élan qu'il avait avant le choc */
  const chute = (k) => { const n = V.chocN || [0, 0], vx = V.vx - n[0] * k * 0.8, vz = V.vz - n[1] * k * 0.8; J.pied = true; vis.assis = false; jeu.ui.mode?.(true); cam.enchaine(0.5); marcheur.place(V.x, W.h(V.x, V.z, V.y), V.z, V.cap); marcheur.montre(true); marcheur.r?.tombe?.(vx, vz); jeu.bus.emet('descend', { v: vehicules.joueur, saute: true }); entites.frappe(J.entite, { type: 'chute', degats: borne((k - 4) * 3.4, 2, 70), dx: vx / (k || 1), dy: 0, dz: vz / (k || 1), force: k }); };
  const evenements = (ev) => {
    const En = jeu.entrees;
    if (eventuel === 'eau') { ev.eau = true; jeu.bus.emet('plouf', { v: vehicules.joueur }); jeu.son?.('plouf'); jeu.ui.toast(W.lac?.(V.x, V.z) != null ? 'Plouf ! Ici, on se promène plutôt en barque.' : V.x < 120 ? 'Plouf ! La Saône ne se traverse pas en voiture.' : 'Plouf ! Le Rhône ne se traverse pas en voiture.'); } else if (eventuel === 'noye') { let s = V.sur; if (!s || (W.niveauEau?.(s.x, s.z) ?? null) !== null && (W.pontAt(s.x, s.z) ?? null) === null) { const q = jeu.partie?.accroche(V.x, V.z); if (q) s = q; } /* le dernier endroit sûr est lui-même dans l'eau : la rue la plus proche */ if (J.pied) { jeu.perduEau?.(vehicules.joueur); } else jeu.ui.fondu('', () => { pose(s.x, s.z, s.cap, s.y); cam.saut = true; }, 0.35); V.coule = 0; pose(s.x, s.z, s.cap, s.y); } else if (eventuel === 'bord' && jeu.temps - (jeu.tBord || -9) > 5) { jeu.tBord = jeu.temps; jeu.ui.toast('La route s’arrête ici : la suite de Lyon reste à construire.'); } eventuel = null;
    ev.impact = V.choc; if (V.choc > 0.6) {
      const k = V.choc; cam.secoue(lisse(1, 14, k) * 1.3); if (k > 1.2) { jeu.son?.('choc', borne(k / 14, 0.05, 1)); En?.vibre(k / 10, k / 14, 90 + k * 14); } if (k > 2.5) jeu.bus.emet('choc', { v: vehicules.joueur, avec: ev.touche?.a || null, force: k });
      if (k > 3.5 && V.chocN && vis.o?.choc) { const [nx, nz] = V.chocN, s = Math.sin(V.cap), c = Math.cos(V.cap), u = -(nx * s + nz * c), w = -(nx * c - nz * s); vis.o.choc({ x: w * V.f.l * 0.48, y: 0.55, z: u * V.f.L * 0.48 }, { x: -w, y: -0.1, z: -u }, borne(((k - 2) / 21) * (V.f.casse || 1), 0.04, 1)); if (vehicules.joueur) vehicules.lis(vehicules.joueur); }
      if (V.f.deux && k > 4.6 && !J.pied) { chute(k); V.choc = 0; return; }
      if (k > 13 && !J.pied) entites.frappe(J.entite, { type: 'choc', degats: (k - 12) * 3.2, de: null, dx: 0, dy: 0, dz: 0, force: k });
    }
    if (V.secousse > 0.03) { cam.secoue(V.secousse * 0.45); if (V.secousse > 0.09) { jeu.son?.('cahot', borne(V.secousse, 0, 1)); En?.vibre(0, V.secousse, 40); } } V.choc = 0; V.secousse = 0;
  };
  /** état montré, entre deux pas de physique */
  const affichage = (dt) => {
    const k = borne(acc / DT, 0, 1), En = jeu.entrees, v = vehicules.joueur; E.x = mele(A.x, B.x, k); E.y = mele(A.y, B.y, k); E.z = mele(A.z, B.z, k); E.cap = A.cap + ecartAngle(B.cap, A.cap) * k; E.solT = mele(A.solT, B.solT, k); E.solR = mele(A.solR, B.solR, k); E.tang = mele(A.tang, B.tang, k); E.roul = mele(A.roul, B.roul, k);
    E.vf = V.vf; E.vl = V.vl; E.vx = V.vx; E.vz = V.vz; E.axl = V.axl; E.ayl = V.ayl; E.L = V.f.L; E.l = V.f.l; E.h = V.f.haut || 1.45; E.braquage = V.braquage; E.boost = V.enBoost; E.arriere = !!En?.k.arriere; E.capot = vis.capot; E.oeil = vis.oeil; if (!vis.o || !v) return;
    const g = vis.o.groupe, ph = jeu.pharesVoulus; g.position.set(E.x, E.y, E.z); g.rotation.set(-E.solT, E.cap, E.solR); g.updateMatrixWorld(true); const nuit = R.ambiance.nuit > 0.25 || R.ambiance.pluie > 0.4, o = vis.etat || (vis.etat = {});
    o.vitesse = V.vf; o.braquage = V.braquage; o.frein = V.freine; o.accel = V.gaz; o.roulis = E.roul - E.solR; o.tangage = E.tang - E.solT; o.clignotant = jeu.clign || 0; o.phares = J.pied ? 0 : ph === -1 ? +nuit : ph; o.degats = v.casse ? undefined : 1 - v.vie / 100; o.tour_roue = V.tour; o.roues = V.roues; o.marche_arriere = V.vf < -0.4; o.moteur = !J.pied; o.interieur = cam.mode === 'interieur' && !J.pied; o.pneus = v.pneus; o.vitres = v.vitres; o.feu = v.feu; o.urgence = v.gyro; vis.o.maj(dt, o);
  };
  /** marche et position publiée du joueur (J) */
  const avance = (dt, reg) => {
    const En = jeu.entrees, photo = jeu.photo?.ouvert, X = J.entite;
    if (J.pied) {
      const e = jeu.piloteMarche ? jeu.piloteMarche(dt) : En && !jeu.figeUi && !photo && !jeu.pilote ? En.marche() : IMMOBILE, ox = marcheur.position.x, oz = marcheur.position.z; e.regardX = photo || jeu.regardFige ? 0 : reg.x; e.regardY = photo || jeu.regardFige ? 0 : reg.y; marcheur.maj(dt, e, photo || jeu.libre || jeu.cameraPrise ? null : camera);
      const p = marcheur.position, d = Math.max(dt, 1e-3); J.vx = (p.x - ox) / d; J.vz = (p.z - oz) / d; J.x = p.x; J.y = p.y; J.z = p.z; J.cap = marcheur.cap ?? marcheur.lacet ?? 0; J.v = Math.hypot(J.vx, J.vz); if (J.v > 14) { J.v = 0; J.vx = J.vz = 0; } J.glisse = 0; J.ayl = 0; J.heurte = !!marcheur.touche; J.L = J.l = 0.6; if (marcheur.pas === true) jeu.son?.('pas', J.v);
      if (vehicules.joueur && Math.hypot(V.x - J.x, V.z - J.z) > 55 && !marcheur.occupe) laisse();
    } else { if (marcheur.reel) { if (vis.siege) vis.siege.braquage = V.braquage * 2.2; marcheur.maj(dt, IMMOBILE, null); } J.x = E.x; J.y = E.y; J.z = E.z; J.cap = E.cap; J.v = V.vitesse; J.vx = V.vx; J.vz = V.vz; J.glisse = V.glisse; J.ayl = V.ayl; J.rapport = V.vf < -0.4 ? -1 : V.rapport; J.regime = V.regime; J.boost = V.boost; J.L = V.f.L; J.l = V.f.l; J.vf = V.vf; }
    X.x = J.x; X.y = J.y; X.z = J.z; X.cap = J.cap; X.vx = J.vx; X.vz = J.vz;
  };
  // au volant, un tir traverse d'abord la voiture : la personne n'est plus visable directement
  const corps = { t: 0, partie: null }; J.entite.parties = (o, d, tm) => { if (!J.pied) return null; if (marcheur.r?.parties) return marcheur.r.parties(o, d, tm); const X = J.entite, h = marcheur.r?.hauteurCible ?? X.h, r = X.r, ax = o.x - X.x, az = o.z - X.z, a = d.x * d.x + d.z * d.z; if (a < 1e-9) return null; const b = ax * d.x + az * d.z, D = b * b - a * (ax * ax + az * az - r * r); if (D < 0) return null; const t = Math.max(0, (-b - Math.sqrt(D)) / a); if (t > tm) return null; const y = o.y + d.y * t - X.y; if (y < -0.05 || y > h + 0.05) return null; corps.t = t; corps.partie = y > h * 0.87 ? 'tete' : y > h * 0.48 ? 'torse' : 'jambe'; return corps; };

  /** traces de pneus et fumée de gomme */
  const traces = (dt) => {
    if (J.pied || !vehicules.joueur) return; const f0 = Math.sin(V.cap), f1 = Math.cos(V.cap), g = V.contact > 0.5 ? V.glisse : 0;
    for (let i = 0; i < 4; i++) { const u = (i < 2 ? 1 : -1) * V.f.emp * 0.5, w = (i % 2 ? -1 : 1) * V.f.voie * 0.5; reperes.trace(i, V.x + f0 * u + f1 * w, V.hr[i], V.z + f1 * u - f0 * w, 0.2, i < 2 ? g * 0.6 : g); }
    if (g > 0.45 && Math.random() < g * dt * 40) { const i = Math.random() < 0.5 ? 1 : -1; reperes.souffle(V.x - f0 * 1.3 + f1 * i * 0.75, V.y + 0.15, V.z - f1 * 1.3 - f0 * i * 0.75, 0.3 * g, V.vx * 0.15, V.vz * 0.15); }
  };
  const tp = (x, z, cap = 0, { pied = false } = {}) => {
    if (pied) { if (!J.pied) { J.pied = true; vis.assis = false; jeu.ui.mode?.(true); } marcheur.place(x, W.h(x, z), z, cap); J.x = x; J.z = z; J.y = W.h(x, z); } else { if (!vehicules.joueur || vehicules.joueur.etat === 'epave') { maVoiture({ x, z, cap }); } if (J.pied) installe(); pose(x, z, cap); J.x = x; J.y = V.y; J.z = z; }
    J.cap = cap; J.entite.x = x; J.entite.z = z; J.entite.y = J.y; cam.saut = true;
  };
  J.fige = (s) => { V.fige = s; }; J.puissance = (k) => { V.puissance = k; }; J.regagne = (k) => { V.boost = borne(V.boost + k, 0, 1); };
  jeu.pose = pose; jeu.sort = sort; jeu.monte = (v) => prends(v);
  Object.defineProperty(jeu, 'garee', { get: () => (jeu.perso && jeu.perso !== vehicules.joueur && jeu.perso.garee ? jeu.perso : null) });
  void pointSur; void t4; void part;
  return { E, V, proches, collision, marcheur, redessine, pose, synchro, attache, laisse, maVoiture, sort, quitte, prends, expulse, installe, physique, avance, traces, tp, pousse, bosse };
}
