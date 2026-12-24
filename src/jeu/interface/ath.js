// Affichage tête haute : mini-carte, lieu, objectif, compteur, étoiles, argent, messages. Que du HTML, mis à jour seulement quand une valeur change.
import { MiniCarte } from './carte.js';
import { icone } from './icones.js';
import { argent, distance, echappe, borne } from '../outils.js';
import { NOMS_AMBIANCES } from '../temps.js';
import { Trousse, PUBLIQUES } from './trousse.js';
const ETOILE = '<svg viewBox="0 0 24 24"><path d="M12 2.8l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.8 6.1 21l1.2-6.6L2.5 9.8l6.6-.9z"/></svg>';
export const GABARIT = `<div id="ath" class="off">
  <div id="mini"><canvas></canvas><svg viewBox="0 0 204 204"><circle class="rail" cx="102" cy="102" r="99" id="railE"/><circle class="rail" cx="102" cy="102" r="99" id="railB"/><circle id="aEtat" cx="102" cy="102" r="99"/><circle id="aBoost" cx="102" cy="102" r="99"/></svg></div>
  <div id="lieu"><b></b><span></span></div><div id="quartier"></div>
  <div id="haut"><div id="argent"></div><div id="delta"></div><div id="etoiles">${ETOILE.repeat(5)}</div><div id="heure"></div></div>
  <div id="compteur"><b>0</b><span>km/h <i>1</i></span><div id="tours"><u></u></div><div id="reserve"><u></u></div></div>
  <div id="objectif"></div><div id="invite"><kbd></kbd><span></span></div><div id="marque"><span></span></div><div id="temoins"><i></i><i></i><i></i></div>
  <div id="colonne"><div id="fil" aria-live="polite"></div></div><div id="titre"><b></b><span></span></div><div id="fin"><b></b><span></span><strong></strong></div><div id="grand"></div><div id="prime"></div><div id="compte"></div><div id="radio"><b></b><span></span></div>
</div><div id="noir"></div>`;

const ARC = 2 * Math.PI * 99, JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
export class Ath {
  constructor(hote, jeu, fond, { touche = () => 'E', surOffre = () => {} } = {}) {
    hote.insertAdjacentHTML('beforeend', GABARIT); const $ = (s) => hote.querySelector(s); this.$ = $; this.j = jeu; this.actif = true; this.touche = touche; this.surOffre = surOffre; this.e = { ath: $('#ath'), rue: $('#lieu b'), q: $('#lieu span'), quartier: $('#quartier'), argent: $('#argent'), delta: $('#delta'), et: $('#etoiles'), heure: $('#heure'), km: $('#compteur b'), rap: $('#compteur i'), tours: $('#tours u'), obj: $('#objectif'), inv: $('#invite'), marque: $('#marque'), fil: $('#fil'), titre: $('#titre'), fin: $('#fin'), prime: $('#prime'), grand: $('#grand'), compte: $('#compte'), radio: $('#radio'), noir: $('#noir'), aE: $('#aEtat'), aB: $('#aBoost'), res: $('#reserve u'), cpt: $('#compteur'), tem: [...hote.querySelectorAll('#temoins i')] }; this.hote = hote; for (const i of this.e.tem) i.innerHTML = icone('appel', 17);
    this.mini = new MiniCarte($('#mini canvas'), fond, jeu); this.v = {}; this.t = {}; this.tLieu = 0; this.tMini = 0; this.messages = [];
    const arc = (el, a0, a1, f) => { const L = ((a1 - a0) / 360) * ARC; el.style.strokeDasharray = `${Math.max(0.01, L * f)} ${ARC}`; el.style.transformOrigin = '50% 50%'; el.style.transform = `rotate(${a0}deg)`; el.style.opacity = f < 0.01 ? 0 : 1; }; this.arc = arc; arc($('#railE'), 98, 172, 1); arc($('#railB'), 8, 82, 1); this.railB = $('#railB'); this.argent(jeu.partie.save.money, 0);
    this.trousse = new Trousse(hote, jeu, { touche }); $('#colonne').append($('#jauges')); for (const k of PUBLIQUES) this[k] = (...a) => this.trousse[k](...a);
  }
  met(k, el, t) { if (this.v[k] !== t) { this.v[k] = t; el.textContent = t; } }
  montre(v) { this.e.ath.classList.toggle('off', !v); }
  /** petite cinématique : il ne reste que les sous-titres */
  scene(v) { this.hote.classList.toggle('scene', !!v); }
  mode(pied) { this.e.ath.classList.toggle('pied', pied); }
  bref(k, el, cl, s) { clearTimeout(this.t[k]); el.classList.remove(cl); void el.offsetWidth; el.classList.add(cl); if (s) this.t[k] = setTimeout(() => el.classList.remove(cl), s * 1000); }

  // ---------- évènements envoyés par le jeu
  argent(n, d) { this.e.argent.textContent = argent(n); if (d) { this.e.delta.textContent = (d > 0 ? '+' : '−') + argent(Math.abs(d)); this.e.delta.style.color = d > 0 ? '' : 'var(--rouge)'; this.bref('delta', this.e.delta, 'on', 3.2); } }
  etoiles(n) { this.e.et.classList.toggle('on', n > 0); this.e.et.querySelectorAll('svg').forEach((s, i) => s.classList.toggle('on', 4 - i < n)); }
  bulle(html, cl, s) { const f = this.e.fil, b = document.createElement('div'); b.className = 'bulle ' + cl; b.innerHTML = html; f.append(b); while (f.children.length > 3) f.firstChild.remove(); if (s) setTimeout(() => { b.classList.add('sort'); setTimeout(() => b.remove(), 380); }, s * 1000); return b; }
  toast(t, s = 4.2) { if (this.dernier === t && performance.now() - this.tDernier < 2500) return; this.dernier = t; this.tDernier = performance.now(); this.bulle(`<p>${echappe(t)}</p>`, 'note', s); }
  message(de, t, c) { this.messages.unshift({ de, t, c, h: (this.v.heure || '').split(' ').pop() }); if (this.messages.length > 30) this.messages.pop(); this.bulle(`<i style="background:${c}">${echappe(de[0])}</i><b>${echappe(de)}</b><p>${echappe(t)}</p>`, '', 5 + t.length * 0.045); this.j.son?.('sms'); }
  offre(d, qui) { this.bOffre?.remove(); this.bOffre = null; if (!d) return; const [nom, c] = qui; this.bOffre = this.bulle(`<i style="background:${c}">${echappe(nom[0])}</i><b>${echappe(nom)}</b><p>Tu es libre ? ${echappe(d.titre)} : ${echappe(d.desc)}</p><div class="rep"><button data-o="1"><kbd>${this.touche('valide')}</kbd> J’y vais</button><button data-o="0">Plus tard</button></div>`, '', 0); this.bOffre.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => this.surOffre(b.dataset.o === '1'))); }
  mission(m) { if (!m) { this.v.obj = null; this.e.obj.innerHTML = ''; } }
  /** nom de la mission ; attend la fin d'un carton noir (date, « Plus tard ») : jamais deux titres à la fois */
  titreMission(t, qui) { this.e.titre.innerHTML = `<b>${echappe(t)}</b><span>${echappe(qui)}</span>`; if (this.e.noir.classList.contains('on')) this.titreDu = true; else this.bref('titre', this.e.titre, 'on', 3.4); }
  banniere(t, sous, gain) { const f = this.e.fin; f.className = gain !== null && gain !== undefined ? 'ok' : 'ko'; f.innerHTML = `<b>${echappe(t)}</b><span>${echappe(sous || '')}</span>${gain ? `<strong>+${argent(gain)}</strong>` : ''}`; this.bref('fin', f, 'on', 4); }
  /** grand mot au milieu de l'écran : mort, arrestation */
  grand(t, genre = '') { const f = this.e.grand; f.textContent = t; f.className = genre; this.bref('grand', f, 'on', 3); }
  prime(l, v) { this.e.prime.textContent = `${l}  +${v} €`; this.bref('prime', this.e.prime, 'on'); }
  compte(n) { this.e.compte.textContent = n || 'Partez'; this.e.compte.style.fontSize = n ? '' : '17vh'; this.bref('compte', this.e.compte, 'on'); }
  lieu(nom, n, tot, g, tout) { this.titreMission(nom, tout ? `Tous les lieux découverts : +${g} €` : `Lieu découvert, ${n} sur ${tot}`); }
  station(n, t) { this.e.radio.innerHTML = `<b>${echappe(n)}</b><span>${echappe(t || '')}</span>`; this.bref('radio', this.e.radio, 'on', 3); }
  ambiance(n) { this.nomAmb = NOMS_AMBIANCES[n]; }
  fondu(texte, milieu, duree = 0.75) { const n = this.e.noir, T = this.e.titre; n.textContent = texte || ''; n.classList.add('on'); if (T.classList.contains('on')) { T.classList.remove('on'); this.titreDu = true; } return new Promise((ok) => setTimeout(async () => { const J = this.j.J, x = J.x, z = J.z; await milieu?.(); if (Math.hypot(J.x - x, J.z - z) > 40 && !this.j.W.salle) await this.j.arrive?.(); /* on ne rouvre les yeux que sur une image complète */ setTimeout(() => { n.classList.remove('on'); if (this.titreDu) { this.titreDu = false; setTimeout(() => this.bref('titre', T, 'on', 3.4), 700); } ok(); }, duree * 1000); }, 400)); }
  repere() {} garage() {}

  // ---------- à chaque image
  /** objectif libre, hors mission ; null l'efface */
  objectif(texte, detail = '') { this.libre = texte ? { ligne: texte, extra: detail } : null; }
  /** invite posée à la main (les invites ordinaires passent par jeu.invites) */
  invite(touche, texte) { this.inviteLibre = touche ? { touche, texte } : null; this.vInv = undefined; }
  maj(dt) {
    const j = this.j, J = j.J, P = j.partie, e = this.e; this.trousse.maj(dt); this.tMini -= dt; if (this.tMini <= 0) { this.tMini = j.mobile ? 1 / 24 : 1 / 40; this.mini.dessine(dt + this.tMini); const e0 = J.pied && !j.W.salle && j.W.niveauEau ? j.W.niveauEau(J.x, J.z) : null, n = e0 !== null && J.y < e0 - 0.3; if (n !== this.v.nage) { this.v.nage = n; document.documentElement.classList.toggle('dans-eau', n); } }
    if (!J.pied) { this.met('km', e.km, String(Math.round(Math.abs(J.vf || 0) * 3.6))); this.met('rap', e.rap, J.rapport < 0 ? 'R' : J.v < 0.3 && !J.rapport ? 'N' : String(J.rapport)); const r = Math.round(borne(J.regime, 0, 1) * 60) / 60; if (r !== this.v.r) { this.v.r = r; e.tours.style.transform = `scaleX(${r})`; } const b = Math.round(J.boost * 50) / 50; if (b !== this.v.b) { this.v.b = b; e.res.style.transform = `scaleX(${b})`; } const ev = P.hp < 25 ? 'grave' : P.hp < 55 ? 'mal' : ''; if (ev !== this.v.etatV) { this.v.etatV = ev; e.cpt.dataset.etat = ev; } }
    // santé à gauche de la mini-carte, gilet à droite
    const X = J.entite, hp = Math.ceil((X.vie / X.vieMax) * 100), gi = Math.round((X.gilet / X.giletMax) * 100); if (hp !== this.v.hp) { if (hp < (this.v.hp ?? 0) - 2) this.bref('mal', e.ath, 'touche', 0.5); this.v.hp = hp; this.arc(e.aE, 98, 172, hp / 100); e.aE.style.stroke = hp < 30 ? 'var(--rouge)' : ''; } if (gi !== this.v.gi) { this.v.gi = gi; this.arc(e.aB, 8, 82, gi / 100); this.railB.style.opacity = gi > 0 ? 1 : 0; }
    if (j.police.etoiles) { const c = j.police.etat === 'recherche'; if (c !== this.v.ch) { this.v.ch = c; e.et.classList.toggle('cherche', c); } }
    this.tLieu -= dt; if (this.tLieu <= 0) {
      this.tLieu = 0.35; const l = j.W.lieu(J.x, J.z); this.met('rue', e.rue, l.rue); this.met('q', e.q, l.quartier + (l.arr ? ', ' + l.arr.replace(' arrondissement', '') : '')); if (l.quartier !== this.v.quart) { const ax = this.v.quart; this.v.quart = l.quartier; if (ax && performance.now() - (this.tQ || 0) > 15000) { this.tQ = performance.now(); e.quartier.innerHTML = `${echappe(l.quartier)}<small>${echappe(l.arr)}</small>`; this.bref('quart', e.quartier, 'on', 2.6); } }
      const h = Math.floor(j.heure), m = Math.floor((j.heure % 1) * 60 / 5) * 5; this.met('heure', e.heure, `${JOURS[j.jourSemaine]} ${h}:${m < 10 ? '0' : ''}${m}`);
    }
    // objectif
    const M = P.m || this.libre, L = M ? M.ligne : null, d = P.cible ? (P.route ? P.route.len : Math.hypot(P.cible.x - J.x, P.cible.z - J.z)) : null, txt = L ? L + '|' + (M.extra || '') + '|' + (d !== null ? distance(d) : '') : null; if (txt !== this.v.obj) { this.v.obj = txt; e.obj.innerHTML = L ? `<p>${echappe(L).replace(/: (.+?)( \(|$)/, ': <em>$1</em>$2')}</p><small>${echappe([d !== null ? distance(d) : '', M.extra].filter(Boolean).join(' · '))}</small>` : ''; }
    // invite
    { const i = j.invites.courante, L = this.inviteLibre, montre = L || (i && !j.sceneActive && (J.pied || i.t !== 'sortir' || (P.cible && P.optBut?.pied && J.v < 0.4)) ? i : null), t = montre ? montre.texte : ''; if (t !== this.vInv) { this.vInv = t; if (montre) { e.inv.children[0].textContent = montre.touche || this.touche('action'); e.inv.children[1].textContent = t; } e.inv.classList.toggle('on', !!montre); } }
    this.marqueur(); this.temoins();
  }
  /** point du monde -> pixels de l'écran, ou null s'il est derrière ou dehors */
  projette(x, y, z) { const v = this.vec || (this.vec = new this.j.THREE.Vector3()); v.set(x, y, z).project(this.j.camera); if (v.z > 1 || v.z < -1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) return null; v.x = ((v.x + 1) / 2) * innerWidth; v.y = ((1 - v.y) / 2) * innerHeight; return v; }
  /** au-dessus de chaque témoin qui téléphone : le temps qu'il reste avant que la police sache */
  temoins() { const l = this.j.loi?.temoins.l; if (!l) return; for (let i = 0; i < 3; i++) { const el = this.e.tem[i], t = l[i], p = t && t.dit && !this.j.photo?.ouvert && !this.j.sceneActive && this.j.W.voit(this.j.camera.position.x, this.j.camera.position.z, t.e.x, t.e.z) ? this.projette(t.e.x, (t.e.y || 0) + (t.v ? 1.9 : 2.15), t.e.z) : null; if (!!p !== !!this.v['tem' + i]) { this.v['tem' + i] = !!p; el.classList.toggle('on', !!p); } if (p) { el.style.transform = `translate(${p.x | 0}px, ${p.y | 0}px) translate(-50%, -100%)`; el.style.setProperty('--p', (1 - t.t / t.duree).toFixed(2)); } } }
  /** repère de l'objectif, projeté à l'écran */
  marqueur() {
    const j = this.j, c = j.partie.cible || j.partie.repere, m = this.e.marque; if (!c || j.photo?.ouvert) { m.classList.remove('on'); return; } const d = Math.hypot(c.x - j.J.x, c.z - j.J.z), v = this.vec || (this.vec = new j.THREE.Vector3()); if (d < 5) { m.classList.remove('on'); return; } v.set(c.x, (c.yy = c.yyFin ? c.yy : ((c.yyFin = j.W.relief.fin?.(c.x, c.z) !== false), j.W.h(c.x, c.z))) + 2.4 + Math.min(14, d * 0.03), c.z).project(j.camera); const der = v.z > 1 || v.z < -1; const w = innerWidth, h = innerHeight; let x = v.x, y = -v.y; if (v.z > 1) { x = -x; y = 1; } const dehors = der || Math.abs(x) > 0.92 || Math.abs(y) > 0.86; if (dehors) { m.classList.remove('on'); return; }
    m.classList.add('on'); m.style.transform = `translate(${((x + 1) / 2) * w}px, ${((y + 1) / 2) * h}px) translate(-50%, -100%)`; const t = distance(d); if (t !== this.v.md) { this.v.md = t; m.firstElementChild.textContent = t; }
  }
}
