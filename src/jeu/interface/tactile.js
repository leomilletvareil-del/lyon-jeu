// Commandes au doigt. Pouce gauche : un manche qui naît là où l'on pose le doigt (marcher, courir au bout, diriger). Pouce droit : glisser pour regarder, boutons autour du pouce.
// Les boutons changent avec la situation : à pied, arme en main, au volant, dans une scène. Tirer et viser gardent le regard : on vise sans lever le doigt.
import { icone } from './icones.js';

// clé : [icône, nom, façon, action ou champ de En.tact]. Façons : tenu (champ de En.tact), touche (appui et relâchement), appui (une fois), vise (bascule), action (ce que propose l'endroit)
const BOUTONS = {
  gaz: ['gaz', 'Gaz', 'tenu', 'gaz'], frein: ['frein', 'Frein', 'tenu', 'frein'], main: ['freinmain', 'Dérape', 'tenu', 'main'], boost: ['eclair', 'Réserve', 'tenu', 'boost'],
  tire: ['balle', 'Tirer', 'tenu', 'tire'], vise: ['cible', 'Viser', 'vise'], recharge: ['recharge', 'Recharger', 'touche', 'recharge'], lance: ['grenade', 'Lancer', 'touche', 'photo'],
  saut: ['haut', 'Sauter', 'touche', 'saut'], accroupi: ['bas', 'Baissé', 'touche', 'accroupi'], couvert: ['mur', 'Abri', 'touche', 'couvert'], mains: ['main', 'Se rendre', 'touche', 'parler'],
  sortir: ['porte', 'Sortir', 'appui', 'action'], klaxon: ['klaxon', 'Klaxon', 'appui', 'klaxon'], talent: ['etoile', 'Talent', 'appui', 'competence'], perso: ['client', 'Changer', 'appui', 'personnage'], radio: ['musique', 'Radio', 'appui', 'roue'],
  vue: ['oeil', 'Vue', 'appui', 'vue'], telephone: ['telephone', 'Téléphone', 'appui', 'telephone'], pause: ['menu', 'Menu', 'appui', 'pause'], roue: ['', 'Armes', 'appui', 'roue'], carte: ['', 'Carte', 'appui', 'carte'],
};
const RAYON = 54, borne = (v, a, b) => (v < a ? a : v > b ? b : v);

export class Tactile {
  /** libre() : faux quand une fenêtre est ouverte ; surFond() : doigt posé hors d'une fenêtre ouverte (téléphone) */
  constructor(hote, jeu, En, action, { libre = () => true, surFond = () => {} } = {}) {
    this.j = jeu; this.En = En; this.T = En.tact; this.action = action; this.libre = libre; this.etat = ''; this.t = 0; this.oui = false; this.f = {};
    const fond = (this.fond = document.createElement('div')); fond.id = 'zones'; fond.innerHTML = '<div id="glisse"></div><div id="pouce"></div>'; hote.prepend(fond);
    const d = (this.el = document.createElement('div')); d.id = 'tactile'; d.innerHTML = `<div id="manche"><i></i></div>${Object.entries(BOUTONS).map(([k, [ic, nom]]) => `<button data-t="${k}" aria-label="${nom}">${ic ? icone(ic, 23) : ''}${ic ? `<span>${nom}</span>` : ''}</button>`).join('')}<button data-t="agir" id="agir" hidden></button><button data-t="passer" id="passer">Passer</button>`; hote.append(d);
    this.b = Object.fromEntries([...d.querySelectorAll('[data-t]')].map((b) => [b.dataset.t, b])); this.manche = d.querySelector('#manche'); this.boule = this.manche.firstChild;
    this.regard(fond.querySelector('#glisse'), surFond); this.pouce(fond.querySelector('#pouce'), surFond); for (const k in this.b) this.bouton(k, this.b[k]);
    // le doigt fait apparaître les boutons, la souris ou le clavier les cachent
    const vu = (e) => { if (e.pointerType === 'mouse') { if (this.oui && (Math.abs(e.movementX) + Math.abs(e.movementY) > 3 || e.type === 'pointerdown')) this.montre(false); } else if (!this.oui) this.montre(true); if (e.pointerType !== 'mouse') En.dernier = 'tactile'; };
    addEventListener('pointerdown', vu, true); addEventListener('pointermove', vu, { capture: true, passive: true }); addEventListener('keydown', (e) => { if (this.oui && !e.repeat && !/^(Audio|Volume|Media)/.test(e.code)) this.montre(false); });
    for (const t of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(t, (e) => { if (this.oui) e.preventDefault(); }, { passive: false }); document.addEventListener('touchmove', (e) => { if (this.oui && e.cancelable && !e.target.closest?.('.defile, .dedans, .colonnes, #vueT, #garage, nav, .filtres, input')) e.preventDefault(); }, { passive: false });
    addEventListener('blur', () => this.lache()); addEventListener('orientationchange', () => this.lache());
  }
  montre(oui) { this.oui = oui; document.body.classList.toggle('tactile', oui); if (!oui) this.lache(); this.etat = ''; }
  /** tout est relâché : fenêtre ouverte, page quittée, doigt perdu */
  lache() { const T = this.T; T.volant = T.gaz = T.frein = T.avance = T.cote = 0; T.main = T.boost = T.course = T.tire = T.vise = false; this.boule.style.transform = ''; this.doigt = null; this.el.classList.remove('visee'); for (const k in this.b) { const b = this.b[k]; if (b.classList.contains('enfonce')) { b.classList.remove('enfonce'); const B = BOUTONS[k]; if (B?.[2] === 'touche') this.En.appuie(B[3], false); } } }

  // ---------- pouce gauche
  pouce(z, surFond) {
    const m = this.manche, bouge = (e) => {
      const T = this.T, D = this.doigt, J = this.j.J; let x = (e.clientX - D.x) / RAYON, y = (e.clientY - D.y) / RAYON; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.boule.style.transform = `translate(${x * RAYON}px, ${y * RAYON}px)`; const mort = (v, d) => (Math.abs(v) < d ? 0 : ((Math.abs(v) - d) / (1 - d)) * Math.sign(v));
      if (J.pied || this.j.photo?.ouvert || this.j.figeUi) { T.cote = mort(x, 0.12); T.avance = -mort(y, 0.12); T.course = l > 1.12; m.classList.toggle('court', T.course); T.volant = 0; } else { const v = mort(x, 0.08); T.volant = -Math.sign(v) * Math.abs(v) ** 1.35; T.cote = T.avance = 0; T.course = false; }
    };
    const fin = (e) => { if (!this.doigt || e.pointerId !== this.doigt.id) return; this.doigt = null; const T = this.T; T.volant = T.cote = T.avance = 0; T.course = false; this.boule.style.transform = ''; m.classList.remove('tenu', 'court'); m.style.left = m.style.top = m.style.bottom = ''; };
    z.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' || this.doigt) return; if (!this.libre()) { surFond(); return; } z.setPointerCapture(e.pointerId); const r = z.getBoundingClientRect(), q = RAYON + 14, x = borne(e.clientX, r.left + q * 0.8, r.right - 20), y = borne(e.clientY, q, r.bottom - q * 0.8); this.doigt = { id: e.pointerId, x, y }; m.classList.add('tenu'); m.style.left = x - RAYON - 10 + 'px'; m.style.top = y - RAYON - 10 + 'px'; m.style.bottom = 'auto'; bouge(e); });
    z.addEventListener('pointermove', (e) => { if (this.doigt?.id === e.pointerId) bouge(e); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) z.addEventListener(t, fin);
  }
  // ---------- regarder : tout l'écran sauf le pouce gauche ; les boutons « tirer » et « viser » regardent aussi
  regard(g, surFond) { this.suit(g, () => { if (!this.libre()) { surFond(); return false; } return true; }); }
  suit(el, debut, k = 1) {
    let q = null; const En = this.En; el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' || debut?.(e) === false) return; q = { id: e.pointerId, x: e.clientX, y: e.clientY }; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', (e) => { if (!q || q.id !== e.pointerId) return; const dx = e.clientX - q.x, dy = e.clientY - q.y, v = 1 + Math.min(1.1, Math.hypot(dx, dy) / 26); En.dx += dx * 2.3 * k * v; En.dy += dy * 1.9 * k * v; q.x = e.clientX; q.y = e.clientY; }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, (e) => { if (q?.id === e.pointerId) q = null; });
  }

  // ---------- boutons
  bouton(k, b) {
    const [, , facon, a] = BOUTONS[k] || [], T = this.T, En = this.En; let id = null; const met = (v) => {
      if (k === 'passer') { if (v) this.action('valide', true); return; } if (k === 'agir') { if (v) this.action('action', true); return; }
      if (facon === 'tenu') { T[a] = a === 'gaz' || a === 'frein' ? +v : v; if (k === 'tire' && v && !this.j.J.pied) this.vibre(); } else if (facon === 'touche') { En.appuie(a, v); } else if (facon === 'vise') { if (v) { T.vise = !T.vise; this.el.classList.toggle('visee', T.vise); } } else if (v) this.action(k === 'roue' && !this.j.J.pied ? 'arme+' : a, true);
    };
    b.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.button) return; e.preventDefault(); if (id !== null) return; id = e.pointerId; try { b.setPointerCapture(id); } catch { /* doigt déjà levé */ } b.classList.add('enfonce'); this.vibre(); met(true); }); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, (e) => { if (id !== e.pointerId) return; id = null; b.classList.remove('enfonce'); met(false); });
    if (k === 'tire' || k === 'vise') this.suit(b, null, 1.1);
  }
  vibre(ms = 7) { try { navigator.vibrate?.(ms); } catch { /* sans vibration */ } }

  // ---------- ce qui est montré, dix fois par seconde
  maj(dt) {
    if (!this.oui || (this.t -= dt) > 0) return; this.t = 0.1; const j = this.j, J = j.J, f = this.f, el = this.el, S = j.armes, a = S?.etat?.a, E = S?.etat, feu = !!a && a.mode !== 'melee' && a.mode !== 'lancer', lib = this.libre();
    const etat = j.sceneActive ? 'scene' : j.photo?.ouvert ? 'photo' : !lib || J.entite.mort || j.sante?.phase || j.camGarage ? 'rien' : J.pied ? 'pied' : 'route'; if (etat !== this.etat) { if (etat === 'rien' || etat === 'scene' || (this.etat && this.etat !== etat)) this.lache(); this.etat = etat; el.dataset.etat = etat; this.fond.dataset.etat = etat; }
    const met = (n, v) => { v = !!v; if (f[n] !== v) { f[n] = v; el.classList.toggle(n, v); } }; const voit = !J.pied && feu && (a.genre === 'pistolet' || a.voiture);
    { const e0 = J.pied && !j.W.salle && j.W.niveauEau ? j.W.niveauEau(J.x, J.z) : null; met('eau', e0 !== null && J.y < e0 - 0.3); } met('feu', J.pied ? feu : voit); met('nu', !a || a.cle === 'poing'); met('jet', a?.mode === 'lancer'); met('vide', feu && E && !E.recharge && E.chargeur < a.chargeur && S.sac.reserve(a.mun) > 0); if (this.T.vise && !(J.pied ? feu || a?.mode === 'lancer' : voit)) { this.T.vise = false; el.classList.remove('visee'); }
    met('guet', j.loi?.n > 0 && J.pied); met('grenades', J.pied && feu && ['grenade', 'cocktail', 'fumigene'].some((c) => S.sac.nombre?.(c) > 0)); const c = j.personnages?.courant?.competence; met('doue', c && (c === 'debaroule' ? !J.pied : true) && j.reglages?.histoire !== false); met('groupe', (j.personnages?.ouverts?.length || 0) > 1 && !j.partie.m && !(j.loi?.n > 0));
    const n = feu ? 'Tirer' : a?.mode === 'lancer' ? 'Lancer' : 'Frapper'; if (n !== this.nTir) { this.nTir = n; const b = this.b.tire; b.setAttribute('aria-label', n); b.innerHTML = icone(feu ? 'balle' : n === 'Lancer' ? 'grenade' : 'poing', 30) + `<span>${n}</span>`; }
    const i = j.invites.courante, t = etat === 'pied' && i ? i.texte : etat === 'route' && i && i.t !== 'sortir' ? i.texte : ''; if (t !== this.tAgir) { this.tAgir = t; const b = this.b.agir; b.hidden = !t; b.textContent = t; }
  }
}
