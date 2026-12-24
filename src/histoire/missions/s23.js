// s23 « Course de nuit » — La voix des arrêts, remplacée par une machine, veut rouler toute une nuit. On va où l'on veut ; quand on passe sur un arrêt, elle le dit.
import { aide } from '../recit.js';
/** les vrais arrêts de métro du centre : [bloc, x, z] */
const ARRETS = [['ampere', -209, 525], ['bellecour', 77, 23], ['cordeliers', 277, -632], ['hotel', 284, -1092], ['paquet', 293, -1471], ['rousse', -60, -1861], ['vieux', -436, -248], ['perrache', -361, 873], ['guillotiere', 825, 243], ['foch', 936, -1241], ['guichard', 1206, -203], ['saxe', 1175, 420]];
const CHEMIN = ['chemin_un', 'chemin_deux', 'chemin_trois', 'chemin_quatre'], ASSEZ = 6;

export default {
  id: 's23', libres: ['rousse','perrache','guillotiere','foch','guichard','saxe','ampere','bellecour','cordeliers','hotel','paquet','vieux','terminus_apres','jo','chemin_quatre'], ossature: 'conduite libre, on écoute', titre: 'Course de nuit', icone: 'T', de: 'karim', genre: 'annexe', une: true, apres: ['h13'], personnage: 'zef', depart: 'ampere', desc: 'Une cliente de Karim veut rouler. Elle n’a pas d’adresse. Elle a jusqu’au matin.',
  *recit(m) {
    const h = aide(m, 's23'), J = m.P.J, j = m.jeu, essai = !!(m.P.muet || j.faux); if (h.d('ampere') > 70 || !(j.heure > 22.5 || j.heure < 2)) yield* h.ellipse('Vingt-trois heures quarante', { lieu: 'ampere', heure: 23.66, ambiance: 'nuit' }); m.decor({ foule: 0.12, circulation: 0.2 }); h.huisClos(); h.range(); m.musique(null);
    const dame = h.acteur('vialle', h.pres('ampere', 5.5, 0.4)); dame.regarde?.(J); yield* h.tel('karim'); yield* h.marche(dame, 'Place Ampère, un manteau vert', { rayon: 2.8 }); yield* h.scene('monte', { plans: { 0: { cadre: 'large', sur: dame, avec: h.moi(), dist: 5 }, 1: { cadre: 'face', sur: h.moi(), avec: dame }, 2: { cadre: 'face', sur: dame, avec: h.moi(), dist: 1.3 }, 3: { cadre: 'duo', sur: h.moi(), avec: dame }, 4: { cadre: 'face', sur: dame, avec: h.moi(), dist: 1.15 } } });
    let v = j.vehicules.joueur; if (!v || Math.hypot(v.x - J.x, v.z - J.z) > 60 || v.etat === 'epave' || /moto|scooter|velo|trottinette/.test(v.modele || '')) v = h.voiture('ampere@auto', { modele: ['berline', 'compacte', 'citadine'], couleur: '#1f2a33' }); if (J.pied) yield* m.vole(v, { texte: 'Au volant' }); dame.monte?.(v, 'passager', { vite: true }); yield* h.point('nuit', () => { j.joueur.attache?.(v); dame.monte?.(v, 'passager', { vite: true }); }); h.conseil('chemin', 6);

    // six arrêts, dans l'ordre qu'on veut ; la nuit passe avec eux
    const vus = new Set(); let calme = 0, k = 0, vers = null; while (!m.rapide && vus.size < ASSEZ) {
      if (v.etat === 'epave') h.rate('echec_voiture'); const L = ARRETS.filter(([b, x, z]) => !vus.has(b) && j.W.dedans(x, z, 4)); if (!L.length) break; const loin = (q) => Math.hypot(q[1] - J.x, q[2] - J.z), pres = L.reduce((a, c) => (loin(c) < loin(a) ? c : a)); if (!vers || vus.has(vers.q[0]) || loin(pres) < loin(vers.q) * 0.55 || !vers.sur !== (J.vehicule !== v)) { const a = m.accroche(pres[1], pres[2]); vers = { q: pres, sur: J.vehicule === v }; m.P.but(null); if (vers.sur) m.P.but({ x: a.x, z: a.z }, { libre: true, arret: false }); else m.P.but(v, { libre: true, pied: true }); } const [b] = loin(pres) < 62 ? pres : vers.q, d = Math.min(loin(pres), loin(vers.q));
      if (d > 62 || J.vehicule !== v) { m.ligne = J.vehicule === v ? 'Roule. Elle te dira les arrêts' : 'Elle t’attend dans la voiture'; m.extra = vus.size ? `${vus.size} arrêt${vus.size > 1 ? 's' : ''}` : ''; if ((calme += m.dt) > (essai ? 3 : 11) && J.vehicule === v && k < CHEMIN.length && vus.size > k + 1) { calme = 0; const c = CHEMIN[k++]; if (c !== 'chemin_quatre' || !j.partie.save.done?.h34) yield* h.joue(c); } else if (calme > 45) { calme = 0; h.un('reste'); } yield; continue; }
      vus.add(b); calme = 0; vers = null; m.P.but(null); m.extra = ''; const f = h.joue(b); while (!f.fini) yield; if (vus.size === 1) { yield* m.attend(0.5); const g = h.joue('premiere'); while (!g.fini) yield; } j.regleHeure?.((23.7 + vus.size * 1.05) % 24, essai ? 0 : 14);
    }
    m.extra = ''; yield* h.joue('assez'); yield* m.va({ x: J.x, z: J.z }, { rayon: 1e5, arret: true, texte: 'Arrête-toi où tu veux' });

    // elle paie
    yield* h.point('terminus', () => { j.joueur.attache?.(v); dame.monte?.(v, 'passager', { vite: true }); }); m.decor({ heure: 6.1 }); const E = { cadre: 'face', sur: dame, avec: h.moi(), dist: 1.05 }, Z = { cadre: 'face', sur: h.moi(), avec: dame, dist: 1.1 }, D = h.cabine(v), su = !!j.partie.save.done?.h26;
    yield* h.scene('terminus', { fixe: true, plans: { 0: D, 1: Z, 2: E, 3: E, 4: Z, 5: E, 6: Z, 7: { ...E, dist: 0.95 } } }); yield* h.scene(su ? 'terminus_apres' : 'terminus_avant', { fixe: true, plans: { 0: Z, 1: E, 2: Z } });
    yield* h.scene({ l: [h.l('descend')[0]] }, { fixe: true, plans: { 0: { ...E, dist: 1 } } }); dame.descend?.(); if (!m.rapide) { yield* m.attend(essai ? 0.2 : 1.6); const p = h.pres(v, 16, Math.PI + 0.5); dame.va?.(p.x, p.z, { allure: 'marche' }); dame.regarde?.(null); } yield* h.scene({ l: [h.l('descend')[1]] }, { fixe: true, plans: { 0: Z } });
    h.save('tickets', 1); if (su) h.apres('jo', 120); return h.fin(0);
  },
};
