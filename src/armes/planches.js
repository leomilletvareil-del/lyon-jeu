// Explosion et flammes simulées (tools/armes/simule.py) données au moteur d'effets de l'équipe lumière. Absentes : ses recettes habituelles servent.
import { chargePaquet } from '../core/paquet.js';
export async function charge(S) {
  const P = S.R.particules; if (!P?.planche) return false; let pk; try { const r = await fetch((S.ctx.base || '') + 'assets/armes/effets.pk', { method: 'HEAD' }); if (!r.ok) return false; pk = await chargePaquet((S.ctx.base || '') + 'assets/armes/effets.pk', S.jeu.flux, { garde: false }); } catch { return false; }
  const meta = await pk.json('meta'); for (const nom in meta) { const m = meta[nom], [a, b] = await Promise.all([pk.image(nom + '.a', { imageOrientation: 'flipY' }), pk.image(nom + '.b', { imageOrientation: 'flipY' })]); await P.planche(nom, { a, b, cols: m.cols, lignes: m.lignes, images: m.images }); P.recette(m.recette, m.champs); } return true;
}
