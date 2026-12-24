// Équipe HABITANTS : foule, joueur à pied, conducteurs. Voir docs/equipes/gens.md.
import { chargePaquet } from '../core/paquet.js';
import { Anims } from './anim.js';
import { Figures } from './figures.js';
import { Foule } from './foule.js';
import { Marcheur } from './marcheur.js';
import { Conducteurs } from './conducteur.js';
import { BaseMvt } from './allures.js';
export { Marcheur, Foule, Conducteurs };
/** base de déplacements capturés ; absente : les allures restent des cycles */
async function mouvements(ctx, anims) {
  try { const pq = await chargePaquet((ctx.base || '') + 'assets/gens/mouvements.pk'), J = await pq.json('mvt.json'), b = new BaseMvt(J, await pq.bin('mvt.bin'), anims), d = anims.clips.marche.h.q; for (let k = 0; k < 120; k++) b.doigts[k] = d[88 + k] / 32767; return b; } catch (e) { console.warn('[gens] mouvements capturés absents :', e.message); return null; }
}
export async function creer(ctx) {
  const pq = await chargePaquet((ctx.base || '') + 'assets/gens/base.pk'); const info = await pq.json('info.json'); const anims = new Anims(info, await pq.bin('anims.bin'));
  const figures = await Figures.charge(ctx, info, anims, pq); figures.precharge(); figures.mvt = await mouvements(ctx, anims); const foule = new Foule(ctx, figures), conducteurs = new Conducteurs(ctx, figures);
  const G = {
    figures, foule, conducteurs, info,
    /** Personnage du joueur : { collision(x,z,rayon) -> {x,z}, vueLibre?, avatar? } ; appeler marcheur.maj(dt, entrees, camera) avant G.maj. */
    marcheur: (o = {}) => new Marcheur({ ctx, figures, conducteurs, ...o }),
    maj(dt, camera) { foule.maj(dt, camera); conducteurs.maj(dt); figures.maj(dt, camera); },
    ambiance(etat) { foule.ambiance(etat); },
    get stats() { return { ...figures.stats, foule: foule.gens.length, msFoule: foule.ms }; },
    dispose() { foule.vide(); figures.dispose(); },
  };
  if (ctx.R?.ambiance) foule.ambiance(ctx.R.ambiance); return G;
}
