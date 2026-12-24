// Système ACTIVITÉS : tout ce qu'on fait entre deux missions (docs/equipes/activites.md). Table tolérante : une activité en panne n'empêche pas les autres.
//   jeu.activites (noyau.js) : epingle(…), joue({…}), records, get('petanque')…
import { Noyau } from './noyau.js';
import { Bruits } from './bruits.js';
const MODULES = {
  petanque: () => import('./petanque.js'),
  courses: () => import('./courses.js'),
  photo: () => import('./photo.js'),
  metiers: () => import('./metiers.js'),
  style: () => import('./style.js'),
  sport: () => import('./sport.js'),
  biens: () => import('./biens.js'),
  reperes: () => import('./reperes.js'),
  collections: () => import('./collections.js'),
  rue: () => import('./rue.js'),
  applis: () => import('./applis.js'),
  accroches: () => import('./accroches.js'),
};
/** écrites, pas encore vérifiées dans la vraie page : jamais chargées pendant une partie, seulement par `jeu.activites.branche('parachute')` */
const EN_ESSAI = {
  parachute: () => import('./parachute.js'),
  bar: () => import('./bar.js'),
  bourse: () => import('./bourse.js'),
  atelier: () => import('./atelier.js'),
};
export async function creer(jeu) {
  const A = (jeu.activites = new Noyau(jeu)), bruits = new Bruits(jeu); A.bruits = bruits;
  for (const [nom, f] of Object.entries(MODULES)) try { const s = await (await f()).creer(jeu, A, { bruits }); if (s) A.ajoute(nom, s); } catch (e) { console.error(`[activités] « ${nom} » ignorée :`, e.stack || e); }
  A.branche = async (nom) => { if (A.get(nom)) return true; const une = jeu.bus.une; jeu.bus.une = (e, f) => (e === 'pret' ? f({}) : une.call(jeu.bus, e, f)); try { const s = await (await EN_ESSAI[nom]()).creer(jeu, A, { bruits }); if (s) A.ajoute(nom, s); return !!s; } finally { jeu.bus.une = une; } };
  return {
    nom: 'activites', maj: (dt) => A.maj(dt), ambiance() {}, sauve: () => A.sauve(), charge: (o) => A.charge(o), dispose: () => A.dispose(),
    /** photographies et essais (lab/jeu.js : { essai: ['activites', 'petanque', …] }) */
    essai: async (nom, ...a) => (await import('./essai.js')).essai(jeu, A, nom, ...a),
  };
}
