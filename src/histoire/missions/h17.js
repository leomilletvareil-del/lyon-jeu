// h17 « Pianissimo » — l'Opéra, par la petite porte. On marche quand l'orchestre joue fort ; quand il se tait, on ne respire plus. Vingt-deux mètres plus haut, c'est pire.
import { aide } from '../recit.js';
import { GISELE } from './h01.js';
import { Orchestre } from '../orchestre.js';

export default {
  id: 'h17', ossature: 'discrétion en musique, vertige', titre: 'Pianissimo', icone: 'C', de: 'aime', genre: 'histoire', une: true, apres: ['h16'], depart: 'opera', desc: 'L’adjoint Clappier signe ce soir, loge cinq, un papier qui parle de caves. Aimé connaît la maison. Fine connaît les portes. Personne n’aime la hauteur.',
  *recit(m) {
    const h = aide(m, 'h17'), J = m.P.J, O = (p) => 'opera:' + p, essai = !!(m.P.muet || m.jeu.faux), moi = h.moi(); yield* h.devient('fine', { texte: 'Mercredi 25 novembre, 20 h', lieu: 'opera', heure: 20.1, ambiance: 'nuit' }); h.huisClos(); h.range();
    yield* h.scene('entree', { plans: { 0: { cadre: 'large', sur: moi, dist: 4.5 }, 1: { cadre: 'face', sur: moi, dist: 1.4 }, 3: { cadre: 'profil', sur: moi, dist: 1.5 } } }); yield* h.entre('opera', 'Pousse la petite porte'); const but = h.joue('but');

    // le plateau, vu de dos : le chœur, celle qui attend, le pompier. Repère de la salle : x vers la droite, y vers le fond, z en l'air
    const S = h.pt(O('saluts')), n = [Math.sin(S.cap), Math.cos(S.cap)], r = [n[1], -n[0]], P = (X, Y, c = 0, Z = 0) => { const s = Math.sin((c * Math.PI) / 180), k = Math.cos((c * Math.PI) / 180); return { x: S.x + (X - 12) * r[0] - (Y - 15.3) * n[0], z: S.z + (X - 12) * r[1] - (Y - 15.3) * n[1], y: (S.y ?? 0) + Z, cap: Math.atan2(s * r[0] - k * n[0], s * r[1] - k * n[1]), dedans: S.dedans }; };
    const diva = h.acteur('passante', P(12, 17.4, 180), { nom: 'La soprano', role: 'La soprano', avatar: 'business-female-04', habits: { manteau: 1, longueur: 1, couleurs: { haut: 0x7a1626, bas: 0x7a1626, manteau: 0x7a1626 } } }), choeur = [0, 1, 2, 3, 4, 5, 6].map((i) => h.acteur(i % 2 ? 'passant' : 'passante', P(7.5 + i * 1.5, 21 + Math.abs(i - 3) * -0.35, 180), { avatar: i % 2 ? 'homme' : 'femme', habits: { manteau: 1, longueur: 0.85, couleurs: { manteau: 0x2a2f3c, haut: 0x2a2f3c } } })), pompier = h.acteur('passant', P(4.7, 23.2, 90), { nom: 'Le pompier de service', role: 'Le pompier de service', avatar: 'pompier' });
    diva.libre = true; for (const a of choeur) a.libre = true; const chante = (fort) => { for (const a of choeur) a.joue?.(fort ? 'proteste' : 'ecoute', { boucle: true }); diva.joue?.(fort ? 'parle3' : 'attente', { boucle: true }); };

    // la règle du jeu : l'orchestre commande
    let libre = false, bruit = 0, change = 0, vertige = 0, haut = false; const M = new Orchestre({ muet: essai || !!m.jeu.son?.histoire, hasard: () => m.hasard(), fort: [8.5, 12], doux: [4.2, 6], annonce: (fort) => { if (!libre && !m.jeu.sceneActive) h.un(fort ? 'cors' : 'flute', { urgent: true }); }, change: (fort) => { change = M.t; chante(fort); m.jeu.bus.emet('orchestre', { fort, reste: M.reste }); if (!haut) { pompier.tourne?.(fort ? P(4.7, 23.2, 120).cap : P(4.7, 23.2, -100).cap); if (fort && !libre && h.d(pompier) < 9) h.un('pleure', { repos: 6 }); } } });
    m.defait.push(() => { M.fin(); m.jeu.R?.filtre?.('ivre', 0); }); chante(true); const regle = h.chaque((dt) => {
      const scene = m.jeu.sceneActive; M.maj(dt, scene ? 0.35 : h.D.occupe ? 0.6 : 1); if (libre || scene) { m.jauge('orchestre', null); m.jauge('vertige', null); return; } const acc = m.jeu.marcheur?.r?.acc > 0.5, v = J.v || 0;
      if (!essai && !M.fort && M.t - change > 0.8 && v > (acc ? 0.9 : 0.35)) { bruit += dt * (acc ? 0.45 : 1) * Math.min(1.8, 0.45 + v * 0.42); if (bruit > 0.4) h.un('bruit', { repos: 6, urgent: true }); } else bruit = Math.max(0, bruit - dt * 0.2); if (bruit >= 1) h.rate('echec_silence');
      m.jauge('orchestre', { valeur: M.fort ? m.borne(M.reste / 10, 0, 1) : m.borne(1 - bruit, 0, 1), texte: M.fort ? (M.reste < 2.6 ? 'Arrête-toi' : 'L’orchestre joue fort : avance') : 'Pianissimo : plus un geste', couleur: M.fort && M.reste >= 2.6 ? '#d9b45a' : 'var(--rouge)' });
      if (haut) { vertige = m.borne(vertige + (v > 0.3 ? 0.052 * v : -0.17) * dt * (essai ? 0 : 1), 0, 1); m.jauge('vertige', { valeur: vertige, texte: vertige > 0.6 ? 'Arrête-toi, respire' : 'Vertige', couleur: vertige > 0.6 ? 'var(--rouge)' : '' }); m.jeu.R?.filtre?.('ivre', vertige * 0.55, 0.3); if (vertige > 0.35) h.un('vide', { repos: 7 }); if (vertige >= 1) h.rate('echec_vide'); }
    });
    libre = true; yield* h.marche(O('coulisses_1'), 'Avance jusqu’au bord du plateau', { rayon: 2 }); yield* h.finit(but, 3); yield* h.scene('regle', { plans: { 0: { camera: h.vue(P(-0.6, 14.4, 0, 2.3), P(9, 18.4, 0, 1.1), 52) }, 1: { cadre: 'face', sur: moi, dist: 1.4 } } }); yield* h.point('coulisses'); libre = false; M.fort = true; M.reste = 9; M.dit = false; change = M.t;

    // le pompier, un mouchoir à la main ; le monte-charge est derrière lui
    const D = h.discret({ gardes: [pompier], vue: 5.5, angle: 0.8, ouie: 1.6, assomme: false, texte: 'Le pompier', vu: () => h.rate('echec_pompier') }); h.fil(function* () { yield* this.m.attend(3); yield* this.joue('pompier'); });
    yield* h.agit(O('monte_charge'), 'Monter avec les décors', { ligne: 'Le monte-charge, dans le dos du pompier', r: 1.8, si: () => essai || M.fort }); D.arrete(); libre = true; yield* h.scene('charge', { plans: { 0: { cadre: 'epaule', sur: moi }, 1: { cadre: 'face', sur: moi, dist: 1.3 } } });

    // la passerelle des cintres
    yield* h.ellipse('', { lieu: O('passerelle_1') }); yield* h.scene('corde', { plans: { 0: { camera: h.vue(P(-0.3, 20.35, 0, 25.3), P(9.7, 20.35, 0, 11), 62) }, 1: { cadre: 'face', sur: moi, dist: 1.3 }, 3: { camera: h.vue(P(6.5, 20.35, 0, 23.9), P(1.6, 20.35, 0, 23.2), 40) } } }); yield* h.point('passerelle'); h.save('hauteur', true); libre = false; haut = true; M.fort = true; M.reste = 8; M.dit = false; change = M.t;
    yield* h.marche(O('passerelle_2'), 'Traverse la passerelle. Quand ça joue fort', { rayon: 1.7 }); yield* h.scene('soprano', { plans: { 0: { cadre: 'face', sur: diva, dist: 1.9, h: 1.1 }, 1: { cadre: 'face', sur: moi, dist: 1.3 }, 2: { camera: h.vue(P(12.4, 18.6, 0, 24.9), P(12, 18.1, 0, 0), 40) } } }); yield* h.point('milieu');
    yield* h.marche(O('passerelle_3'), 'Encore dix mètres. Ne regarde pas en bas', { rayon: 1.7 }); haut = false; libre = true; m.jeu.R?.filtre?.('ivre', 0, 0.6); m.jauge('vertige', null);

    // loge cinq : deux manteaux, un dossier, une cloison
    const cl = h.acteur('clappier', P(21.95, 9.75, -90, 5.1)), va = h.acteur('valfleury', P(21.95, 11.05, -90, 5.1)); yield* h.ellipse('Loge cinq', { lieu: O('vestiaire') }); yield* h.point('loge'); yield* h.agit(O('vestiaire'), 'Fouiller les manteaux', { ligne: 'Le vestiaire de la loge cinq', r: 1.7, maintien: 1.6 }); yield* h.joue('vestiaire'); yield* h.agit(O('vestiaire'), 'Prendre le dossier', { ligne: 'Une chemise de carton, un ruban', r: 1.7, maintien: 1.4, geste: 'texto' }); yield* h.joue('dossier'); h.save('concession', true);
    yield* h.agit(O('cloison'), 'Coller l’oreille', { ligne: 'On parle, de l’autre côté de la cloison', r: 1.7 }); m.jeu.bus.emet('oreille', { actif: true }); const dos = h.vue(P(24.75, 9.75, 0, 6.8), P(16.8, 13.7, 0, 5), 50); yield* h.scene('cloison', { plans: { 0: { camera: dos }, 2: { cadre: 'face', sur: moi, dist: 1.25 }, 4: { camera: dos }, 5: { cadre: 'profil', sur: va, dist: 1.7 }, 6: { cadre: 'face', sur: moi, dist: 1.15 }, 9: { cadre: 'face', sur: va, avec: cl, dist: 1.4 } } }); m.jeu.bus.emet('oreille', { actif: false }); yield* h.scene('triangle', { camera: { cadre: 'face', sur: moi, dist: 1.1 } });
    cl.place?.(...xz(P(9, 0, 0, -0.9))); va.place?.(...xz(P(11, -1.2, 0, -0.9))); yield* h.agit(O('loge_5'), 'Glisser le micro sous l’accoudoir', { ligne: 'Ils sont sortis serrer des mains. La loge est vide', r: 1.8, maintien: 1.8 }); h.save('micro', true); yield* h.joue('micro'); yield* h.point('saluts');

    // une seule sortie : douze mètres de large
    yield* h.scene('sortie', { camera: { cadre: 'face', sur: moi, dist: 1.4 } }); const salle = h.rapide ? [] : Array.from({ length: 14 }, (_, i) => h.acteur(i % 2 ? 'passant' : 'passante', P(5.5 + (i % 7) * 2.1, i < 7 ? 9.5 : 5.5, 0, -0.9), { avatar: i % 2 ? 'homme' : 'femme' })); const bravo = () => { for (const a of [...salle, cl, va]) a.joue?.('applaudit', { boucle: true }); };
    yield* h.ellipse('Les saluts', { lieu: O('saluts'), cap: S.cap, fn: (vite) => { cl.place?.(...xz(P(21.6, 9.75, -90, 5.1))); va.place?.(...xz(P(21.6, 11, -90, 5.1))); diva.place?.(...xz(P(13.1, 15.4, 180))); choeur.forEach((a, i) => a.place?.(...xz(P(7 + i * 1.7, 17.6, 180)))); if (!vite) bravo(); } }); yield* h.scene('saluts', { fixe: true, plans: { 0: { camera: h.vue(P(13.4, 8.6, 0, 1.2), P(12.4, 15.4, 0, 1.25), 40) }, 1: { cadre: 'face', sur: moi, avec: diva, dist: 1.4 }, 2: { cadre: 'face', sur: diva, avec: moi, dist: 1.4 }, 3: { camera: h.vue(P(17.4, 11.4, 0, 6.9), P(21.8, 10.2, 0, 6.45), 34) }, 4: { camera: h.vue(P(19.6, 12.2, 0, 6.7), P(21.7, 11, 0, 6.6), 26) }, 5: { cadre: 'face', sur: moi, dist: 1.15 } } }); M.fin(); regle();

    // Gisèle, un bouquet, une liste
    yield* h.sort(); const A = h.pt('opera@auto'), gi = h.voiture([A.x, A.z, A.cap], GISELE), fine = h.acteur('fine', h.pres([A.x, A.z, A.cap], 2)); yield* h.ellipse('Rue Joseph-Serlin, 22 h 50', { qui: 'zef', heure: 22.85, lieu: [A.x + 1.6, A.z + 1.2, A.cap], fn: (vite) => { if (vite) return; m.jeu.joueur.attache(gi); m.jeu.joueur.installe(); fine.monte?.(gi, 'passager', { vite: true }); m.jeu.cam.saut = true; } });
    yield* h.point('retour', () => { m.jeu.joueur.attache?.(gi); fine.monte?.(gi, 'passager', { vite: true }); }); yield* h.scene('fleurs', { camera: h.cabine(gi, { cote: -1 }) }); yield* h.trajet('atelier', 'Ramène-la rue Saint-Georges', { cause: 'mal_entendu', apres: 3, ecart: 1.3, coupe: 70, titre: 'Rue Saint-Georges', heure: 23.2 }); yield* h.scene('arrivee', { camera: h.cabine(gi, { cote: -1, d: 3 }) }); fine.descend?.();
    h.apres('apres_valfleury', 60); h.apres('apres_aime', 170); return h.fin(0);
  },
};
const xz = (p) => [p.x, p.z, p.cap, p.y];
