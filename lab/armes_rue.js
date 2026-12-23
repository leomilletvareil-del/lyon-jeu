// Provisoire : garde la place dans la file des photos ; le vrai jeu est dans lab/armes_jeu.js, le stand léger dans lab/armes_tir.js.
const NOMS = { tir_jour: 'p_flammes_jour', impacts: 'p_impacts', tir_nuit: 'p_flammes_nuit', fusillade_jour: 'p_combat', explosion_3: 'p_boum', vitrine_2: 'p_vitre' }; let pret = false;
Object.defineProperty(window, '__pret', { get: () => pret, set: () => { setTimeout(() => { const f = window.__photo; window.__photo = (n, k) => f(NOMS[n] || n, k); pret = true; }, 120); } });
import('./armes_tir.js');
