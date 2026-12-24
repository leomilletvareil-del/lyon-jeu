// h26 « Filature » — Fine suit la capitaine dans un brouillard où l'on ne voit rien, à l'oreille. Au bout, un cinéma fermé, un père sur un écran, et la troisième patère.
import { aide } from '../recit.js';
import { objet } from '../accessoires.js';
import { siffle, talon, THEME } from '../notes.js';
const xz = (p) => [p.x, p.z, p.cap, p.y], dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export default {
  id: 'h26', ossature: 'filature à l’oreille, projection, face-à-face', titre: 'Filature', icone: 'F', de: 'fine', genre: 'histoire', une: true, apres: ['h25'], depart: 'surete', desc: 'Derrière la voix de la capitaine, au téléphone, il y a un oiseau. Il siffle deux notes. Le mardi, elle n’est jamais là.',
  *recit(m) {
    const h = aide(m, 'h26'), J = m.P.J, j = m.jeu, essai = !!(m.P.muet || j.faux), moi = h.moi(); yield* h.devient('fine', { texte: 'Mardi 1er décembre, 17 h 30', lieu: [h.pres('surete', 17, 0.2).x, h.pres('surete', 17, 0.2).z, Math.PI], heure: 17.5, ambiance: 'nuit' }); h.meteo('brouillard', 0); h.range(); m.musique(null); m.decor({ foule: 0.45, circulation: 0.35 });
    h.moi().joue('telephone', { duree: 14 }); yield* m.attend(m.rapide ? 0 : 0.8); yield* h.scene('guet', { plans: { 0: { cadre: 'profil', sur: moi, dist: 1.6 }, 2: { cadre: 'face', sur: moi, dist: 1.3 }, 3: { cadre: 'large', sur: moi, dist: 6 } } }); const S = h.pt('surete'), jo = h.acteur('jo', S); h.joue('sort'); h.conseil('oreille', 1.4); yield* h.point('rue', () => jo.place?.(S.x, S.z, S.cap));

    // de la Sûreté à une vitrine jaune, puis à la bouche du métro
    const I = j.W.itineraire?.('pied'), q = I?.cherche?.(S.x, S.z, -14, 84), route = []; for (let i = 0; i < (q?.length || 0); i += 2) route.push([q[i], q[i + 1]]); if (!route.length) route.push([-200, 300], [-14, 84]); const [A, B] = coupe(route, 118); h.cause('suivre', { apres: 9, ecart: 11 }); yield* suis(h, jo, A, essai);
    h.bavarde?.arrete(); jo.arrete?.(); j.bus.emet('oreille', { indice: jo }); if (!m.rapide) { siffle([1318, 1567], { v: 0.03, pas: 0.16 }); yield* m.attend(essai ? 0.1 : 1.2); } yield* h.joue('vitrine'); yield* m.attend(essai || m.rapide ? 0 : 2);
    const fin = coupe([...B].reverse(), 96)[0].reverse(), d0 = fin[0] || [-40, 160]; yield* h.ellipse('Place Bellecour', { lieu: [d0[0] - 9, d0[1] + 14, Math.atan2(fin[1] ? fin[1][0] - d0[0] : 1, fin[1] ? fin[1][1] - d0[1] : -1)] }); jo.place?.(d0[0], d0[1], 0); yield* h.point('bellecour', () => jo.place?.(d0[0], d0[1], 0)); yield* suis(h, jo, fin, essai); jo.retire?.();

    // le métro : un homme finit sa brioche
    const K = (p) => 'metro_bellecour:' + p; yield* h.entre('metro_bellecour', 'Descends'); const mo = h.acteur('mouton', K('banc_a')); try { mo.posture = 'assis'; } catch { /* corps simple */ } yield* h.marche(mo, 'Le quai, direction Monplaisir', { rayon: 3 }); yield* h.scene('quai', { plans: { 0: { cadre: 'duo', sur: mo, avec: moi }, 1: { cadre: 'face', sur: mo, avec: moi, dist: 1.3 }, 2: { cadre: 'face', sur: moi, avec: mo }, 3: { cadre: 'face', sur: mo, avec: moi, dist: 1.2 } } }); yield* h.agit(K('quai_a'), 'Monter dans le wagon de queue', { ligne: 'Le wagon de queue', r: 3 });

    // Monplaisir : une porte qui « n'ouvrait rien »
    const L = salle(h); mo.retire?.(); yield* h.ellipse('Monplaisir–Lumière', { lieu: L.dedans, heure: 18.4 }); yield* h.point('porte'); yield* h.scene('porte', { fixe: true, plans: { 0: { cadre: 'profil', sur: moi, dist: 1.3 }, 1: { cadre: 'face', sur: moi, dist: 1.1 } } }); if (!(yield* m.epreuve('serrure', { niveau: 2, titre: 'La serrure de son père' }))) h.rate('echec_perdue'); h.joue('couloir'); const T = L.monte(h); yield* h.marche(T.fine, 'Quelqu’un regarde un film', { rayon: 1.6 }); yield* h.point('salle');

    // neuf prises. Aucune n'est bonne
    if (!m.rapide) try { j.R?.filtre?.('souvenir', 0.75, 0.4); m.defait.push(() => j.R?.filtre?.('souvenir', 0, 0.3)); } catch { /* sans filtre */ } const E = { camera: T.ecran }, dos = { camera: T.dos }; const lu = h.acteur('lucien', T.lucien, { habits: { echarpe: 1, manteau: 0, couleurs: { echarpe: 0xd9a92e, haut: 0x6a5f52, bas: 0x24252a } } }); lu.fixe = true; lu.libre = true; try { lu.posture = 'assis'; } catch { /* corps simple */ } const saute = (g) => () => { T.clignote(); lu.finGeste?.(true); if (g) lu.joue?.(g, { duree: 2.4 }); };
    yield* h.scene('prises', { fixe: true, passable: false, lumiere: 0, plans: { 0: dos, 1: { ...E, action: saute('parle') }, 2: { ...E, action: saute('parle2') }, 3: { ...E, action: saute('hausse') }, 4: { ...E, action: saute('parle3') }, 5: { ...E, action: saute('parle') }, 6: { cadre: 'face', sur: moi, dist: 1.05 }, 7: { ...E, action: saute('rit') }, 8: { ...E, action: saute('parle2') }, 9: { ...E, action: saute('hausse') } } }); try { j.R?.filtre?.('souvenir', 0, 0.3); } catch { /* sans filtre */ } lu.retire?.(); T.blanc(); yield* h.point('sifflet');
    if (!m.rapide) { yield* m.attend(essai ? 0.1 : 1.4); siffle(THEME.slice(0, 2), { v: 0.06 }); j.bus.emet('siffle', { qui: 'jo', notes: 2, x: T.jo.x, z: T.jo.z }); yield* m.attend(essai ? 0.1 : 1.8); } yield* h.scene('sifflet', { fixe: true, passable: false, plans: { 0: { cadre: 'face', sur: moi, dist: 1.05, action: () => { if (!m.rapide) siffle([THEME[2]], { v: 0.045 }); } } } });

    // deux armes levées
    const c = T.capitaine; try { c.posture = 'debout'; } catch { /* corps simple */ } c.fixe = false; c.place?.(...xz(T.debout)); if (!m.rapide) { try { j.joueur.tp(T.face.x, T.face.z, T.face.cap, { pied: true }); } catch { /* joueur simple */ } } c.arme = 'pistolet'; h.arme('pistolet', 12); c.vise?.(J); const Jo = { cadre: 'face', sur: c, avec: moi, dist: 1.35 }, Fi = { cadre: 'face', sur: moi, avec: c, dist: 1.35 };
    yield* h.scene('armes', { passable: false, plans: { 0: { cadre: 'duo', sur: c, avec: moi }, 1: Fi, 2: Jo, 3: Fi, 4: Jo, 5: { ...Fi, dist: 1.15 }, 6: Jo, 7: Fi, 8: Jo, 9: Fi, 10: Jo, 11: Fi, 12: { ...Jo, dist: 1.1 } } }); yield* h.scene('escalier', { passable: false, plans: { 0: Fi, 1: { ...Jo, dist: 1.2 }, 2: { ...Jo, dist: 1.05 }, 3: Fi, 4: Jo, 5: { cadre: 'duo', sur: c, avec: moi }, 6: { ...Jo, dist: 1.1 }, 7: { ...Jo, dist: 1.05 }, 8: { cadre: 'face', sur: moi, avec: c, dist: 1.1 }, 9: Jo, 10: { ...Jo, dist: 1.05 } } });
    c.vise?.(null); c.arme = null; h.range(); yield* h.scene('film', { plans: { 0: { cadre: 'duo', sur: moi, avec: c }, 1: Jo, 2: Fi, 3: { ...Jo, dist: 1.1 }, 4: Fi, 5: { ...Jo, dist: 1.05, action: () => { try { c.posture = 'accroupi'; } catch { /* corps simple */ } } }, 6: Fi, 7: Jo, 8: { ...Fi, dist: 1.05 } } }); yield* h.point('tarte');

    // une tarte, trois parts
    if (!m.rapide) { siffle(THEME, { v: 0.05 }); j.bus.emet('siffle', { qui: 'mardi', notes: 3, x: c.x, z: c.z }); } try { c.posture = 'assis'; } catch { /* corps simple */ } c.fixe = true; c.place?.(...xz(T.jo)); if (!m.rapide) { try { j.joueur.tp(T.elle.x, T.elle.z, T.elle.cap, { pied: true }); } catch { /* joueur simple */ } moi.joue('assis', { boucle: true, duree: 120 }); } objet(h, 'tarte', T.tarte); yield* m.attend(essai || m.rapide ? 0 : 1.6);
    yield* h.scene('tarte', { fixe: true, passable: false, plans: { 0: { camera: T.deux }, 1: { cadre: 'face', sur: c, dist: 1.3 }, 2: { cadre: 'face', sur: moi, dist: 1.3 }, 3: { cadre: 'face', sur: c, dist: 1.25 }, 4: { cadre: 'face', sur: moi, dist: 1.2 }, 5: { cadre: 'face', sur: c, dist: 1.1 }, 6: { camera: T.deux }, 7: { camera: T.deux } } }); try { j.marcheur?.r?.finGeste?.(); } catch { /* corps simple */ }
    j.personnages?.ouvre?.('jo'); h.save('jo', true); j.bus.emet('case', { cle: 'jo' }); return h.fin(0, 'bilan', { banniere: false });
  },
};

/** une ligne de points coupée à L mètres : [début, fin] */
function coupe(P, L) { const a = [P[0]], b = []; let l = 0, dedans = true; for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (dedans && l + d >= L) { const k = (L - l) / (d || 1), q = [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k]; a.push(q); b.push(q); dedans = false; } l += d; (dedans ? a : b).push(P[i]); } return [a, b.length ? b : [a[a.length - 1]]]; }

/** suivre quelqu'un qu'on n'aperçoit pas : ni à moins de six mètres, ni à plus de trente-cinq. Ses talons s'entendent, à gauche, à droite, de plus en plus loin */
function* suis(h, a, P, essai) {
  const m = h.m, j = h.jeu, J = m.P.J; if (m.rapide) { const f = P[P.length - 1]; a.place?.(f[0], f[1], 0); return; } m.ligne = 'Suis ses pas. Elle est quelque part devant'; if (essai) m.P.but(a, { pied: true, libre: true }); else m.P.but(null); let i = 0, ordre = false, trop = 0, loin = 0, tT = 0, dit = 0, cale = 0, ax = a.x, az = a.z, tA = 0;
  while (i < P.length) {
    const [x, z] = P[i], r = Math.hypot(a.x - x, a.z - z); if (r < 1.8) { i++; ordre = false; continue; } if (!ordre) { ordre = true; a.va?.(x, z, { allure: 1.75, arrive: 1.2 }); } if ((tA += m.dt) > 2.4) { tA = 0; if (Math.hypot(a.x - ax, a.z - az) < 0.7) { ordre = false; if (++cale > 2) { a.place?.(x, z, Math.atan2(x - a.x, z - a.z)); cale = 0; } } else cale = 0; ax = a.x; az = a.z; }
    const d = dist(a, J), cam = j.camera?.matrixWorld?.elements; if ((tT -= m.dt) <= 0) { tT = 0.47; const dx = (a.x - J.x) / (d || 1), dz = (a.z - J.z) / (d || 1), pan = cam ? cam[0] * dx + cam[2] * dz : 0; talon(pan, 0.5 / (1 + (d / 7) ** 1.5), 1350); }
    if (!essai) { trop = d < 6 ? trop + m.dt * (1.5 - d / 8) : Math.max(0, trop - m.dt * 0.6); loin = d > 34 ? loin + m.dt : Math.max(0, loin - m.dt); dit -= m.dt; if (trop > 0.9 && dit <= 0) { dit = 5; h.un('pres', { urgent: true }); } if (loin > 2.5 && dit <= 0) { dit = 6; h.un('loin', { urgent: true }); } if (trop > 3.2) h.rate('echec_vue'); if (loin > 13) h.rate('echec_perdue'); m.jauge('filature', { valeur: m.borne(trop > 0 ? trop / 3.2 : loin / 13, 0, 1), texte: trop > 0.2 ? 'Trop près' : loin > 0.5 ? 'Trop loin' : 'Ses pas', couleur: trop > 1.2 || loin > 6 ? 'var(--rouge)' : '' }); if (loin > 4 && Math.floor(loin * 2) % 5 === 0) j.bus.emet('oreille', { indice: a }); }
    yield;
  } m.jauge('filature', null); m.P.but(null);
}

/** la salle : La Lanterne quand elle existe, sinon le plateau du petit théâtre, qui lui ressemble */
function salle(h) {
  const vrai = !!h.I?.lieu?.('lanterne'), S = vrai ? { l: 'lanterne', ecran: 'plateau', elle: 'fauteuil_elle', dedans: 'couloir' } : { l: 'ficelle', ecran: 'scene', elle: 'rang_2', dedans: 'dedans' }, q = (p) => S.l + ':' + p;
  return { dedans: q(S.dedans), monte(h) {
    const E = h.pt(q(S.ecran)), F = h.pt(q(S.elle)), a = Math.atan2(F.x - E.x, F.z - E.z), sx = Math.sin(a), cz = Math.cos(a), y0 = E.y ?? 0, yF = F.y ?? y0, P = (u, v, y = 0, cap = 0) => ({ x: E.x + sx * v + cz * u, z: E.z + cz * v - sx * u, y: y0 + y, cap: a + cap, dedans: E.dedans }), D = Math.hypot(F.x - E.x, F.z - E.z), au = (p) => ({ ...p, y: yF });
    const e = objet(h, 'ecran', { ...P(0, -0.32, 0.22), cap: a }), m0 = e?.groupe.children[0]?.material; objet(h, 'chaise', { ...P(0, 0.28), cap: a }); h.chezNous(S.l); const jo = h.acteur('jo', { ...F, cap: a + Math.PI }); jo.fixe = true; try { jo.posture = 'assis'; } catch { /* corps simple */ } let L = null; if (!h.rapide) try { L = h.jeu.R?.lampes?.ajoute([{ ...P(0, 1.2, 1.5), couleur: 0xfff0d2, portee: 9, intensite: 0.55, halo: 0, jour: 1 }]); h.m.defait.push(() => L?.retire()); } catch { /* sans lampes */ }
    let t = 0, c = 0; if (m0) h.chaque((dt) => { t += dt; c = Math.max(0, c - dt * 3.2); const k = 0.9 + Math.sin(t * 47) * 0.03 + (Math.random() - 0.5) * 0.05 + c * 1.4; m0.color.setScalar(k); });
    return { capitaine: jo, jo: { ...F, cap: a + Math.PI }, fine: au(P(1.25, D + 2.6, 0, Math.PI)), lucien: { ...P(0, 0.28), cap: a }, debout: au(P(-0.95, D - 0.1, 0, 0)), face: au(P(0.55, D + 1.55, 0, Math.PI)), elle: au(P(0.62, D, 0, Math.PI)), tarte: { ...au(P(0.31, D - 0.5)), y: yF + 0.86 }, clignote: () => (c = 1), blanc: () => (c = 1.4),
      ecran: h.vue({ ...P(0, 4.75, 1.32) }, { ...P(0, 0, 1.34) }, 30), dos: h.vue({ ...au(P(0.75, D + 2.0)), y: yF + 1.62 }, { ...P(0, 0, 1.25) }, 40, { ...au(P(0.55, D + 1.5)), y: yF + 1.55 }), deux: h.vue({ ...au(P(0.3, D - 2.4)), y: yF + 1.35 }, { ...au(P(0.3, D)), y: yF + 1.0 }, 38) };
  } };
}
