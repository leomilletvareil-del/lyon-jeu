// L'antenne : ce que disent les radios entre deux morceaux, la réclame, la météo, et Radio Gongon qui commente ce que le joueur vient de faire.
//   Textes : docs/histoire/scenes/radio_*.txt. Ne parle que radio allumée, au volant, hors mission et hors conversation.
//   Émet `antenne { actif, station, qui, cle }` ; chaque phrase passe par les dialogues (événement `parle`, e.cle = fichier de voix, e.qui = l'animateur).
import { RADIO } from './repliques/radio.js';
import { PERSONNAGES } from './personnages.js';

/** nom de la station du jeu -> fichier, et de quoi elle parle */
const STATION = {
  'Radio Traboule': { f: 'traboule', blocs: ['nuit', 'nuit', 'nuit', 'perrier', 'navette', 'jingle'] },
  'Saône FM': { f: 'saone', blocs: ['liaisons', 'duo_un', 'liaisons', 'duo_deux', 'liaisons', 'duo_trois', 'meteo', 'jingle'] },
  'Bouchon Swing': { f: 'bouchon', blocs: ['disques', 'disques', 'disques', 'mado', 'jingle'] },
  'Quatre Heures': { f: 'quatre', blocs: ['antenne', 'antenne', 'antenne', 'panne', 'jingle'] },
  'Onde Fourvière': { f: 'onde', blocs: ['veille', 'veille', 'veille', 'sommeil', 'jingle'] },
  'Radio Gongon': { f: 'gongon', parole: true, blocs: ['ouverture', 'appel_gerard', 'meteo', 'appel_banc', 'trafic', 'appel_claudius', 'pub_entredeux', 'appel_volets', 'trafic', 'appel_couple', 'pub_quenelle', 'fermeture'] },
};
const PUBS = ['pub_entredeux', 'pub_serenite', 'pub_quenelle', 'pub_pigeonnier', 'pub_clappier', 'pub_zou', 'trafic', 'meteo'];
const lis = (f, b) => { const q = RADIO[f]?.[b]; return q ? { genre: q[0], l: q[2].map(([n, qui, texte, nom]) => ({ cle: `radio_${f}_${String(n).padStart(2, '0')}_${qui}`, qui, texte, nom: nom || PERSONNAGES[qui]?.nom.split(',')[0] || '' })) } : null; };

export function creer(jeu) {
  const S = { t: 26, rang: {}, flash: [], pub: 0, entendus: {} }, fini = [], on = (n, f) => fini.push(jeu.bus.on(n, f)); let dits = [], station = null, tirs = 0, tT = 0, chocs = 0, pire = 0, tranquille = 0;
  const radio = () => { const r = jeu.son?.radio; return r && r.i >= 0 && !jeu.J.pied ? r.stations[r.i]?.nom || null : null; };
  const annonce = (b) => { if (RADIO.gongon[b] && !S.flash.includes(b)) { S.flash.push(b); if (S.flash.length > 3) S.flash.shift(); S.t = Math.min(S.t, 9); } };
  // ce qui mérite un bulletin
  on('mission', (e) => { if (e.etat !== 'reussite') return; const b = /^h11/.test(e.id) ? (e.id === 'h11d' ? (jeu.save.recit?.morts_dimanche > 0 ? 'flash_h11_mort' : 'flash_h11') : null) : 'flash_' + e.id; if (b) annonce(b); });
  const moi = (d) => d && (d === jeu.J.entite || d === jeu.J);
  on('tir', (e) => { if (jeu.partie.m || !moi(e.de)) return; tirs++; tT = 40; if (tirs === 14) annonce('acte_fusillade'); });
  on('explosion', (e) => { if (!jeu.partie.m && Math.hypot(e.x - jeu.J.x, e.z - jeu.J.z) < 90) annonce('acte_explosion'); });
  on('choc', (e) => { if (jeu.partie.m || e.v !== jeu.J.vehicule || !(e.force > 4)) return; if (++chocs === 9) { chocs = 0; annonce('acte_accident'); } });
  on('etoiles', (e) => { pire = Math.max(pire, e.n || 0); if (!e.n) { if (pire >= 2 && !jeu.partie.m) annonce('acte_poursuite'); pire = 0; } tranquille = 0; });

  const coupe = () => { const d = jeu.dialogues; if (dits.length) { d.file = d.file.filter((l) => !dits.includes(l) || !(l.fini = true)); if (dits.includes(d.c)) d.coupe(); dits = []; jeu.bus.emet('antenne', { actif: false, station }); } };
  const joue = (nom, f, b) => {
    const B = lis(f, b); if (!B) return false; let L = B.l; if (B.genre === 'variantes') { const k = f + '/' + b, v = S.entendus[k] || (S.entendus[k] = []); let r = null; const libre = L.filter((q) => !v.includes(q.cle)); if (!libre.length) v.length = 0; r = (libre.length ? libre : L)[Math.floor(Math.random() * (libre.length || L.length))]; v.push(r.cle); L = [r]; }
    station = nom; jeu.bus.emet('antenne', { actif: true, station: nom, bloc: b, qui: L[0].qui, cle: L[0].cle });
    dits = L.map((r) => jeu.dialogues.dis({ cle: r.qui, nom: `${f === 'gongon' ? 'Radio Gongon' : nom}${r.nom && !/^La r|^Radio/.test(r.nom) ? ' · ' + r.nom : ''}`, voix: r.qui }, r.texte, { cle: r.cle })); return true;
  };
  return {
    annonce, coupe, get actif() { return dits.length > 0; },
    maj(dt) {
      if (tT > 0 && (tT -= dt) <= 0) tirs = 0; chocs = Math.max(0, chocs - dt * 0.06);
      const nom = radio(), st = STATION[nom]; if (dits.length) { if (!st || nom !== station || jeu.partie.m || jeu.sceneActive) coupe(); else if (dits.every((l) => l.fini)) { dits = []; jeu.bus.emet('antenne', { actif: false, station }); S.t = st.parole ? 5 + Math.random() * 5 : 45 + Math.random() * 45; } return; }
      if (!jeu.partie.m && (tranquille += dt) > 900) { tranquille = 0; annonce('acte_calme'); }
      if (!st || jeu.partie.m || jeu.sceneActive || jeu.figeUi || jeu.police?.etoiles > 0 || jeu.dialogues.occupe) return; if ((S.t -= dt) > 0) return;
      if (S.flash.length) { joue(nom, 'gongon', S.flash.shift()); return; } const i = (S.rang[st.f] = ((S.rang[st.f] ?? -1) + 1)); if (!st.parole && i % 4 === 3) { joue(nom, 'gongon', PUBS[S.pub++ % PUBS.length]); return; } if (!joue(nom, st.f, st.blocs[i % st.blocs.length])) S.t = 20;
    },
    sauve: () => ({ rang: S.rang, pub: S.pub, flash: S.flash }), charge(o) { if (o) Object.assign(S, o); }, dispose() { coupe(); for (const f of fini) f(); },
  };
}
