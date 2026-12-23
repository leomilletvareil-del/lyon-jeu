// Réglages : pages du menu (image, jeu, sous-titres, son, commandes modifiables) et leur application immédiate.
import { REGLABLES, LIENS } from '../entrees.js';
import { echappe } from '../outils.js';
import { TEINTES } from './carte.js';

export const NIVEAUX = { auto: 'Auto', ultra: 'Ultra', haute: 'Haute', moyenne: 'Moyenne', legere: 'Légère' };
export const DEFAUTS = { qualite: 'auto', conseil: null, nettete: 'auto', cadence: 60, ips: false, volume: 0.8, musique: 0.7, ville: 0.8, voix: 1, sensibilite: 1, inverse: false, secousses: 1, cycle: true, radio: 0, difficulte: 'normal', aideVisee: 0.5, sousTitres: true, sousTaille: 'moyens', sousFond: false, vision: 'non', touches: null };
const curseur = (id, nom, v, min, max, pas, aide = '') => `<div class="reg"><label for="r-${id}">${nom}</label><input type="range" id="r-${id}" data-r="${id}" min="${min}" max="${max}" step="${pas}" value="${v}">${aide ? `<small>${aide}</small>` : ''}</div>`;
const choix = (id, nom, v, l, aide = '') => `<div class="reg${(Array.isArray(l) ? l.length : Object.keys(l).length) > 4 ? ' large' : ''}"><span>${nom}</span><span class="choix" role="group" aria-label="${nom}">${(Array.isArray(l) ? l : Object.entries(l)).map(([k, n]) => `<button data-c="${id}:${k}" class="${String(v) === String(k) ? 'sel' : ''}">${n}</button>`).join('')}</span>${aide ? `<small>${aide}</small>` : ''}</div>`;

export const pageReglages = (r) => `<section><h3>Image</h3>${choix('qualite', 'Qualité', r.qualite, NIVEAUX, 'Auto choisit d’après l’appareil, puis d’après la fluidité mesurée. Ultra et Haute : ordinateur récent. Moyenne : portable courant. Légère : téléphone ou vieux PC. Le changement s’applique au prochain lancement.')}${choix('nettete', 'Netteté', r.nettete, [['auto', 'Auto'], [1, 'Pleine'], [0.75, 'Réduite']], 'Auto baisse un peu la définition si les images ralentissent.')}${choix('cadence', 'Fluidité visée', r.cadence, { 60: '60 images', 120: '120 images' }, '120 : seulement sur un écran rapide, avec une bonne carte graphique.')}${choix('ips', 'Images par seconde', r.ips ? 1 : 0, { 0: 'Cachées', 1: 'Affichées' })}${choix('vision', 'Couleurs de l’interface', r.vision, { non: 'Normales', rougevert: 'Rouge et vert', bleujaune: 'Bleu et jaune' }, 'Pour celles et ceux qui distinguent mal ces couleurs.')}</section>
  <section><h3>Jeu</h3>${choix('difficulte', 'Difficulté', r.difficulte, { doux: 'Facile', normal: 'Normale', dur: 'Difficile' }, 'Précision des adversaires, dégâts reçus, récupération.')}${choix('aideVisee', 'Aide à la visée', r.aideVisee, [[0, 'Aucune'], [0.5, 'Légère'], [1, 'Forte']])}${choix('sousTitres', 'Sous-titres', r.sousTitres ? 1 : 0, { 1: 'Oui', 0: 'Non' })}${choix('sousTaille', 'Taille des sous-titres', r.sousTaille, { petits: 'Petits', moyens: 'Moyens', grands: 'Grands' })}${choix('sousFond', 'Fond derrière les sous-titres', r.sousFond ? 1 : 0, { 0: 'Non', 1: 'Oui' })}</section>
  <section><h3>Son</h3>${curseur('volume', 'Volume général', r.volume, 0, 1, 0.05)}${curseur('voix', 'Voix', r.voix, 0, 1, 0.05)}${curseur('musique', 'Radio', r.musique, 0, 1, 0.05)}${curseur('ville', 'Ville et ambiance', r.ville, 0, 1, 0.05)}</section>
  <section><h3>Conduite et regard</h3>${curseur('sensibilite', 'Sensibilité de la souris', r.sensibilite, 0.3, 2.5, 0.1)}${choix('inverse', 'Regard vertical', r.inverse ? 1 : 0, { 0: 'Normal', 1: 'Inversé' })}${curseur('secousses', 'Secousses de caméra', r.secousses, 0, 1, 0.1)}</section>`;

// ---------- touches
const NOMS = { Space: 'Espace', ShiftLeft: 'Maj', ShiftRight: 'Maj droite', ControlLeft: 'Ctrl', ControlRight: 'Ctrl droite', AltLeft: 'Alt', AltRight: 'Alt Gr', Tab: 'Tab', Enter: 'Entrée', Escape: 'Échap', CapsLock: 'Verr. maj', Backspace: 'Retour', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' };
let clavier = null; globalThis.navigator?.keyboard?.getLayoutMap?.().then((m) => { clavier = m; }).catch(() => {});
/** ce qui est écrit sur la touche, sur ce clavier */
export const nomTouche = (code) => (!code ? 'Aucune' : NOMS[code] || clavier?.get(code)?.toUpperCase() || code.replace(/^(Key|Digit|Numpad)/, ''));
export const pageTouches = (En, attend) => `<section style="grid-column:1/-1;max-width:760px"><h3>Changer une touche</h3><p class="texte">Choisis une ligne, puis appuie sur la touche voulue. Échap annule.</p><div class="touches">${REGLABLES.map(([a, n]) => `<button data-t="${a}" class="${attend === a ? 'sel' : ''}"><span>${n}</span><kbd>${attend === a ? '…' : echappe(nomTouche(En.codeDe(a)))}</kbd></button>`).join('')}</div><button class="boutT gris" data-t="defaut" style="max-width:280px;margin-top:16px">Remettre les touches d’origine</button></section>`;
/** associe un code à une action ; l'action qui l'avait reçoit l'ancienne touche */
export function change(touches, En, action, code) { const t = { ...(touches || {}) }, ancien = En.codeDe(action), prise = En.liens[code]; for (const c in t) if (t[c] === action) delete t[c]; t[code] = action; if (prise && prise !== action && ancien) t[ancien] = prise; for (const c in t) if (LIENS[c] === t[c] && !Object.entries(t).some(([k, a]) => a === t[c] && k !== c)) delete t[c]; return Object.keys(t).length ? t : null; }

/** applique ce qui se voit tout de suite */
export function applique(r, hote) {
  hote.dataset.vision = r.vision; [TEINTES.trajet, TEINTES.accent] = { rougevert: ['#5ab4ff', '#2f7fd0'], bleujaune: ['#ff9db0', '#c0506a'] }[r.vision] || ['#78aeff', '#3f78d8']; hote.classList.toggle('sous-fond', !!r.sousFond); hote.classList.toggle('sans-sous', !r.sousTitres); hote.style.setProperty('--sous-taille', { petits: '17px', moyens: '21px', grands: '28px' }[r.sousTaille] || '21px');
}
/** dégâts reçus par le joueur selon la difficulté */
export const RECUS = { doux: 0.55, normal: 1, dur: 1.5 };
