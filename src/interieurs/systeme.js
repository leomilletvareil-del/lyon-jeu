// Les lieux où l'on entre. Mode d'emploi : docs/equipes/interieurs.md.   jeu.systemes.get('interieurs') = jeu.interieurs
import { planSimple } from './plans.js';
import { creerSalle, repere } from './salle.js';
import { dessinSimple, graineDe, portail } from './secours.js';
import { chargePaquet } from '../core/paquet.js';
import { ULIEU } from './dessin.js';
import { Peuple } from './peuple.js';
const PROFOND = -40;                                              // les pièces simples sont posées loin sous la ville, mêmes x et z
/** ciel et soleil d'un après-midi clair, tels que LUMIÈRE les publie : ils valent 1 dans la lumière cuite */
const CIEL_REF = .34, SOLEIL_REF = 2.6;
const ENTRE = { superette: 'Entrer', banque: 'Entrer', metro: 'Descendre', cave: 'Descendre', traboule: 'Pousser la porte', garage: 'Entrer', entrepot: 'Entrer' };
export async function creer(jeu) {
  const { W, J, bus, R, ctx } = jeu, base = ctx.base || '', d = await fetch(base + 'assets/interieurs/lieux.json').then((r) => r.json());
  const L = d.lieux.map((l) => ({ ...l, pret: false })), par = new Map(L.map((l) => [l.cle, l])), alias = d.alias || {}, etat = new Map(), services = [], fermes = new Map(Object.entries({})); let courant = null, enCours = null, index = {};
  try { const essai = typeof location === 'undefined' ? null : new URLSearchParams(location.search || '').get('reels'), r = await fetch(`${base}assets/interieurs/reels${essai ? '_' + essai.replace(/\W/g, '') : ''}.json`); if (r.ok) index = await r.json(); } catch { /* aucun lieu fabriqué */ } for (const c in index) if (par.has(c)) par.get(c).pret = true;
  const vraie = (c) => (par.has(c) ? c : alias[c] || null), affiche = typeof document !== 'undefined' && !!R?.scene;
  // ---------- plan et place : sans rien dessiner
  const lieuE = (c) => {
    c = vraie(c); if (!c) return null; let e = etat.get(c); if (e) return e; const l = par.get(c), plan = index[c]?.plan || planSimple(l), y0 = W.h(l.x + Math.sin(l.cap) * .4, l.z + Math.cos(l.cap) * .4), ou = index[c]?.pose || {}, F = repere({ x: l.x + (ou.dx || 0), y: index[c] ? y0 + (ou.dy || 0) : y0 + PROFOND, z: l.z + (ou.dz || 0), cap: ou.cap ?? l.cap });
    e = { cle: c, l, plan, F, seuil: y0, salle: null, dessin: null, attend: null, mobiles: new Map(), courant: true, sonne: false }; e.salle = creerSalle(c, plan, F, () => J.y); etat.set(c, e); return e;
  };
  const pt = (c, nom) => { const e = lieuE(c); if (!e) return null; if (nom === 'derriere') return derriere(e); if (nom === 'dehors') return dehors(e); const p = e.plan.points[nom] || (nom === 'sortie_secours' ? e.plan.points.porte : null); return p ? { ...e.F.monde(p[0], p[1], p[2]), cap: e.F.cap(p[3]) } : null; };
  const dehors = (e) => { const s = e.l, x = s.x + Math.sin(s.cap) * 1.3, z = s.z + Math.cos(s.cap) * 1.3; return { x, y: W.h(x, z), z, cap: s.cap }; };
  /** la rue ou la cour de l'autre côté de l'immeuble */
  const derriere = (e) => {
    if (e.arriere) return e.arriere; const l = e.l, s = l.sorties?.[0]; if (s) return (e.arriere = { x: s.x, y: W.h(s.x, s.z), z: s.z, cap: s.cap ?? Math.atan2(s.x - l.x, s.z - l.z) }); let b = null, bd = 1e9;
    for (let a = -60; a <= 60; a += 20) for (let d = 14; d < 90; d += 4) { const t = l.cap + Math.PI + (a * Math.PI) / 180, x = l.x + Math.sin(t) * d, z = l.z + Math.cos(t) * d; if (W.batimentA(x, z) || W.surEau(x, z)) continue; const q = W.reseau.proche(x, z, 6); if (!q || d + Math.abs(a) * .4 > bd) continue; bd = d + Math.abs(a) * .4; b = { x, y: W.h(x, z), z, cap: t }; break; } return (e.arriere = b || dehors(e));
  };
  // ---------- dessin
  const prepare = async (c) => {
    const e = lieuE(c); if (!e) return null; if (!affiche || e.dessin) return e; if (e.attend) return e.attend;
    return (e.attend = (async () => {
      if (index[e.cle]) try { const { dessinReel } = await import('./reel.js'); e.dessin = await dessinReel(ctx, e, index[e.cle]); } catch (x) { console.error('[interieurs]', e.cle, x.stack || x); e.reelKo = true; delete index[e.cle]; const p = etat.get(e.cle); e.plan = planSimple(e.l); e.F = repere({ x: e.l.x, y: e.seuil + PROFOND, z: e.l.z, cap: e.l.cap }); e.salle = creerSalle(e.cle, e.plan, e.F, () => J.y); void p; }
      if (!e.dessin) { const [lum, g] = await Promise.all([rangee(e), formes(e)]); e.dessin = dessinSimple(ctx, e.plan, e.salle, e.F, graineDe(e.cle), lum, g); } const g = e.dessin.groupe; g.position.set(e.F.x, e.F.y, e.F.z); g.rotation.y = e.F.cap === undefined ? e.l.cap : e.F.capPorte; g.updateMatrixWorld(true); g.visible = false; R.scene.add(g); e.attend = null; e.vu = jeu.temps; return e;
    })());
  };
  /** lumière calculée d'avance (tools/interieurs/lumieres.mjs) ; sans elle, ou si elle tarde, la pièce calcule la sienne */
  /** formes d'une pièce, fabriquées par l'ouvrier ; null (absent, en panne, trop lent) = le jeu les fabrique lui-même */
  let ouv = null; const attente = new Map(), formes = (e) => new Promise((ok) => {
    try { if (!ouv) { ouv = ctx.ouvrier ? ctx.ouvrier('src/interieurs/ouvrier.js') : false; if (ouv) { ouv.onmessage = ({ data: d }) => { const f = attente.get(d.n); attente.delete(d.n); if (d.erreur) console.warn('[interieurs] ouvrier :', d.erreur.slice(0, 200)); f?.(d.g || null); }; ouv.onerror = () => { ouv = false; for (const f of attente.values()) f(null); attente.clear(); }; } } } catch { ouv = false; }
    if (!ouv) return ok(null); const n = e.cle; attente.set(n, ok); ouv.postMessage({ n, l: JSON.parse(JSON.stringify(e.l)), noms: ctx.mat.noms, graine: graineDe(e.cle) }); setTimeout(() => { if (attente.get(n) === ok) { attente.delete(n); ok(null); } }, 6000); });
  const rangee = (e) => Promise.race([chargePaquet(`${base}assets/interieurs/lum/${e.cle}.pk`, ctx.flux || null, { x: e.l.x, z: e.l.z, priorite: 2, garde: false }).then(async (pk) => { const meta = await pk.json('meta'); return { meta, l: (await Promise.all(meta.n.map((_, j) => pk.bin('l' + j)))).map((b) => new Uint8Array(b)) }; }).catch(() => null), new Promise((ok) => setTimeout(ok, 4000, null))]);
  const montre = (e, oui) => { if (e?.dessin) e.dessin.groupe.visible = oui; };
  const libere = (e) => { if (!e.dessin || e.cle === courant) return; R.scene.remove(e.dessin.groupe); e.dessin.dispose?.(); e.dessin = null; };
  // ---------- lumière
  const allume = (e, s = .4) => {
    const b = boite(e), a = e.plan.ambiance, D = e.dessin; let l = a.lumiere, c = a.couleur;
    if (D?.regle) { poids(e); const q = D.ambiance(...e.F.local(J.x, J.z)); if (q) { l = Math.max(.012, .3 * q[0] + .6 * q[1] + .1 * q[2]); c = [Math.min(2, q[0] / l), Math.min(2, q[1] / l), Math.min(2, q[2] / l)]; } }
    R.interieur?.(true, { boite: b, couleur: c, lumiere: l * (e.courant || D?.regle ? 1 : .18), jour: D?.ouvert ? 0 : a.jour * .3, expo: (a.expo ?? 1) * (ctx.niveau === 'legere' ? (D?.regle ? .82 : .62) : 1), duree: s }); /* au niveau léger l'oeil estime la clarté sans relire l'image : une pièce claire y brûlait */ ULIEU.value.set(e.courant ? 1 : .1, e.courant ? 1 : .12, e.courant ? 1 : .16, e.courant ? 1 : .03); if (D?.regle) return; e.lampes?.retire(); e.lampes = null;
    if (e.courant && R.lampes?.ajoute) e.lampes = R.lampes.ajoute(e.plan.lampes.slice(0, 24).map(([x, y, z, f = 3, p = 7, c = null]) => ({ ...e.F.monde(x, y, z), couleur: c || a.couleur, portee: p, intensite: f * .035, jour: 1 })));
  };
  /** lieu fabriqué : part du jour, des lampes et du soleil selon l'heure, le temps et le courant */
  const poids = (e) => {
    const U = ctx.mat?.uniformes || {}, A = R.ambiance || {}, nuit = Math.min(1, Math.max(0, A.nuit || 0)), ci = U.lyCielC?.value, so = U.lySoleilC?.value, d = U.lySoleilDir?.value, a = e.plan.ambiance, k = Math.max(.004, (1 - nuit) ** 1.6);
    const cx = ci ? [ci.x ?? ci.r, ci.y ?? ci.g, ci.z ?? ci.b] : [1, 1, 1], cl = .3 * cx[0] + .6 * cx[1] + .1 * cx[2] || 1, t = cx.map((v) => .55 + .45 * (v / cl)), f = k * Math.min(1.25, cl / CIEL_REF); let ps = 0; if (so && d && a.soleil) { const s = a.soleil, w = [s[0] * e.F.rx - s[1] * e.F.nx, s[2], s[0] * e.F.rz - s[1] * e.F.nz], c = w[0] * d.x + w[1] * d.y + w[2] * d.z, q = Math.min(1, Math.max(0, (c - .90) / .07)); ps = q * q * (3 - 2 * q) * Math.min(1.2, (.3 * (so.x ?? so.r) + .6 * (so.y ?? so.g) + .1 * (so.z ?? so.b)) / SOLEIL_REF) * (1 - (A.pluie || 0)); }
    const maison = a.lampes === 'soir', l = e.courant ? (maison ? Math.min(1, .30 + 1.1 * nuit + (f < .35 ? .4 : 0)) : 1) : 0; e.dessin.regle([t[0] * f, t[1] * f, t[2] * f], l, [ps, ps, ps], e.courant ? 1 : 0); e.poids = { f, l, ps };
  };
  const boite = (e) => { let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (const s of e.plan.sols) for (const X of [s[0], s[1]]) for (const Y of [s[2], s[3]]) for (const Z of [Math.min(s[4], s[5]) - .4, Math.max(s[4], s[5]) + e.plan.H + .3]) { const q = e.F.monde(X, Y, Z); x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); z0 = Math.min(z0, q.z); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); z1 = Math.max(z1, q.z); } return [x0 - .2, y0, z0 - .2, x1 + .2, y1, z1 + .2]; };
  // ---------- entrer, sortir
  const place = (p) => { J.x = p.x; J.y = p.y; J.z = p.z; J.cap = p.cap; jeu.marcheur?.place?.(p.x, p.y, p.z, p.cap); };
  const range = () => { const e = courant && etat.get(courant); W.salle = null; if (!e) return; montre(e, false); e.lampes?.retire(); e.lampes = null; peuple.vide(e); if (e.sonne) alarme(e.cle, false); e.vu = jeu.temps; courant = null; J.salle = null; R.interieur?.(false, { duree: .3 }); jeu.pause || 0; for (const o of caches) o.visible = true; caches.length = 0; };
  const caches = [], cacheVille = (e) => { if (e.dessin?.ouvert || !affiche) return; for (const k of ['sol', 'eau', 'facades', 'boutiques', 'monuments', 'vegetation', 'mobilier']) { const g = jeu.M[k]?.groupe; if (g?.visible) { g.visible = false; caches.push(g); } } };
  async function entre(cle, { par: ou = 'porte', fondu = true } = {}) {
    const c = vraie(cle); if (!c) { console.warn('[interieurs] lieu inconnu :', cle); return false; } if (enCours) await enCours; const l = par.get(c);
    if (courant === c) { if (ou && ou !== 'porte') { const p = pt(c, ou); if (p) place(p); } return true; }
    enCours = (async () => {
      if (!J.pied) jeu.joueur?.expulse?.(); jeu.bloque?.('interieur');
      try {
        const go = async () => { const presse = lieuE(c); if (presse) presse.presse = true; /* derrière le fondu : plus besoin d'étaler */ const e = await prepare(c); if (courant) range(); courant = c; J.salle = c; W.salle = e.salle; const p = pt(c, ou === 'porte' && e.plan.points.dedans ? 'dedans' : ou) || pt(c, 'dedans'); place(p); montre(e, true); cacheVille(e); allume(e, fondu ? .05 : 0); peuple.entre(e); };
        if (fondu && jeu.ui?.fondu) await jeu.ui.fondu(l.nom, go, .4); else await go();
      } finally { jeu.debloque?.('interieur'); }
    })();
    try { await enCours; } finally { enCours = null; } bus.emet('entre', { interieur: c, genre: l.genre, par: ou }); return true;
  }
  async function sort({ par: ou = 'porte', fondu = true } = {}) {
    if (enCours) await enCours; if (!courant) return false; const e = etat.get(courant), l = e.l, but = ou === 'sortie_secours' || ou === 'porte_b' ? derriere(e) : dehors(e);
    const go = () => { range(); place(but); jeu.flux?.place?.(but.x, but.z); }; if (fondu && jeu.ui?.fondu) { jeu.bloque?.('interieur'); await jeu.ui.fondu('', go, .35).finally(() => jeu.debloque?.('interieur')); } else go(); bus.emet('quitte', { interieur: l.cle, genre: l.genre, par: ou }); return true;
  }
  const alarme = (c, oui) => { const e = lieuE(c); if (!e || e.sonne === oui) return; e.sonne = oui; bus.emet('alarme', { interieur: e.cle, active: oui, x: e.l.x, y: e.seuil + 3, z: e.l.z }); };
  const peuple = new Peuple(jeu, { pt, lieuE, alarme });
  // ---------- invites : portes et services
  const porte = { texte: '', d: 0, action: () => {} }, sortie = { texte: '', d: 0, action: () => {} };
  const portails = new Map(), verrous = new Map(), gonds = { texte: '', d: 0, action: () => {} };
  const fins = [jeu.invites.ajoute((J) => { // portes intérieures : on les pousse, sauf si l'histoire les tient fermées
    if (!courant || !J.pied) return null; const e = etat.get(courant), [X, Y] = e.F.local(J.x, J.z), Z = J.y - e.F.y; let b = null, bd = 1.25; for (const q of e.salle.blocs) { if (q.ote || !/^porte_(?!coffre)/.test(q.nom) || q.z0 > Z + 1.2 || q.z1 < Z + .5) continue; const u = (X - q.cx) * q.c + (Y - q.cy) * q.s, v = -(X - q.cx) * q.s + (Y - q.cy) * q.c, d = Math.hypot(Math.max(0, Math.abs(u) - q.hx), Math.max(0, Math.abs(v) - q.hy)); if (d < bd) { bd = d; b = q; } }
    if (!b) return null; const v = verrous.get(courant + ':' + b.nom); gonds.d = bd; gonds.texte = v || 'Ouvrir la porte'; gonds.action = () => (v ? jeu.ui.toast(v) : I.anime(courant, b.nom, 'ouvre')); return gonds;
  }), jeu.invites.ajoute((J) => {
    if (!J.pied || courant || W.salle) return null; let b = null, bd = 1.9; for (const l of L) { if (l.cache || Math.abs(l.x - J.x) > 2.4 || Math.abs(l.z - J.z) > 2.4) continue; const d = Math.hypot(l.x + Math.sin(l.cap) * .7 - J.x, l.z + Math.cos(l.cap) * .7 - J.z); if (d < bd && Math.abs(lieuE(l.cle).seuil - J.y) < 2.6) { bd = d; b = l; } }
    if (!b) for (const l of L) for (const s of l.sorties || []) { const d = Math.hypot(s.x - J.x, s.z - J.z); if (d < bd) { bd = d; b = l; b.parB = true; } } if (!b) return null; const ferme = fermes.get(b.cle); porte.d = bd; porte.texte = ferme ? ferme : `${ENTRE[b.genre] || 'Entrer'} : ${b.nom}`; porte.priorite = b.genre === 'traboule' ? 1 : 0; const parB = b.parB; delete b.parB; porte.action = () => { if (ferme) { jeu.ui.toast(ferme); return; } entre(b.cle, { par: parB ? 'porte_b' : 'porte' }); }; return porte;
  }), jeu.invites.ajoute((J) => {
    if (!courant || !J.pied || jeu.partie?.sansSortie) return null; const e = etat.get(courant), [X, Y] = e.F.local(J.x, J.z), Z = J.y - e.F.y; for (const nom of ['porte', 'porte_b', 'sortie_secours']) { const p = e.plan.points[nom]; if (!p || Math.abs(p[2] - Z) > 1.5) continue; const d = Math.hypot(p[0] - X, p[1] - Y); if (d < 1.15) { sortie.d = d + .2; sortie.texte = nom === 'porte' ? 'Sortir' : nom === 'porte_b' ? 'Sortir de l’autre côté' : 'Sortie de secours'; sortie.action = () => sort({ par: nom }); return sortie; } } return null;
  }), jeu.invites.ajoute((J) => {
    if (!courant || !J.pied) return null; const e = etat.get(courant); let b = null, bd = 1.35; for (const s of services) { if (s.cle !== courant && s.cle !== e.l.genre) continue; const p = pt(courant, s.point); if (!p || Math.abs(p.y - J.y) > 1.5) continue; const d = Math.hypot(p.x - J.x, p.z - J.z); if (d < bd) { const i = s.f(e.l, p); if (i) { bd = d; b = { d, ...i }; } } } return b;
  })];
  /** un pan de décor vient de s'abattre : bruit, poussière, secousse */
  const chute = (e, nom) => { const b = e.plan.blocs.filter((q) => q[8] === nom); if (!b.length) return; const y0 = Math.min(...b.map((q) => q[2])), y1 = Math.max(...b.map((q) => q[3])), s = b[0][0] < 0 ? 1 : -1; for (let k = 0; k < 3; k++) { const p = e.F.monde(b[0][s > 0 ? 1 : 0] + s * (1.2 + k * 2), y0 + (y1 - y0) * (.2 + .3 * k), .3); R.particules?.emet?.('poussiere', { ...p, n: 2 }); if (!k) { bus.emet('chute', { interieur: e.cle, nom, ...p }); bus.emet('bruit', { x: p.x, z: p.z, rayon: 60, genre: 'chute' }); } } };
  let t = 0; const F = [bus.on('tir', (x) => peuple.tir(courant && etat.get(courant), x))];
  const I = {
    nom: 'interieurs', lieux: L, alias, lieu: (c) => par.get(vraie(c)) || null, genre: (g) => L.filter((l) => l.genre === g), get courant() { return courant; }, get stats() { const e = courant && etat.get(courant); return e ? { lieu: courant, triangles: e.dessin?.triangles, pret: e.l.pret } : null; },
    entre, sort, prepare: (c) => prepare(c).then(() => true), point: pt, ancre: pt, points: (c) => { const e = lieuE(c); return e ? Object.fromEntries(Object.keys(e.plan.points).map((n) => [n, pt(c, n)])) : {}; },
    pres(nom, r = 1.5) { if (!courant) return false; const p = pt(courant, nom); return !!p && Math.hypot(p.x - J.x, p.z - J.z) < r && Math.abs(p.y - J.y) < 1.6; },
    service(c, point, f) { const s = { cle: par.has(vraie(c)) ? vraie(c) : c, point, f }; services.push(s); return { retire() { const i = services.indexOf(s); if (i >= 0) services.splice(i, 1); } }; },
    gens: (c) => peuple.gens(vraie(c)), peuple: (c, o) => peuple.regle(vraie(c), o, courant && etat.get(courant)), ferme(c, texte = 'Fermé') { c = vraie(c); if (c) fermes.set(c, texte); }, ouvre(c) { fermes.delete(vraie(c)); },
    /** tient fermée une porte intérieure (texte montré), ou la libère (texte = null) */
    verrouille(c, nom, texte = 'Fermé à clé') { const k = vraie(c) + ':' + nom; if (texte) verrous.set(k, texte); else verrous.delete(k); },
    lumiere(c, oui) { const e = lieuE(c); if (!e) return; e.courant = oui !== false; if (courant === e.cle) allume(e, .15); }, alarme,
    objet: (c, nom) => lieuE(c)?.dessin?.mobiles?.get(nom) || null,
    async anime(c, nom, geste = 'ouvre') { const e = lieuE(c); if (!e) return false; const casse = /arrache|casse|ouvre|tombe/.test(geste); e.salle.ote(nom, casse); const m = e.dessin?.anime?.(nom, geste); if (m?.then) await m; return true; },
    /** position monde d'un point du repère local du lieu, et cadrages de photo */
    /** toile de projection d'une salle de cinéma (maillage nommé « ecran », 16/9) : poser une texture dans material.map et material.color à blanc */
    ecran: (c) => etat.get(vraie(c))?.dessin?.ecran || null,
    monde: (c, p) => lieuE(c).F.monde(p[0], p[1], p[2]), cadrages: (c) => { const e = lieuE(c); if (!e) return null; if (e.plan.cadrages) return e.plan.cadrages; const s = e.plan.sols[0], h = Math.min(1.7, e.plan.H * .55); return { 0: { de: [s[1] - .5, s[2] + .6, s[4] + h], vers: [s[0] + 1, s[3] - 1, s[4] + 1], fov: 72 }, 1: { de: [s[0] + .5, s[3] - .5, s[4] + h], vers: [s[1] - 1, s[2] + 1, s[4] + .9], fov: 72 } }; },
    maj(dt) {
      peuple.maj(dt, courant && etat.get(courant)); if (courant) etat.get(courant).dessin?.maj?.(dt, (nom) => chute(etat.get(courant), nom)); if ((t -= dt) > 0) return; t = .5; if (courant) { const e = etat.get(courant); if (affiche && (!jeu.R.dedans || e.dessin?.regle)) allume(e, .5); if (!e.salle.dans(J.x, J.z, J.y) && !enCours && !jeu.libre) { const v = pt(courant, 'dedans'); if (Math.hypot(J.x - v.x, J.z - v.z) > 60) { range(); bus.emet('quitte', { interieur: e.cle, genre: e.l.genre, par: 'tp' }); } else place(v); } return; }
      for (const l of L) { const d = Math.hypot(l.x - J.x, l.z - J.z), e = etat.get(l.cle); if (l.porte && affiche) { if (d < 190 && !portails.has(l.cle)) { const m = portail(ctx, l.porte); m.position.set(l.x, W.h(l.x + Math.sin(l.cap) * .4, l.z + Math.cos(l.cap) * .4), l.z); m.rotation.y = l.cap; R.scene.add(m); portails.set(l.cle, m); } else if (d > 260 && portails.has(l.cle)) { const m = portails.get(l.cle); R.scene.remove(m); m.geometry.dispose(); portails.delete(l.cle); } } if (d < (index[l.cle] ? 55 : 32) && !l.cache && affiche && !e?.dessin && !e?.attend) { prepare(l.cle); break; } if (d > 140 && e?.dessin && jeu.temps - (e.vu || 0) > 20) libere(e); }
    },
    sauve: () => ({ courant, fermes: [...fermes] }), charge(o) { for (const [c, x] of o.fermes || []) fermes.set(c, x); if (o.courant && par.has(o.courant)) bus.on('pret', () => entre(o.courant, { fondu: false })); },
    dispose() { for (const f of fins) f(); for (const f of F) f(); if (courant) range(); for (const e of etat.values()) libere(e); for (const m of portails.values()) { R.scene.remove(m); m.geometry.dispose(); } },
  };
  jeu.interieurs = I; return I;
}
