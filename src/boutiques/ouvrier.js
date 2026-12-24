// Ouvrier (Web Worker) : lit les tuiles, fabrique la géométrie des rez-de-chaussée d'un immeuble, prépare les images.
import { niveaux } from './serre.js';
import { Tas, Plume, tirage, graine, T, DECO, CODE } from './maille.js';
import { allure, metier, propre } from './metiers.js';
import { Lettres } from './enseignes.js';
import { boutique, mur, photographiee, lointaine } from './devantures.js';
import { porte, cochere, fenetre, garage, murNu } from './entrees.js';
import { terrasse, etal } from './etalages.js';
import { chargeRelief } from '../core/relief.js';
import { chargePaquet } from '../core/paquet.js';
import { lisHoraires, heuresDe } from './horaires.js';
import { troncons, etal3m, kiosque, toit } from './marches.js';
import { enduit } from '../facades/teinte.js'; // teinte de mur -> albédo réel : le même calcul que les étages (équipe FAÇADES-3D)
const dec = new TextDecoder(); async function dezippe(b) { return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
let R = null, relief = null; const tuiles = new Map(), secteurs = new Map(), O = new Tas(60000), V = new Tas(6000), X = new Tas(20000);
/** réglages communs : matériaux, lettres, décors, lieux où l'on entre */
async function regle(d) {
  R = d; R.L = new Lettres(d.lettres); if (d.ville) { const S = new Set(d.reliefs || []); relief = await chargeRelief(d.ville, { index: { a: (c, I, J) => S.has(I + '_' + J), secteurs: () => [...S] } }).catch((e) => (console.warn('boutiques, relief :', e.message), null)); }
  if (d.places) { const pk = await chargePaquet(d.places).catch(() => null); if (pk) R.places = { meta: await pk.json('meta'), g: new Uint8Array(await pk.bin('g')) }; }
  if (d.horaires) { const pk = await chargePaquet(d.horaires).catch(() => null), H = pk && await pk.json('horaires'); if (H) { R.ho = new Map(); for (const [x, z, n, i] of H.l) { const k = Math.floor(x / 48) * 65536 + Math.floor(z / 48); let l = R.ho.get(k); if (!l) R.ho.set(k, (l = [])); l.push([x, z, n, H.ho[i]]); } } }
  R.lieux = d.lieux || []; R.sans = new Set(d.sans || []); R.releves = new Map(); return [{ relief: !!relief }];
}
/** hauteur où l'on marche, trottoirs compris */
const marche = (x, z) => (relief ? relief.hAt(x, z) : 0), hAt = (x, z) => (relief ? relief.solAt(x, z) : 0);
/** horaires relevés d'un commerce : même nom, à moins de 45 m */
function horairesDe(nom, x, z) { if (!R.ho || !nom) return null; const s = sobre(nom); let b = null, bd = 45; if (s.length < 2) return null; const I = Math.floor(x / 48), J = Math.floor(z / 48); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of R.ho.get((I + i) * 65536 + J + j) || []) if (q[2] === s) { const d = Math.hypot(q[0] - x, q[1] - z); if (d < bd) { bd = d; b = q[3]; } } return b; }
/** 0 rien, 1 trottoir, 2 rue piétonne ou place, 3 chaussée, 4 autre. Sans la grille des places : la distance à la bordure du relief */
function place(x, z) { const p = R.places, m = p?.meta; if (m) { const i = Math.floor(x - m.x0), j = Math.floor(z - m.z0); if (i >= 0 && j >= 0 && i < m.nx && j < m.nz) return p.g[j * m.nx + i]; } if (!relief) return 1; return relief.marche(x, z) > .05 ? 1 : 0; }
const PIERRE = { renaissance: ['pierre_doree', [206, 178, 128]], classique: ['pierre_grise_assise', [198, 186, 160]], haussmann: ['pierre_grise_assise', [196, 188, 170]], canut: ['enduit', [198, 176, 140]], art_deco: ['beton', [186, 178, 162]], moderne: ['enduit', [196, 192, 184]], contemporain: ['beton', [176, 174, 170]] };
/** matière des murs du rez-de-chaussée : celle du style, tirée vers la couleur moyenne photographiée ; refends et soubassement */
function pierres(b) {
  const [m, c] = PIERRE[b.st] || PIERRE.haussmann, t = b.te || c, r = tirage(graine(b.id + 'p')), M = R.mt; let mm = m, refend = 0; if (b.st === 'renaissance') mm = r.parmi(['pierre_doree_assise', 'enduit_vieux', 'pierre_doree']); if (b.st === 'classique') mm = r.parmi(['pierre_grise_assise', 'pierre_doree_assise', 'enduit', 'pierre_grise_assise']); if (b.st === 'canut') mm = r.parmi(['enduit', 'enduit_vieux', 'pierre_grise_assise']);
  const q = tirage(graine(b.id + 'q')); if (q.oui({ haussmann: .62, classique: .3, art_deco: .35 }[b.st] || 0)) { refend = Math.round(q.entre(.36, .5) * 255); mm = b.st === 'art_deco' ? 'enduit' : 'pierre_grise'; }
  const lt = (t[0] + t[1] + t[2]) / 3, k = Math.min(1.35, Math.max(.8, 178 / Math.max(60, lt))), e = /enduit/.test(mm) ? .66 : .42, col = c.map((v, i) => Math.min(232, v * (1 - e) + t[i] * k * e)), chaud = col[0] - col[2], tc = chaud > 62 || b.st === 'renaissance' ? [206, 184, 144] : [194, 188, 174], taille = { m: M[b.st === 'renaissance' ? 'pierre_doree' : 'pierre_grise'], col: tc.map((v, i) => v * .6 + col[i] * .4) };
  const gris = q.oui(.3), h = { renaissance: [.3, .55], classique: [.45, .8], haussmann: [.55, .95], canut: [.35, .7], art_deco: [.4, .8], moderne: [.25, .5], contemporain: [.08, .2] }[b.st] || [.4, .7], soub = q.oui(b.st === 'contemporain' ? .5 : .85) ? { h: q.entre(...h), s: b.st === 'moderne' || b.st === 'contemporain' ? .025 : q.entre(.03, .055), m: b.st === 'moderne' || b.st === 'contemporain' ? M.dalle_granit : gris ? M.beton : taille.m, col: gris ? [150, 147, 140] : b.st === 'moderne' || b.st === 'contemporain' ? [126, 124, 120] : taille.col.map((v) => v * .86) } : null;
  taille.col = enduit(taille.col); if (soub) soub.col = enduit(soub.col); let mu = enduit(col);
  if (b.co || b.tv) { // couleur relevée dans la rue : elle fait foi, le style ne donne que sa nuance de pierre
    const V = enduit(b.tv || b.te || c, true), S = enduit(c), g = /enduit/.test(mm) ? .92 : .74; mu = V.map((v, i) => v * g + S[i] * (1 - g)); taille.col = taille.col.map((v, i) => v * .5 + mu[i] * .5); if (soub && !gris && !/moderne|contemporain/.test(b.st)) soub.col = taille.col.map((v) => v * .86); }
  return { pierre: { m: M[mm], col: mu }, taille, refend, soub };
}
/** couleur du mur mesurée au rez-de-chaussée même (rd.tm) : souvent une autre pierre que les étages, elle passe devant celle de l'immeuble */
const duRez = (pi, tm) => { const V = enduit(tm, true), c = pi.taille.col.map((v, i) => v * .4 + V[i] * .6); return { ...pi, pierre: { ...pi.pierre, col: V }, taille: { ...pi.taille, col: c } }; };
const sobre = (t) => (t || '').toLowerCase().normalize('NFD').replace(/[^a-z]/g, '');
/** numéros de l'immeuble dans une rue, d'après son adresse « 1, 3 Rue X;2 Rue Y » */
function numeros(adr, rue) { const P = (adr || '').replace(/(\d)\s+(bis|ter|quater)\b/gi, '$1$2').split(';'), s = sobre(rue), p = P.find((q) => sobre(q) === s || (s.length > 6 && sobre(q).endsWith(s))) || (P.length === 1 ? P[0] : ''); return (/^\s*([\d\sa-z,]*?\d[a-z]{0,3})\s+[A-ZÀ-Ý]/.exec(p)?.[1] || '').split(',').map((v) => v.trim().replace(/^(\d+)\s*(b|bis)$/i, '$1 bis').replace(/^(\d+)\s*(t|ter)$/i, '$1 ter')).filter(Boolean); }
/** où se trouve un lieu sur une façade : abscisse u, ou null */
function surFacade(l, f) { const [dx, dz] = f.d, nx = -dz, nz = dx, u = (l.x - f.o[0]) * dx + (l.z - f.o[1]) * dz, w = (l.x - f.o[0]) * nx + (l.z - f.o[1]) * nz; return Math.abs(w) < 1.1 && u > -.2 && u < f.L + .2 && Math.sin(l.cap) * nx + Math.cos(l.cap) * nz > .8 ? u : null; }
/** un lieu où l'on entre s'installe dans un local sans commerce connu : un vrai commerce garde toujours sa place */
const vrai = (q) => q.t === 'boutique' && !!q.nom && !q.ent && q.etat !== 'vide' && q.cat !== 'vacant';
function insere(b, f, lots) {
  for (const l of b.lieux || []) {
    const u = surFacade(l, f); if (u === null) continue; const D = l.devanture, voulu = Math.min(D.l || 5, f.L - .24), mini = D.t ? Math.min(voulu, 1.4) : 2.3, T = []; let c = .12;
    for (const q of [...lots.filter(vrai).sort((p, q) => p.u0 - q.u0), { u0: f.L - .12, u1: f.L }]) { if (q.u0 - c >= mini) T.push([c, q.u0 - (q.nom ? .1 : 0)]); c = Math.max(c, q.u1 + .1); }
    const g = T.sort((p, q) => Math.max(0, p[0] - u, u - p[1]) - Math.max(0, q[0] - u, u - q[1]))[0]; if (!g || Math.max(0, g[0] - u, u - g[1]) > 7) { // façade pleine de vrais commerces : la vraie porte d'allée la plus proche
      const q = D.t === 'porte' || D.traboule ? lots.filter((q) => (q.t === 'porte' || q.t === 'cochere') && !q.ent).sort((p, q) => Math.abs((p.u0 + p.u1) / 2 - u) - Math.abs((q.u0 + q.u1) / 2 - u))[0] : null; if (q) lots = lots.map((k) => (k === q ? { ...k, ent: l.cle, reel: !!R.reels?.has(l.cle), fixe: D, num: l.num ?? k.num, traboule: !!D.traboule } : k)); else console.warn('boutiques : pas de place pour', l.cle); continue; }
    const larg = Math.min(voulu, g[1] - g[0]), u0 = Math.max(g[0], Math.min(g[1] - larg, u - larg / 2)), u1 = u0 + larg;
    lots = lots.map((q) => (q.u1 <= u0 + .05 || q.u0 >= u1 - .05 || vrai(q) ? q : q.u1 - u1 > 1.2 && q.t === 'boutique' ? { ...q, u0: u1 + .1, pt: undefined } : u0 - q.u0 > 1.2 && q.t === 'boutique' ? { ...q, u1: u0 - .1, pt: undefined } : null)).filter(Boolean).concat([{ u0, u1, t: D.t || 'boutique', nom: D.titre ?? (D.t === 'porte' ? '' : l.nom), ent: l.cle, reel: !!R.reels?.has(l.cle), fixe: D, num: l.num, traboule: !!D.traboule }]).sort((p, q) => p.u0 - q.u0);
  } return lots;
}
export function immeuble(b, det) {
  if (b.mo || R.sans?.has(b.id)) return null; // un monument modélisé prend sa place
  O.vide(); V.vide(); X.vide(); X.phot = null; O.av = V.av = X.av = 0; const c = b.centre, P = [O, V, X].map((t) => new Plume(t, ...c)), sortie = { lampes: [], assises: [], obst: [], vitres: [], portes: [], shops: [], ens: [], robes: [] }, pi = pierres(b); let seuls = 0, nk = 0;
  b.f.forEach((f, fi) => {
    if (f.c !== 0 || !f.rd) return; const [dx, dz] = f.d, nx = -dz, nz = dx, [ox, oz] = f.o, W = (u, w) => [ox + dx * u + nx * w, oz + dz * u + nz * w], yT = f.rd.y;
    // pied de la façade : le sol réellement dessiné devant elle ; à défaut, celui de la maquette
    const n = Math.max(1, Math.ceil(f.L / 2)), S = Array.from({ length: n + 1 }, (_, i) => { const d = f.s[0] + (f.s[1] - f.s[0]) * i / n, h = relief ? marche(...W(f.L * i / n, .8)) : d; return Math.abs(h - d) > 2.2 ? d : h; }), pied = relief ? hAt(...W(f.L / 2, .8)) : 0, etage = relief && (f.s[0] + f.s[1]) / 2 - pied > 3.2, sol = (u) => { const q = Math.min(1, Math.max(0, u / f.L)) * n, i = Math.min(n - 1, Math.floor(q)); return S[i] + (S[i + 1] - S[i]) * (q - i); }; if (yT - Math.max(...S) < .3 || (relief && yT - pied < .3)) return;
    const B = { O: P[0], V: P[1], X: P[2], det, mt: R.mt, deco: { ...R.deco }, L: R.L, pieces: R.pieces, lueurs: R.lueurs, fa: { L: f.L, yT, st: b.st, sol, ...(f.rd.tm ? duRez(pi, f.rd.tm) : pi) }, lampes: [], obst: [], vitres: [], r: tirage(graine(b.id + '/' + fi)), allure: (l) => allure(l, b.st, b.id) };
    for (const p of P) p.repere(ox, oz, dx, dz, sol); B.photo = (tex) => sortie.ens.push([B.k || 0, tex]);
    B.decal = (nom, u0, u1, y0, y1, w, a = 1) => { const q = R.deco.r[nom]; if (!q) return; B.X.mat(T.DECAL, [255, 255, 255], { reg: q.c, ao: a }); B.X.quad([u0, y0, w], [u1, y0, w], [u1, y1, w], [u0, y1, w], [[q.u0, q.v1], [q.u1, q.v1], [q.u1, q.v0], [q.u0, q.v0]]); };
    B.decalLibre = (nom, u, y, w, t) => { B.O.mat(R.mt.plastique, [250, 246, 226]); B.O.boite(u - .07, u + .07, y, y + .10, w, w + .004, 'fgdh'); B.L.ecrit(B.X, t, 18, u, y + .033, w + .008, .036, { col: [170, 30, 26] }); };
    B.occupe = (u, w) => B.obst.some((o) => Math.abs(o[0] - u) < o[2] + .35 && Math.abs(o[1] - w) < o[3] + .35); B.ySol = (u, w) => (w < 1.2 && w > -1 ? sol(u) : marche(...W(u, w))); B.siege = (u, w, a, type = 0) => { const [x, z] = W(u, w), y = B.ySol(u, w); const d = [dx * -Math.sin(a + Math.PI) + nx * Math.cos(a + Math.PI), dz * -Math.sin(a + Math.PI) + nz * Math.cos(a + Math.PI)]; sortie.assises.push([x, y, z, Math.atan2(d[0], d[1]), type]); };
    B.derriere = (u) => { const [x, z] = W(u, -.2); let d = 12; for (const [ax, az, bx, bz] of b.murs || []) { const ex = bx - ax, ez = bz - az, q = -nx * ez + nz * ex; if (Math.abs(q) < 1e-6) continue; const t = ((ax - x) * ez - (az - z) * ex) / q, k = ((az - z) * nx - (ax - x) * nz) / q; if (t > .5 && t < d && k > -.02 && k < 1.02) d = t; } return d; }; // mètres jusqu'à l'autre façade de l'immeuble
    if (etage) { mur(B, 0, f.L, []); seuls++; return; } // pan de mur en étage pris pour un rez-de-chaussée
    const libre = (u, w) => { const v = place(...W(u, w)); return v === 1 || v === 2 ? v : 0; };
    let lots = f.rd.lots.filter((l) => l.u1 - l.u0 > .05).map((l) => ({ ...l })).sort((p, q) => p.u0 - q.u0); { const N = numeros(b.adr, f.r); let k = 0; for (const l of lots) if (l.t === 'porte' || l.t === 'cochere') l.num ??= N[Math.min(k++, N.length - 1)]; } lots = insere(b, f, lots); let cu = 0; const tout = [];
    for (const l of lots) { l.u0 = Math.max(l.u0, cu); l.u1 = Math.min(l.u1, f.L); if (l.u1 - l.u0 < .05) continue; if (l.u0 - cu > .02) tout.push({ u0: cu, u1: l.u0, t: 'vide' }); l.trou = l.u0 - cu; tout.push(l); cu = l.u1; } if (f.L - cu > .02) tout.push({ u0: cu, u1: f.L, t: 'vide' });
    tout.forEach((l, i) => { l.seul = l.trou > .1 && (tout[i + 1]?.t === 'vide' || i === tout.length - 1); }); // l'ouverture elle-même, mur autour (export définitif) ; sinon les lots se touchent
    const RO = (f.rd.photo || []).map((ph) => ({ ph, j: -1, k: [] })); // photos redressées de cette façade : une case d'atlas chacune
    for (const l of tout) {
      if (det === 0) { // vue de loin, la nuit : la pièce éclairée et sa lueur, posées devant l'image du lointain
        if (l.t !== 'boutique' || l.u1 - l.u0 <= 1.3 || l.etat === 'vide' || l.etat === 'travaux') continue; B.r = tirage(graine(b.id + '/' + fi + '/' + l.u0.toFixed(1))); B.k = nk < 31 ? nk++ : 31; const a = lointaine(B, l); if (!a) continue; const [x, z] = W((l.u0 + l.u1) / 2, 0), S = l.etat === 'ferme' ? [] : l.fixe?.soir ? [[[0, 96]]] : lisHoraires(l.ho || horairesDe(l.nom, x, z)) || heuresDe(a.k); if (S) sortie.shops.push({ k: B.k, S: S.length === 1 ? Array(7).fill(S[0]) : S, rideau: !!a.baisse, w: a.baisse ? 0 : a.veille }); seuls++; continue;
      }
      let ro = l.ent ? [] : RO.filter((q) => q.ph.u1 > l.u0 + .05 && q.ph.u0 < l.u1 - .05).sort((p, q) => p.ph.u0 - q.ph.u0); if (!ro.length || ro[0].ph.u0 > l.u0 + .3 || ro[ro.length - 1].ph.u1 < l.u1 - .3 || ro.some((q, i) => i && q.ph.u0 > ro[i - 1].ph.u1 + .1)) ro = []; // le lot est couvert d'un bout à l'autre, au besoin par deux morceaux
      for (const q of ro) if (q.j < 0 && sortie.robes.length < 32) { q.j = sortie.robes.length; sortie.robes.push([q.j, [q.ph.p, q.ph.x, q.ph.y, q.ph.l, q.ph.h], q.k]); } B.robes = ro.length && ro.every((q) => q.j >= 0) ? ro : null; B.robe = B.robes?.[0] || null; if (B.robes) { let h = Math.min(...ro.map((q) => q.ph.y1)); for (const q of f.dessus || []) if (q[1] > l.u0 + .1 && q[0] < l.u1 - .1) h = Math.min(h, q[2]); if (l.dv?.bandeau) h = Math.max(h, l.dv.bandeau[3] + .05); if (h > yT + .03) l.haut = Math.min(h, yT + 1.8); } // la photo monte au-dessus de l'enseigne, sans couvrir les fenêtres du premier
      const L = l.u1 - l.u0, v0 = B.vitres.length; B.r = tirage(graine(b.id + '/' + fi + '/' + l.u0.toFixed(1))); if (l.t === 'porte' && !l.ent && (b.st === 'renaissance' || b.st === 'canut') && B.r.oui(.1)) l.traboule = true; l.ouverte = B.r.oui(.18) && !!R.passages; if (l.traboule && !l.ent && !R.passages) l.traboule = false; // passages ouverts : quand le fond de FAÇADES-3D (1,20 m derrière la façade) leur laissera la place
      if (l.t === 'boutique' && L > 1.3) {
        if (l.etat === 'vide' || l.etat === 'travaux') { l.nom = ''; l.cat = 'vacant'; l.terrasse = false; } B.k = nk < 31 ? nk++ : 31; for (const q of B.robes || []) q.k.push(B.k); const Z = boutique(B, l), a = Z.a; { const [x, z] = W((l.u0 + l.u1) / 2, 0), S = a.f.vacant ? null : l.etat === 'ferme' ? [] : l.fixe?.soir ? [[[0, 96]]] : lisHoraires(l.ho || horairesDe(l.nom, x, z)) || heuresDe(a.k); if (S) sortie.shops.push({ k: B.k, S: S.length === 1 ? Array(7).fill(S[0]) : S, rideau: !!a.baisse, w: a.baisse ? 0 : a.veille }); } if (det > 0) { let fin = 0; for (const p of P) p.av = 1; if (l.terrasse && a.f.resto) fin = terrasse(B, Z, l, a, libre); if (!fin || a.f.etal) etal(B, Z, l, a, libre); for (const p of P) p.av = 0; const c = (Z.lib[0] + Z.lib[1]) / 2; if (fin) B.siege(Z.pg + Z.lp / 2 + .1, Z.w + .35, Math.PI, 2); else if (det > 1 && !a.f.vacant && !a.f.discret && B.r.oui(.24) && libre(c, 1.6)) { const q = c + B.r.entre(-.5, .5); if (!B.occupe(q, Z.w + .85)) B.siege(q, Z.w + .85, 0, 1); } }
        for (let k = v0; k < B.vitres.length; k++) B.vitres[k][7] = a.f.vacant ? 0 : 1; { const [x, z] = W(Z.pg + Z.lp / 2, Z.w); sortie.portes.push({ x, y: Z.seuil, z, cap: Math.atan2(nx, nz), l: Z.lp, h: Z.yb - Z.seuil, nom: propre(l.nom), genre: a.k, ent: l.ent || null, soir: a.ouvertSoir, k: B.k, vide: !!a.f.vacant }); }
      } else if (B.robes) photographiee(B, l); else if (l.t === 'porte' && L > .75) porte(B, l); else if (l.t === 'cochere' && L > 1.6) cochere(B, l); else if (l.t === 'garage' && L > 2) garage(B, l); else if (l.t === 'fenetre' && L > .6) fenetre(B, l); else if (l.t === 'vide') mur(B, l.u0, l.u1, []); else murNu(B, l);
    }
    if (det === 0) return;
    // cordon de pierre au-dessus du rez-de-chaussée : cache le raccord avec le mur photographié
    const o = B.O, co = []; for (const l of tout) { const e = l.dv?.bandeau?.[3], y = l.haut || (e > yT - .06 ? e + .03 : yT), c = co[co.length - 1]; // jamais en travers d'une enseigne plus haute que le rez-de-chaussée
      if (c && Math.abs(c[2] - y) < .02) c[1] = l.u1; else co.push([l.u0, l.u1, y]); } o.mat(B.fa.taille.m, B.fa.taille.col);
    for (const [a, z, y] of co) if (/moderne|contemporain/.test(b.st)) o.boite(a, z, y - .05, y + .02, 0, y > yT ? .045 : .02, 'fgdhb'); else if (det > 1) o.profil(a, z, [[0, y + .05], [.10, y + .03], [.10, y - .02], [.075, y - .045], [.05, y - .075], [.03, y - .10], [.03, y - .16], [0, y - .16]]); else o.boite(a, z, y - .12, y + .04, 0, .09, 'fgdhb'); // à hauteur de la photo là où elle dépasse
    for (const q of B.lampes) { const [x, z] = W(q[0], q[2]); sortie.lampes.push([x, q[1], z, q[3], q[4], q[5], q[6], nx, nz, q[7] ?? -1]); } for (const q of B.obst) { const [x, z] = W(q[0], q[1]); sortie.obst.push([x, z, q[2], q[3], Math.atan2(dx, dz), q[4], marche(x, z)]); }
    for (const [i0, n0, u, yy, w, l, h, vit] of B.vitres) { const [x, z] = W(u, w); sortie.vitres.push([i0, n0, x, yy, z, l, h, nx, nz, vit ?? 0]); } seuls++;
  });
  if (b.toit) toit(P[0], R.mt, b.toit); for (let i = 0; i < X.n; i++) { const y = X.F[i * 4 + 1]; X.F[i * 4 + 1] = X.phot?.has(i) ? y : 0; } const av = O.range(); return seuls ? { o: O.sort(), v: V.sort(), x: X.sort(), av, ...sortie } : null;
}
/** kiosques et tronçons de marché, par secteur */
const vives = new Map();
function marche3(v, det) { O.vide(); V.vide(); X.vide(); X.phot = null; O.av = V.av = X.av = 0; const c = v.centre, P = [O, V, X].map((t) => new Plume(t, ...c)), sortie = { lampes: [], assises: [], obst: [], vitres: [], portes: [], shops: [], ens: [], robes: [] }, B = { O: P[0], V: P[1], X: P[2], det, mt: R.mt, deco: { ...R.deco }, L: R.L, obst: [], grille: det > 1 ? [5, 4] : [2, 2] }; for (const e of v.L) etal3m(B, e, marche(e.x, e.z), sortie, marche); return { o: O.sort(), v: V.sort(), x: X.sort(), ...sortie }; }
const tampons = (r) => (r ? ['o', 'v', 'x'].flatMap((k) => (r[k] ? Object.values(r[k]).map((a) => a.buffer) : [])) : []);
const F = {
  regle,
  /** {cle, secteur, gz} -> boîtes des immeubles qui ont un rez-de-chaussée sur rue */
  async tuile(d) {
    const q = JSON.parse(dec.decode(await dezippe(d.gz))), L = []; let S = secteurs.get(d.secteur); if (!S) secteurs.set(d.secteur, (S = []));
    for (const b of q.im) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9, y0 = 1e9, y1 = -1e9, n = 0; for (const f of b.f) { if (f.c !== 0 || !f.rd) continue; n++; for (const u of [0, f.L]) { const x = f.o[0] + f.d[0] * u, z = f.o[1] + f.d[1] * u; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } y0 = Math.min(y0, f.s[0], f.s[1]); y1 = Math.max(y1, f.rd.y); } if (!n) continue; const rv = R.releves.get(b.id); if (rv) for (const f of b.f) { if (f.c !== 0) continue; const q = rv.find((v) => Math.abs(v.L - f.L) < 1.2 && Math.hypot(v.o[0] - f.o[0], v.o[1] - f.o[1]) < 1.2); if (q) { f.rd ||= { y: q.y, lots: [] }; f.rd.lots = q.lots; f.rd.photo = q.photo; } } b.centre = [(x0 + x1) / 2, y0, (z0 + z1) / 2]; const murs = b.f.map((f) => [f.o[0], f.o[1], f.o[0] + f.d[0] * f.L, f.o[1] + f.d[1] * f.L]); b.f = b.f.filter((f) => f.c === 0 && f.rd).map(({ c, o, d: e, L: l, s, r, rd, ou, li }) => ({ c, o, d: e, L: l, s, r, rd, dessus: rd.photo ? [...(ou || []).filter((q) => q[2] > rd.y - .3 && q[2] < rd.y + 3).map((q) => [q[1], q[1] + q[3], q[2] - .06]), ...(li || []).filter((q) => q[0] === 'balcon' && q[1] > rd.y - .3 && q[1] < rd.y + 3).map((q) => [q[2], q[3], q[1] - .30])] : null })); const { id, st, te, tv, adr, mo, centre, f } = b, lieux = R.lieux.filter((l) => l.x > x0 - 2 && l.x < x1 + 2 && l.z > z0 - 2 && l.z < z1 + 2 && f.some((q) => surFacade(l, q) !== null)); L.push({ id, bb: [x0, y0, z0, x1, y1, z1], c: centre }); tuiles.set(id, { id, st, te, tv, co: b.co || q.co, adr, mo, centre, f, lieux, murs }); S.push(id); }
    return [L];
  },
  /** relevé des devantures d'un secteur (équipe DEVANTURES) : ses lots remplacent ceux de la façade */
  async releve(d) { const J = JSON.parse(dec.decode(await dezippe(d.gz))); for (const id in J.im) R.releves.set(id, J.im[id]); return [Object.keys(J.im).length]; },
  /** { secteur, x0, z0, x1, z1 } -> kiosques et tronçons de marché de ce secteur, traités ensuite comme des immeubles */
  async vives(d) {
    if (!R.vives) { const T = []; (R.kiosques || []).forEach((k, i) => T.push({ id: 'k' + i, x: k.x, z: k.z, k })); (R.marches || []).forEach((m, i) => T.push(...troncons(m, i))); R.vives = T; }
    const L = []; let S = secteurs.get(d.secteur); if (!S) secteurs.set(d.secteur, (S = [])); for (const v of R.vives) { if (v.x < d.x0 || v.x >= d.x1 || v.z < d.z0 || v.z >= d.z1) continue; if (relief?.parSecteur) await relief.prepare(v.x, v.z, 30); const y = marche(v.x, v.z), b = v.k ? kiosque(v.k, +v.id.slice(1), marche) : { ...v, centre: [v.x, y, v.z] }; if (v.k) tuiles.set(v.id, b); else vives.set(v.id, b); S.push(v.id); const Q = v.k ? b.toit.C : v.L.map((e) => [e.x, e.z]), m = v.k ? .6 : 2.2, X0 = Q.map((q) => q[0]), Z0 = Q.map((q) => q[1]); L.push({ id: v.id, bb: [Math.min(...X0) - m, y - .5, Math.min(...Z0) - m, Math.max(...X0) + m, y + 3.2, Math.max(...Z0) + m], c: b.centre, jours: v.jours || null, heures: v.heures || null }); }
    return [L]; },
  /** lieux dont l'intérieur réel est monté -> immeubles à refaire */
  reels(d) { const av = R.reels || new Set(), n = (R.reels = new Set(d.liste)), L = []; for (const [id, b] of tuiles) if (b.lieux.some((q) => av.has(q.cle) !== n.has(q.cle))) L.push(id); return [L]; },
  /** secteur trop loin : tout oublier */
  oublie(d) { for (const id of secteurs.get(d.secteur) || []) { tuiles.delete(id); vives.delete(id); } secteurs.delete(d.secteur); relief?.libere(d.x, d.z, 1000); return [true]; },
  async immeuble(d) { const v = vives.get(d.id), b = v || tuiles.get(d.id); if (!b) return [null]; if (relief?.parSecteur) await relief.prepare(b.centre[0], b.centre[2], 90); const r = v ? marche3(v, d.det) : immeuble(b, d.det); return [r, tampons(r)]; },
  /** images d'un paquet -> un seul bloc RVBA par couche ; alpha : image grise séparée */
  async images(d) { const { nb: n, l, h } = d, out = new Uint8Array(n * l * h * 4), c = new OffscreenCanvas(l, h), x = c.getContext('2d', { willReadFrequently: true }); for (let k = 0; k < n; k++) { const b = d.blobs[k]; if (!b) continue; const im = await createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); x.globalCompositeOperation = 'copy'; x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, l, h); im.close(); out.set(x.getImageData(0, 0, l, h).data, k * l * h * 4); if (d.gris?.[k]) { const g = await createImageBitmap(d.gris[k], { colorSpaceConversion: 'none' }); x.imageSmoothingEnabled = !d.net; x.drawImage(g, 0, 0, l, h); x.imageSmoothingEnabled = true; g.close(); /* net : étiquettes, jamais mélangées */ const p = x.getImageData(0, 0, l, h).data, o = k * l * h * 4; for (let i = 0; i < l * h; i++) out[o + i * 4 + 3] = p[i * 4]; } }
    let eti = null; if (d.eti) { eti = new Uint8Array(n * l * h); for (let i = 0; i < eti.length; i++) { eti[i] = out[i * 4 + 3]; out[i * 4 + 3] = 255; } } // étiquettes : exactes, à part
    if (d.format) { const N = niveaux(out, n, l, h, d.format); return [{ niveaux: N, eti }, [...N.map((m) => m.data.buffer), ...(eti ? [eti.buffer] : [])]]; } return [{ clair: out, eti }, [out.buffer, ...(eti ? [eti.buffer] : [])]]; },
};
export const essai = { regle, marche, tuiles, F };
if (typeof self !== "undefined" && typeof window === 'undefined' && self.postMessage && !self.process) self.onmessage = async (e) => { const { n, t } = e.data; try { const [r, tr = []] = await F[t](e.data); self.postMessage({ n, r }, tr); } catch (x) { self.postMessage({ n, erreur: x.stack || String(x) }); } };
