// Musiques enregistrées, lues au fil de l'eau (balise audio : rien n'est décodé d'avance) : thèmes de l'histoire, poursuite qui monte avec les étoiles, six radios. Sans fichier, la radio calculée du jeu continue comme avant.
//   assets/son/musique/musique.json : { histoire: { cle: { f, s, bpm } }, radios: { station: [{ f, a: interprète, t: titre, s }] } }
import { NOMS, MISSIONS } from './partition.js';
/** un morceau, téléchargé en entier (1 à 2 Mo) puis lu depuis la mémoire : le site ne sait pas envoyer un bout de fichier, et Safari refuse de lire un son sans cela. On en garde six. */
const MORCEAUX = new Map(), lecteurs = new Set();
function morceau(url) {
  let p = MORCEAUX.get(url); if (p) { MORCEAUX.delete(url); MORCEAUX.set(url, p); return p; }
  p = fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => URL.createObjectURL(new Blob([b], { type: 'audio/mpeg' }))).catch((e) => { console.warn('[son] musique', url, e.message); MORCEAUX.delete(url); return null; }); MORCEAUX.set(url, p);
  if (MORCEAUX.size > 6) for (const [k, q] of MORCEAUX) { if (MORCEAUX.size <= 6) break; if (k === url || [...lecteurs].some((l) => l.url === k)) continue; MORCEAUX.delete(k); q.then((u) => u && URL.revokeObjectURL(u)); } return p;
}
class Lecteur {                                                   // une balise, une prise, un volume
  constructor(ac, sortie) { this.ac = ac; const a = (this.a = new Audio()); a.preload = 'auto'; a.playsInline = true; this.g = ac.createGain(); this.g.gain.value = 0; this.s = ac.createMediaElementSource(a); this.s.connect(this.g).connect(sortie); this.url = null; this.n = 0; lecteurs.add(this); }
  joue(url, { v = 1, boucle = false, a = 0, fondu = 0.8 } = {}) {
    clearTimeout(this.h); this.v = v; const va = () => { this.a.loop = boucle; if (a) try { this.a.currentTime = a; } catch { /* pas encore prêt */ } if (!this.arrete) this.a.play().catch(() => {}); this.g.gain.setTargetAtTime(this.v, this.ac.currentTime, fondu / 3); };
    if (this.url === url && this.charge) return va(); this.url = url; this.charge = false; const n = ++this.n; morceau(url).then((u) => { if (n !== this.n || !u) return; this.charge = true; this.a.src = u; if (a) this.a.addEventListener('loadedmetadata', () => { if (n === this.n) try { this.a.currentTime = a; } catch { /* tant pis : du début */ } }, { once: true }); va(); });
  }
  baisse(fondu = 1, vide = true) { this.v = 0; this.g.gain.setTargetAtTime(0, this.ac.currentTime, fondu / 3); clearTimeout(this.h); const n = this.n; this.h = setTimeout(() => { if (n !== this.n) return; this.a.pause(); if (vide) { this.n++; this.url = null; this.charge = false; this.a.removeAttribute('src'); this.a.load(); } }, fondu * 1500 + 100); }
  volume(v, tc = 0.4) { if (Math.abs(v - (this.v ?? 0)) < 0.01) return; this.v = v; this.g.gain.setTargetAtTime(v, this.ac.currentTime, tc); }
  pause(oui) { this.arrete = oui; if (!this.url || !this.charge) return; if (oui) this.a.pause(); else this.a.play().catch(() => {}); }
}
export class Musique {
  constructor(jeu, sys) { this.jeu = jeu; this.sys = sys; this.base = (jeu.base || '') + 'assets/son/musique/'; this.som = null; this.cle = null; this.voulue = null; this.mission = null; this.t = 0; this.vus = {}; this.fins = []; }
  async charge() { try { const r = await fetch(this.base + 'musique.json'); if (r.ok) this.som = await r.json(); } catch { /* radio calculée */ } return !!this.som; }
  /** une fois le mixage monté */
  monte() {
    const M = this.sys.mix, S = this.sys.S, ac = M.ac, on = (n, f) => this.fins.push(this.jeu.bus.on(n, f)); this.l = [new Lecteur(ac, M.musique), new Lecteur(ac, M.musique)]; this.i = 0; this.gRadio = ac.createGain(); this.gRadio.connect(S.radio?.out || M.musique); this.lr = new Lecteur(ac, this.gRadio); this.lr.a.addEventListener('ended', () => this.suivant()); this.fm = ac.createBiquadFilter(); this.fm.type = 'lowpass'; const h = ac.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 160; this.fm.connect(h).connect(M.lieux); this.lm = new Lecteur(ac, this.fm); this.lm.a.addEventListener('ended', () => { this.lm.fini = true; }); this.branche(S.radio);
    on('musique', (e) => { this.voulue = e.nom ? NOMS[e.nom] || (this.som?.histoire?.[e.nom] ? e.nom : null) : null; this.t = 0; }); on('mission', (e) => { this.mission = /reussi|echec|abandon/.test(String(e.etat)) ? null : e.id; this.voulue = null; this.choisie = null; this.t = 0; }); on('antenne', (e) => { this.parole = !!e.actif; });
  }
  /** prend la suite de la radio calculée quand la station a de vrais disques */
  branche(R) {
    if (!R || !this.som?.radios || R.vrai) return; R.vrai = true; const regle = R.regle.bind(R), arrete = R.arrete.bind(R); R.arrete = () => { arrete(); this.lr.baisse(0.4); this.station = null; };
    R.regle = (i) => { this.choisie = this.mission; const s = R.stations[i]; if (!s || !this.som.radios[s.nom]?.length) { this.lr.baisse(0.3); this.station = null; return regle(i); } R.arrete(); R.i = i; R.s = s; this.station = s; this.suivant(); }; if (R.i >= 0) R.regle(R.i);
  }
  /** disque suivant : jamais un des trois derniers ; on prend le premier en route, comme une vraie radio */
  suivant() { const s = this.station, L = s && this.som.radios[s.nom]; if (!L) return; const v = (this.vus[s.nom] ||= []), neuf = !v.length; let k = 0; for (let n = 0; n < 30; n++) { k = Math.floor(Math.random() * L.length); if (!v.includes(k)) break; } v.push(k); while (v.length > Math.min(5, L.length - 2)) v.shift(); const d = L[k]; this.disque = d; this.lr.joue(this.base + d.f, { v: 1, a: neuf ? Math.random() * Math.max(0, d.s - 45) : 0, fondu: 0.6 }); this.sys.S.radio.surTitre(s.nom, `${d.a}, « ${d.t} »`); }
  /** ce qu'il faudrait entendre maintenant : [morceau, volume] */
  choix() {
    const j = this.jeu, n = j.police?.etoiles || j.loi?.n || 0, H = this.som.histoire; if (n > 0) return [n >= 4 ? 'poursuite_3' : n >= 2 ? 'poursuite_2' : 'poursuite_1', n >= 2 ? 0.85 : 0.55]; if (this.voulue === 'poursuite') return ['poursuite_2', 0.8]; if (this.voulue && H[this.voulue]) return [this.voulue, 0.7];
    const M = this.mission && MISSIONS[this.mission]; if (!M) return [null, 0]; const m = M.map((c) => (c && !H[c] ? SECOURS[c] || c : c)); const feu = j.temps - (this.tFeu ?? -99) < 14; if (feu && m[1]) return [m[1], 0.75]; const auto = M[2] && this.choisie !== this.mission ? M[2] : null; this.coupe = !j.J.pied && !!auto; if (!j.J.pied && !j.sceneActive) return auto === 'theme' ? [m[0], 0.42] : [null, 0]; return [m[0], j.sceneActive ? 0.3 : 0.38];
  }
  maj(dt) {
    if (!this.som || !this.l) return; if ((this.tL = (this.tL || 0) - dt) <= 0) { this.tL = 0.6; this.lieu(); } if (this.lr.url) { this.gRadio.gain.setTargetAtTime((this.cle && this.v > 0.5) || (this.coupe && this.mission) ? 0 : 1, this.sys.mix.ac.currentTime, 0.6); } if ((this.t -= dt) > 0) return; this.t = 0.5; const [c, v] = this.choix(); this.v = v;
    if (c === this.cle) { if (c) { const L = this.l[this.i], q = this.som.histoire[c]; if (L.url && q.s > 20 && L.a.currentTime > q.s - 2.4) { L.baisse(1.7); this.i ^= 1; this.l[this.i].joue(this.base + q.f, { v, boucle: true, fondu: 1.4 }); } /* reprise en fondu : on n’entend pas la boucle */ else L.volume(v); } return; } const d = c && this.som.histoire[c]; if (c && !d) return; const av = this.som.histoire[this.cle], a = this.l[this.i]; let ou = 0; if (d && av && d.bpm === av.bpm && a.url) ou = a.a.currentTime % d.s;                              // poursuites : même tempo, on change d'orchestre sans perdre la mesure
    if (c?.startsWith('poursuite')) for (const k of ['poursuite_1', 'poursuite_2', 'poursuite_3']) if (this.som.histoire[k]) morceau(this.base + this.som.histoire[k].f);                        // les trois degrés sont prêts : la musique monte sans attendre
    this.cle = c; if (a.url) a.baisse(c ? 1.6 : 3.2); if (d) { this.i ^= 1; this.l[this.i].joue(this.base + d.f, { v, boucle: true, a: ou, fondu: c.startsWith('poursuite') ? 0.7 : 2.4 }); }
  }
  /** la musique du lieu, dans un petit haut-parleur au plafond : bouchons, bars, commerces ; elle s'efface devant celle de l'histoire */
  lieu() {
    const g = this.jeu.J.salle, A = g && !this.cle ? LIEUX.find(([r]) => r.test(g)) || null : null, L = A && this.som.radios?.[A[1]]; if (A === this.amb && (!A || !this.lm.fini)) return; const change = A !== this.amb; this.amb = A;
    if (!A || !L?.length) { if (this.lm.url) this.lm.baisse(0.8); return; }
    this.lm.fini = false; this.fm.frequency.value = A[3]; const d = L[Math.floor(Math.random() * L.length)]; this.lm.joue(this.base + d.f, { v: A[2], a: change ? Math.random() * Math.max(0, d.s - 40) : 0, fondu: 1 });
  }
  tir() { this.tFeu = this.jeu.temps; }
  pause(oui) { for (const l of [...(this.l || []), this.lr, this.lm]) l?.pause(oui); }
  /** dans le premier geste, sur iPhone : une balise ne peut jouer que si un doigt l'a lancée une fois */
  deverrouille() { if (this.libre || !this.l) return; this.libre = true; for (const l of [...this.l, this.lr, this.lm]) if (!l.url) { l.a.src = MUET; l.a.play().then(() => { if (!l.url) l.a.pause(); }).catch(() => {}); } }
  dispose() { for (const f of this.fins) f(); for (const l of [...(this.l || []), this.lr, this.lm]) l?.a.pause(); }
}
/** lieu, station, volume, étouffement */
const LIEUX = [[/^bouchon_|^bar_(navettes|pied_marin|franc_jeu)/, 'Bouchon Swing', 0.2, 3800], [/discotheque/, 'Quatre Heures', 0.9, 11000], [/bar_velours|casino|hotel_/, 'Bouchon Swing', 0.24, 5000], [/^superette|fripes|valcourt|crampon|bitume|salle_sport/, 'Saône FM', 0.13, 3200], [/^salon|barbier|meche|tatoueur|^garage/, 'Radio Traboule', 0.15, 3200]];
const SECOURS = { tension: 'infiltration', interrogatoire: 'enquete', casse_matinee: 'infiltration', casse_artistes: 'infiltration', combat: 'poursuite_2', toits: 'poursuite_2', deuil: 'theme_nuit', final: 'theme' };      // un thème pas encore composé
const MUET = 'data:audio/mpeg;base64,//MUxAAAAANIAAAAAExBTUUzLjEwMFVV//MUxAsAAANIAAAAAFVVVVVVVVVVVVVV//MUxBYAAANIAAAAAFVVVVVVVVVVVVVV//MUxCEAAANIAAAAAFVVVVVVVVVVVVVV//MUxCwAAANIAAAAAFVVVVVVVVVVVVVV//MUxDcAAANIAAAAAFVVVVVVVVVVVVVV//MUxEIAAANIAAAAAFVVVVVVVVVVVVVV';
