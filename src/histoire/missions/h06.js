// h06 « Période d'essai » — Fine goûte une quenelle. Bienveillance vient proposer la Sérénité. Mado décroche une poêle.
import { aide } from '../recit.js';

export default {
  id: 'h06', ossature: 'bagarre à mains nues, deux-roues', titre: 'Période d’essai', icone: 'M', de: 'mado', genre: 'histoire', une: true, apres: ['h05'], depart: 'bouchon', desc: 'Fine cherche Zef chez Mado, en plein coup de feu. On ne discute pas avec une quenelle. On discute encore moins avec Bienveillance.',
  *recit(m) {
    const h = aide(m, 'h06'), J = m.P.J, B = (p) => 'bouchon:' + p; yield* h.devient('fine', { texte: 'Mardi 10 novembre, 12 h 30', lieu: 'bouchon', heure: 12.5, ambiance: 'apresmidi' }); yield* h.entre('bouchon', 'Pousse la porte du bouchon'); h.range();
    const mado = h.acteur('mado', B('comptoir')), cl = [...h.figurants(2, B('table_2'), { rayon: 1, avatar: 'homme' }), ...h.figurants(2, B('table_4'), { rayon: 1, avatar: 'femme' })]; cl.forEach((a) => { try { a.posture = 'assis'; } catch { /* corps simple */ } }); yield* h.marche(mado, 'Mado est au comptoir', { rayon: 3 }); yield* h.scene('entree', { plans: { 0: { cadre: 'duo', sur: mado, avec: h.moi() }, 3: { cadre: 'face', sur: mado, avec: h.moi() } } });
    yield* h.agit(B('table_6'), 'S’asseoir', { ligne: 'Table six' }); mado.place?.(...xz(h.pres(B('table_6'), 1.1))); h.moi().joue('attable', { duree: 20 }); yield* h.scene('quenelle', { plans: { 0: { cadre: 'face', sur: h.moi(), avec: mado, dist: 1.2, h: 1.25 }, 6: { cadre: 'face', sur: mado, avec: h.moi(), dist: 1.3 } } }); h.save('quenelle', true);

    // l'offre découverte
    const A = h.troupe({ clarisse: h.pres(B('client_1'), 0.4), loic: h.pres(B('client_1'), 1.3, 1.2), zef: B('client_3') }), C = [0, 1, 2, 3].map((i) => h.acteur('collaborateur', h.pres(B('client_2'), 1.4, i * 1.4), { mortel: true, camp: 'bienveillance', vie: 45 })); mado.va?.(...xz(h.pt(B('comptoir'))));
    yield* h.scene('offre', { plans: { 0: { cadre: 'large', sur: A.clarisse, avec: mado, dist: 5 }, 5: { cadre: 'duo', sur: A.loic, avec: mado }, 8: { cadre: 'face', sur: mado, avec: A.loic, dist: 1.2 }, 9: { cadre: 'epaule', sur: mado, avec: A.clarisse }, 12: { cadre: 'large', sur: A.zef, avec: mado, dist: 5 }, 13: { cadre: 'face', sur: A.zef, avec: mado, dist: 1.4 } } }); h.save('nappe_photo', true);

    // la bagarre, et l'on prend Zef
    const P = h.pt(B('client_3')); yield* h.ellipse('', { qui: 'zef', fn: async (r) => { A.zef.retire?.(); if (!r) await h.met(B('client_3')); } }); const fine = h.acteur('fine', B('table_6'), { camp: 'joueur' }); yield* h.point('bagarre'); h.huisClos(); h.range(); const fond = h.fond('bagarre', { ecart: 2.2, r: 40 }); A.clarisse.va?.(...xz(h.pres(B('sortie_secours'), 1))); cl.forEach((a) => a.fuit?.(P, 9)); let t = 0; const lent = h.chaque((dt) => { if ((t += dt) > 150) h.rate('echec_mado'); });
    for (const c of C) if (m.jeu.combats) m.jeu.combats.engage(c, J.entite); if (C[3] && !m.rapide) m.jeu.combats.engage(fine, C[3]); yield* m.elimine(C, { texte: 'Bagarre. À mains nues : pas les assiettes', extra: (n) => `Encore ${n}` }); lent(); fond.arrete(); m.jeu.combats?.arrete?.(fine);

    // le cahier de la grand-mère
    yield* h.scene('cahier', { plans: { 0: { cadre: 'face', sur: mado, avec: h.moi(), dist: 1.2 } } }); A.loic.retire?.(); A.clarisse.retire?.(); yield* h.sort(); const sc = h.voiture('bouchon@auto', { modele: 'scooter', couleur: '#c0392b' }); if (!h.I && !m.rapide) void 0; yield* m.vole(sc, { texte: 'Prends le scooter du livreur' }); yield* h.point('scooter', () => m.jeu.joueur.attache?.(sc));
    const D = m.accroche(-60, -1010), v = h.m.vehicule({ route: false, modele: 'scooter', couleur: '#eef2ee', x: D.x, z: D.z, cap: D.cap }), loic = h.acteur('loic', D); loic.monte?.(v, 'conducteur', { vite: true }); const fin = h.pt('marche'), aller = m.accroche(-40, -470); if (!m.rapide) m.jeu.vehicules.dirige(v, { vers: { x: aller.x, z: aller.z }, vitesse: 11.5, style: 'presse', arret: true }); m.P.but(v, { libre: true, icone: 'cible' }); m.ligne = 'Rattrape Loïc sur les quais'; h.cause('poursuite', { apres: 3, ecart: 1.2, si: () => Math.hypot(v.x - J.x, v.z - J.z) < 45 }); let loin = 0, pres = 0, dep = false;
    while (!m.rapide && pres < 2.2) { const d = Math.hypot(v.x - J.x, v.z - J.z); if (d < 120) dep = true; loin = dep && d > 190 ? loin + m.dt : 0; if (loin > 8) h.rate('echec_cahier'); pres = d < 11 ? pres + m.dt : Math.max(0, pres - m.dt * 0.4); if (m.jeu.ev?.touche?.a === v) pres += 1.2; m.extra = d < 11 ? 'Il ralentit' : `${Math.round(d)} m`; if (v.etat === 'epave') break; if (v.surEau) h.rate('echec_cahier'); yield; }
    m.extra = ''; m.P.but(null); void fin; if (!m.rapide) { v.ordre = { stop: true }; loic.descend?.(); m.jeu.vehicules.libere?.(v); const q = h.pres(v, 1.6, 1.2); loic.place?.(q.x, q.z, q.cap); } try { loic.posture = 'mains_en_l_air'; } catch { /* corps simple */ } yield* m.va(loic, { pied: true, libre: true, rayon: 3, texte: 'Il s’est arrêté. Va le voir' }); yield* h.point('rendu', () => { const q = h.pres(J, 1.8); loic.place?.(q.x, q.z, q.cap); });
    yield* h.scene('rendu', { vers: loic, plans: { 0: { cadre: 'duo', sur: loic, avec: h.moi() } } }); const c = yield* m.choix('« Vous pourriez juste signer là ? »', [{ cle: 'signe', texte: 'Signer', detail: 'Tuteur : Joseph Passot' }, { cle: 'non', texte: 'Lui rendre la chemise' }, { cle: 'faux', texte: 'Signer « Clarisse Doucet »' }]); h.save('loic', c || 'signe'); m.jeu.bus.emet('decision', { cle: 'loic', valeur: c }); yield* h.scene('loic_' + (c || 'signe'), { vers: loic });

    // les verres
    yield* h.ellipse('Quatre heures de l’après-midi', { lieu: B('client_1'), heure: 16, ambiance: 'apresmidi' }); fine.place?.(...xz(h.pt(B('employe')))); fine.arrete?.(); mado.place?.(...xz(h.pres(B('employe'), 1.3, 0.8))); fine.joue?.('parle2', { boucle: true }); yield* h.scene('vaisselle', { plans: { 0: { cadre: 'duo', sur: mado, avec: fine }, 2: { cadre: 'face', sur: mado, avec: fine }, 3: { cadre: 'face', sur: fine, avec: mado, dist: 1.2 } } });
    if (c === 'signe') h.apres('apres_loic', 120); yield* h.sort(); return h.fin(900);
  },
};
const xz = (p) => [p.x, p.z, p.cap, p.y];
