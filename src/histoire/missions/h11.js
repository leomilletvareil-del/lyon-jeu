// h11 « Le 69 » — le premier grand coup : la banque Aubépin, un dimanche entre onze heures et midi. Repérages, corbillard, préparatif selon l'approche, le jour J.
// Le dimanche, personne ne meurt : article premier. Un mort coûte dix mille euros à la bande, et une phrase de Fine.
import { aide } from '../recit.js';
import { marionnette } from '../accessoires.js';
import { PORTES_INTERIEURS } from '../lieux.js';
const xz = (p) => [p.x, p.z, p.cap, p.y], F = (p) => 'ficelle:' + p, B = (p) => 'banque:' + p;
/** choix retenus d'une mission à l'autre */
const casse = (h, o) => h.save('casse', { ...(h.save('casse') || {}), ...o });
const CORBI = { modele: ['corbillard', 'break'], couleur: '#101114' }, PARTS = { paulo: 0.18, ben: 0.07, karim: 0.12, basile: 0.03 };

// ---------- repérages : trois photographies, une maquette, une distribution
const h11a = {
  id: 'h11a', ossature: 'photographie et choix', titre: 'Le 69 : repérages', icone: 'P', de: 'aime', genre: 'histoire', une: true, apres: ['h10'], depart: 'bourse', desc: 'Coffre soixante-neuf, banque Aubépin. Fine emprunte un appareil photo. Aimé, régisseur, monte un casse comme on monte un spectacle.',
  *recit(m) {
    const h = aide(m, 'h11a'), J = m.P.J; yield* h.devient('fine', { texte: 'Samedi 14 novembre, 11 h', lieu: 'bourse', heure: 11, ambiance: 'apresmidi' }); h.range(); const ines = h.acteur('ines', h.pres('bourse', 1.8, 0)); yield* h.scene('ines', { plans: { 0: { cadre: 'face', sur: ines, avec: h.moi(), dist: 1.5 }, 2: { cadre: 'duo', sur: ines, avec: h.moi() }, 6: { cadre: 'face', sur: ines, avec: h.moi(), dist: 1.2 } } }); ines.suit?.(J, 2.6);
    const P = h.pt('bourse'), g = h.acteur('portegant', h.pres('bourse_service', 2.4), { nom: 'L’homme au trousseau' }); h.ronde(g, ['bourse_service', [329, -844, 1.5], [349, -845, -1.5]], { pause: 5 }); yield* h.point('photos');
    const Di = h.discret({ gardes: [g], vue: 6, ouie: 2, assomme: false, dur: 0.7, texte: 'Une touriste', vu: () => h.rate('echec_repere') }), S = [[{ nom: 'l’entrée de service', x: 338, z: -841.8, h: 2.3 }, 'bourse_service', 'Photographie l’entrée de service, rue Neuve (G)'], [{ nom: 'la caméra', x: PORTES_INTERIEURS.banque[0] + 0.6, z: PORTES_INTERIEURS.banque[1] - 2.2, h: 4 }, 'bourse', 'Photographie la caméra, au-dessus de la porte (G)'], [g, 'bourse_service', 'Photographie l’homme qui a les clés, sans l’approcher (G)']];
    for (let i = 0; i < 3; i++) { const [s, ou, texte] = S[i]; yield* m.va(h.pres(ou, 7, 0.4), { pied: true, libre: true, rayon: 11, texte }); yield* m.photo(s, { texte }); h.un('photos', { repos: 1 }); yield* h.dis(h.l('sujets')[i]); } Di.arrete(); void P;
    yield* h.marche(ines, 'Rends l’appareil à Inès', { rayon: 3 }); yield* h.scene('ines_fin'); h.save('ines', 1);

    // le Théâtre de la Ficelle
    yield* h.devient('zef', { texte: 'Quatorze heures, rue de l’Angile', lieu: 'ficelle', heure: 14, ambiance: 'apresmidi' }); ines.retire?.(); yield* h.point('ficelle'); const fine = h.acteur('fine', h.pres('ficelle', 1.2, 2)); yield* h.entre('ficelle', 'Entre au Théâtre de la Ficelle'); const aime = h.acteur('aime', F('scene')); fine.place?.(...xz(h.pt(F('rang_1')))); yield* h.marche(aime, 'Un homme en gilet noir vous attend sur la scène', { rayon: 3.4 });
    yield* h.scene('ficelle', { plans: { 0: { cadre: 'face', sur: aime, avec: h.moi() }, 4: { cadre: 'face', sur: h.moi(), avec: aime }, 5: { cadre: 'face', sur: aime, avec: h.moi(), dist: 1.1 } } }); h.save('corde', true); yield* h.scene('maquette', { plans: { 0: { cadre: 'dessus', sur: aime, dist: 3.4 }, 3: { cadre: 'duo', sur: aime, avec: h.moi() }, 5: { cadre: 'face', sur: fine, avec: aime }, 8: { cadre: 'face', sur: aime, avec: fine, dist: 1.3 } } });
    const A = h.l('choix_approche'), a = yield* m.choix('Deux mises en scène', [{ cle: 'a', texte: '« Matinée »', detail: 'Par la porte, masqués, en pleine lumière. Neuf minutes. Zef tient la salle.' }, { cle: 'b', texte: '« Entrée des artistes »', detail: 'Par la cave. On ne perce que quand le métro passe. Fine écoute.' }]); casse(h, { approche: a || 'a' }); yield* h.dis(A[a === 'b' ? 1 : 0]);
    yield* h.scene('equipe', { a: 5, vers: aime }); const v = yield* m.choix('Pour la voiture', [{ cle: 'paulo', texte: 'Paulo', detail: '18 %. Le corbillard sera préparé.' }, { cle: 'ben', texte: 'Ben', detail: '7 %. Il filme. La police regarde aussi.' }]); yield* h.scene('equipe', { de: 5, a: 7, vers: aime }); const w = yield* m.choix('Dehors, à l’écoute', [{ cle: 'karim', texte: 'Karim, le central', detail: '12 %. Vingt secondes d’avance sur la police.' }, { cle: 'basile', texte: 'Basile', detail: '3 %. Il tousse.' }]); casse(h, { voiture: v || 'paulo', guet: w || 'karim' }); if (w === 'basile') yield* h.scene('equipe', { de: 7, vers: aime });
    yield* h.scene('fin', { vers: aime, plans: { 2: { cadre: 'face', sur: aime, avec: h.moi(), dist: 1.2 } } }); yield* h.sort(); return h.fin(0);
  },
};

// ---------- le corbillard dort à la fourrière
const h11b = {
  id: 'h11b', ossature: 'comédie funèbre, vol, police', titre: 'Le 69 : le corbillard', icone: 'R', de: 'aime', genre: 'histoire', une: true, apres: ['h11a'], depart: 'fourriere', desc: 'Zef vient voir une disparue à la fourrière, quai Fulchiron. Vingt-deux ans de service, jamais un mot plus haut que l’autre.',
  *recit(m) {
    const h = aide(m, 'h11b'), J = m.P.J; yield* h.devient('zef', { texte: 'Samedi 14 novembre, 15 h', lieu: 'fourriere', heure: 15, ambiance: 'apresmidi' }); const ga = h.acteur('passant', h.pres('fourriere', 1.8, 0), { nom: 'Le gardien', role: 'Le gardien', avatar: 'male-adult-13' }), T = h.pt('fourriere@auto'), co = h.voiture([T.x, T.z, T.cap], CORBI); h.huisClos();
    yield* h.scene('guerite', { plans: { 0: { cadre: 'duo', sur: ga, avec: h.moi() }, 3: { cadre: 'face', sur: h.moi(), avec: ga }, 4: { cadre: 'face', sur: ga, avec: h.moi(), dist: 1.2 } } }); yield* m.vole(co, { texte: 'Va te recueillir. Puis pars avec' }); h.joue('corbillard'); yield* h.point('corbillard', () => m.jeu.joueur.attache?.(co)); h.huisClos(false); m.epreuveEssai = () => m.jeu.loi?.calme?.();
    h.fil(function* () { yield* this.m.attend(9); yield* this.un('alarme'); m.etoiles(1); }); let etat = 100; const soin = h.chaque(() => { etat = Math.min(etat, co.vie); }); yield* h.trajet('garage_paulo', 'Ramène-la chez Paulo, à la Croix-Rousse, dignement', { cause: 'route', apres: 16, ecart: 5, coupe: 95, titre: 'Rue de Crimée' }); if (m.jeu.police?.etoiles > 0) yield* m.seme({ texte: 'Sème la police avant de rentrer au garage' }); soin(); m.epreuveEssai = null;
    const pa = h.acteur('paulo', h.pres('garage_paulo', 1.6, 0.4)); yield* h.point('garage'); yield* m.va(pa, { pied: true, libre: true, rayon: 3.4, texte: 'Montre-la à Paulo' }); yield* h.scene('paulo', { vers: pa, plans: { 0: { cadre: 'duo', sur: pa, avec: h.moi() }, 5: { cadre: 'face', sur: pa, avec: h.moi(), dist: 1.2 } } }); casse(h, { corbillard: Math.round(etat) }); void J; return h.fin(0);
  },
};

// ---------- les masques (approche A) ou la foreuse (approche B)
const h11c = {
  id: 'h11c', ossature: 'marionnettes, ou vol de nuit', titre: 'Le 69 : préparatifs', icone: 'C', de: 'aime', genre: 'histoire', une: true, apres: ['h11a'], depart: 'ficelle', desc: 'Il manque un accessoire. Des visages de bois, ou une foreuse qui pèse le poids d’un homme.',
  *recit(m) {
    const h = aide(m, 'h11c'), J = m.P.J, ap = h.save('casse')?.approche || 'a';
    if (ap === 'a') { // Fine joue Madelon, face à Gnafron, devant six spectateurs
      yield* h.devient('fine', { texte: 'Samedi 14 novembre, 20 h', lieu: 'ficelle', heure: 20, ambiance: 'nuit' }); h.range(); yield* h.entre('ficelle', 'Entre au théâtre'); const hi = h.acteur('hippolyte', F('coulisses')); marionnette(h, hi); yield* h.marche(hi, 'Le marionnettiste est en coulisses', { rayon: 2.8 }); yield* h.scene('gnafron', { vers: hi, plans: { 0: { cadre: 'face', sur: hi, avec: h.moi(), dist: 1.3 }, 3: { cadre: 'duo', sur: hi, avec: h.moi() } } });
      const sp = h.figurants(6, F('rang_2'), { rayon: 1.8 }); sp.forEach((a) => { try { a.posture = 'assis'; } catch { /* corps simple */ } }); hi.place?.(...xz(h.pres(F('castelet'), 0.8, 0.6))); yield* h.agit(F('castelet'), 'Prendre Madelon', { ligne: 'Six spectateurs, un seau. Rideau' }); yield* h.point('rideau'); h.moi().joue('accroupi', { boucle: true, duree: 60 }); let rires = 0;
      for (const [b, r] of [['castelet', 'replique_un'], ['castelet_deux', 'replique_deux'], ['castelet_trois', 'replique_trois']]) { yield* h.scene(b, { vers: hi, camera: { cadre: 'duo', sur: hi, avec: h.moi(), dist: 2.6 } }); const L = h.l(r), c = yield* m.choix('Madelon répond', L.map((l, i) => ({ cle: String(i), texte: l.texte })), { secondes: 8, defaut: '2' }); yield* h.dis(L[+c || 0]); if (c !== '2') rires++; yield* h.un(c !== '2' ? 'public_rit' : 'public_froid'); if (c !== '2') for (const a of sp) a.joue?.('rit', { duree: 2.5 }); }
      yield* h.scene('masques', { vers: hi, plans: { 0: { cadre: 'duo', sur: hi, avec: h.moi() }, 2: { cadre: 'face', sur: hi, avec: h.moi(), dist: 1.1 } } }); casse(h, { prepa: true, rires }); yield* h.sort(); return h.fin(rires * 40, 'bilan_masques');
    }
    // une foreuse, deux gardiens, un chien
    yield* h.devient('zef', { texte: 'Minuit moins dix, place des Cordeliers', lieu: 'chantier', heure: 23.8, ambiance: 'nuit' }); h.range(); h.huisClos(); const gi = h.voiture('chantier@auto', { modele: 'utilitaire', couleur: '#e9e6dc' }), fine = h.acteur('fine', h.pres('chantier', 1.2, 2)); yield* h.scene('chantier', { plans: { 0: { cadre: 'duo', sur: h.moi(), avec: fine } } }); h.compagnon(fine);
    const C = h.pt('chantier'), G = [0, 1].map((i) => h.acteur('passant', h.pres([C.x + 9, C.z - 7, 0], 2 + i, i * 2), { nom: i ? 'L’autre gardien' : 'Un gardien de nuit', role: i ? 'L’autre gardien' : 'Un gardien de nuit' })), outil = h.pres([C.x + 14, C.z - 9, 0], 2.4, 1.2); G.forEach((a, i) => h.ronde(a, [h.pres([C.x + 9, C.z - 7, 0], 3 + i * 2, i * 3), h.pres([C.x + 12, C.z - 3, 0], 3, 2 + i)], { pause: 7, geste: 'parle' })); const fond = h.fond('gardiens', { ecart: 4, r: 40 }); yield* h.point('chantier'); h.un('chien');
    const D = h.discret({ gardes: G, vue: 9, ouie: 3.6, vu: () => h.rate('echec_gardien') }); yield* h.agit(outil, 'Prendre la foreuse', { ligne: 'La foreuse est derrière les gardiens', maintien: 3.4 }); h.un('chien'); yield* h.joue('foreuse'); yield* m.va({ x: gi.x - Math.sin(gi.cap) * 3.2, z: gi.z - Math.cos(gi.cap) * 3.2 }, { pied: true, libre: true, rayon: 3, texte: 'Porte-la jusqu’à Gisèle' }); D.arrete(); fond.arrete(); yield* m.vole(gi, { texte: 'Filez' }); yield* m.va(m.memo(() => m.tire(260, 420, J)) || J, { rayon: 22, arret: false, texte: 'Éloigne-toi du chantier' }); casse(h, { prepa: true }); return h.fin(0, 'bilan_foreuse');
  },
};

// ---------- le jour J
const h11d = {
  id: 'h11d', ossature: 'grand coup', titre: 'Le 69', icone: 'C', de: 'aime', genre: 'histoire', une: true, apres: ['h11b', 'h11c'], depart: 'bourse@auto', desc: 'Dimanche, dix heures cinquante, rue de la Bourse. On ne dit rien. On fait.',
  *recit(m) {
    const h = aide(m, 'h11d'), J = m.P.J, K = h.save('casse') || {}, ap = K.approche || 'a', voit = K.voiture || 'paulo', guet = K.guet || 'karim'; let morts = 0; m.defait.push(m.jeu.bus.on('mort', (e) => { if (e.cible !== J.entite && !e.cible.L && (e.de === J.entite || e.coup?.de === J.entite)) morts++; }));
    yield* h.devient('zef', { texte: 'Dimanche 15 novembre, 10 h 50', lieu: 'bourse', heure: 10.83, ambiance: 'matin' }); h.range(); const co = h.voiture('bourse@auto', CORBI); m.decor({ foule: 0.8 }); yield* h.scene('coulisses', { camera: h.cabine(co, { d: 3.4 }) }); h.huisClos();
    if (ap === 'a') yield* matinee(m, h, { guet, K }); else yield* artistes(m, h, { guet, K });

    // le partage : on salue, il y a toujours quelqu'un
    yield* h.ellipse('Le Théâtre de la Ficelle', { lieu: F('scene'), qui: 'zef', heure: 14, ambiance: 'apresmidi' }); const aime = h.acteur('aime', h.pres(F('scene'), 1.7)), fine = h.acteur('fine', h.pres(F('scene'), 1.6, 1.8)); yield* h.point('partage'); yield* h.scene('partage', { plans: { 0: { cadre: 'large', sur: aime, avec: h.moi(), dist: 6 }, 3: { cadre: 'duo', sur: aime, avec: h.moi() }, 4: { cadre: 'face', sur: fine, avec: h.moi() }, 9: { cadre: 'face', sur: h.moi(), avec: fine, dist: 1.3 }, 12: { cadre: 'face', sur: fine, avec: h.moi(), dist: 1.2 }, 14: { cadre: 'face', sur: fine, avec: h.moi(), dist: 1.05 } } });
    yield* h.scene(morts ? 'partage_mort' : 'partage_propre', { vers: aime }); yield* h.scene('mot', { vers: aime, plans: { 1: { cadre: 'face', sur: aime, avec: h.moi(), dist: 1 } } }); yield* h.sort(); m.jeu.personnages?.impose?.('zef');
    const reste = 40000, part = 1 - (PARTS[voit] || 0) - (PARTS[guet] || 0) - 0.1, gain = Math.max(2000, Math.round((reste * part - morts * 10000 - (100 - (K.corbillard ?? 100)) * 30) / 100) * 100); h.save('cles', 41); h.save('sci', true); h.save('morts_dimanche', morts); m.jeu.histoire?.apprend?.('portes'); m.P.ui?.toast?.('Deux cent mille mis de côté pour la Caution. Le reste est à vous.', 6); return h.fin(gain, ap === 'a' ? 'bilan_a' : 'bilan_b');
  },
};

/** « Matinée » : Zef tient la salle neuf minutes pendant que Fine descend au coffre */
function* matinee(m, h, { guet, K }) {
  const J = m.P.J, tenir = 105; const f0 = h.acteur('fine', h.pres('bourse', 1.3, 1.4), { nom: 'Fine' }); yield* h.scene('a_masques', { vers: f0 }); yield* h.entre('banque', 'Guignol et Madelon entrent en scène'); f0.place?.(...xz(h.pres(B('sas'), 1, 0.4)));
  const cl = [...[1, 2, 3, 4, 5].map((i) => h.acteur(i % 2 ? 'passante' : 'passant', B('client_' + i), { mortel: true, vie: 60, role: ['Une dame', 'Un client', 'Une cliente', 'Un vieux client', null][i - 1] })), ...h.figurants(5, B('file'), { rayon: 2.4, mortel: true, vie: 60 })], G = [1, 2].map((i) => h.acteur('portegant', B('garde_' + i), { nom: 'Un vigile', role: 'Un vigile', mortel: true, vie: 70, camp: 'garde' })); yield* h.scene('a_entree', { vers: cl[0], plans: { 0: { cadre: 'large', sur: h.moi(), dist: 6 }, 1: { cadre: 'face', sur: cl[0], avec: h.moi() }, 4: { cadre: 'duo', sur: h.moi(), avec: cl[0] } } });
  yield* h.scene('a_descente', { vers: f0 }); f0.va?.(...xz(h.pt(B('escalier')))); for (const a of cl) try { a.posture = 'a_terre'; } catch { /* corps simple */ } for (const g of G) try { g.posture = 'mains_en_l_air'; } catch { /* corps simple */ } yield* h.point('salle', () => { f0.retire?.(); });

  // une seule jauge : trop tranquille, un vigile y pense ; trop tendue, tout le monde court
  let ten = 0.5, t = 0, hero = 0, tP = 0, tM = 0, clos = false; const fond = h.fond('a_salle', { ecart: 5, r: 40 }), doux = () => { if (tP > 0) return; tP = 3.4; ten -= 0.17; h.un('a_calme', { urgent: true }); h.moi().joue('parle2', { duree: 2 }); }, dur = () => { if (tM > 0) return; tM = 3.4; ten += 0.2; hero = Math.max(0, hero - 5); h.un('a_menace', { urgent: true }); h.moi().joue('fache', { duree: 2 }); for (const g of G) if (g.y_pense) { g.y_pense = false; g.arrete?.(); try { g.posture = 'mains_en_l_air'; } catch { /* corps simple */ } } };
  if (!m.rapide) { const o1 = m.jeu.invites.ajoute((Q) => (clos || !Q.pied || tP > 0 ? null : { texte: 'Parler gentiment', d: 0.1, priorite: 3, action: doux })), o2 = m.jeu.bus.on('touche', (e) => { if (e.nom === 'parler' && e.bas && !clos) { dur(); e.annule = true; } }); m.defait.push(() => { clos = true; o1(); o2(); }); }
  m.epreuveEssai = () => { if (clos) return; if (ten < 0.4 || hero > 1) dur(); else if (ten > 0.62) doux(); }; m.ligne = 'Tiens la salle. E : parler gentiment. B : hausser le ton';
  while (!m.rapide && t < tenir) { t += m.dt; tP -= m.dt; tM -= m.dt; ten = m.borne(ten + (t % 26 < 13 ? 0.016 : -0.02) * m.dt * (1 + t / 90), 0, 1); m.jauge('salle', { valeur: ten, texte: ten < 0.25 ? 'La salle s’ennuie : quelqu’un va avoir une idée' : ten > 0.78 ? 'La salle panique' : 'La salle est à toi', couleur: ten < 0.25 || ten > 0.78 ? 'var(--rouge)' : '' }); m.extra = `Fine : ${Math.max(0, Math.ceil(9 - (t / tenir) * 9))} min`; if (ten >= 1) h.rate('echec_panique'); if (ten < 0.25 || (t > 42 && t < 43 && !G[0].dit)) { hero += m.dt; if (!G[0].y_pense && hero > 0.5 && !G[0].entite?.mort) { G[0].y_pense = G[0].dit = true; h.un('a_heros', { urgent: true }); G[0].va?.(...xz(h.pt(B('securite'))), { allure: 'marche' }); } } if (G[0].y_pense && Math.hypot(G[0].x - h.pt(B('securite')).x, G[0].z - h.pt(B('securite')).z) < 1.2) { G[0].y_pense = false; m.jeu.interieurs?.alarme?.('banque', true); h.sirene = true; t = Math.max(t, tenir - 22); } yield; }
  clos = true; m.epreuveEssai = null; m.extra = ''; m.jauge('salle', null); fond.arrete();

  // en bas : bonjour, vous
  yield* h.ellipse('', { qui: 'fine', lieu: B('casier_1') }); yield* h.point('coffre'); h.dis(h.l('coffre')[0]); if (!(yield* m.epreuve('coffre', { niveau: 2, titre: 'Soixante-neuf', essais: 4 }))) h.rate('echec_temps'); m.jeu.interieurs?.anime?.('banque', 'casier_1', 'ouvre'); yield* h.dis(h.l('coffre')[1]);
  yield* h.ellipse('', { qui: 'zef', lieu: B('sas') }); const fine = h.acteur('fine', h.pres(B('sas'), 1.2, 1)); h.joue('a_sirenes', { si: (r) => r.qui === 'aime' || r.qui === guet }); m.jeu.son?.('alerte'); yield* h.scene('a_salut', { vers: cl[0] }); yield* h.sort(); m.jeu.interieurs?.alarme?.('banque', false);

  // la fuite : trois voitures derrière un corbillard
  yield* corbillard(m, h, fine, 'fuite_a'); h.huisClos(false); if (guet === 'karim') yield* m.attend(3); m.etoiles((K.voiture || 'paulo') === 'ben' || h.sirene ? 4 : 3); if ((K.voiture || 'paulo') === 'paulo') m.jeu.V.puissance = 1.25; m.defait.push(() => { m.jeu.V.puissance = 1; }); h.cause('fuite_a', { apres: 2, ecart: 0.6 }); const q = K.voiture || 'paulo'; void q; m.epreuveEssai = () => { if (m.tK2 === undefined) m.tK2 = m.t; if (m.t - m.tK2 > 4) m.jeu.loi?.calme?.(); }; yield* m.seme({ texte: 'Sème la police avec le corbillard' }); m.epreuveEssai = null; h.huisClos(); yield* h.trajet('ficelle', 'Rentre au théâtre, rue de l’Angile', { coupe: 30 }); void J;
}

/** « Entrée des artistes » : la cave, la rame, un directeur à qui l'on vend des obsèques, un cortège à trente à l'heure */
function* artistes(m, h, { guet }) {
  const J = m.P.J; void guet; yield* h.ellipse('Une cave de la rue Neuve', { qui: 'fine', lieu: 'cave:passage' }); yield* h.scene('b_cave'); yield* h.ellipse('', { fn: () => {} }); yield* h.point('mur');
  let prof = 0, bruit = 0, perce = false, phase = 0, rame = false, annonce = 0; const bascule = () => { perce = !perce; if (perce) h.moi().joue('parle3', { boucle: true, duree: 30 }); m.jeu.bus.emet('foreuse', { actif: perce }); }, inv = m.rapide ? null : m.jeu.invites.ajoute((Q) => (Q.pied ? { texte: perce ? 'Arrêter la foreuse' : 'Percer', d: 0.1, priorite: 3, action: bascule } : null)); if (inv) m.defait.push(inv); h.fil(function* () { yield* this.m.attend(2); yield* this.scene_b(); });
  m.epreuveEssai = () => { if (rame !== perce) bascule(); }; m.ligne = 'Ne perce que lorsque la rame passe (E)';
  while (!m.rapide && prof < 1) { phase += m.dt; const c = phase % 17; rame = c > 6 && c < 14.5; if (rame && annonce < 1) { annonce = 1; h.dis(h.l('b_rame')[0], { urgent: true }); m.jeu.bus.emet('rame', { actif: true }); m.jeu.cam?.secoue?.(0.25); } if (c > 12.4 && annonce === 1) { annonce = 2; h.dis(h.l('b_rame')[2], { urgent: true }); } if (!rame && c > 14.5 && annonce) { annonce = 0; m.jeu.bus.emet('rame', { actif: false }); } if (perce) { prof += m.dt / 30; if (rame) m.jeu.cam?.secoue?.(0.03); } bruit = m.borne(bruit + (perce && !rame ? 0.32 : -0.05) * m.dt, 0, 1); if (perce && !rame && bruit > 0.35) h.un('b_bruit', { repos: 7 }); if (bruit >= 1) h.rate('echec_bruit'); m.jauge('perce', { valeur: prof, texte: 'Le mur', rang: 1 }); m.jauge('bruit', { valeur: bruit, texte: rame ? 'La rame passe' : 'Silence', couleur: bruit > 0.5 ? 'var(--rouge)' : rame ? '#6fa8c9' : '', rang: 2 }); yield; }
  inv?.(); m.epreuveEssai = null; m.jauge('perce', null); m.jauge('bruit', null); perce = false; m.jeu.bus.emet('foreuse', { actif: false });
  yield* h.ellipse('', { lieu: B('mur_mitoyen') }); yield* h.point('coffre'); yield* h.agit(B('casier_1'), 'Le soixante-neuf', { ligne: 'Le coffre soixante-neuf' }); h.dis(h.l('coffre')[0]); if (!(yield* m.epreuve('coffre', { niveau: 2, titre: 'Soixante-neuf', essais: 4 }))) h.rate('echec_temps'); yield* h.dis(h.l('coffre')[1]);
  yield* h.ellipse('', { qui: 'zef', lieu: B('bureau_directeur') }); const dir = h.acteur('passant', h.pres(B('bureau_directeur'), 1.4), { nom: 'Le directeur', role: 'Le directeur', avatar: 'business-male-05' }), fine = h.acteur('fine', h.pres(B('bureau_directeur'), 2.2, 1.6)); yield* h.scene('b_sortie', { vers: dir }); yield* h.sort();

  // le cortège : trente à l'heure, le menton droit
  yield* corbillard(m, h, fine, 'fuite_b'); const L = m.accroche(120, -930); let vite = 0, lent = 0; const agents = [0, 1].map((i) => h.acteur(i ? 'agente' : 'agent', h.pres(L, 2.6 + i, 0.8 + i), {})), pv = m.vehicule({ route: false, modele: 'police', x: L.x + 3, z: L.z + 3, cap: L.cap + 1.2 }); void pv; h.cause('fuite_b', { apres: 2, ecart: 1.2 });
  const g = h.chaque((dt) => { if (!J.vehicule || m.jeu.sceneActive) return; const v = J.v * 3.6; vite = v > 38 ? vite + dt : Math.max(0, vite - dt); lent = v < 14 ? lent + dt : 0; if (vite > 0.8 && vite < 0.9 + dt) h.un('trop_vite', { repos: 5 }); if (lent > 5) { lent = 0; h.un('trop_lent', { repos: 8 }); } if (vite > 4.5 || m.choc > 6) h.rate('echec_barrage'); m.jauge('allure', { valeur: v / 60, texte: `${Math.round(v)} km/h`, couleur: v > 38 ? 'var(--rouge)' : '' }); });
  yield* m.va(L, { rayon: 14, texte: 'Avance vers le barrage. Trente à l’heure, pas plus' }); g(); m.jauge('allure', null); yield* h.scene('barrage', { vers: agents[0], plans: { 0: { cadre: 'face', sur: agents[0], avec: h.moi() }, 1: { camera: h.cabine(J.vehicule || L) } } }); for (const a of agents) a.joue?.('salue', { duree: 5 }); yield* h.trajet('ficelle', 'Emmène le cortège jusqu’au théâtre', { coupe: 25 });
}
/** Fine et Zef montent dans le corbillard, garé devant la banque */
function* corbillard(m, h, fine, nom) { const co = m.vehicules[0]; yield* m.vole(co, { texte: 'Au corbillard' }); fine.monte?.(co, 'passager', { vite: true }); yield* h.point(nom, () => { m.jeu.joueur.attache?.(co); fine.monte?.(co, 'passager', { vite: true }); }); }

export const h11 = [h11a, h11b, h11c, h11d];
