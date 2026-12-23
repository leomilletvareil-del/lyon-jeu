// Essai des lieux où l'on entre dans le jeu sans image : entrer par chaque point, tenir debout, marcher, ressortir.   node tools/interieurs/essai.mjs [cle,cle]
import { jeuSansImage } from '../sims/jeu.mjs';
const t0 = performance.now(), jeu = await jeuSansImage(), { J, W } = jeu, I = jeu.systemes.get('interieurs'); if (!I) { console.log('système absent', JSON.stringify(jeu.systemes.etat)); process.exit(1); } jeu.instantane = true; jeu.partie.muet = true; jeu.cycle = false; jeu.circulation.actif = 0; jeu.circulation.vide?.(); console.log('systèmes', JSON.stringify(jeu.systemes.etat), Math.round(performance.now() - t0), 'ms');
const voulu = (process.argv[2] || '').split(',').filter(Boolean), dt = 1 / 30; let ko = 0; const evs = []; for (const e of ['entre', 'quitte', 'alarme']) jeu.bus.on(e, (x) => evs.push(e + ':' + x.interieur)); const dit = (c, ...a) => { ko++; console.log(c.padEnd(24), ...a); };
const pas = (n) => { for (let i = 0; i < n; i++) jeu.pas(dt); };
for (const l of I.lieux) {
  if (voulu.length && !voulu.includes(l.cle)) continue; try {
    await jeu.tp(l.x + Math.sin(l.cap) * 1.4, l.z + Math.cos(l.cap) * 1.4, l.cap + Math.PI, { pied: true }); pas(3); const inv = jeu.invites.cherche(); if (!inv || !/^(Entrer|Descendre|Pousser)/.test(inv.texte || '')) dit(l.cle, 'pas d’invite à la porte :', inv?.texte, 'joueur à', Math.hypot(J.x - l.x, J.z - l.z).toFixed(1), 'm, dy', (J.y - W.h(l.x, l.z)).toFixed(1));
    await I.entre(l.cle, { fondu: false }); pas(6); if (I.courant !== l.cle) { dit(l.cle, 'pas entré'); continue; } const d = I.point(l.cle, 'dedans'); if (Math.hypot(J.x - d.x, J.z - d.z) > .4 || Math.abs(J.y - d.y) > .3) dit(l.cle, 'dedans : écart', Math.hypot(J.x - d.x, J.z - d.z).toFixed(2), (J.y - d.y).toFixed(2));
    for (const n of l.points) { await I.entre(l.cle, { par: n, fondu: false }); pas(2); const p = I.point(l.cle, n); if (Math.hypot(J.x - p.x, J.z - p.z) > .45 || Math.abs(J.y - p.y) > .4) dit(l.cle, n, 'écart', Math.hypot(J.x - p.x, J.z - p.z).toFixed(2), (J.y - p.y).toFixed(2)); }
    const g = I.gens(l.cle), ng = [g.employe, ...g.clients, ...g.gardes].filter(Boolean).length; await I.sort({ fondu: false }); pas(3); if (I.courant || W.salle) dit(l.cle, 'pas sorti'); if (Math.hypot(J.x - l.x, J.z - l.z) > 4) dit(l.cle, 'sorti trop loin', Math.hypot(J.x - l.x, J.z - l.z).toFixed(1)); const ar = I.point(l.cle, 'derriere'); if (voulu.length) console.log(l.cle, 'gens', ng, 'derrière à', Math.hypot(ar.x - l.x, ar.z - l.z).toFixed(0), 'm');
  } catch (e) { dit(l.cle, 'erreur', e.stack.split('\n').slice(0, 4).join(' | ')); }
}
console.log(ko ? ko + ' fautes' : 'tout est bon', 'événements', evs.length, Math.round(performance.now() - t0), 'ms', Math.round(process.memoryUsage().rss / 1e6), 'Mo'); process.exit(0);
