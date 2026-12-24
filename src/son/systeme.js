// Système SON : voix, ville, bruits, musique, posés sur le mixage du jeu (jeu.sonO). Rien n'est téléchargé avant que le jeu tourne ; tout manque sans gêner : sous-titres, sons calculés et radio calculée restent.
//   jeu.systemes.get('son') = { voix, ville, engins, banque, effets, musique, mix, etat() }
import { Mixage } from './mixage.js';
import { Voix } from './voix.js';
import { Banque } from './banque.js';
import { Effets } from './effets.js';
import { Ville } from './ville.js';
import { Musique } from './musique.js';
import { Engins } from './engins.js';
import { motifs } from './motifs.js';

const MUETTE = { met() {}, vite() {}, s: { stop() {} }, g: { connect() {}, disconnect() {} } };                     // tient la place d'une nappe calculée du jeu
export async function creer(jeu) {
  const sys = { nom: 'son', mix: null, S: null, muet: false, fins: [], apres(s, f) { const o = { t: s, f }; sys.plus.push(o); return o; }, plus: [] }, on = (n, f, o) => sys.fins.push(jeu.bus.on(n, f, o));
  sys.banque = new Banque(jeu, sys); sys.voix = new Voix(jeu, sys); sys.ville = new Ville(jeu, sys); sys.engins = new Engins(jeu, sys); sys.musique = new Musique(jeu, sys); sys.effets = new Effets(jeu, sys); sys.motifs = motifs(jeu, sys);
  // la voix se branche tout de suite : elle donne la durée des répliques ; le reste attend le premier geste
  on('parle', (e) => sys.voix.entend(e), 10); on('silence', () => sys.voix.silence((v) => !v.a || jeu.partie?.m)); on('appel', (e) => { sys.voix.ligne = !!e.actif; }); on('antenne', (e) => { sys.voix.radio = !!e.actif; });
  on('mission', (e) => { if (/reussi|echec|abandon/.test(String(e.etat))) return; sys.voix.prepare(e.id); }); on('pause', (e) => { sys.voix.pause(!!e.oui); sys.musique.pause(!!e.oui); sys.muet = !!e.oui; }); on('tir', () => sys.musique.tir()); on('explosion', () => sys.musique.tir());
  const listes = Promise.all([sys.voix.charge(), sys.ville.charge(), sys.banque.charge(), sys.musique.charge()]); await Promise.race([listes, new Promise((ok) => setTimeout(ok, 2500))]); if (jeu.partie?.m) sys.voix.prepare(jeu.partie.m.def?.id); else if (!jeu.save?.done?.h00) sys.voix.prepare('h00');      // première partie : le prologue commence tout de suite
  const monte = () => {
    const S = jeu.sonO; if (!S?.ac || !S.echo || !S.radio || sys.mix) return; sys.S = S; sys.mix = new Mixage(S); const vieux = S.joue.bind(S); S.joue = (nom, ...a) => { let pris = false; try { pris = sys.effets.prend(nom, ...a); } catch (e) { console.warn('[son]', nom, e.message); } if (!pris) vieux(nom, ...a); };
    if (typeof jeu.son === 'function' && !jeu.son.radio) jeu.son.radio = S.radio;                                        // l'antenne de l'histoire (src/histoire/antenne.js) y lit la station allumée : sans cela, les animateurs se taisent
    if (sys.banque.som) sys.banque.P.ouvre('base', 1); /* pas, portes, chocs : seulement une fois le jeu lancé */
    sys.musique.monte(); if (sys.banque.som?.amb_rue) { for (const k of ['lVille', 'lVoix', 'lPluie']) { const avant = S[k]; Object.defineProperty(S, k, { configurable: true, get: () => MUETTE, set(l) { l?.met?.(0, 0.4); l && setTimeout(() => { try { l.s.stop(); } catch { /* finie */ } }, 2500); } }); if (avant) S[k] = avant; /* celle qui jouait déjà s'éteint : sinon elle resterait à son dernier volume, pour toujours */ } S.oiseaux = () => {}; S.cloches = () => {}; } // nos nappes remplacent la rumeur, le brouhaha, la pluie, les oiseaux et les cloches calculés
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* ancien Safari */ }      // iPhone : on entend le jeu même quand l'interrupteur « silencieux » est mis
    const geste = () => { sys.musique.deverrouille(); if (S.ac.state !== 'running') S.ac.resume?.().catch?.(() => {}); }; for (const t of ['pointerup', 'touchend', 'keydown', 'click']) { addEventListener(t, geste, { passive: true }); sys.fins.push(() => removeEventListener(t, geste)); }
  };
  sys.maj = (dt) => {
    if (!sys.mix) { if ((sys.tm = (sys.tm || 0) - dt) <= 0) { sys.tm = 0.5; monte(); } if (!sys.mix) return; } if (sys.muet) return; for (let i = sys.plus.length - 1; i >= 0; i--) if ((sys.plus[i].t -= dt) <= 0) { const o = sys.plus.splice(i, 1)[0]; o.f(); }
    sys.mix.maj(); sys.voix.maj(); sys.voix.guette(dt); sys.ville.maj(dt); sys.engins.maj(dt); sys.effets.maj(dt); sys.musique.maj(dt);
  };
  /** bilan pour les essais : ce qui est chargé, ce qui a été dit, ce qui manque */
  sys.etat = () => ({ monte: !!sys.mix, contexte: sys.S?.ac.state, voix: sys.voix.som ? Object.keys(sys.voix.som).length : 0, ...sys.voix.compte, nappes: [...sys.ville.n].filter(([, n]) => n.v > 0.01).map(([k, n]) => `${k} ${n.v.toFixed(2)}`), bruits: sys.banque.som ? Object.keys(sys.banque.som).length : 0, musique: sys.musique.cle, radio: sys.musique.station?.nom || null, echo: sys.mix?.echo.nom });
  sys.dispose = () => { for (const f of sys.fins) f(); sys.effets.dispose(); sys.ville.dispose(); sys.engins.dispose(); sys.musique.dispose(); sys.voix.silence(); }; return sys;
}
