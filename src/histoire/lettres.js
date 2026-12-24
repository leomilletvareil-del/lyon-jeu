// Lettres mortes : la sacoche de Léon, à partir de la mission 23. Quatre adresses à la fois sur la carte, les plus proches ; on glisse la lettre sous la porte, on la lit, il se passe une petite chose.
//   jeu.histoire.lettres : { portees, reste, donne(n) }      sauvegarde : save.recit.lettres = [numéros]
import { LETTRES } from './lettres_textes.js';
import { bloc } from './textes.js';
const PALIERS = { 1: 'premiere', 11: 'onze', 22: 'vingt_deux', 32: 'trente_deux' }, GAIN = 40, VUES = 4;

export function creer(jeu, D) {
  const J = jeu.J, portees = () => ((jeu.save.recit ||= {}).lettres ||= []), ouverte = () => !!jeu.save.done?.h23, poses = new Map(); let t = 0;
  const dit = (b) => { const r = bloc('lettres', `${b}_${D.cle === 'fine' ? 'fine' : 'zef'}`)?.l?.[0]; if (r) jeu.dialogues?.dis?.({ cle: r.qui, nom: r.nom || D.courant?.nom || '', voix: r.qui }, r.texte, { cle: r.cle }); };
  const donne = (i) => {
    const L = LETTRES[i], P = portees(); if (!L || P.includes(i)) return; P.push(i); const n = P.length; ote(i); try { jeu.marcheur?.r?.joue?.('pousse', { duree: 1 }); } catch { /* corps simple */ } jeu.son?.('papier', 0.5); const [an, a, ou, , , texte, effet] = L;
    jeu.ui.panneau?.({ titre: a, contenu: `<p style="opacity:.6;margin:0 0 10px">${ou}, ${an}. Lettre ${n} sur 33.</p><p style="font:italic 18px/1.6 Georgia,'Times New Roman',serif;margin:0 0 14px">${texte}</p><p style="opacity:.75;margin:0">${effet}</p>`, boutons: [{ texte: 'Refermer' }], fini: () => { if (PALIERS[n]) dit(PALIERS[n]); } });
    jeu.partie.gagne?.(GAIN, 'Lettres mortes'); jeu.bus.emet('lettre', { n: i + 1, total: n }); if (n >= LETTRES.length) { (jeu.save.done ||= {}).lettres = 1; jeu.partie.rafraichit?.(); } jeu.partie.ecrit?.();
  };
  const ote = (i) => { const q = poses.get(i); if (!q) return; poses.delete(i); for (const e of q) try { e?.retire?.(); } catch { /* déjà parti */ } };
  /** les adresses à montrer : les plus proches de celles qui restent */
  const regle = () => {
    const P = portees(), S = ouverte() && !jeu.partie.m && P.length < LETTRES.length ? LETTRES.map((L, i) => [Math.hypot(L[3] - J.x, L[4] - J.z), i]).filter(([, i]) => !P.includes(i)).sort((a, b) => a[0] - b[0]).slice(0, VUES).map((q) => q[1]) : []; for (const i of [...poses.keys()]) if (!S.includes(i)) ote(i);
    for (const i of S) { if (poses.has(i)) continue; const [, a, ou, x, z] = LETTRES[i], A = jeu.activites; poses.set(i, [jeu.invites?.point?.({ x, z, r: 2.6, priorite: 1, texte: 'Glisser la lettre', si: () => J.pied && !jeu.partie.m, action: () => donne(i) }), A?.epingle?.({ cle: 'lettre_' + i, x, z, r: 0.1, ic: 'colis', nom: a, sous: `${ou}. Une lettre de la sacoche de Léon.`, couleur: '#b9a27a', halo: 0.6 })]); }
  };
  return { get portees() { return portees(); }, get reste() { return LETTRES.length - portees().length; }, donne, regle, maj(dt) { if ((t -= dt) > 0) return; t = 3; regle(); }, dispose() { for (const i of [...poses.keys()]) ote(i); } };
}
