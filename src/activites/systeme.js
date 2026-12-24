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
  bar: () => import('./bar.js'),
  parachute: () => import('./parachute.js'),
  applis: () => import('./applis.js'),
  accroches: () => import('./accroches.js'),
};
export async function creer(jeu) {
  const A = (jeu.activites = new Noyau(jeu)), bruits = new Bruits(jeu); A.bruits = bruits;
  for (const [nom, f] of Object.entries(MODULES)) try { const s = await (await f()).creer(jeu, A, { bruits }); if (s) A.ajoute(nom, s); } catch (e) { console.error(`[activités] « ${nom} » ignorée :`, e.stack || e); }
  return {
    nom: 'activites', maj: (dt) => A.maj(dt), ambiance() {}, sauve: () => A.sauve(), charge: (o) => A.charge(o), dispose: () => A.dispose(),
    /** photographies et essais (lab/jeu.js : { essai: ['activites', 'petanque', …] }) */
    essai: async (nom, ...a) => (await import('./essai.js')).essai(jeu, A, nom, ...a),
  };
}
