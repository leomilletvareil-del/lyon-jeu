// Façon de tenir chaque arme. Les données viennent de l'équipe ARMES (src/armes/prises.js) quand elle les fournit ; sinon, ces valeurs par genre.
// Repère de l'arme : z = canon, y = haut, x = gauche, origine = creux de la paume droite ; mètres.
//   haute : arme en joue ({ p } : paume par rapport au milieu des épaules, ou { epaule } : point de la crosse posé contre l'épaule)
//   basse : arme au repos, dans le repère du buste ; poids 0 = le bras droit suit simplement la marche ; deux : la main gauche reste dessus
const H = Math.SQRT1_2;
const GENRES = {
  poing: { haute: { p: [-0.045, 0.115, 0.50] }, basse: { p: [-0.20, -0.42, 0.12], z: [0, -0.7, 0.7], y: [0, 0.7, 0.7], poids: 0 }, gauche: null, recul: { arriere: 1.0, monte: 2.4 }, rechargeT: 1.5 },
  poing2: { haute: { p: [-0.045, 0.115, 0.485] }, basse: { p: [-0.20, -0.42, 0.12], z: [0, -0.7, 0.7], y: [0, 0.7, 0.7], poids: 0 }, gauche: [0.030, -0.030, 0.020], mainG: { x: [-0.62, 0.05, 0.78], z: [-0.55, -0.70, -0.40] }, recul: { arriere: 1.0, monte: 2.2 }, rechargeT: 1.5 },
  epaule: { haute: { epaule: [0, 0.015, -0.27] }, basse: { p: [-0.10, -0.24, 0.20], z: [0.66, -0.42, 0.62], y: [0.25, 0.88, 0.34], poids: 1, deux: true }, gauche: [0.012, 0.020, 0.36], mainG: { x: [-0.42, 0.42, 0.80], z: [-0.70, -0.70, 0.0] }, recul: { arriere: 1.5, monte: 0.9 }, rechargeT: 2.2 },
  hanche: { haute: { p: [-0.21, -0.36, 0.20] }, basse: { p: [-0.16, -0.32, 0.18], z: [0.42, -0.35, 0.84], y: [0.15, 0.92, 0.3], poids: 1, deux: true }, gauche: [0.015, 0.06, 0.38], mainG: { x: [-0.42, 0.42, 0.80], z: [-0.70, -0.70, 0.0] }, recul: { arriere: 1.3, monte: 0.7 }, rechargeT: 3.4 },
  roquette: { haute: { epaule: [0, 0.10, 0.02] }, basse: { p: [-0.14, -0.16, 0.20], z: [0.25, 0.55, 0.80], y: [0, 0.85, -0.5], poids: 1, deux: true }, gauche: [0.02, 0.0, 0.26], mainG: { x: [-0.42, 0.42, 0.80], z: [-0.70, -0.70, 0.0] }, recul: { arriere: 2.2, monte: 0.6 }, rechargeT: 3.0 },
  lame: { haute: { p: [-0.12, -0.10, 0.36] }, basse: { p: [-0.20, -0.42, 0.12], z: [0, -0.4, 0.9], y: [0, 0.9, 0.4], poids: 0 }, gauche: null, recul: {}, rechargeT: 0 },
  batte: { haute: { p: [-0.10, 0.02, 0.26] }, basse: { p: [-0.20, -0.42, 0.12], z: [0, -0.5, 0.86], y: [0, 0.86, 0.5], poids: 0 }, gauche: null, recul: {}, rechargeT: 0 },
  lancer: { haute: { p: [-0.24, 0.10, -0.04] }, basse: { p: [-0.20, -0.42, 0.12], z: [0, -0.4, 0.9], y: [0, 0.9, 0.4], poids: 0 }, gauche: null, recul: {}, rechargeT: 0 },
};
for (const g of Object.values(GENRES)) { g.coudeD = [-0.62, -0.78, -0.12]; g.coudeG = [0.40, -0.90, 0.0]; }
GENRES.poing2.coudeD = [-0.55, -0.83, 0]; GENRES.poing2.coudeG = [0.55, -0.83, 0]; void H;
const NOMS = [[/pompe|fusil|carabine|assaut|precision|mitraillette|pm\b|smg/i, 'epaule'], [/mitrailleuse|lance.?gren/i, 'hanche'], [/roquette/i, 'roquette'], [/couteau|lame|tesson|cle\b|matraque/i, 'lame'], [/batte|club|hache|pied.?de.?biche|queue/i, 'batte'], [/grenade|cocktail|molotov|fumig|bombe|pave/i, 'lancer']];
let ARMES = null; const cache = new Map();
/** à appeler une fois au démarrage : lit src/armes/prises.js s'il existe */
export async function chargePrises() { const m = await import('../armes/prises.js').catch(() => null); ARMES = m?.PRISES || m?.prises || m?.default || null; cache.clear(); return !!ARMES; }
export function priseDe(nom) {
  if (cache.has(nom)) return cache.get(nom); const a = ARMES?.[nom], g = a?.tenue && GENRES[a.tenue] ? a.tenue : NOMS.find((n) => n[0].test(nom))?.[1] || 'poing2', p = { ...GENRES[g], tenue: g, haute: { ...GENRES[g].haute } };
  if (a) { if (a.gauche) p.gauche = a.gauche; if (a.epaule && p.haute.epaule) p.haute.epaule = a.epaule; if (a.recharge) p.rechargeT = a.recharge; if (a.chargeur) p.chargeur = a.chargeur; if (a.charge) p.charge = a.charge; if (a.visee) p.visee = a.visee; if (a.recul) p.recul = { ...p.recul, ...a.recul }; }
  cache.set(nom, p); return p;
}
