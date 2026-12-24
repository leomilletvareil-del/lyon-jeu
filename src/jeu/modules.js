import { mondeAPied } from './monde.js';
// Table des modules d'équipe. Un module absent ou en panne est remplacé par une version de secours : le jeu tourne quand même.
// (esbuild laisse passer un import() introuvable quand il porte un .catch)
const absent = (nom) => (e) => { console.warn(`[jeu] module « ${nom} » absent :`, e.message); return null; };
export const TABLE = {
  sol: { titre: 'Pavés, quais et trottoirs', poids: 14, charge: () => import('../sol/index.js').catch(absent('sol')), secours: async (c) => (await import('./secours/decor.js')).sol(c) },
  eau: { titre: 'La Saône et le Rhône', poids: 2, charge: () => import('../rendu/eau.js').catch(absent('eau')), fabrique: 'creerEau', monte: fleuves, si: (etat) => etat.sol !== 'équipe' },   // le sol de l'équipe rues pose lui-même l'eau
  facades: { titre: 'Façades des immeubles', poids: 24, charge: () => import('../facades/index.js').catch(absent('facades')), secours: async (c) => (await import('./secours/decor.js')).facades(c) },
  monuments: { titre: 'Monuments et ponts', poids: 12, charge: () => import('../monuments/index.js').catch(absent('monuments')) },
  boutiques: { titre: 'Boutiques et terrasses', poids: 8, charge: () => import('../boutiques/index.js').catch(absent('boutiques')) },
  vegetation: { titre: 'Platanes et jardins', poids: 7, charge: () => import('../vegetation/index.js').catch(absent('vegetation')), secours: async (c) => (await import('./secours/decor.js')).vegetation(c) },
  mobilier: { titre: 'Réverbères et feux', poids: 6, charge: () => import('../mobilier/index.js').catch(absent('mobilier')), secours: async (c) => (await import('./secours/decor.js')).mobilier(c) },
  vehicules: { titre: 'Voitures', poids: 10, charge: () => import('../vehicules/index.js').catch(absent('vehicules')), verifie: (m) => Object.values(m.modeles || {}).some((x) => x.jouable) || 'aucun modèle de voiture lisible', secours: async (c) => (await import('./secours/vehicules.js')).creer(c) },
  gens: { titre: 'Passants', poids: 9, charge: () => import('../gens/index.js').catch(absent('gens')), secours: async (c) => (await import('./secours/gens.js')).creer(c) },
};
/** la Saône à l'ouest, le Rhône à l'est, d'après les contours de la carte */
function fleuves(creerEau, ctx) {
  const W = ctx.monde, l = W.eau.map((r) => { const p = (a) => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; }, x = r[0].reduce((s, v, i) => (i % 2 ? s : s + v), 0) / (r[0].length / 2); return { contour: p(r[0]), trous: r.slice(1).map(p), rhone: x > 250 }; });
  const E = [false, true].map((rh) => { const q = l.filter((o) => o.rhone === rh); return q.length ? creerEau(ctx, q, { type: rh ? 'rhone' : 'saone', y: W.YEAU }) : null; }).filter(Boolean); return { maj() {}, ambiance() {}, dispose() { for (const e of E) e.dispose(); } };
}
const NEUTRE = { maj() {}, ambiance() {}, dispose() {}, neutre: true };
const delai = (p, ms, nom) => Promise.race([p, new Promise((_, ko) => setTimeout(() => ko(new Error(`${nom} : trop long (${ms / 1000} s)`)), ms))]);

/** charge tout ; avance(titre, fraction 0..1) ; choix = { nom: false } pour en écarter, 'secours' pour forcer la version simple */
export async function chargeModules(ctx, { avance = () => {}, choix = {}, limite = 90000 } = {}) {
  const noms = Object.keys(TABLE), total = noms.reduce((s, n) => s + TABLE[n].poids, 0), M = {}, etat = {}; let fait = 0; /** cette boîte est-elle entièrement derrière les murs de la rue, à cette image ? (FAÇADES-3D) */ ctx.cache = (...a) => !!M.facades?.cache?.(...a);
  const un = async (nom) => {
    const T = TABLE[nom], t = performance.now(); let m = null;
    if (T.si && !T.si(etat)) { M[nom] = NEUTRE; etat[nom] = 'dans le sol'; fait += T.poids; return; }
    if (choix[nom] === false) { M[nom] = NEUTRE; etat[nom] = 'écarté'; return; }
    if (choix[nom] !== 'secours') { const src = await T.charge(), f = src && (src[T.fabrique || 'creer']); if (f) try { m = await delai(Promise.resolve(T.monte ? T.monte(f, ctx) : f(nom === 'gens' ? Object.create(ctx, { monde: { value: mondeAPied(ctx.monde) } }) : ctx)), limite, nom); if (m && !m.maj) m.maj = () => {}; const v = T.verifie ? T.verifie(m) : true; if (v !== true) { m.dispose?.(); throw new Error(v); } etat[nom] = 'équipe'; } catch (e) { console.error(`[jeu] module « ${nom} » en panne, secours :`, e.stack || e.message); m = null; } else if (src) console.warn(`[jeu] module « ${nom} » sans fonction creer`); }
    if (!m && T.secours) try { m = await T.secours(ctx); etat[nom] = 'secours'; console.info(`[jeu] ${nom} : version de secours`); } catch (e) { console.error(`[jeu] secours « ${nom} » :`, e.stack || e.message); }
    M[nom] = m || NEUTRE; if (!m) etat[nom] = 'vide'; fait += T.poids; avance(T.titre, fait / total, nom); M[nom].duree = Math.round(performance.now() - t);
  };
  // trois chargements de front : le sol et les façades d'abord
  const file = noms.filter((n) => !TABLE[n].si), apres = noms.filter((n) => TABLE[n].si); await Promise.all([0, 1, 2].map(async () => { while (file.length) await un(file.shift()); })); for (const n of apres) await un(n);
  M.etat = etat; return M;
}
