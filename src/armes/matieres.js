// Ce que fait une balle, un choc ou une explosion sur chaque matière du décor. Données pures.
//   effet : nom compris par R.impact ; perce : effort pour traverser une paroi mince (Infinity = mur plein) ; rico : sinus de l'angle au ras duquel la balle peut rebondir ; pRico : chances ; e : rebond d'une grenade ; brule : prend feu
const T = {
  pierre: { effet: 'pierre', perce: Infinity, rico: 0.34, pRico: 0.55, e: 0.42 }, enduit: { effet: 'enduit', perce: Infinity, rico: 0.16, pRico: 0.25, e: 0.36 }, brique: { effet: 'brique', perce: Infinity, rico: 0.22, pRico: 0.35, e: 0.4 }, beton: { effet: 'beton', perce: Infinity, rico: 0.32, pRico: 0.55, e: 0.42 },
  asphalte: { effet: 'asphalte', perce: Infinity, rico: 0.32, pRico: 0.6, e: 0.4 }, pave: { effet: 'pierre', perce: Infinity, rico: 0.36, pRico: 0.6, e: 0.4 }, terre: { effet: 'terre', perce: Infinity, rico: 0.08, pRico: 0.12, e: 0.2 }, herbe: { effet: 'terre', perce: Infinity, rico: 0.05, pRico: 0.08, e: 0.18, brule: 0.4 },
  gore: { effet: 'terre', perce: Infinity, rico: 0.1, pRico: 0.15, e: 0.24 }, eau: { effet: 'eau', perce: Infinity, rico: 0.12, pRico: 0.4, e: 0, eau: true }, verre: { effet: 'verre', perce: 0.12, rico: 0.05, pRico: 0.1, e: 0.4, verre: true }, bois: { effet: 'bois', perce: 1.1, rico: 0.06, pRico: 0.1, e: 0.35, brule: 1 },
  metal: { effet: 'metal', perce: 2.4, rico: 0.42, pRico: 0.75, e: 0.45 }, tole: { effet: 'metal', perce: 0.7, rico: 0.3, pRico: 0.5, e: 0.4 }, vegetal: { effet: 'bois', perce: 2.6, rico: 0.05, pRico: 0.05, e: 0.25, brule: 0.5 }, tissu: { effet: 'terre', perce: 0.1, rico: 0, pRico: 0, e: 0.15, brule: 1 },
  tuile: { effet: 'brique', perce: 1.6, rico: 0.2, pRico: 0.3, e: 0.35 }, pneu: { effet: 'terre', perce: 0.6, rico: 0, pRico: 0, e: 0.5 },
};
const AUTRES = { dalle: 'pave', dalle_granit: 'pave', trottoir: 'asphalte', bordure: 'pierre', quai: 'pierre', moellon: 'pierre', marbre: 'pierre', pierre_doree: 'pierre', pierre_grise: 'pierre', enduit_vieux: 'enduit', ardoise: 'tuile', tuile_canal: 'tuile', tuile_plate: 'tuile', zinc: 'tole', toit_bitume: 'asphalte', fonte: 'metal', chrome: 'metal', laiton: 'metal', gravier: 'terre', gore_rouge: 'gore', bois_peint: 'bois', metal_peint: 'metal', plastique: 'tole', vitre: 'verre', vitre_sombre: 'verre', asphalte_use: 'asphalte', pave_vieux: 'pave', arbre: 'vegetal', feuillage: 'vegetal', '': 'pierre' };
const vus = new Set();
export function matiere(nom) { const m = T[nom] || T[AUTRES[nom]]; if (m) return m; if (!vus.has(nom)) { vus.add(nom); console.warn('[armes] matière inconnue :', nom); } return T.pierre; }
for (const k in T) T[k].nom = k; for (const k in AUTRES) if (!T[AUTRES[k]]) delete AUTRES[k];
/** parties d'un corps : multiplicateur de dégâts */
export const CORPS = { tete: 2.7, torse: 1, ventre: 1, bras: 0.6, jambe: 0.55 };
export const estVitre = (p) => !!p && /^(vitre|pare_brise|lunette)/.test(p);
