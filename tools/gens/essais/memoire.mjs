// Mémoire vidéo des personnes par niveau de qualité (Mo), et modèles à la demande sur téléphone. Aucune image : le rendu est remplacé par un faux.
import { studio } from '../studio.mjs'; import { Figures } from '../../../src/gens/figures.js';
const S = await studio({ L: 64, Ht: 64 }), F0 = S.F; globalThis.createImageBitmap = async () => ({ width: 4, height: 4, close() {} });
for (const [niveau, mobile] of [['haute', false], ['moyenne', false], ['legere', false], ['legere', true]]) {
  const F = new Figures({ ...F0.ctx, niveau, mobile }, F0.info, F0.anims, F0.pq); await F.prepare(); let t = ''; if (mobile) { const f = []; for (let i = 0; i < 30; i++) f.push(F.cree({ avatar: i % 40, habits: {} })); await F.enVol; t = ' ; modèles : ' + new Set(f.map((x) => x.av)).size + ' pour 30 demandés, prêts ' + f.filter((x) => F.pretLoin[x.av]).length; for (const x of f) F.retire(x); const g = F.cree({ avatar: 35, habits: {} }); await F.enVol; t += ' ; après départ, modèle 35 -> ' + g.av + ' prêt ' + F.pretLoin[g.av]; }
  console.log(niveau + (mobile ? ' (téléphone)' : ''), F.memoire(), 'Mo', t); F.dispose();
}
