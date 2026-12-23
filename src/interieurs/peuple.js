// Employés, clients et gardes d'un lieu : de quoi ne jamais entrer dans une pièce vide. Les missions les remplacent par I.peuple(cle, false).
const QUI = { superette: [1, 2], armurerie: [1, 1], vetements: [1, 2], coiffeur: [1, 1], tatoueur: [1, 0], garage: [1, 0], bouchon: [1, 4], bar: [1, 3], bijouterie: [1, 1, 1], banque: [3, 4, 2], casino: [0, 4, 3], musee: [0, 3, 3], hopital: [1, 2], commissariat: [1, 1], sport: [1, 2], discotheque: [0, 3, 2], metro: [0, 2], theatre: [0, 0] };
const TENUE = { superette: 'homme', armurerie: 'homme', vetements: 'femme', coiffeur: 'femme', tatoueur: 'femme', garage: 'homme', bouchon: 'serveur', bar: 'serveur', bijouterie: 'femme', banque: 'femme', sport: 'homme', hopital: 'secours', commissariat: 'police' };
export class Peuple {
  constructor(jeu, o) { this.jeu = jeu; Object.assign(this, o); this.regles = new Map(); this.l = new Map(); this.t = 0; }
  gens(c) { return this.l.get(c) || { employe: null, clients: [], gardes: [] }; }
  regle(c, o, courant) { if (!c) return; this.regles.set(c, o); if (courant?.cle === c) { this.vide(courant); this.entre(courant); } }
  cree(e, nom, avatar, o = {}) { const p = this.pt(e.cle, nom); if (!p || !e.plan.points[nom] || !this.jeu.acteurs?.cree) return null; try { const a = this.jeu.acteurs.cree({ avatar, habits: {}, x: p.x, y: p.y, z: p.z, cap: p.cap, camp: 'civil', nom: o.nom || null, vie: 100, garde: true, ...o }); if (a) { a.base = p; a.poste = nom; } return a; } catch (x) { console.error('[interieurs] acteur', nom, x.stack || x); return null; } }
  entre(e) {
    const r = this.regles.get(e.cle); if (r === false) return; const q = QUI[e.l.genre] || [0, 0], g = { employe: null, clients: [], gardes: [] }, nE = r?.employe === false ? 0 : q[0], nC = r?.clients ?? q[1] ?? 0, nG = r?.gardes ?? q[2] ?? 0, camp = r?.camp || 'civil';
    const P = Object.keys(e.plan.points); if (nE) { g.employe = this.cree(e, e.plan.points.employe ? 'employe' : 'employe_1', TENUE[e.l.genre] || 'homme', { camp, genre: 'employe' }); if (g.employe) g.employe.lieu = e.cle; } for (const n of ['employe_2', 'employe_3'].slice(0, nE - 1)) if (P.includes(n)) { const a = this.cree(e, n, 'homme', { camp }); if (a) g.clients.push(a); }
    for (const n of P.filter((x) => /^client_/.test(x)).slice(0, nC)) { const a = this.cree(e, n, null, { camp }); if (a) g.clients.push(a); } for (const n of P.filter((x) => /^garde_/.test(x)).slice(0, nG)) { const a = this.cree(e, n, 'agent', { camp: r?.camp || 'garde', arme: null }); if (a) g.gardes.push(a); }
    this.l.set(e.cle, g); for (const a of this.tous(e.cle)) a.joue?.(['attente', 'attente2', 'attente3', 'regarde'][Math.floor(Math.random() * 4)], { boucle: true })?.catch?.(() => {});
  }
  tous(c) { const g = this.l.get(c); return g ? [g.employe, ...g.clients, ...g.gardes].filter((a) => a && !a.mort) : []; }
  vide(e) { const g = this.l.get(e.cle); if (!g) return; for (const a of [g.employe, ...g.clients, ...g.gardes]) try { a?.retire?.(); } catch { /* déjà parti */ } this.l.delete(e.cle); e.peur = 0; }
  /** un coup de feu dans la pièce : les clients se couchent, l'employé lève les mains, l'alarme part si personne ne l'en empêche */
  tir(e, x) { if (!e || !this.l.has(e.cle)) return; if (!e.salle.dans(x.x, x.z, x.y)) return; if (!e.peur) { e.peur = 1; e.tAlarme = 7; } const g = this.l.get(e.cle); if (this.regles.get(e.cle)?.calme) return; for (const a of g.clients) if (!a.mort) a.posture = Math.random() < .5 ? 'a_terre' : 'accroupi'; if (g.employe && !g.employe.mort) g.employe.posture = 'mains_en_l_air'; }
  maj(dt, e) {
    if (!e) return; if (e.peur && (e.tAlarme -= dt) < 0 && e.tAlarme > -50) { e.tAlarme = -99; const g = this.l.get(e.cle); if (g?.employe && !g.employe.mort && ['superette', 'bijouterie', 'banque', 'armurerie', 'casino', 'musee'].includes(e.l.genre)) this.alarme(e.cle, true); }
    if ((this.t -= dt) > 0) return; this.t = .6 + Math.random(); if (e.peur) return; const J = this.jeu.J, l = this.tous(e.cle); if (!l.length) return; const a = l[Math.floor(Math.random() * l.length)], d = Math.hypot(a.x - J.x, a.z - J.z); if (d < 4 && Math.random() < .7) a.regarde?.(J); else a.regarde?.(null);
  }
}
