// Paquet .pk : plusieurs fichiers en un seul (écrit par tools/ville/paquet.py).
// 'LYPK' | u32 longueur de l'index | index JSON {nom: [début, longueur, 'json.gz'|'bin.gz'|'bin'|'webp'|'jpg'|'png']} | données (alignées sur 4)
const cache = new Map();
async function gunzip(buf) {
  const s = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(s).arrayBuffer();
}
export class Paquet {
  constructor(buf) {
    const dv = new DataView(buf);
    if (dv.getUint32(0, true) !== 0x4b50594c) throw new Error('paquet illisible');
    const n = dv.getUint32(4, true);
    this.index = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, n)));
    this.base = (8 + n + 3) & ~3; this.buf = buf;
  }
  a(nom) { return nom in this.index; }
  brut(nom) { const e = this.index[nom]; if (!e) return null; return this.buf.slice(this.base + e[0], this.base + e[0] + e[1]); }
  async bin(nom) { const e = this.index[nom]; if (!e) return null; const b = this.brut(nom); return e[2].endsWith('.gz') ? gunzip(b) : b; }
  async json(nom) { const b = await this.bin(nom); return b && JSON.parse(new TextDecoder().decode(b)); }
  /** ImageBitmap prêt pour une THREE.Texture (flipY = false : v = 0 en HAUT de l'image) */
  async image(nom, opts = {}) {
    const e = this.index[nom]; if (!e) return null;
    return createImageBitmap(new Blob([this.brut(nom)], { type: 'image/' + (e[2] === 'jpg' ? 'jpeg' : e[2]) }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...opts });
  }
}
/** flux (src/coeur/flux.js) et { x, z } : file commune de téléchargement, le plus proche du joueur d'abord. garde: false = ne pas retenir le paquet en mémoire. */
export function chargePaquet(url, flux = null, { x = null, z = null, priorite = 0, garde = true } = {}) {
  if (cache.has(url)) return cache.get(url);
  const p = (flux ? flux.telecharge(url, { x, z, priorite }) : fetch(url).then((r) => { if (!r.ok) throw new Error(url + ' : ' + r.status); return r.arrayBuffer(); })).then((b) => new Paquet(b)).catch((e) => { cache.delete(url); throw e; });
  if (garde) cache.set(url, p);
  return p;
}
export const oublie = (url) => cache.delete(url);
