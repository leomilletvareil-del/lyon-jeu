// Interface sans écran (Node, labo, tests des équipes) : mêmes méthodes que la vraie, elle retient ce qu'on lui dit et répond toute seule aux choix.
//   jeu.ui.journal : ['toast : …', 'sousTitre : Mado : …'] ; jeu.ui.repond = (titre, options) => clé
export function muette() {
  const journal = [], note = (k) => (...a) => { journal.push(`${k} : ${a.filter((x) => typeof x === 'string' || typeof x === 'number').join(' : ')}`); if (journal.length > 400) journal.splice(0, 200); };
  const cle = (o) => (typeof o === 'string' ? o : o.cle), fermable = (o) => ({ vise() {}, maj() {}, valide() {}, ferme() { o?.fini?.(); }, el: null });
  const u = {
    actif: false, journal, repond: null, fondu: async (t, f) => { await f?.(); }, choix: async (titre, options, o) => { note('choix')(titre); const l = options.filter((x) => typeof x === 'string' || !x.bloque); return u.repond ? u.repond(titre, options, o) : l.length ? cle(l[0]) : null; },
    roue: fermable, boutique: fermable, panneau: fermable, epreuve: async (g, o) => { note('epreuve')(g); return u.reussit ? u.reussit(g, o) : true; }, echec: async () => (u.apresEchec ? u.apresEchec() : null),
  };
  return new Proxy(u, { get: (o, k) => (k in o ? o[k] : typeof k === 'symbol' || k === 'then' ? undefined : (o[k] = note(k))), set: (o, k, v) => { o[k] = v; return true; } });
}
