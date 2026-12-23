// Systèmes de jeu des équipes : src/<equipe>/systeme.js -> creer(jeu) -> { nom, maj(dt), ambiance?(etat), sauve?() -> objet, charge?(objet), dispose() }.
// Table tolérante, comme modules.js : un système absent est ignoré, un système en panne est écarté avec un message, le jeu continue.
// (esbuild laisse passer un import() introuvable quand il porte un .catch)
const absent = (e) => ({ absent: true, e });
/** dans l'ordre de montage : le lien image-partie, les personnages, l'histoire en dernier */
export const TABLE = {
  rendu: () => import('../rendu/systeme.js').catch(absent),
  gens: () => import('../gens/systeme.js').catch(absent),
  vehicules: () => import('../vehicules/systeme.js').catch(absent),
  armes: () => import('../armes/systeme.js').catch(absent),
  interieurs: () => import('../interieurs/systeme.js').catch(absent),
  vie: () => import('../vie/systeme.js').catch(absent),
  activites: () => import('../activites/systeme.js').catch(absent),
  son: () => import('../son/systeme.js').catch(absent),
  histoire: () => import('../histoire/systeme.js').catch(absent),
};
const INTROUVABLE = /cannot find|not found|failed to (fetch|resolve|load)|introuvable/i;
const PANNES_MAX = 4;                                            // erreurs de suite dans maj avant de l'écarter

export class Systemes {
  constructor(jeu) { this.jeu = jeu; this.l = []; this.par = new Map(); this.etat = {}; }
  get(nom) { return this.par.get(nom); }
  /** choix = { 'systeme:armes': false } pour en écarter un */
  async monte({ choix = {}, limite = 60000, avance = () => {} } = {}) {
    const noms = Object.keys(TABLE); let n = 0;
    for (const nom of noms) {
      avance(nom, n++ / noms.length); if (choix['systeme:' + nom] === false) { this.etat[nom] = 'écarté'; continue; }
      const src = await TABLE[nom]();
      if (src.absent) { this.etat[nom] = INTROUVABLE.test(src.e?.message || '') ? 'absent' : 'en panne'; if (this.etat[nom] === 'en panne') console.error(`[jeu] système « ${nom} » illisible, ignoré :`, src.e?.stack || src.e); continue; }
      if (typeof src.creer !== 'function') { this.etat[nom] = 'en panne'; console.warn(`[jeu] système « ${nom} » sans fonction creer${src.faute ? ' : ' + src.faute : ''}`); continue; }
      try {
        let t; const trop = new Promise((_, ko) => { t = setTimeout(() => ko(new Error(`trop long à démarrer (${limite / 1000} s)`)), limite); });
        const s = await Promise.race([Promise.resolve(src.creer(this.jeu)), trop]).finally(() => clearTimeout(t)); if (s) this.ajoute(nom, s); this.etat[nom] = 'équipe';
      } catch (e) { this.etat[nom] = 'en panne'; console.error(`[jeu] système « ${nom} » en panne, ignoré :`, e.stack || e); }
    }
  }
  ajoute(nom, s) {
    s.nom ||= nom; const q = { nom, s, pannes: 0, mesure: 's.' + nom }; this.l.push(q); this.par.set(nom, s);
    const g = this.jeu.save[nom]; if (g && s.charge) try { s.charge(g); } catch (e) { console.error(`[jeu] système « ${nom} » : sauvegarde illisible`, e.stack || e); }
    return s;
  }
  /** écarte un système qui plante à chaque image */
  panne(q, e, ou) {
    if (!q.pannes) console.error(`[jeu] système « ${q.nom} », ${ou} :`, e.stack || e);
    if (++q.pannes >= PANNES_MAX) { console.error(`[jeu] système « ${q.nom} » écarté après ${q.pannes} erreurs de suite`); this.etat[q.nom] = 'écarté'; this.l.splice(this.l.indexOf(q), 1); this.par.delete(q.nom); try { q.s.dispose?.(); } catch { /* déjà cassé */ } }
  }
  maj(dt) {
    const M = this.jeu.mesure;
    for (let i = this.l.length - 1; i >= 0; i--) { const q = this.l[this.l.length - 1 - i]; if (!q?.s.maj) continue; M.debut(q.mesure); try { q.s.maj(dt); q.pannes = 0; } catch (e) { this.panne(q, e, 'maj'); } M.fin(); }
  }
  ambiance(etat) { for (const q of [...this.l]) if (q.s.ambiance) try { q.s.ambiance(etat); } catch (e) { this.panne(q, e, 'ambiance'); } }
  /** range l'état de chacun dans save.<nom> */
  sauve(save) { for (const q of this.l) if (q.s.sauve) try { const o = q.s.sauve(); if (o !== undefined) save[q.nom] = o; } catch (e) { console.error(`[jeu] système « ${q.nom} », sauvegarde :`, e.stack || e); } }
  dispose() { for (const q of this.l) try { q.s.dispose?.(); } catch { /* fin de partie */ } this.l = []; this.par.clear(); }
}
