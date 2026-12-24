// h03 « Cinq minutes » — Zef, une caisse qui bouge à livrer à l'heure, trois scooters blancs, et sa sœur cachée dans un piano, au haut-parleur.
import { aide } from '../recit.js';
import { objet } from '../accessoires.js';
import { GISELE } from './h01.js';

export default {
  id: 'h03', ossature: 'course contre la montre à deux conversations', titre: 'Cinq minutes', icone: 'C', de: 'durance', genre: 'histoire', une: true, apres: ['h02'], desc: 'Durance a une caisse, Zef a une dette, et le train de la marée part à vingt-trois heures douze.',
  *recit(m) {
    const h = aide(m, 'h03'), J = m.P.J; yield* h.devient('zef', { texte: '22 h 50', lieu: 'bellevue', heure: 22.83, ambiance: 'nuit' }); m.decor({ foule: 0.4, circulation: 0.7 }); const gi = h.voiture('bellevue@auto', GISELE), durance = h.acteur('durance', h.pres('bellevue', 3)); durance.monte?.(gi, 'passager', { vite: true });
    yield* m.vole(gi, { texte: 'Prends Gisèle' }); durance.monte?.(gi, 'passager', { vite: true }); const cab = h.cabine(gi); yield* h.scene('cabine', { camera: cab, plans: { 14: h.cabine(gi, { cote: -1, d: 4.6, h: 1.7, fov: 40 }) } }); yield* h.point('caisse', () => { m.jeu.joueur.attache?.(gi); durance.monte?.(gi, 'passager', { vite: true }); });

    // Perrache avant 23 h 12, trois scooters aux trousses, deux conversations à la fois
    let caisse = 1, bas = 9; const L = m.longueur(h.pt('perrache_quai@auto')), choc = h.chaque((dt) => { if (m.choc > 2.2) { caisse = m.borne(caisse - (m.choc - 1.4) * 0.035, 0, 1); } m.jauge('caisse', { valeur: caisse, texte: 'La caisse', couleur: caisse < 0.3 ? 'var(--rouge)' : '' }); if (caisse <= 0) h.rate('echec_caisse'); const e = m.jeu.W.surRue?.(J.x, J.z, 5)?.e; bas += dt; if (e && e.t >= 8 && J.v > 6 && bas > 9) { bas = 0; h.un('marche'); if (m.tChrono) m.tChrono += 5; } });
    m.chrono(L / 10.5 + 75, { texte: '23 h 12', echec: h.texte('echec_train') }); const sc = []; let vus = false;
    const poursuite = h.fil(function* () {
      yield* this.m.attend(16); for (let i = 0; i < 3; i++) { const p = this.m.accroche(J.x - Math.sin(J.cap) * (34 + i * 9), J.z - Math.cos(J.cap) * (34 + i * 9)), v = this.m.vehicule({ route: false, modele: 'scooter', couleur: '#f2f2ee', x: p.x, z: p.z, cap: J.cap }), a = this.acteur('collaborateur', p, { mortel: true, camp: 'bienveillance' }); a.monte?.(v, 'conducteur', { vite: true }); m.jeu.vehicules.dirige(v, { suit: J, distance: 5, vitesse: 21, style: 'furieux' }); sc.push({ v, a }); } vus = true; yield* this.joue('scooters');
    });
    const tombe = h.chaque(() => { for (let i = sc.length - 1; i >= 0; i--) { const { v, a } = sc[i], d = Math.hypot(v.x - J.x, v.z - J.z); if (v.etat === 'epave' || a.entite?.mort || v.vie < 45) { sc.splice(i, 1); m.jeu.vehicules.libere?.(v); h.un('scooter_tombe', { repos: 2 }); if (m.tChrono) m.tChrono += 6; } else if (d > 170) { const p = m.accroche(J.x - Math.sin(J.cap) * 45, J.z - Math.cos(J.cap) * 45); v.x = p.x; v.z = p.z; v.cap = J.cap; } } });
    const parle = h.fil(function* () { yield* this.m.attend(3); yield* this.tel('fine_un'); yield* this.joue('recent'); while (!vus) yield; yield* poursuite; yield* this.cause('triple_un', { apres: 1.5, ecart: 0.25 }); yield* this.m.attend(4); yield* this.cause('triple_deux', { apres: 0, ecart: 0.3 }); }); let dits = 0; const montre = h.chaque(() => { const t = m.tChrono; if (t === null) return; const k = t < 62 ? 3 : t < 125 ? 2 : t < 190 ? 1 : 0; if (k > dits) { dits = k; h.dis(h.l('chrono')[k === 3 ? 3 : k]); } });
    yield* h.trajet('perrache_quai', 'Perrache, avant 23 h 12. Les escaliers comptent comme des routes', { fil: parle, coupe: 130, passe: false, titre: '23 h 11', rayon: 13 }); m.chrono(null); montre(); tombe(); choc(); m.jauge('caisse', null); parle.arrete?.(); for (const { v, a } of sc.splice(0)) { a.descend?.(); m.jeu.vehicules.retire(v); a.retire?.(); }

    // des bébés anguilles
    const blouse = h.acteur('passant', h.pres('perrache_quai', 2.2, 0.4), { nom: 'Le mareyeur' }); yield* h.point('livraison', () => m.jeu.joueur.attache?.(gi)); durance.descend?.(); const D = h.pres([gi.x - Math.sin(gi.cap) * 3.4, gi.z - Math.cos(gi.cap) * 3.4, gi.cap + Math.PI], 1.2, 0.5); durance.place?.(D.x, D.z, D.cap); { const b = h.pres(D, 1.6, 0.9); blouse.place?.(b.x, b.z, Math.atan2(D.x - b.x, D.z - b.z)); } blouse.regarde?.(durance); const K = h.pres(D, 0.72, 0), boites = [objet(h, 'caisse', K), objet(h, 'caisse', K, { dy: 0.315 }), objet(h, 'caisse_civelles', K, { dy: 0.63 })], KY = m.jeu.W.h(K.x, K.z); void boites; yield* m.va({ x: D.x, z: D.z }, { pied: true, libre: true, rayon: 3, texte: 'Descends et regarde ce que tu transportes' }); yield* h.scene('livraison', { plans: { 0: { cadre: 'duo', sur: durance, avec: h.moi() }, 1: { camera: h.vue({ x: K.x + Math.sin(D.cap) * 0.42, y: KY + 1.42, z: K.z + Math.cos(D.cap) * 0.42 }, { x: K.x, y: KY + 0.8, z: K.z }, 40) }, 2: { cadre: 'face', sur: durance, avec: h.moi() }, 8: { cadre: 'face', sur: durance, avec: h.moi(), dist: 1.3 } } });
    durance.va?.(...xz(h.pt('perrache_quai')));

    // « j'arrive »
    yield* m.vole(gi, { texte: 'Remonte dans Gisèle' }); h.fil(function* () { yield* this.m.attend(1.5); yield* this.tel('fine_deux'); yield* this.cause('fine_trois', { apres: 4, ecart: 2.5 }); }); m.chrono(m.longueur(h.pt('atelier@auto')) / 8.5 + 60, { texte: 'Elle est dans un piano', echec: h.texte('echec_fine') }); yield* h.roule('atelier', 'Rue Saint-Georges. Tu avais dit cinq minutes'); m.chrono(null); h.bavarde?.arrete();
    yield* h.point('tabouret', () => m.jeu.joueur.attache?.(gi));
    // au bord du trottoir, côté passager, assise sur son tabouret ; elle monte au milieu de la conversation
    const F = h.pres(gi, 2.35, -Math.PI / 2), fine = h.acteur('fine', { ...F, cap: Math.atan2(gi.x - F.x, gi.z - F.z) }); fine.fixe = true; try { fine.posture = 'assis'; } catch { /* corps simple */ } const siege = objet(h, 'tabouret', F), monte = () => { siege?.retire(); fine.fixe = false; try { fine.posture = 'debout'; } catch { /* corps simple */ } fine.monte?.(gi, 'passager', { vite: true }); }, G = (o = {}) => h.cabine(gi, o), V = { cadre: 'face', sur: fine, avec: h.moi(), dist: 1.6 }, gs = Math.sin(gi.cap), gc = Math.cos(gi.cap), dv = (av, dr, H) => { const x = gi.x + gs * av - gc * dr, z = gi.z + gc * av + gs * dr; return { x, y: m.jeu.W.h(x, z) + H, z }; }, seuil = { camera: h.vue(dv(6.3, 0.9, 1.5), dv(0.7, 1.55, 1.02), 34, dv(5.7, 1.1, 1.42)) };
    yield* h.scene('tabouret', { plans: { 0: seuil, 1: V, 2: G(), 3: { ...V, dist: 1.25 }, 4: G(), 5: { ...G({ cote: -1 }), action: monte }, 6: G({ cote: -1 }), 7: G({ cote: -1 }), 8: G(), 9: G(), 10: G({ cote: -1, d: 2.4 }), 11: G({ cote: -1, d: 2.4 }), 12: G({ d: 2.6 }) } }); if (!fine.vehicule) monte();

    // première nuit, face à la Saône
    m.jeu.histoire?.jour?.(5); yield* h.ellipse('Une heure du matin', { heure: 1, ambiance: 'nuit', fn: async (r) => { if (r) return; await m.jeu.tp(-63.5, -499.5, -1.57); } }); yield* h.scene('nuit', { camera: h.cabine(gi, { cote: -1, d: 3.2, fov: 30 }), plans: { 9: { camera: { de: [-53.5, 2.3, -496.2], a: [-55, 1.9, -497.4], vers: [-70, 1.4, -500.6], fov: 40 } } } });
    m.jeu.personnages?.ouvre('fine'); h.save('dette', 8000); h.apres('apres_durance', 12); h.conseil('perso'); return h.fin(200);
  },
};
const xz = (p) => [p.x, p.z, p.cap, p.y];
