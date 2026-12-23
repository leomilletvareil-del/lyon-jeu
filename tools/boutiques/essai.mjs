// Fabrique tous les rez-de-chaussée sous Node, sans image : fautes, valeurs folles, triangles, temps.   node tools/boutiques/essai.mjs [secteurs 2_3,1_4] [détail 2]
import { readFileSync, existsSync, readdirSync } from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const RAC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), pub = (f) => path.join(RAC, 'public', f);
globalThis.fetch = async (u) => { const f = String(u).replace(/^https?:\/\/x\//, ''); return existsSync(pub(f)) ? { ok: true, arrayBuffer: async () => { const b = readFileSync(pub(f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); }, json: async () => JSON.parse(readFileSync(pub(f), 'utf8')) } : { ok: false, status: 404 }; };
const { essai } = await import(pathToFileURL(path.join(RAC, 'src/boutiques/ouvrier.js'))), { Paquet } = await import(pathToFileURL(path.join(RAC, 'src/core/paquet.js')));
const pk = (f) => { const b = readFileSync(pub(f)); return new Paquet(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
const { ouvertA } = await import(pathToFileURL(path.join(RAC, 'src/boutiques/horaires.js')));
const ml = await pk('assets/boutiques/lettres.pk').json('meta'), md = await pk('assets/boutiques/decors.pk').json('meta'), mi = await pk('assets/boutiques/interieurs.pk').json('meta');
const mats = 'pierre_doree pierre_grise enduit enduit_vieux beton brique moellon tuile_canal tuile_plate ardoise zinc toit_bitume bois bois_peint metal metal_peint fonte asphalte asphalte_use trottoir dalle_granit pave pave_vieux bordure gore_rouge herbe terre gravier tissu plastique marbre quai pierre_doree_assise pierre_grise_assise laiton caoutchouc'.split(' '), mt = Object.fromEntries(mats.map((n, i) => [n, i]));
const R = readdirSync(pub('ville/relief')).map((f) => /^r_(-?\d+_-?\d+)\.pk$/.exec(f)?.[1]).filter(Boolean), lieux = JSON.parse(readFileSync(pub('assets/interieurs/lieux.json'))).lieux;
export const { F, tuiles } = essai;
await F.regle({ lettres: ml, mt, deco: { r: md.rect, h: md.hauteurs, rideau: md.rideau, cannage: md.cannage }, pieces: Object.fromEntries(mi.noms.map((n, i) => [n, i])), ville: 'http://x/ville/', reliefs: R, places: 'http://x/assets/boutiques/places.pk', horaires: 'http://x/assets/boutiques/horaires.pk', lieux: lieux.filter((l) => l.devanture), lueurs: false });
export async function charge(s) { const p = pk(`ville/facades/s_${s}.pk`), L = [], rv = `ville/devantures/d_${s}.pk`; if (existsSync(pub(rv)) && !process.env.SANS_RELEVE) await F.releve({ gz: pk(rv).brut('lots') }); for (const k in p.index) if (k.startsWith('t_')) { const gz = p.brut(k); L.push(...(await F.tuile({ secteur: s, gz }))[0]); } return L; }
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const S = process.argv[2]?.split(',') || readdirSync(pub('ville/facades')).map((f) => /^s_(-?\d+_-?\d+)\.pk$/.exec(f)?.[1]).filter(Boolean), det = +(process.argv[3] || 2);
  for (const s of S) {
    const L = await charge(s), t = performance.now(); let n = 0, tri = [0, 0, 0], fous = 0, max = [0, ''], vit = 0, sieges = 0, portes = 0, err = 0, ouverts = 0, shops = 0;
    for (const b of L) { try { const [r] = await F.immeuble({ id: b.id, det }); if (!r) continue; n++; const q = ['o', 'v', 'x'].map((k) => (r[k] ? r[k].I.length / 3 : 0)); q.forEach((v, i) => (tri[i] += v)); const T = q[0] + q[1] + q[2]; if (T > max[0]) max = [T, b.id]; for (const k of ['o', 'v', 'x']) if (r[k]) for (const v of r[k].P) if (!(Math.abs(v) < 300)) { fous++; break; } vit += r.vitres.length; sieges += r.assises.length; portes += r.portes.length; shops += r.shops.length; ouverts += r.shops.filter((q) => ouvertA(q.S, 2, 60)).length; } catch (e) { if (err++ < 3) console.log(b.id, e.stack.split('\n').slice(0, 4).join('\n')); } }
    console.log(s, `${n}/${L.length} immeubles, triangles ${tri.join(' + ')}, plus lourd ${max.join(' ')}, carreaux ${vit}, sièges ${sieges}, portes ${portes}, boutiques ${shops} dont ouvertes un mercredi à 15 h ${ouverts}, fous ${fous}, fautes ${err}, ${((performance.now() - t) / Math.max(1, n)).toFixed(1)} ms par immeuble`);
  }
}
