// Trousse d'interface commune à toutes les équipes : sous-titres, choix, roue, boutique, panneau, jauges, bandes de cinéma, reprise de mission.
// Un seul style (style.css). Les fenêtres forment une pile : celle du dessus reçoit clavier, manette et doigt ; le personnage ne bouge plus.
import { icone } from './icones.js';
import { echappe, argent, borne } from '../outils.js';
import { ouvreEpreuve } from './epreuves.js';

const GABARIT = '<div id="jauges"></div><div id="sous" aria-live="polite"><b></b><p></p></div><div id="enligne"><i></i><span></span></div><div id="chrono"><b></b><span></span></div>';
const enHtml = (c) => (c instanceof Node ? c : Object.assign(document.createElement('div'), { innerHTML: c || '' }));
const optionDe = (o, i) => (typeof o === 'string' ? { cle: o, texte: o, i } : { ...o, i });

export class Trousse {
  constructor(hote, jeu, { touche = () => 'E' } = {}) {
    this.j = jeu; this.hote = hote; this.touche = touche; this.pile = []; hote.querySelector('#ath').insertAdjacentHTML('beforeend', GABARIT); hote.insertAdjacentHTML('beforeend', '<div id="bandes"><i></i><i></i></div>'); const $ = (s) => hote.querySelector(s);
    this.e = { sous: $('#sous'), nom: $('#sous b'), texte: $('#sous p'), jauges: $('#jauges'), ligne: $('#enligne'), chrono: $('#chrono'), bandes: $('#bandes') }; this.g = new Map(); this.tSous = 0;
  }
  // ---------- textes
  /** réplique à l'écran ; s = durée (déduite du texte sinon). sousTitre(null) l'efface */
  sousTitre(nom, texte, s) { const e = this.e; if (nom === null) { e.sous.classList.remove('on'); this.tSous = 0; return; } e.nom.textContent = nom || ''; e.nom.hidden = !nom; e.texte.textContent = texte; e.sous.classList.add('on'); this.tSous = s ?? 1.4 + String(texte).length * 0.058; }
  /** en ligne avec quelqu'un au téléphone ; null = raccroché */
  enLigne(nom) { const e = this.e.ligne; e.classList.toggle('on', !!nom); if (nom) { e.firstChild.textContent = nom[0]; e.lastChild.textContent = nom; } }
  chrono(texte, detail = '', presse = false) { const e = this.e.chrono; e.classList.toggle('on', texte !== null); if (texte === null) return; if (this.vChrono !== texte) { this.vChrono = texte; e.firstChild.textContent = texte; } if (this.dChrono !== detail) { this.dChrono = detail; e.lastChild.textContent = detail; } e.classList.toggle('presse', presse); }
  /** petite barre au-dessus du compteur ; null l'enlève. { valeur 0..1, texte, couleur, rang } */
  jauge(cle, o) {
    let g = this.g.get(cle); if (!o) { if (g) { g.el.remove(); this.g.delete(cle); } return; }
    if (!g) { const el = document.createElement('div'); el.innerHTML = '<span></span><u><i></i></u>'; g = { el, t: el.firstChild, b: el.querySelector('i'), v: -1, texte: null }; this.g.set(cle, g); el.style.order = o.rang || 0; this.e.jauges.append(el); }
    if (o.texte !== undefined && o.texte !== g.texte) { g.texte = o.texte; g.t.textContent = o.texte; } const v = Math.round(borne(o.valeur ?? 0, 0, 1) * 100); if (v !== g.v) { g.v = v; g.b.style.transform = `scaleX(${v / 100})`; } if (o.couleur !== g.c) { g.c = o.couleur; g.b.style.background = o.couleur || ''; }
  }
  bandes(oui) { this.e.bandes.classList.toggle('on', !!oui); }
  maj(dt) { if (this.tSous > 0 && (this.tSous -= dt) <= 0) this.e.sous.classList.remove('on'); const f = this.pile[this.pile.length - 1]; f?.maj?.(dt); }

  // ---------- pile de fenêtres
  get ouvert() { return this.pile.length > 0; }
  /** f = { el, nav(sens), valide(), retour(), chiffre?(n), vise?(dx, dy), molette?(n), maj?(dt), fini? } */
  empile(f) { this.pile.push(f); this.j.bloque('ui'); this.hote.append(f.el); f.vivante = true; if (f.souris !== false) this.surOuvre?.(true); requestAnimationFrame(() => f.el.classList.add('on')); return f; }
  ote(f) { const i = this.pile.indexOf(f); if (i < 0) return; this.pile.splice(i, 1); f.vivante = false; f.el.classList.remove('on'); setTimeout(() => f.el.remove(), 260); if (!this.pile.length) { this.j.debloque('ui'); if (f.souris !== false) this.surOuvre?.(false); } f.fini?.(); }
  ferme() { while (this.pile.length) this.ote(this.pile[this.pile.length - 1]); }
  /** action venue des commandes ; vrai si une fenêtre l'a prise */
  recoit(a, bas = true) {
    const f = this.pile[this.pile.length - 1]; if (!f) return false; if (a === 'mesure') return false; if (f.brut?.(a, bas)) return true; if (!bas) return true;
    if (a.startsWith('nav:')) f.nav?.(a.slice(4)); else if (['valide', 'valideManette', 'action', 'saut'].includes(a)) f.valide?.(); else if (['retour', 'pause', 'clicDroit'].includes(a)) f.retour?.(); else if (a.startsWith('chiffre')) f.chiffre?.(+a.slice(7)); else if (a === 'molette+' || a === 'molette-') f.molette?.(a === 'molette+' ? 1 : -1); return true;
  }
  /** liste de boutons où l'on se déplace au clavier et à la manette */
  liste(el, choisir, { colonnes = 1 } = {}) {
    const o = { i: 0, l: () => [...el.querySelectorAll('[data-k]:not(:disabled)')], met: (i) => { const l = o.l(); if (!l.length) return; o.i = (i + l.length) % l.length; l.forEach((b, k) => b.classList.toggle('sel', k === o.i)); l[o.i].scrollIntoView({ block: 'nearest' }); o.surSel?.(l[o.i].dataset.k); }, nav: (d) => o.met(o.i + ({ haut: -colonnes, bas: colonnes, gauche: colonnes > 1 ? -1 : 0, droite: colonnes > 1 ? 1 : 0 }[d] || 0)), valide: () => o.l()[o.i]?.click() };
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b && !b.disabled) { this.j.son?.('tic'); choisir(b.dataset.k); } }); el.addEventListener('pointerover', (e) => { const b = e.target.closest('[data-k]:not(:disabled)'), l = o.l(); if (b) { const i = l.indexOf(b); if (i >= 0 && i !== o.i) { o.i = i; l.forEach((x, k) => x.classList.toggle('sel', k === i)); o.surSel?.(b.dataset.k); } } }); return o;
  }

  // ---------- choix : une question, deux à neuf réponses
  choix(titre, options, { annulable = false, secondes = 0, defaut = null } = {}) {
    return new Promise((ok) => {
      const l = options.map(optionDe), el = document.createElement('div'); el.className = 'choixF'; el.setAttribute('role', 'dialog'); el.innerHTML = `<h2>${echappe(titre)}</h2>${secondes ? '<u class="reste"><i></i></u>' : ''}<div>${l.map((o) => `<button data-k="${o.i}" ${o.bloque ? 'disabled' : ''}><kbd>${o.i + 1}</kbd><span><b>${echappe(o.texte)}</b>${o.detail ? `<small>${echappe(o.detail)}</small>` : ''}</span>${o.prix !== undefined ? `<em>${argent(o.prix)}</em>` : ''}</button>`).join('')}</div>`;
      const fin = (v) => { this.ote(f); ok(v); }, L = this.liste(el, (k) => fin(l[+k].cle)); let t = secondes; const barre = el.querySelector('.reste i');
      const f = this.empile({ el, nav: L.nav, valide: L.valide, retour: () => annulable && fin(null), dehors: () => annulable && fin(null), chiffre: (n) => { const o = l[n - 1]; if (o && !o.bloque) fin(o.cle); }, maj: secondes ? (dt) => { t -= dt; barre.style.transform = `scaleX(${Math.max(0, t / secondes)})`; if (t <= 0) fin(defaut ?? l.find((o) => !o.bloque)?.cle ?? null); } : null }); L.met(0);
    });
  }
  /** après un échec : 'point' (dernier point de reprise), 'debut', ou null (abandon) */
  async echec({ texte, point }) { return this.choix(texte || 'Mission échouée', [...(point ? [{ cle: 'point', texte: 'Reprendre', detail: 'Au dernier point de passage' }] : []), { cle: 'debut', texte: 'Recommencer', detail: 'Depuis le début' }, { cle: 'non', texte: 'Laisser tomber' }], { annulable: true }).then((r) => (r === 'non' ? null : r)); }

  // ---------- roue : cases en cercle, choisies à la souris, au stick ou au doigt
  roue({ titre = '', cases, choix = () => {}, courant = null, fini, ralenti = 0.2 }) {
    const n = Math.max(cases.length, 3), el = document.createElement('div'), R = 205, r = 92, xy = (a, d) => [250 + Math.sin(a) * d, 250 - Math.cos(a) * d], pas = (Math.PI * 2) / n, jeu = 0.022; el.className = 'roue'; el.setAttribute('role', 'menu');
    const secteur = (i) => { const a = i * pas - pas / 2 + jeu, b = i * pas + pas / 2 - jeu, g = pas > Math.PI ? 1 : 0, [x0, y0] = xy(a, R), [x1, y1] = xy(b, R), [x2, y2] = xy(b - jeu, r), [x3, y3] = xy(a + jeu, r); return `M${x0} ${y0}A${R} ${R} 0 ${g} 1 ${x1} ${y1}L${x2} ${y2}A${r} ${r} 0 ${g} 0 ${x3} ${y3}Z`; };
    el.innerHTML = `<svg viewBox="0 0 500 500">${cases.map((c, i) => { const [x, y] = xy(i * pas, (R + r) / 2); return `<g data-i="${i}" class="${c.bloque ? 'vide' : ''}"><path d="${secteur(i)}"/>${c.icone || c.svg ? `<g class="dessin" transform="translate(${x - 25} ${y - 25})">${c.svg || icone(c.icone, 50)}</g>` : `<text x="${x}" y="${y + 5}">${echappe(c.nom)}</text>`}${c.detail ? `<text class="det" x="${x}" y="${y + 42}">${echappe(c.detail)}</text>` : ''}</g>`; }).join('')}</svg><div class="moyeu"><small>${echappe(titre)}</small><b></b><span></span><div class="fleches"><button data-v="-1" aria-label="Précédente">‹</button><button data-v="1" aria-label="Suivante">›</button></div></div>`; const fl = el.querySelector('.fleches');
    const G = [...el.querySelectorAll('[data-i]')], b = el.querySelector('.moyeu b'), s = el.querySelector('.moyeu span'); let i = -1, vx = 0, vy = 0;
    const met = (k) => { if (k === i || !cases[k]) return; i = k; G.forEach((g, q) => g.classList.toggle('sel', q === k)); const c = cases[k]; b.textContent = c.nom || ''; s.textContent = [c.detail, c.variantes ? `${(c.v || 0) + 1} sur ${c.variantes.length}` : ''].filter(Boolean).join(' · '); fl.hidden = !c.variantes; this.j.son?.('tic'); };
    const v0 = this.j.vitesse, fin = (valide) => { if (!f.vivante) return; const c = cases[i]; this.ote(f); if (ralenti) this.j.ralenti(v0 === ralenti ? 1 : v0); if (valide && c && !c.bloque) choix(c.variantes ? c.variantes[c.v || 0].cle : c.cle); };
    const vise = (dx, dy) => { vx = vx * 0.8 + dx; vy = vy * 0.8 + dy; const l = Math.hypot(vx, vy); if (l > 80) { vx *= 80 / l; vy *= 80 / l; } if (l < 16) return; met(Math.round(((Math.atan2(vx, -vy) + Math.PI * 2) % (Math.PI * 2)) / pas) % n); };
    const f = this.empile({ el, souris: false, fini, vise, nav: (d) => (d === 'gauche' ? met((i - 1 + cases.length) % cases.length) : d === 'droite' ? met((i + 1) % cases.length) : vise(0, d === 'haut' ? -60 : 60)), valide: () => fin(true), retour: () => fin(false), molette: (k) => { const c = cases[i]; if (c?.variantes) { c.v = ((c.v || 0) + k + c.variantes.length) % c.variantes.length; Object.assign(c, { nom: c.variantes[c.v].nom, detail: c.variantes[c.v].detail }); const q = i; i = -1; met(q); } }, chiffre: (k) => met(k - 1), dehors: () => fin(false) });
    // à la souris, relâcher sur une case la prend ; au doigt aussi, mais une case à plusieurs variantes se montre d'abord (flèches), un second toucher la prend, toucher ailleurs annule
    el.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; const g = e.target.closest?.('[data-i]'); if (g) met(+g.dataset.i); }); el.addEventListener('pointerup', (e) => { const q = e.target.closest?.('[data-v]'); if (q) { f.molette(+q.dataset.v); return; } const g = e.target.closest?.('[data-i]'); if (!g) { if (e.pointerType === 'touch') { const r = el.getBoundingClientRect(); fin(Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2) < r.width * 0.18); /* au milieu : prendre ce qui est montré ; ailleurs : annuler */ } return; } const k = +g.dataset.i, montre = e.pointerType === 'touch' && cases[k]?.variantes && k !== i; met(k); if (!montre) fin(true); }); if (ralenti) this.j.ralenti(ralenti); met(Math.max(0, cases.findIndex((c) => c.cle === courant || c.variantes?.some((q) => q.cle === courant)))); return { vise, valide: () => fin(true), ferme: () => fin(false), el };
  }

  // ---------- boutique : panneau à gauche, la ville reste visible
  boutique({ titre, sous = '', articles, achete, apercu, fini, bouton = 'Partir' }) {
    const el = document.createElement('div'); el.className = 'boutiqueF'; el.setAttribute('role', 'dialog'); const j = this.j; let L = null, liste = articles;
    const dessine = () => { const S = j.partie.save.money, y = el.querySelector('.defile')?.scrollTop || 0; let g = null; el.innerHTML = `<h2>${echappe(titre)}</h2><p>${sous ? echappe(sous) + '<br>' : ''}Tu as <b>${argent(S)}</b></p><div class="defile">${liste.map((a, i) => { const t = a.groupe && a.groupe !== g ? `<h3>${echappe((g = a.groupe))}</h3>` : ''; const non = a.bloque || (!a.achete && a.prix > S); return `${t}<button class="lot${a.choisi ? ' choisi' : ''}" data-k="${i}" ${non ? 'disabled' : ''}>${a.svg || a.icone ? `<i class="${a.svg ? 'dessin' : ''}">${a.svg || icone(a.icone, 26)}</i>` : ''}<b>${echappe(a.nom)}<em>${a.achete ? (a.choisi ? 'Porté' : 'À toi') : a.prix ? argent(a.prix) : a.prix === 0 ? 'Offert' : ''}</em></b>${a.detail || typeof a.bloque === 'string' ? `<small>${echappe(typeof a.bloque === 'string' ? a.bloque : a.detail)}</small>` : ''}${a.teinte ? `<u style="background:${a.teinte}"></u>` : ''}</button>`; }).join('')}</div><button class="boutT" data-k="fin">${echappe(bouton)}</button>`; const d = el.querySelector('.defile'); d.scrollTop = y; if (L) L.met(Math.min(L.i, L.l().length - 1)); };
    dessine(); L = this.liste(el, async (k) => { if (k === 'fin') return api.ferme(); const a = liste[+k]; const r = await achete?.(a.cle, a); if (Array.isArray(r)) liste = r; if (f.vivante) dessine(); }); L.surSel = (k) => k !== 'fin' && apercu?.(liste[+k]?.cle, liste[+k]);
    const f = this.empile({ el, nav: L.nav, valide: L.valide, retour: () => api.ferme(), fini }), api = { maj: (a) => { liste = a || liste; dessine(); }, ferme: () => this.ote(f), el }; L.met(0); return api;
  }

  // ---------- panneau libre
  panneau({ titre = '', contenu = '', boutons = [], large = false, fini, retour = true }) {
    const el = document.createElement('div'); el.className = 'panneauF' + (large ? ' large' : ''); el.setAttribute('role', 'dialog'); el.innerHTML = `<header><h2>${echappe(titre)}</h2>${retour ? '<button class="croix" data-k="croix" aria-label="Fermer">×</button>' : ''}</header><div class="dedans"></div>${boutons.length ? `<footer>${boutons.map((b, i) => `<button class="boutT${i ? ' gris' : ''}" data-k="b${i}">${echappe(b.texte)}</button>`).join('')}</footer>` : ''}`; const d = el.querySelector('.dedans'); d.append(enHtml(contenu));
    const L = this.liste(el, (k) => { if (k === 'croix') return api.ferme(); if (/^b\d+$/.test(k)) { const r = boutons[+k.slice(1)].action?.(api); if (r !== false) api.ferme(); } else api.surClic?.(k); }), f = this.empile({ el, nav: L.nav, valide: L.valide, retour: () => retour && api.ferme(), fini });
    const api = { el: d, cadre: el, ferme: () => this.ote(f), contenu: (c) => { d.replaceChildren(enHtml(c)); L.met(0); }, surClic: null }; L.met(boutons.length ? L.l().length - boutons.length : 0); return api;
  }
  /** mini-jeux : serrure, coffre, fils, code, perçage -> promesse de réussite */
  epreuve(genre, o = {}) { return ouvreEpreuve(this, genre, o); }
}
/** méthodes offertes telles quelles par jeu.ui */
export const PUBLIQUES = ['sousTitre', 'enLigne', 'chrono', 'jauge', 'bandes', 'choix', 'echec', 'roue', 'boutique', 'panneau', 'epreuve'];
