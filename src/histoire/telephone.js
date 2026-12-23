// Les textes du téléphone : la messagerie (et le message qu'on n'écoute pas), les applications, les astuces de chargement. Affichage : équipe JEU.
//   jeu.histoire.messagerie() -> [{ de, quand, duree, lu, ecoute() }]      jeu.histoire.appli('bajafle') -> [{ titre, sous, texte }]
import { bloc, existe } from './textes.js';
import { PERSONNAGES } from './personnages.js';
import { APPLIS, ASTUCES } from './textes_monde.js';

export function creer(jeu, D) {
  const S = { fil: [], essais: 0 }; const dit = (r) => jeu.dialogues.dis({ cle: r.qui, nom: PERSONNAGES[r.qui].nom, couleur: PERSONNAGES[r.qui].couleur, voix: r.qui }, r.texte, { cle: r.cle, urgent: true });
  const fin = jeu.bus.on('sms', (e) => { S.fil.unshift({ de: e.nom || e.qui, qui: e.qui, texte: e.texte, heure: jeu.heure, jour: jeu.jour, lu: false }); if (S.fil.length > 60) S.fil.pop(); });
  /** Zef a un message de son père. Il ne l'écoutera qu'à la dernière minute du jeu. */
  const nonLu = { de: 'Papa', quand: 'mardi 3 novembre, 22 h 44', duree: '1 min 12', lu: false, point: true, ecoute() { const b = jeu.save.recit?.mardi && existe('joueurs', 'message_apres') && Math.random() < 0.4 ? 'message_apres' : 'message_plus_tard', l = bloc('joueurs', b)?.l; if (!l || D.cle !== 'zef' || jeu.dialogues.occupe) return false; dit(l[S.essais++ % l.length]); return true; } };
  return {
    messagerie: () => (D.cle === 'zef' && jeu.save.done?.h01 ? [nonLu] : []), messages: () => S.fil,
    appli: (c) => { const l = APPLIS[c] || [], n = Object.keys(jeu.save.done || {}).filter((k) => /^h\d\d/.test(k)).length; return l.filter((x) => (x.des ?? 0) <= n && (x.a ?? 99) >= n); }, applis: () => Object.entries(APPLIS).map(([cle, l]) => ({ cle, nom: l.nom, slogan: l.slogan, icone: l.icone })), astuce: () => ASTUCES[Math.floor(Math.random() * ASTUCES.length)],
    sauve: () => ({ fil: S.fil, essais: S.essais }), charge(o) { if (o?.fil) S.fil = o.fil; S.essais = o?.essais || 0; }, dispose() { fin(); },
  };
}
