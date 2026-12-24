// h24 « Le mauvais quai » — ils se disent tout, puis il prend le fusil. En bas, quatorze personnes portent des chaises. Personne ne tirera le premier : c'est au joueur de le remarquer.
import { aide } from '../recit.js';
import { objet, coque } from '../accessoires.js';
import { equipe } from '../../armes/catalogue.js';
const xz = (p) => [p.x, p.z, p.cap, p.y], GISELE = { modele: 'utilitaire', couleur: '#e9e6dc' };
/** nom, sexe, groupe, arme (la moitié n'en a pas), corps. L'ordre est celui des répliques du bloc « noms » */
const QUATORZE = [['Rémi Chassagne', 'h', 0, 'pistolet'], ['Lucette Tournier', 'f', 0], ['Pascal Reynaud', 'h', 1, 'pompe'], ['Nadège Colin', 'f', 1], ['Thibaut Perrin', 'h', 1], ['Angèle Morel', 'f', 1, 'pistolet'], ['Maurice Dugas', 'h', 2], ['Yves Montagnon', 'h', 2, 'pistolet'], ['Sandrine Vuillet', 'f', 2], ['Bastien Guichard', 'h', 2, 'pm'], ['Joannès Vial', 'h', 3, 'pistolet'], ['Loris Fayard', 'h', 3, 'pm'], ['Chantal Gerin', 'f', 3, 'pistolet'], ['Émile Ravat', 'h', 3]];
const GROUPES = [[674, -396], [659, -332], [661, -268], [655, -214]];

export default {
  id: 'h24', ossature: 'dispute, puis un quai qu’on peut traverser sans tirer', titre: 'Le mauvais quai', icone: 'Z', de: 'zef', genre: 'histoire', une: true, apres: ['h23'], depart: 'quai_antoine', desc: 'Sur la photo, il y a l’escalier des Chazeaux, la nuit, et un ciré jaune.',
  *recit(m) {
    const h = aide(m, 'h24'), J = m.P.J, j = m.jeu, essai = !!(m.P.muet || j.faux); yield* h.devient('zef', { texte: 'Lundi 30 novembre, 22 heures', lieu: [-61, -497.6, -1.57], heure: 22, ambiance: 'nuit' }); h.meteo('orage', 0); h.range(); m.musique(null); m.decor({ foule: 0.12, circulation: 0.45 });
    const gi = h.voiture([-63.5, -499.5, -1.57], GISELE), fine = h.acteur('fine', h.pres([-63.5, -499.5, -1.57], 2)); if (!m.rapide) { j.joueur.attache?.(gi); j.joueur.installe?.(); } fine.monte?.(gi, 'passager', { vite: true }); yield* m.attend(m.rapide ? 0 : 0.6);
    const G = (o = {}) => h.cabine(gi, o); yield* h.scene('photo', { plans: { 0: G(), 1: G({ cote: -1 }), 2: G(), 3: G({ cote: -1, d: 2.4 }), 4: G({ d: 2.5 }), 5: G({ cote: -1, d: 2.4 }), 6: G({ d: 2.3 }), 7: G({ cote: -1, d: 2.2 }) } }); yield* h.point('photo', () => { j.joueur.attache?.(gi); fine.monte?.(gi, 'passager', { vite: true }); });

    // la dispute, au volant ; elle finit où elle doit finir, au bord d'un trottoir
    if (!m.rapide) {
      m.ligne = 'Le Rhône, rive gauche. Le bas-port'; m.P.but(h.pt('mauvais_quai@auto'), {}); const f = h.joue('route'); while (!f.fini) { if (J.pied && Math.hypot(gi.x - J.x, gi.z - J.z) > 6) m.ligne = 'Remonte dans Gisèle'; else if (!J.pied) m.ligne = h.d('mauvais_quai@auto') < 30 ? 'Écoute-la' : 'Le Rhône, rive gauche. Le bas-port'; yield; }
      m.P.but(null); m.ligne = 'Arrête-toi'; let v = 0, dit = 7; while (!J.pied && J.v > 0.8 && !essai) { v += m.dt; if ((dit -= m.dt) <= 0) { dit = 7; h.un('arret'); } if (v > 34) { j.V.vf *= 0.9; j.V.vx *= 0.9; j.V.vz *= 0.9; } yield; }
    }
    const P = h.pres(gi, 1.9, -Math.PI / 2 + 0.35); fine.descend?.(); if (!m.rapide) fine.place?.(P.x, P.z, Math.atan2(gi.x - P.x, gi.z - P.z)); yield* m.attend(m.rapide ? 0 : 0.5); yield* h.scene('portiere', { fixe: true, plans: { 0: { cadre: 'face', sur: fine, dist: 1.7 }, 1: G({ d: 2.2 }) } }); j.son?.('portiere'); { const q = h.pres(gi, 26, Math.PI - 0.2); fine.va?.(q.x, q.z, { allure: 'marche' }); } yield* h.scene('seul', { camera: G({ d: 2.1 }) }); yield* h.point('seul', () => j.joueur.attache?.(gi));
    h.fil(function* () { yield* this.m.attend(5); yield* this.tel('karim'); }); yield* h.roule('mauvais_quai', 'Le bas-port, rive gauche du Rhône'); fine.retire?.();

    // le fusil, sous la couverture
    const A = h.pres([gi.x, gi.z, gi.cap + Math.PI], 3.3, 0); yield* h.agit([A.x, A.z, gi.cap], 'Prendre le fusil', { ligne: 'Le fusil est à l’arrière, sous la couverture', r: 2.2, geste: 'ramasse' }); h.arme('pompe', 18); h.arme('pistolet', 36, { prend: false }); h.joue('fusil'); yield* h.point('quai', () => h.arme('pompe', 18)); h.huisClos();
    const V = veillee(h), morts = yield* m.note(quai(h, m, V, essai), []); h.save('morts_quai', morts.map((i) => QUATORZE[i][0])); yield* h.point('veillee', () => { try { j.joueur.tp(V.x, V.z - 6.2, 0, { pied: true }); } catch { /* joueur simple */ } });

    // la veillée
    const nu = !morts.length && !j.armes?.armeVisible?.(), T = V.gens(h, morts); if (!m.rapide) try { j.joueur.tp(V.x + 0.4, V.z - 4.4, 0, { pied: true }); } catch { /* joueur simple */ } const loin = { camera: h.vue({ x: V.x - 5.6, y: V.y + 2.5, z: V.z - 8.4 }, { x: V.x + 0.3, y: V.y + 0.9, z: V.z }, 46, { x: V.x - 4.2, y: V.y + 1.9, z: V.z - 6.6 }), duree: 4.5 }, barque = { camera: h.vue({ x: V.x - 2.1, y: V.y + 1.95, z: V.z - 2.6 }, { x: V.x, y: V.y + 0.85, z: V.z + 0.5 }, 40) };
    const isere = { cadre: 'face', sur: T.isere, avec: h.moi(), dist: 1.5 }, loire = { cadre: 'face', sur: T.loire, avec: h.moi(), dist: 1.5 }, moi = { cadre: 'face', sur: h.moi(), avec: T.isere, dist: 1.4 };
    if (nu) yield* h.scene('abri_nu', { fixe: true, passable: false, lumiere: 0.35, plans: { 0: loin, 1: barque, 2: moi, 3: isere, 4: loire } }); else { yield* h.scene('abri', { fixe: true, passable: false, lumiere: 0.35, plans: { 0: loin, 1: barque, 2: moi, 3: isere, 4: isere, 5: loire } }); yield* h.agit([J.x, J.z, 0], 'Baisser l’arme', { ligne: 'Baisse ton arme', r: 60, but: false }); } h.range(); try { j.armes?.sac?.confisque?.(); } catch { /* sans armes */ }
    const D = { cadre: 'face', sur: T.durance, avec: h.moi(), dist: 1.5 }; yield* h.scene('compte', { fixe: true, passable: false, lumiere: 0.35, plans: { 0: D } });
    if (morts.length) { const n = morts.length, vide = (k) => { const c = V.chaises[k % V.chaises.length] || V, a = Math.atan2(V.x - c.x, V.z - c.z); return { camera: h.vue({ x: c.x + Math.sin(a) * 1.5 + Math.cos(a) * 0.5, y: V.y + 1.05, z: c.z + Math.cos(a) * 1.5 - Math.sin(a) * 0.5 }, { x: c.x, y: V.y + 0.55, z: c.z }, 38) }; }; yield* h.scene('noms', { si: (r, i) => morts.includes(i), fixe: true, passable: false, lumiere: 0.35, plans: Object.fromEntries(Array.from({ length: n }, (_, i) => [i, { ...(i % 3 === 0 ? D : vide(i)), duree: 1.1 }])) }); yield* h.scene('pourquoi', { fixe: true, passable: false, lumiere: 0.35, plans: { 0: { ...D, dist: 1.15 }, 1: { ...moi, dist: 1.15 } } }); }
    else yield* h.scene('personne', { fixe: true, passable: false, lumiere: 0.35, plans: { 0: { camera: h.vue({ x: V.x + 1, y: V.y + 1.75, z: V.z + 2.6 }, { x: V.x + 0.2, y: V.y + 1.35, z: V.z - 6 }, 52) }, 1: D, 2: { ...D, dist: 1.2 }, 3: loire } });
    yield* h.point('bleus');

    // des gyrophares sur l'eau
    const B = bleus(h, V), jo = h.acteur('jo', { x: V.x + 0.9, z: V.z - 9.5, cap: 0 }), mo = h.acteur('mouton', { x: V.x + 2.4, z: V.z - 11, cap: 0 }); try { jo.regarde?.(J); jo.va?.(J.x + 0.35, J.z - 1.35, { allure: 'marche', cap: 0 }); mo.va?.(V.x + 2.6, V.z - 5.6, { allure: 'marche' }); } catch { /* corps simple */ } h.moi().joue('attente', { duree: 4 }); yield* m.attend(m.rapide || essai ? 0 : 5.2); const Jo = { cadre: 'face', sur: jo, avec: h.moi(), dist: 1.35 };
    yield* h.scene('bleus', { passable: false, lumiere: 0.5, plans: { 0: { cadre: 'duo', sur: jo, avec: h.moi() }, 1: { cadre: 'face', sur: h.moi(), avec: jo }, 2: Jo, 3: { ...Jo, action: () => { j.son?.('clic'); } }, 4: { cadre: 'face', sur: h.moi(), avec: jo, dist: 1.2 }, 5: Jo, 6: { ...Jo, dist: 1.1 }, 7: { cadre: 'face', sur: mo, avec: jo, dist: 1.4 }, 8: { cadre: 'large', sur: jo, avec: h.moi(), dist: 7 } } }); void B;
    yield* h.ellipse('', { heure: 5, ambiance: 'nuit' }); j.personnages?.ferme?.('zef', 'En cellule, place Ampère'); j.bus.emet('arrestation', { qui: 'zef', histoire: true }); return h.fin(0, morts.length ? 'bilan_noms' : 'bilan_tous', { banniere: false });
  },
};

/** deux cent trente mètres de quai. Rend la liste des morts (leur rang). Personne ne tire tant qu'il ne tire pas */
function* quai(h, m, V, essai) {
  const j = m.jeu, J = m.P.J, W = j.W, morts = [], G = GROUPES.map(([x, z]) => ({ x, z, l: [], t: 0, dit: false, semonce: false })); let feu = false, tirs = 0, tVoix = 0, hauts = 0;
  QUATORZE.forEach(([nom, sexe, g, arme], i) => { const q = G[g], n = q.l.length, a = h.acteur(sexe === 'f' ? 'mariniere' : 'marinier', h.pres([q.x, q.z, 0], 1.5 + (n % 2) * 0.6, n * 1.62 + g), { mortel: true, camp: 'mariniers', role: nom.split(' ')[0], nom: nom.split(' ')[0], ...(i === 13 ? { avatar: 'male-adult-13' } : {}) }); a.rang = i; a.tient = arme || null; a.nomC = nom; a.vie0 = 60; if (a.entite && !a.fantome) a.entite.vie = 60; a.joue?.(['parle2', 'attente2', 'attente', 'ecoute', 'parle'][i % 5], { boucle: true }); q.l.push(a); });
  objet(h, 'chaise', { x: 662, z: -334 }, { n: 4, rayon: 1.5 }); objet(h, 'cagette', { x: 656.6, z: -330.5, cap: 0.4 }); objet(h, 'cagette', { x: 656.7, z: -330.4, cap: 0.7 }, { dy: 0.17 }); objet(h, 'chaise', { x: 663.5, z: -270 }, { n: 3, rayon: 1.1 }); for (const [x, z, c] of [[667.5, -340, 0.02], [668, -276, 0], [666.5, -222, 0.04]]) h.voiture([x, z, c], { modele: ['fourgon', 'utilitaire'], couleur: '#d9b13b' });
  const tous = G.flatMap((g) => g.l), vivants = () => tous.filter((a) => !a.entite?.mort && !a.assomme && !a.fantome), porte = (o) => { if (feu) return; feu = true; tirs = m.t; for (const a of vivants()) a.finGeste?.(true); void o; };
  const E = [j.bus.on('tir', (e) => { if (e.de === J.entite) porte('tir'); }), j.bus.on('degats', (e) => { if (e.de === J.entite && tous.some((a) => a.entite === e.cible)) porte('coup'); }), j.bus.on('mort', (e) => { const a = tous.find((q) => q.entite === e.cible); if (!a || morts.includes(a.rang)) return; morts.push(a.rang); porte('mort'); const r = h.l('noms')[a.rang]; j.ui.toast?.(`${a.nomC}, ${AGES[a.rang]} ans`, 5); void r; })]; const otes = () => { for (const o of E) o(); }; m.defait.push(otes);
  if (j.faux) { yield* h.joue('somme'); yield* h.joue('passe'); yield* h.joue('megaphone'); yield* h.joue('assez'); yield; return (j.prefere?.(['doux', 'tue']) || 'tue') === 'doux' ? [] : [0, 3, 13]; }
  const fond = h.fond('chaises', { ecart: 2.2, r: 30 }), fini = () => Math.hypot(J.x - V.x, J.z - V.z) < 13 && J.pied; m.ligne = 'Au bout du quai, il y a de la lumière'; m.P.but({ x: V.x, z: V.z }, { pied: true, libre: true }); const mega = (n) => { if (hauts < n) { hauts = n; h.dis(h.l('megaphone')[n - 1], { urgent: true }); } };
  while (!fini()) {
    const arme = !!j.armes?.armeVisible?.() && J.pied; tVoix -= m.dt;
    if (!feu) for (const g of G) {
      const L = g.l.filter((a) => !a.entite?.mort && !a.assomme), a0 = L.reduce((b, a) => (!b || dist(a, J) < dist(b, J) ? a : b), null); if (!a0) continue; const d = dist(a0, J), vu = d < 25 && W.voit(a0.x, a0.z, J.x, J.z); g.t -= m.dt;
      if (vu && arme) { fond.arrete(); for (const a of L) { a.finGeste?.(true); h.vers(a, J); a.regarde?.(J); if (a.tient) { a.arme = a.tient; a.vise?.(J); } else if (d < 14 && !a.recule_) { a.recule_ = true; const q = h.pres(a, 5, Math.atan2(a.x - J.x, a.z - J.z) - (a.cap || 0)); a.va?.(q.x, q.z, { allure: 'marche' }); } } if (g.t <= 0 && tVoix <= 0) { g.t = 6; tVoix = 2.6; h.un('somme'); if (!hauts) h.fil(function* () { yield* this.m.attend(3); if (!feu) mega(1); }); } if (d < 7 && !g.semonce) { g.semonce = true; const a = L.find((q) => q.tient); if (a) { try { j.armes?.feu?.(equipe(a.tient), { x: a.x, y: (a.y || 0) + 1.9, z: a.z }, { x: 0.05, y: 0.99, z: 0.05 }, 0.02, { de: a.entite, sauf: J.entite }); } catch { /* sans armes */ } j.bus.emet('bruit', { x: a.x, z: a.z, rayon: 60, genre: 'tir' }); } } }
      else if (vu && !arme && d < 13) { for (const a of L) { if (a.visait || a.tient) a.vise?.(null); a.regarde?.(J); h.vers(a, J); if (!a.ecarte_ && dist(a, J) < 5) { a.ecarte_ = true; const q = h.pres(a, 1.8, Math.PI / 2); a.va?.(q.x, q.z, { allure: 'marche' }); } } if (!g.dit && tVoix <= 0) { g.dit = true; tVoix = 2.4; h.un('passe'); } }
    } else {
      const V2 = vivants(); if (m.t - tirs > 1.6) mega(2); if (morts.length >= 2 || m.t - tirs > 22) mega(3); if (morts.length >= 5 || m.t - tirs > 45) mega(4); for (const a of V2) { if (a.engage_) continue; const d = dist(a, J); if (a.tient && d < 62) { a.engage_ = true; a.arme = a.tient; try { j.combats.engage(a, J.entite, { profil: 'garde' }); } catch { /* sans combat */ } } else if (!a.tient) { a.engage_ = true; const q = h.pres([V.x + 3, V.z + 4, 0], 2 + Math.random() * 5, Math.random() * 6.28); a.va?.(q.x, q.z, { allure: 'course' }); } }
    }
    m.extra = feu && morts.length ? '' : ''; if (essai && m.t > 400) break; yield;
  }
  fond.arrete(); m.P.but(null); m.extra = ''; if (feu && vivants().some((a) => a.engage_ && a.tient)) { h.dis(h.l('assez')[0], { urgent: true }); } for (const a of vivants()) { try { j.combats.arrete?.(a); j.armes?.combat?.arrete?.(a); } catch { /* sans combat */ } a.vise?.(null); a.arrete?.(); try { a.posture = 'debout'; } catch { /* corps simple */ } } yield* m.attend(essai ? 0.2 : feu ? 3 : 0.8); otes(); for (const a of tous) if (!a.entite?.mort) a.invincible = true; return morts;
}
const AGES = [28, 51, 46, 39, 24, 34, 57, 60, 44, 31, 63, 26, 55, 71], dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** la bâche, les chaises en rond, les bougies, la barque sur ses tréteaux */
function veillee(h) {
  const j = h.jeu, W = j.W, [x, z] = [h.pt('veillee').x, h.pt('veillee').z], y = W.h(x, z), c = { x, z, y, cap: 0 }; objet(h, 'bache', c); objet(h, 'treteaux', c); coque(h, 'barque', { ...c, cap: 0 }, { couleur: '#2f5d3a', dy: 0.7 }); objet(h, 'couverture', { ...c, z: z + 0.15 }, { dy: 0.98 }); const ch = objet(h, 'chaise', c, { n: 14, rayon: 2.75, saute: (i) => i === 7 }); objet(h, 'bougie', c, { n: 18, rayon: 1.25 }); objet(h, 'bougie', { ...c, y: y + 1.32 }, { n: 6, rayon: 0.62 }); const t = { x: x + 3.1, z: z + 1.9, cap: -1.2, y: W.h(x + 3.1, z + 1.9) }; objet(h, 'table_cafe', t);
  if (!h.rapide) try { const q = j.R?.lampes?.ajoute([{ x, y: y + 2.2, z, couleur: 0xffb869, portee: 11, intensite: 0.75, halo: 0.25, jour: 1 }, { x: x - 1.4, y: y + 0.5, z: z - 1, couleur: 0xff9a48, portee: 6, intensite: 0.4, halo: 0, jour: 1 }, { x: x + 1.4, y: y + 0.5, z: z + 1, couleur: 0xff9a48, portee: 6, intensite: 0.4, halo: 0, jour: 1 }]); h.m.defait.push(() => q?.retire()); } catch { /* sans lampes */ }
  if (!h.rapide) try { const v = j.systemes?.get?.('vehicules')?.amarre?.('peniche', 628, -176, { couleur: '#1d3b2c' }); if (v) h.m.vehicules.push(v); } catch { /* sans péniche */ }
  return { x, z, y, chaises: ch?.places || Array.from({ length: 13 }, (_, i) => ({ x: x + Math.sin(i * 0.48) * 2.75, z: z + Math.cos(i * 0.48) * 2.75 })),
    /** ceux qui veillaient : les trois sœurs, Gaston, et les vivants du quai, derrière */
    gens(h, morts) {
      const gaston = h.acteur('gaston', { x, z: z + 0.1, y: y + 0.98, cap: Math.PI }); gaston.fixe = true; try { gaston.posture = 'a_terre'; gaston.auSol = false; gaston.place?.(x, z + 0.1, Math.PI, y + 0.98); } catch { /* corps simple */ } const T = { gaston, isere: h.acteur('isere', { x: x - 1.85, z: z - 1.95, cap: Math.PI + 0.55 }), loire: h.acteur('loire', { x: x + 1.95, z: z - 1.85, cap: Math.PI - 0.6 }), durance: h.acteur('durance', { x: x - 0.55, z: z - 2.35, cap: Math.PI }) }; T.isere.fixe = T.loire.fixe = T.durance.fixe = true; T.isere.regarde?.(h.J); T.loire.regarde?.(h.J); T.durance.regarde?.(h.J);
      const reste = h.m.acteurs.filter((a) => a.rang !== undefined && !a.entite?.mort && !morts.includes(a.rang)); reste.forEach((a, i) => { const k = reste.length > 1 ? i / (reste.length - 1) - 0.5 : 0; a.arrete?.(); a.finGeste?.(true); a.fixe = true; a.place?.(x + k * 9, z - 7.6 - Math.cos(k * 3) * 1.6 - (i % 2) * 0.9, 0); a.regarde?.({ x, z }); }); return T;
    } };
}
/** deux voitures sur le quai haut, et du bleu sur l'eau */
function bleus(h, V) {
  if (h.rapide) return null; const j = h.jeu; for (const [x, z, c] of [[689.5, V.z - 18, -0.05], [689.7, V.z - 4, -0.05]]) h.m.vehicule({ route: false, modele: 'police', x, z, cap: c, gyro: true }); let q = null; try { q = j.R?.lampes?.ajoute([0, 1].map((i) => ({ x: 676, y: V.y + 6, z: V.z - 14 + i * 12, couleur: 0x2f62ff, portee: 46, intensite: 0, halo: 0.6, jour: 1 }))); } catch { /* sans lampes */ } if (!q?.lampes) return null; let t = 0; h.chaque((dt) => { t += dt; q.lampes.forEach((l, i) => { l.intensite = Math.sin(t * 9 + i * 3.1) > 0.25 ? 1.5 : 0.05; }); q.change(); }); h.m.defait.push(() => q.retire()); j.son?.('sirene'); return q;
}
