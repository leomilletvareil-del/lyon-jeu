// h13 « Demi-deuil » — Valfleury reçoit dans une rue qui n'existe pas. On cuisine, on écoute une offre, puis l'on rentre par les quais : Zef tient la voiture, Fine tient le pistolet.
import { aide } from '../recit.js';
import { GISELE } from './h01.js';
import { lamelles } from '../epreuves.js';
import { equipe } from '../../armes/catalogue.js';
import { ecartAngle } from '../../jeu/outils.js';

export default {
  id: 'h13', ossature: 'déjeuner, puis tir au volant à deux', titre: 'Demi-deuil', icone: 'D', de: 'valfleury', genre: 'histoire', une: true, apres: ['h12'], depart: 'carriere', desc: 'Un ami de Lucien invite à déjeuner, au fond d’une carrière. Il a de la truffe, vingt-trois façades, et une proposition.',
  *recit(m) {
    const h = aide(m, 'h13'), J = m.P.J, C = (p) => 'carriere:' + p; yield* h.devient('zef', { texte: 'Vendredi 20 novembre, midi et demi', lieu: 'carriere', heure: 12.5, ambiance: 'apresmidi' }); h.range(); let gi = h.voiture('carriere@auto', GISELE), fine = h.acteur('fine', h.pres('carriere', 1.4, 0.5));
    yield* h.scene('porte', { plans: { 0: { cadre: 'large', sur: h.moi(), avec: fine, dist: 7 }, 1: { cadre: 'face', sur: fine, avec: h.moi() }, 3: { cadre: 'duo', sur: h.moi(), avec: fine }, 7: { cadre: 'face', sur: h.moi(), avec: fine } } }); yield* h.entre('carriere', 'Pousse la porte de tôle');

    // la rue qui n'existe pas
    fine.place?.(...xz(h.pres(J, 1.4, 1.2))); const val = h.acteur('valfleury', C('table')); yield* h.point('rue'); yield* h.scene('rue', { vers: val, plans: { 0: { cadre: 'large', sur: h.moi(), avec: val, dist: 6 }, 1: { cadre: 'large', sur: val, dist: 9 }, 2: { cadre: 'profil', sur: fine, avec: val } } });
    yield* h.marche(val, 'Rejoins-le, au milieu de la rue', { rayon: 2.6 }); fine.place?.(...xz(h.pt(C('chaise_2')))); yield* h.scene('tablier', { plans: { 0: { cadre: 'duo', sur: val, avec: h.moi() }, 5: { cadre: 'face', sur: val, avec: fine, dist: 1.3 }, 6: { cadre: 'dessus', sur: val, avec: fine, dist: 3.4 } } });

    // on coupe, il raconte
    yield* h.point('truffe'); const S = h.l('souvenirs'); const bien = yield* h.epreuve(() => lamelles(m.jeu, { n: 5, reussie: (i) => h.dis(S[i - 1]), epaisse: () => h.un('trop_epais', { urgent: true }), fine: () => h.un('trop_fin', { urgent: true }), attend: () => h.D.occupe })); if (!bien) h.rate('echec_truffe'); yield* h.scene('prete', { plans: { 0: { cadre: 'dessus', sur: val, dist: 2.6 }, 2: { cadre: 'duo', sur: val, avec: h.moi() } } });

    // à table
    yield* h.ellipse('Une heure plus tard', { lieu: C('chaise_1'), heure: 13.75 }); val.place?.(...xz(h.pt(C('chaise_3')))); fine.place?.(...xz(h.pt(C('chaise_2')))); const crepi = h.acteur('crepi', h.pres(C('chaise_1'), 1.2, 2.4), { nom: 'Un serveur', role: 'Un serveur' }); for (const a of [val, fine]) try { a.posture = 'assis'; } catch { /* corps simple */ } h.moi().joue('attable', { duree: 60 });
    yield* h.point('table'); yield* h.scene('offre', { plans: { 0: { cadre: 'large', sur: val, avec: h.moi(), dist: 5 }, 1: { cadre: 'face', sur: val, avec: h.moi(), dist: 1.4 }, 2: { cadre: 'face', sur: h.moi(), avec: val, dist: 1.3 }, 4: { cadre: 'face', sur: fine, avec: val, dist: 1.3 }, 5: { cadre: 'face', sur: val, avec: fine, dist: 1.3 }, 8: { cadre: 'duo', sur: val, avec: fine } } });
    yield* h.scene('gant', { vers: crepi, plans: { 0: { cadre: 'face', sur: crepi, avec: h.moi(), dist: 1.1, h: 1.1 }, 1: { cadre: 'face', sur: val, avec: h.moi(), dist: 1.4 }, 4: { cadre: 'face', sur: h.moi(), avec: crepi, dist: 1.2 } } }); h.save('offre', 'attente');

    // les quais : on a trop mangé
    yield* h.sort(); fine.posture = 'debout'; yield* h.ellipse('', { lieu: 'carriere' }); gi = m.vehicules.find((v) => v === gi && v.etat !== 'epave') || h.voiture('carriere@auto', GISELE); fine.place?.(...xz(h.pres(gi, 2))); yield* m.vole(gi, { texte: 'Remonte dans Gisèle' }); fine.monte?.(gi, 'passager', { vite: true }); yield* h.point('quai', () => { m.jeu.joueur.attache?.(gi); fine.monte?.(gi, 'passager', { vite: true }); });
    const cause = h.cause('retour', { apres: 2.5, ecart: 0.8 }); let t = 0; const va = m.va(h.pt('bouchon@auto'), { rayon: 12, texte: 'Rentre chez Mado, par les quais' }); while (!m.rapide && t < 74 && !(cause.fini && t > 20)) { t += m.dt; if (va.next().done) break; yield; } va.return?.(); m.P.but(null);

    // deux fourgons, puis deux autres. Elle ne tire bien que si la voiture va droit
    yield* h.point('fourgons', () => { m.jeu.joueur.attache?.(gi); fine.monte?.(gi, 'passager', { vite: true }); }); m.jeu.dialogues.tais?.(); const F = []; h.arme2 = 'pistolet'; const arrive = (d, k) => { const p = m.accroche(J.x - Math.sin(J.cap) * d, J.z - Math.cos(J.cap) * d), v = m.vehicule({ route: false, modele: h.modele('fourgon', 'utilitaire'), couleur: '#d9b13b', x: p.x, z: p.z, cap: Math.abs(ecartAngle(J.cap, p.cap)) > 1.6 ? p.cap + Math.PI : p.cap }), a = h.acteur('marinier', p, { mortel: true, camp: 'mariniers' }), b = h.acteur('marinier', p, { mortel: true, camp: 'mariniers' }); a.monte?.(v, 'conducteur', { vite: true }); b.monte?.(v, 'passager', { vite: true }); v.v = Math.max(8, J.v); m.jeu.vehicules.dirige?.(v, { suit: J, distance: 5 + k * 3, vitesse: 23, style: 'furieux' }); F.push({ v, a, b, tir: 2.5 + k, vie: 1 }); };
    if (!m.rapide) { arrive(46, 0); arrive(62, 1); } h.joue('fourgons'); yield* m.attend(h.muet ? 0.2 : 5); m.ligne = 'Tiens Gisèle bien droite : Fine vise'; let vise = 0, capA = J.cap, hors = 0, renfort = false, radio = false, loin = 0; const fond = h.fond('mariniers', { ecart: 5, r: 34 }); h.fil(function* () { yield* this.m.attend(9); radio = true; yield* this.joue('durance_radio'); });
    m.epreuveEssai = () => { if (F.length) vise = Math.max(vise, 0.98); };
    while (!m.rapide && (F.length || !renfort)) {
      if (gi.etat === 'epave') h.rate('echec_gisele'); if (!F.length && !renfort) { renfort = true; yield* m.attend(3); arrive(52, 0); arrive(66, 1); }
      const vir = Math.abs(ecartAngle(J.cap, capA)) / Math.max(0.001, m.dt); capA = J.cap; const cible = F.reduce((q, f) => { const d = Math.hypot(f.v.x - J.x, f.v.z - J.z); f.d = d; return d < 42 && (!q || d < q.d) && m.jeu.W.voit(J.x, J.z, f.v.x, f.v.z) !== false ? f : q; }, null); m.P.but(cible?.v || F[0]?.v || null, { libre: true, icone: 'cible' });
      const droit = m.borne(1 - vir / 0.42, 0, 1) * ((m.choc || 0) > 1.6 ? 0 : 1); if (cible) { vise += (droit > 0.15 ? droit / (1.7 + cible.d * 0.04) : -0.9) * m.dt; if (vise > 0.35 && droit > 0.6) h.un('tiens', { repos: 9 }); if (droit < 0.05 && vise > 0.4 && (hors += m.dt) > 0.35) { hors = 0; vise = 0.08; tir(m, h, fine, cible.v, 0.09); h.un('secoue', { repos: 5 }); } } else vise -= 0.25 * m.dt; vise = m.borne(vise, 0, 1);
      m.jauge('visee', { valeur: vise, texte: cible ? (droit > 0.6 ? 'Elle vise' : 'Tu la secoues') : 'Laisse-les approcher', couleur: droit > 0.6 ? '#d9b45a' : 'var(--rouge)' });
      if (cible && vise >= 1) { vise = 0; tir(m, h, fine, cible.v, 0.004); const f = cible; f.vie -= f.v.etat === 'epave' ? 2 : 0.55; m.jeu.vehicules.creve?.(f.v, f.vie > 0 ? 0 : 1); if (f.vie <= 0.46) { F.splice(F.indexOf(f), 1); const s = m.hasard() < 0.5 ? 1 : -1; m.jeu.vehicules.libere?.(f.v); if ('vx' in f.v) { f.v.vx += Math.cos(f.v.cap) * 5 * s; f.v.vz -= Math.sin(f.v.cap) * 5 * s; } f.b.retire?.(); f.a.descend?.(); f.a.fuit?.(J, 14); h.un('touche', { repos: 3 }); } }
      for (let i = F.length - 1; i >= 0; i--) { const f = F[i]; if (f.v.etat === 'epave' || f.a.entite?.mort) { F.splice(i, 1); m.jeu.vehicules.libere?.(f.v); continue; } if (f.d > 170) { const p = m.accroche(J.x - Math.sin(J.cap) * 60, J.z - Math.cos(J.cap) * 60); f.v.x = p.x; f.v.z = p.z; f.v.cap = J.cap; } if ((f.tir -= m.dt) <= 0 && f.d < 30) { f.tir = 2.6 + m.hasard() * 2.4; tir(m, h, f.b, J.vehicule || J, 0.07); } }
      loin = J.pied ? loin + m.dt : 0; if (loin > 25) h.rate('echec_gisele'); m.extra = F.length ? `Encore ${F.length + (renfort ? 0 : 2)}` : 'D’autres arrivent'; yield;
    }
    m.epreuveEssai = null; m.jauge('visee', null); m.extra = ''; m.P.but(null); fond.arrete(); h.save('mariniers_touches', 4); void radio;

    // du beurre sur la détente
    yield* h.point('pont', () => m.jeu.joueur.attache?.(gi)); yield* m.va(m.P.accroche ? { x: J.x, z: J.z } : h.pt('bouchon@auto'), { rayon: 60, texte: 'Arrête-toi', arret: true }); yield* h.scene('apres', { camera: h.cabine(gi, { cote: -1, d: 3 }) }); m.jeu.histoire?.relation?.('mariniers', -8, 'h13'); h.apres('apres_valfleury', 45); return h.fin(5000);
  },
};
/** un coup de feu sans viser soi-même : du bord d'une voiture vers une autre */
function tir(m, h, a, cible, ecart) { const A = m.jeu.armes, J = m.P.J; if (!A?.feu || m.rapide) return; try { const o = { x: a.x ?? J.x, y: (a.y ?? J.y ?? 0) + 1.25, z: a.z ?? J.z }, dx = cible.x - o.x, dy = (cible.y ?? o.y - 1.25) + 0.5 - o.y, dz = cible.z - o.z, l = Math.hypot(dx, dy, dz) || 1; A.feu(equipe('pistolet'), o, { x: dx / l, y: dy / l, z: dz / l }, ecart, { de: a.entite || J.entite, sauf: [J.vehicule?.entite, a.vehicule?.entite].filter((e) => e && e !== cible.entite) }); } catch (e) { if (!h.tirKo) { h.tirKo = true; console.error('[h13] tir', e.stack || e); } } }
const xz = (p) => [p.x, p.z, p.cap, p.y];
