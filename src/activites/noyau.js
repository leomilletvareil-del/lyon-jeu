// Cœur des activités : épingles (carte, mini-carte, halo dans la rue, invite E), lancement d'une activité comme un récit caché, records, petites aides communes.
//   A.epingle({ cle, nom, sous, ic, x, z, heure: [22, 5], si, texte, action, r })   A.joue({ id, titre, recit })   A.record(cle, valeur, 'haut' | 'bas')
// Tout ce qui se place dans la ville vient d'un vrai lieu (terrain, belvédère, quai…) ou d'un lieu inventé de l'équipe INTÉRIEURS : jamais à la place d'un vrai commerce.
import * as THREE from 'three';
import { brancheCarte } from './carte.js';
import { TRACES } from '../jeu/interface/icones.js';
import { Ecran } from './ecran.js';
import { Commandes } from './commandes.js';

export const TEINTE = '#c98a3c', FERMEE = '#5a5348';              // orange lyonnais des activités, plus sourd quand c'est fermé
export const borne = (v, a, b) => (v < a ? a : v > b ? b : v), lisse = (t) => { t = borne(t, 0, 1); return t * t * (3 - 2 * t); }, mele = (a, b, t) => a + (b - a) * t;
export const ecartAngle = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2; return d; };
export const auHasard = (l, r = Math.random) => l[Math.floor(r() * l.length)];
export const gauss = (r = Math.random) => Math.sqrt(-2 * Math.log(Math.max(1e-9, r()))) * Math.cos(2 * Math.PI * r());
export const dansHeures = (h, plage) => { if (!plage) return true; const [a, b] = plage; return a < b ? h >= a && h < b : h >= a || h < b; };
export const euros = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g, ' ') + ' €';
// icônes ajoutées à celles du jeu, même trait, 24 x 24
Object.assign(TRACES, {
  courbe: 'M3 3h2.2v15.8H21V21H3zm4.6 11.6 4-5.2 3.1 2.9 4.5-6.6 1.9 1.3-6 8.8-3.2-3-2.6 3.3z',
  boutique: 'M4.500 9.500 6 5h12l1.500 4.500M5.800 11.500V19h12.400v-7.500M4.500 9.500a2.500 2.500 0 0 0 5 0 2.500 2.500 0 0 0 5 0 2.500 2.500 0 0 0 5 0M10 19v-4.500h4V19',
  boule: 'M12 5.5a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13zM6 10.200c3.800 1.500 8.200 1.500 12 0M6 13.800c3.800 1.500 8.200 1.500 12 0', velo: 'M6.500 13a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM17.500 13a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM6.500 16.500 9.500 9h5l3 7.500M9.500 9l3 7.500h-6M14.500 9l-2 7.500M13 6h2.500M8 7.500h3',
  flechette: 'M12 4.500a7.500 7.500 0 1 0 0 15 7.500 7.500 0 0 0 0-15zM12 9.500a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM12 12l7-7M17 4.500V7h2.500', bras: 'M5 19v-6l4-3 2.500 1.500L15 9l4 2v8M9 10V6.500a1.500 1.500 0 0 1 3 0M12 11V5.500a1.500 1.500 0 0 1 3 0V9', parachute: 'M4 11a8 7 0 0 1 16 0zM4 11l8 8.500 8-8.500M9.300 11l2.700 8.500 2.700-8.500M9.300 11C9.300 7 10.500 4 12 4s2.700 3 2.700 7',
  haltere: 'M4 9.500v5M6.500 7.500v9M17.500 7.500v9M20 9.500v5M6.500 12h11', fresque: 'M4 5h16v11H4zM4 16v3M20 16v3M7 13l3-4 2.500 3L15 9.500l2.500 3.500', lumignon: 'M8 11h8l-1 8.500H9zM12 11V8.500M12 3.500c1.600 1.700 1.600 3.600 0 5-1.600-1.400-1.600-3.300 0-5z', ciseaux: 'M7 5l9 11M17 5 8 16M7 15.500a2.300 2.300 0 1 0 0 4.500 2.300 2.300 0 0 0 0-4.500zM17 15.500a2.300 2.300 0 1 0 0 4.500 2.300 2.300 0 0 0 0-4.500z',
  veste: 'M9 4.500 5 7v12.500h14V7l-4-2.500a3.500 3.500 0 0 1-6 0zM12 8.500v11M5 12h2.500M16.500 12H19', aiguille: 'M18.500 5.500 9 15M18.500 5.500l-1.500 5-4-4zM9 15l-2 .5-.5 2 2-.5zM6.500 17.500 4.500 19.500', immeuble: 'M6 20V5h12v15M4 20h16M9 8.500h1.500M13.500 8.500H15M9 12h1.500M13.500 12H15M10.500 20v-4h3v4', bourse: 'M4 18.500 9 12l3.500 3L20 6.500M15.500 6.500H20V11M4 20.500h16', banque: 'M4 9.500 12 5l8 4.500zM5 19.500h14M6.500 9.500v7.500M10.200 9.500v7.500M13.800 9.500v7.500M17.500 9.500v7.500', plaque: 'M4 7.500h16v9H4zM7 10.500h10M8.500 13.500h7', panorama: 'M3.500 17.500 9 9l3.500 5 2.500-3 5.500 6.500zM17 5.500a1.700 1.700 0 1 0 0 3.400 1.700 1.700 0 0 0 0-3.400z', scooter: 'M6.500 15a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM17.500 15a2.500 2.500 0 1 0 0 5 2.500 2.500 0 0 0 0-5zM9 17.500h6c0-3 1-5 2-6.500L15.500 5H13M4 13.500h6v4', jeton: 'M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 5v2.500M12 16.500V19M5 12h2.500M16.500 12H19',
});
const VU = 95, OUBLI = 130;                                       // distance où naît et meurt le halo d'une épingle

export class Noyau {
  constructor(jeu) {
    this.jeu = jeu; this.l = new Map(); this.halos = new Map(); this.records = {}; this.modules = new Map(); this.t = 0; this.fins = []; this.ecran = new Ecran(jeu); this.cmd = new Commandes(jeu, this.ecran); this.courante = null; this.faits = {};
    this.fins.push(jeu.invites.ajoute((J) => this.propose(J)), jeu.bus.on('mission', (e) => { if (String(e.id).startsWith('act:') && e.etat !== 'debut' && e.etat !== 'reprise') this.courante = null; })); this.inv = { texte: '', d: 0, priorite: 0.5, action: () => {} }; brancheCarte(jeu, this);
  }
  // ---------- épingles
  /** o : { cle, nom, sous, ic, x, z, y?, heure?, si?(), texte?, action?, r?, halo?, colle?, couleur?, voiture? (peut se lancer au volant), carte? (faux : invisible sur la carte), loin? } ; rend { retire(), maj(o) } */
  epingle(o) { const q = Object.defineProperties({ ic: 'manette', r: 2.6, halo: 1.1, sous: '' }, Object.getOwnPropertyDescriptors(o)); /* nom, couleur ou action peuvent changer d'eux-mêmes (get) */ this.l.set(q.cle, q); this.tV = 0; q.retire = () => { this.l.delete(q.cle); this.eteint(q); this.tV = 0; }; return q; }
  ouverte(q) { return dansHeures(this.jeu.heure, q.heure); }
  /** épingles montrées en ce moment, relues toutes les secondes */
  get visibles() { const t = this.jeu.temps; if (!this.lv || t - this.tV > 1 || t < this.tV) { this.tV = t; this.lv = []; const W = this.jeu.W; for (const q of this.l.values()) if (W.dedans(q.x, q.z) && (!q.si || q.si())) this.lv.push(q); } return this.lv; }
  /** ce que lisent la mini-carte et la grande carte */
  points() { return this.visibles.filter((q) => q.carte !== false).map((q) => { const o = this.ouverte(q); return { x: q.x, z: q.z, ic: q.ic, c: q.couleur || (o ? TEINTE : FERMEE), r: 8, nom: q.nom, sous: this.fiche(q, o), min: q.min || 0, colle: q.colle, epingle: q }; }); }
  fiche(q, o = this.ouverte(q)) { const s = typeof q.sous === 'function' ? q.sous() : q.sous; return [s, o || !q.heure ? '' : `Ouvert de ${this.dit(q.heure[0])} à ${this.dit(q.heure[1])}.`].filter(Boolean).join(' '); }
  dit(h) { h = ((h % 24) + 24) % 24; const m = Math.round((h % 1) * 60); return h === 0 ? 'minuit' : `${Math.floor(h)} h${m ? ' ' + String(m).padStart(2, '0') : ''}`; }
  propose(J) {
    const P = this.jeu.partie; if (P.m || this.jeu.W.salle || !this.lv) return null; let b = null, bd = 1e9; for (const q of this.lv) { if (!q.action || (!J.pied && !q.voiture)) continue; const d = Math.hypot(q.x - J.x, q.z - J.z), r = J.pied ? q.r : Math.max(q.r, 12); /* en voiture, on s'arrête au bord de la chaussée */ if (d < r && d < bd && (q.y === undefined || Math.abs(q.y - J.y) < 3) && (J.pied || this.jeu.V.vitesse < 4)) { bd = d; b = q; } }
    if (!b) return null; const o = this.ouverte(b), i = this.inv; i.d = bd; i.priorite = b.priorite ?? 0.5; i.texte = o ? (typeof b.texte === 'function' ? b.texte() : b.texte) || b.nom : `${b.nom} : reviens à ${this.dit(b.heure[0])}`; i.action = () => { if (!o) { this.jeu.ui.toast(this.fiche(b, false)); return; } if (this.jeu.police?.etoiles > 0 && b.police !== true) { this.jeu.ui.toast('Pas avec la police sur le dos.'); return; } b.action(b); }; return i;
  }
  allume(q) { const R = this.jeu.reperes; if (!R?.halo || this.halos.has(q) || !q.halo) return; const h = R.halo(0xd9a25a, q.halo); h.material.fragmentShader = h.material.fragmentShader.replace('pow(h,', 'pow(max(h, 0.0),'); /* sans cela, des tirets blancs en haut du halo */ h.scale.y = 0.55; h.visible = true; h.position.set(q.x, (q.y ?? this.jeu.W.h(q.x, q.z)) - 0.05, q.z); this.halos.set(q, h); }
  eteint(q) { const h = this.halos.get(q); if (!h) return; this.halos.delete(q); this.jeu.reperes.groupe.remove(h); h.geometry.dispose(); h.material.dispose(); }

  // ---------- lancer une activité : un récit caché de la liste des missions, avec toutes les règles d'une mission (mort, police, objets rangés à la fin)
  joue({ id, titre, recit, icone = 'O', de = null, reprise = false }) { const P = this.jeu.partie; if (P.m) { this.jeu.ui.toast('Une chose à la fois : tu es déjà en mission.'); return false; } const d = { id: 'act:' + id, titre, icone, de, genre: reprise ? 'annexe' : 'activite', cachee: true, une: false, desc: '', recit }; P.inscris({ missions: [d] }); this.courante = id; const ok = P.lance(d.id); if (!ok) this.courante = null; return ok; }
  /** annonce la fin d'une activité, à la place de « Mission réussie » */
  banniere(titre, texte, gain = 0, ok = gain > 0) { this.jeu.ui.banniere(titre, texte, ok ? gain : null); this.jeu.son?.(ok ? 'reussite' : 'echec'); }
  /** garde un record ; sens : 'haut' (le plus grand gagne) ou 'bas' ; vrai s'il est battu */
  record(cle, v, sens = 'haut') { const a = this.records[cle]; if (a !== undefined && (sens === 'haut' ? v <= a : v >= a)) return false; this.records[cle] = v; return true; }
  fait(cle, n = 1) { return (this.faits[cle] = (this.faits[cle] || 0) + n); }
  paie(n, raison) { return this.jeu.partie.paie(n, raison); }
  get argent() { return this.jeu.save.money || 0; }
  /** fait parler quelqu'un (acteur, ou { nom, voix } pour une voix seule) : sous-titre, lèvres, file d'attente du jeu ; rend la réplique, dont `fini` passe à vrai */
  parle(a, texte, { duree, urgent = false, cle = null } = {}) { const muets = (this.levres ||= new WeakMap()); let q = a; if (a?.parle && a.entite) { q = muets.get(a); if (!q) muets.set(a, (q = Object.create(a, { parle: { value: (t, o) => a.parle(t, { ...o, muet: true }) } }))); } return this.jeu.dialogues.dis({ cle: a?.qui || null, nom: a?.nom || '', voix: a?.voix, acteur: a?.entite ? q : null }, texte, { duree, urgent, cle }); }
  /** le personnage que l'on joue dit quelque chose */
  moi(texte, o = {}) { const p = this.jeu.personnages?.courant; return this.jeu.dialogues.dis({ cle: p?.cle || 'moi', nom: p?.nom || 'Moi', voix: p?.voix, acteur: null }, texte, o); }
  /** porte d'un lieu de l'équipe INTÉRIEURS, vue de la rue */
  porte(cle) { const l = this.jeu.interieurs?.lieu?.(cle); return l ? { x: l.x + Math.sin(l.cap) * 1.4, z: l.z + Math.cos(l.cap) * 1.4, cap: l.cap, lieu: l } : null; }

  // ---------- aides d'image
  /** matière lumineuse simple (anneaux, tracés d'aide) : mêmes réglages que les halos du jeu */
  lueur(couleur, { force = 1, additif = true, cote = THREE.DoubleSide, profondeur = true } = {}) { const c = new THREE.Color(couleur); return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: profondeur, side: cote, blending: additif ? THREE.AdditiveBlending : THREE.NormalBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, uniforms: { c: { value: c }, k: { value: force } }, vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 c; uniform float k; void main(){ gl_FragColor = vec4(c * k, min(1.0, k)); }' }); }
  /** matière ordinaire, éclairée comme le reste de la ville */
  matiere(p) { const m = new THREE.MeshStandardMaterial(p); try { this.jeu.ctx.mat.prepare?.(m); } catch (e) { console.warn('[activités] matière', e.message); } return m; }
  get image() { return typeof document !== 'undefined' && !!this.jeu.scene?.add; }

  // ---------- modules
  ajoute(nom, s) { this.modules.set(nom, s); }
  get(nom) { return this.modules.get(nom); }
  panne(nom, s, e, ou) { s.pannes_ = (s.pannes_ || 0) + 1; if (s.pannes_ === 1) console.error(`[activités] « ${nom} », ${ou} :`, e.stack || e); if (s.pannes_ > 3) { console.error(`[activités] « ${nom} » écartée`); this.modules.delete(nom); } }
  maj(dt) {
    if (this.cmd.actif && this.jeu.partie.tOffre < 12) this.jeu.partie.tOffre = 12; /* personne ne propose de travail au milieu d'une partie */ this.cmd.maj(dt); this.ecran.maj(dt); for (const [nom, s] of this.modules) if (s.maj) try { s.maj(dt); if (s.pannes_) s.pannes_ = 0; } catch (e) { this.panne(nom, s, e, 'maj'); }
    if ((this.t -= dt) > 0) return; this.t = 0.4; const J = this.jeu.J, libre = !this.jeu.partie.m && !this.jeu.W.salle && !this.jeu.sceneActive, V = this.visibles;
    for (const q of V) { const d = Math.hypot(q.x - J.x, q.z - J.z); if (libre && d < VU && this.ouverte(q)) this.allume(q); } for (const [q, h] of this.halos) { const d = Math.hypot(q.x - J.x, q.z - J.z); if (!libre || d > OUBLI || !V.includes(q) || !this.ouverte(q)) this.eteint(q); else { h.material.uniforms.t.value = this.jeu.temps; h.material.uniforms.k.value = 0.55; if (!q.poseFine && this.jeu.W.relief.fin?.(q.x, q.z) !== false) { q.poseFine = true; h.position.y = (q.y ?? this.jeu.W.h(q.x, q.z)) - 0.05; } } }
  }
  sauve() { const o = { v: 1, records: this.records, faits: this.faits }; for (const [nom, s] of this.modules) if (s.sauve) try { o[nom] = s.sauve(); } catch (e) { console.error(`[activités] « ${nom} », sauvegarde :`, e.stack || e); } return o; }
  charge(o) { this.records = o.records || {}; this.faits = o.faits || {}; for (const [nom, s] of this.modules) if (s.charge && o[nom]) try { s.charge(o[nom]); } catch (e) { console.error(`[activités] « ${nom} », reprise :`, e.stack || e); } }
  dispose() { for (const f of this.fins) f(); for (const q of [...this.halos.keys()]) this.eteint(q); for (const [, s] of this.modules) try { s.dispose?.(); } catch { /* fin de partie */ } this.ecran.dispose(); this.cmd.dispose(); }
}
