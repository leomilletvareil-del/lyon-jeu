// Commandes : clavier (par position de touche, donc ZQSD comme WASD), souris capturée, manette, écran tactile.
// Chaque appui devient une action nommée, envoyée à surAction(nom, bas) ; les touches tenues se lisent par conduite(), marche(), combat() (objets réutilisés).
import { borne } from './outils.js';
/** touches par défaut : code du clavier -> action. Modifiables : reglages.touches = { KeyX: 'action', … } */
export const LIENS = {
  KeyW: 'haut', ArrowUp: 'haut', KeyS: 'bas', ArrowDown: 'bas', KeyA: 'gauche', ArrowLeft: 'gauche', KeyD: 'droite', ArrowRight: 'droite', Space: 'saut', ShiftLeft: 'maj', ShiftRight: 'maj', ControlLeft: 'accroupi',
  KeyE: 'action', KeyF: 'action', Enter: 'valide', KeyC: 'vue', KeyV: 'arriere', KeyH: 'klaxon', KeyR: 'recharge', KeyT: 'telephone', KeyJ: 'missions', KeyM: 'carte', Semicolon: 'carte', KeyP: 'pause', Escape: 'pause', KeyN: 'ambiance', KeyL: 'phares', KeyG: 'photo', Period: 'radio', Comma: 'radioMoins', F3: 'mesure', KeyB: 'parler', KeyQ: 'couvert', KeyX: 'epaule', Tab: 'roue', Backquote: 'code', KeyK: 'personnage', CapsLock: 'personnage',
};
/** ce qui se règle dans le menu : [action, libellé] */
export const REGLABLES = [['haut', 'Avancer'], ['bas', 'Reculer, freiner'], ['gauche', 'Gauche'], ['droite', 'Droite'], ['saut', 'Sauter, frein à main'], ['maj', 'Courir, réserve'], ['accroupi', 'S’accroupir'], ['action', 'Agir, monter, descendre'], ['recharge', 'Recharger, remettre sur la route'], ['couvert', 'Se mettre à couvert'], ['roue', 'Roue des armes ou des radios'], ['vue', 'Changer de vue'], ['arriere', 'Regarder derrière'], ['klaxon', 'Klaxon'], ['phares', 'Phares, lampe'], ['photo', 'Appareil photo, lancer'], ['parler', 'Parler'], ['personnage', 'Changer de personnage'], ['epaule', 'Talent du personnage ; en visant, changer d’épaule'], ['telephone', 'Téléphone'], ['missions', 'Missions'], ['carte', 'Carte'], ['radio', 'Radio suivante'], ['ambiance', 'Heure et temps'], ['code', 'Dire un mot de passe']];
const DIRECTIONS = { haut: 1, bas: 1, gauche: 1, droite: 1 }, SOURIS = ['tirer', 'milieu', 'viser'];
// manette (disposition standard), selon qu'on est à pied ou en voiture ; 6 et 7 sont les gâchettes
const M_PIED = { 0: 'saut', 1: 'parler', 2: 'recharge', 3: 'action', 4: 'roue', 5: 'couvert', 6: 'viser', 7: 'tirer', 8: 'vue', 9: 'pause', 10: 'accroupi', 11: 'epaule', 12: 'telephone', 13: 'personnage', 14: 'arme-', 15: 'arme+' };
const M_ROUTE = { 0: 'saut', 1: 'maj', 2: 'valideManette', 3: 'action', 4: 'roue', 5: 'tirer', 8: 'vue', 9: 'pause', 10: 'klaxon', 11: 'arriere', 12: 'telephone', 13: 'personnage', 14: 'radioMoins', 15: 'radio' };

export class Entrees {
  constructor(cible, { surAction, sensibilite = 1, touches = null }) {
    this.cible = cible; this.surAction = surAction; this.k = {}; this.dx = 0; this.dy = 0; this.sens = sensibilite; this.inverse = false; this.molette = 0; this.manette = null; this.pr = []; this.actif = true; this.pied = false; this.dernier = 'clavier'; this.capture = false; this.fin = [];
    this.tact = { volant: 0, gaz: 0, frein: 0, main: false, boost: false, avance: 0, cote: 0, course: false, vise: false, tire: false }; this.g = { x: 0, gaz: 0, frein: 0, rx: 0, ry: 0, lx: 0, ly: 0, a: false }; this.relie(touches);
    this.oC = { gaz: 0, frein: 0, volant: 0, main: false, boost: false, fin: false }; this.oM = { avance: 0, cote: 0, course: false, lent: false, saut: false, accroupi: false, couvert: false, vise: false, tire: false, regardX: 0, regardY: 0 };
    this.oA = { tire: false, vise: false, recharge: false, roue: false, suivante: false, precedente: false, lance: false, melee: false, lampe: false, epaule: false, tenue: false, couvert: false }; this.vu = { x: 0, y: 0 };
    const abo = (o, t, f, opt) => { o.addEventListener(t, f, opt); this.fin.push(() => o.removeEventListener(t, f, opt)); };
    abo(window, 'keydown', (e) => this.touche(e, true)); abo(window, 'keyup', (e) => this.touche(e, false)); abo(window, 'blur', () => this.relache());
    abo(document, 'pointerlockchange', () => { const a = this.capture; this.capture = document.pointerLockElement === cible; if (a && !this.capture && this.actif && !this.rendu) this.surAction('perdu', true); this.rendu = false; });
    abo(window, 'mousemove', (e) => { if ((this.capture || (this.actif && e.buttons & 1 && e.target === cible)) && Math.abs(e.movementX) < 260 && Math.abs(e.movementY) < 260) { this.dx += e.movementX; this.dy += e.movementY; this.surSouris?.(e.movementX, e.movementY); } });
    abo(cible, 'mousedown', (e) => { if (!this.actif) return; this.dernier = 'clavier'; if (!this.capture) { this.prend(); return; } const n = SOURIS[e.button]; if (n) this.appuie(n, true); }); abo(window, 'mouseup', (e) => { const n = SOURIS[e.button]; if (n && this.k[n]) this.appuie(n, false); });
    abo(cible, 'contextmenu', (e) => e.preventDefault()); abo(window, 'wheel', (e) => { if (e.target !== cible && !this.capture) return; this.molette += Math.sign(e.deltaY); this.surAction(e.deltaY < 0 ? 'molette+' : 'molette-', true); }, { passive: true });
  }
  /** pose les touches choisies par le joueur par-dessus celles d'origine */
  relie(perso) { this.liens = { ...LIENS }; if (perso) { const pris = new Set(Object.values(perso)); for (const c in this.liens) if (pris.has(this.liens[c]) && !c.startsWith('Arrow') && c !== 'Escape' && c !== 'Enter') delete this.liens[c]; Object.assign(this.liens, perso); } }
  /** code de la touche d'une action, pour l'afficher */
  codeDe(action) { let b = null; for (const c in this.liens) if (this.liens[c] === action && (!b || b.startsWith('Arrow'))) b = c; return b; }
  relache() { for (const n in this.k) if (this.k[n]) { this.k[n] = false; if (!DIRECTIONS[n]) this.surAction(n, false); } }
  prend() { if (this.dernier === 'tactile') return; try { const p = this.cible.requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* refusé : la souris reste libre */ } }
  lache() { if (document.pointerLockElement) { this.rendu = true; document.exitPointerLock(); } }
  /** un appui ou un relâchement, d'où qu'il vienne */
  appuie(n, bas) { if (n === 'epaule') n = bas ? (this.k.viser || this.tact.vise ? 'epaule' : 'competence') : this.k.competence ? 'competence' : 'epaule'; if (bas && this.k[n]) return; this.k[n] = bas; if (DIRECTIONS[n] || n === 'maj') { if (bas && !this.libre()) this.surAction('nav:' + n, true); return; } this.surAction(n, bas); }
  /** faux quand un menu ou une fenêtre prend les flèches */
  libre() { return this.actif && !this.fenetre?.(); }
  touche(e, bas) {
    if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.code !== 'Escape') return; if (this.ecoute && bas) { e.preventDefault(); const f = this.ecoute; this.ecoute = null; f(e.code); return; } if ((e.ctrlKey && e.code !== 'ControlLeft' && !this.liens[e.code]) || e.metaKey) return; this.dernier = 'clavier';
    let n = this.liens[e.code]; if ((e.key || '').toLowerCase() === 'm') n = 'carte'; if (/^(Digit|Numpad)[1-9]$/.test(e.code)) n = 'chiffre' + e.code.slice(-1); if (e.code === 'Digit0' || e.code === 'Numpad0') n = 'chiffre0'; if (!n) return;
    if (e.code.startsWith('Arrow') && this.fleches?.()) { e.preventDefault(); if (bas) this.surAction('nav:' + n, true); return; }      // téléphone ouvert : les flèches le parcourent, ZQSD continue de conduire
    if (DIRECTIONS[n] || ['saut', 'roue', 'mesure', 'carte', 'accroupi', 'valide', 'personnage'].includes(n) || !this.actif) e.preventDefault(); if (bas && e.repeat) { if (DIRECTIONS[n] && !this.libre()) this.surAction('nav:' + n, true); return; }
    if (bas) this.appuie(n, true); else if (this.k[n]) this.appuie(n, false);
  }
  litManette() {
    const g = this.g; let m = null; try { for (const q of navigator.getGamepads?.() || []) if (q && q.connected && q.mapping === 'standard') { m = q; break; } } catch { return; } g.x = g.gaz = g.frein = g.rx = g.ry = g.lx = g.ly = 0; g.a = false; this.manette = m; if (!m) return;
    const z = (v, d = 0.14) => (Math.abs(v) < d ? 0 : ((Math.abs(v) - d) / (1 - d)) * Math.sign(v)), b = (i) => m.buttons[i]?.value || 0; g.lx = z(m.axes[0]); g.ly = z(m.axes[1]); g.rx = z(m.axes[2] || 0); g.ry = z(m.axes[3] || 0); g.x = Math.sign(g.lx) * Math.abs(g.lx) ** 1.4; g.gaz = this.pied ? 0 : b(7); g.frein = this.pied ? 0 : b(6); g.a = b(0) > 0.5;
    if (Math.abs(g.lx) + Math.abs(g.ly) + b(7) + b(6) + Math.abs(g.rx) > 0.2 || m.buttons.some((q) => q.pressed)) this.dernier = 'manette';
    const libre = this.libre(), T = this.pied ? M_PIED : M_ROUTE, deux = b(10) > 0.5 && b(11) > 0.5; if (deux !== !!this.deux) { this.deux = deux; if (libre) this.appuie('competence', deux); }
    for (let i = 0; i < 16; i++) { const n = b(i) > 0.5; if (n === !!this.pr[i]) continue; this.pr[i] = n; if (!libre) { const d = { 12: 'nav:haut', 13: 'nav:bas', 14: 'nav:gauche', 15: 'nav:droite', 0: 'valide', 1: 'retour', 4: 'roue', 9: 'pause' }[i]; if (!n) { const a = this.tenus?.get(i); if (a) this.k[a] = false; /* relâché pendant une fenêtre : la touche ne reste pas enfoncée */ } if (d && (n || d === 'roue')) this.surAction(d, n); this.tenus?.delete(i); } else { const a = n ? T[i] : this.tenus?.get(i); if (n) (this.tenus ||= new Map()).set(i, a); if (a) this.appuie(a, n); } }
    if (!libre) { const h = g.lx > 0.6 ? 'droite' : g.lx < -0.6 ? 'gauche' : g.ly > 0.6 ? 'bas' : g.ly < -0.6 ? 'haut' : null; if (h !== this.hv) { this.hv = h; if (h) this.surAction('nav:' + h, true); } }
  }
  vibre(fort, faible, ms) { const v = this.manette?.vibrationActuator; if (v && this.dernier === 'manette') try { v.playEffect('dual-rumble', { duration: ms, strongMagnitude: borne(fort, 0, 1), weakMagnitude: borne(faible, 0, 1) })?.catch?.(() => {}); } catch { /* sans vibration */ } else if (this.dernier === 'tactile' && fort > 0.5) try { navigator.vibrate?.(Math.min(60, ms)); } catch { /* sans vibration */ } }
  /** commandes de conduite */
  conduite() { const k = this.k, g = this.g, t = this.tact, o = this.oC; o.gaz = Math.max(k.haut ? 1 : 0, g.gaz, t.gaz); o.frein = Math.max(k.bas ? 1 : 0, g.frein, t.frein); o.volant = borne((k.gauche ? 1 : 0) - (k.droite ? 1 : 0) - g.x + t.volant, -1, 1); o.main = !!(k.saut || t.main); o.boost = !!(k.maj || t.boost); o.fin = Math.abs(g.x) > 0 || Math.abs(t.volant) > 0; return o; }
  /** commandes à pied, abstraites : le Marcheur ne connaît ni clavier ni manette */
  marche() { const k = this.k, g = this.g, t = this.tact, o = this.oM; o.avance = borne((k.haut ? 1 : 0) - (k.bas ? 1 : 0) - g.ly + t.avance, -1, 1); o.cote = borne((k.droite ? 1 : 0) - (k.gauche ? 1 : 0) + g.lx + t.cote, -1, 1); o.course = !!(k.maj || t.course || (this.dernier === 'manette' && Math.hypot(g.lx, g.ly) > 0.96)); o.lent = !!k.accroupi; o.saut = !!k.saut; o.accroupi = !!k.accroupi; o.couvert = !!k.couvert; o.vise = !!(k.viser || t.vise); o.tire = !!(k.tirer || t.tire); return o; }
  /** touches d'armes tenues, pour l'équipe ARMES */
  combat() { const k = this.k, t = this.tact, o = this.oA; o.tire = !!(k.tirer || t.tire); o.vise = !!(k.viser || t.vise); o.recharge = !!k.recharge; o.roue = !!k.roue; o.suivante = !!k['arme+']; o.precedente = !!k['arme-']; o.lance = !!k.photo; o.melee = o.tire && !o.vise; o.lampe = !!k.phares; o.epaule = !!k.epaule; o.tenue = !!k.accroupi; o.couvert = !!k.couvert; return o; }
  /** regard accumulé depuis la dernière image, en radians */
  regard(dt) { const s = 0.0021 * this.sens * (this.lunette || 1), y = this.inverse ? -1 : 1, o = this.vu; o.x = this.dx * s + this.g.rx * dt * 2.7 * this.sens * (this.lunette || 1); o.y = (this.dy * s + this.g.ry * dt * 1.8 * this.sens * (this.lunette || 1)) * y; this.dx = this.dy = 0; return o; }
  dispose() { for (const f of this.fin) f(); }
}
