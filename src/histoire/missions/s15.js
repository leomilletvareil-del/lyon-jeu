// s15 « En direct » — Onze mille personnes votent, Zef conduit. Chaque vote laisse quelques secondes ; le public grossit quand on obéit, fond quand on hésite.
import { aide } from '../recit.js';
/** votes : [secondes, ce que ça demande au joueur] ; la réussite se lit sur la voiture, voir juge() */
const VOTES = { gauche: [17, 'Tourne à gauche'], droite: [17, 'Tourne à droite'], vite: [13, 'Dépasse 70 km/h'], chante: [8, 'Klaxonne trois fois (H)'], recule: [12, 'Recule de quinze mètres'], freine: [6, 'Arrête-toi complètement'], demitour: [15, 'Fais demi-tour'] }, MAX = 34000;
const angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export default {
  id: 's15', libres: ['arret_petit','arret'], ossature: 'ordres en temps réel, au volant', titre: 'En direct', icone: 'C', de: 'ben', genre: 'annexe', une: true, apres: ['s13'], personnage: 'zef', depart: 'colbert', desc: 'Onze mille personnes votent : gauche, droite, plus vite, chante. Ben lit les résultats. Zef a le volant, pas le choix.',
  *recit(m) {
    const h = aide(m, 's15'), J = m.P.J, j = m.jeu, essai = !!(m.P.muet || j.faux); if (h.d('colbert') > 60) yield* h.ellipse('Place Colbert', { lieu: 'colbert' }); const ben = h.acteur('ben', h.pres('colbert', 1.6, 0.3)); h.range(); yield* h.scene('rendezvous', { plans: { 0: { cadre: 'face', sur: ben, avec: h.moi(), dist: 1.3 }, 1: { cadre: 'duo', sur: ben, avec: h.moi() }, 3: { cadre: 'face', sur: h.moi(), avec: ben }, 5: { cadre: 'face', sur: h.moi(), avec: ben, dist: 1.15 }, 8: { cadre: 'face', sur: ben, avec: h.moi(), dist: 1.1 } } });
    let v = j.vehicules.joueur; if (!v || Math.hypot(v.x - J.x, v.z - J.z) > 60 || v.etat === 'epave' || (v.places || 4) < 2) v = h.voiture('colbert@auto', { modele: ['compacte', 'citadine', 'berline'], couleur: '#2f7fb8' }); if (J.pied) yield* m.vole(v, { texte: 'Au volant' }); ben.monte?.(v, 'passager', { vite: true }); yield* h.point('direct', () => { j.joueur.attache?.(v); ben.monte?.(v, 'passager', { vite: true }); }); yield* h.joue('depart');

    let gens = 11000, vise = gens, sirene = false; const bruits = [], ecoute = j.bus.on('bruit', (e) => { if (e.genre === 'klaxon') bruits.push(j.temps); }); m.defait.push(() => ecoute?.()); const compteur = h.chaque((dt) => { gens += (vise - gens) * Math.min(1, dt * 1.6); m.jauge('audience', { valeur: Math.min(1, gens / MAX), texte: `${Math.round(gens).toLocaleString('fr-FR')} en direct`, couleur: vise < 5000 ? 'var(--rouge)' : '#4aa3d8' }); if (v.etat === 'epave' && !m.rapide) h.rate('echec_voiture'); if (j.police?.etoiles > 0 && !sirene) { sirene = true; vise += 2600; h.un('police', { urgent: true }); } });
    /** douze votes : jamais deux fois le même de suite, les virages reviennent souvent, une pause au milieu */
    const suite = m.memo(() => { const L = [], C = Object.keys(VOTES), P = ['gauche', 'droite', 'gauche', 'droite', ...C]; while (L.length < 12) { const c = P[Math.floor(Math.random() * P.length)]; if (c !== L[L.length - 1] && !(c === 'recule' && L.length < 2) && L.filter((q) => q === c).length < 3) L.push(c); } return L; });
    for (let i = 0; i < suite.length && !m.rapide; i++) {
      if (i === 6) { m.ligne = 'Roule. Ils font une pause'; const e = h.cause('entracte', { apres: 1, ecart: 0.6 }); let t = 0; while (!e.fini && t < 40) { t += m.dt; yield; } } if (i === 11) yield* h.joue('finale');
      while (J.vehicule !== v) { m.ligne = 'Remonte, ils regardent !'; m.P.but(v, { libre: true, pied: true }); yield; } m.P.but(null); const c = suite[i], [T, quoi] = VOTES[c]; h.un(c, { urgent: true }); const s = { cap: J.cap, tourne: 0, recul: 0, n0: bruits.length, arret: 0, vite: 0 }; let t = 0, ok = false; m.ligne = quoi;
      while (t < T && !ok) {
        const dt = m.dt; t += dt; m.extra = `${Math.ceil(T - t)} s`; const V = J.v || 0, vf = j.V?.vf ?? V; s.tourne += angle(J.cap - s.cap); s.cap = J.cap; if (vf < -0.4) s.recul -= vf * dt; s.arret = V < 0.4 ? s.arret + dt : 0; s.vite = V > 19.4 ? s.vite + dt : 0;
        ok = c === 'gauche' ? s.tourne > 0.95 : c === 'droite' ? s.tourne < -0.95 : c === 'vite' ? s.vite > 0.3 : c === 'chante' ? bruits.length - s.n0 >= 3 : c === 'recule' ? s.recul > 15 : c === 'freine' ? s.arret > 0.9 : Math.abs(s.tourne) > 2.55; if (essai && t > 1.2) ok = i % 4 !== 3; if (essai && t > 2) break; yield;
      }
      m.extra = ''; if (ok) { vise = Math.min(MAX, vise + 1700 + 2200 * (1 - t / T)); j.son?.('photo'); if (i % 2 || t < T * 0.4) h.un('bravo', { repos: 7 }); } else { vise -= 3400; h.un('rate', { urgent: true }); if (vise <= 0) h.rate('echec_audience'); } let r = 0; m.ligne = 'Ils votent…'; while (r < (essai ? 0.3 : 3.4)) { r += m.dt; yield; }
    }
    compteur(); const net = m.memo(() => Math.round(vise)); m.jauge('audience', null); yield* m.va({ x: J.x, z: J.z }, { rayon: 1e5, arret: true, texte: 'C’est fini. Arrête-toi' }); yield* h.point('fin', () => j.joueur.attache?.(v)); if (!m.rapide) { ben.descend?.(); yield* m.attend(essai ? 0.1 : 1.2); }
    const B = { cadre: 'face', sur: ben, avec: h.moi(), dist: 1.25 }, Z = { cadre: 'face', sur: h.moi(), avec: ben, dist: 1.25 }, grand = net > 17000; yield* h.scene(grand ? 'arret' : 'arret_petit', { plans: grand ? { 0: B, 1: Z, 2: B, 3: Z, 4: { ...B, dist: 1.1 }, 5: Z, 6: B } : { 0: B, 1: Z, 2: B } }); return h.fin(Math.round((600 + Math.max(0, net) * 0.06) / 10) * 10);
  },
};
