// Textures d'un vrai intérieur remplies en octets, morceau par morceau : rien ne passe par une image du navigateur, et jamais plus de trois mégaoctets d'un coup.
import * as THREE from 'three';
import { genre } from '../coeur/etc.js';
const SERRE = { bc1: [0x83F0, 0x8C4C, 8], etc1: [0x9274, 0x9275, 8] };   // [linéaire, sRGB, octets par bloc de 4 x 4]
/** une texture (n = 0) ou un tableau de n couches ; envoie(couche, { l, h, N }, souffle) */
function brute(renderer, { l, h, n = 0, niveaux = 1, srgb = false, serre = null, aniso = 1, repete = false }) {
  const gl = renderer.getContext(), st = renderer.state, T = n ? gl.TEXTURE_2D_ARRAY : gl.TEXTURE_2D, t = gl.createTexture(), S = SERRE[serre], f = S ? S[srgb ? 1 : 0] : srgb ? gl.SRGB8_ALPHA8 : gl.RGBA8, lie = () => { st.activeTexture(gl.TEXTURE0); st.bindTexture(T, t); }, regle = (k, v) => (st.pixelStorei ? st.pixelStorei(k, v) : gl.pixelStorei(k, v));
  lie(); if (n) gl.texStorage3D(T, niveaux, f, l, h, n); else gl.texStorage2D(T, niveaux, f, l, h); const w = repete ? gl.REPEAT : gl.CLAMP_TO_EDGE;
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, niveaux > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, w], [gl.TEXTURE_WRAP_T, w], [gl.TEXTURE_MAX_LEVEL, niveaux - 1]]) gl.texParameteri(T, k, v); const an = aniso > 1 && gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(T, an.TEXTURE_MAX_ANISOTROPY_EXT, aniso); st.unbindTexture();
  const texture = new THREE.ExternalTexture(t);
  return { texture, dispose() { gl.deleteTexture(t); texture.dispose(); },
    async envoie(k, { N }, souffle) {
      for (let i = 0; i < Math.min(N.length, niveaux); i++) { const a = Math.max(1, l >> i), b = Math.max(1, h >> i), pas = S ? b : Math.max(4, Math.ceil(3e6 / (a * 4)) & ~3);
        for (let y = 0; y < b; y += pas) { if (!i) await souffle(); const q = Math.min(pas, b - y), D = S ? N[i] : N[i].subarray(y * a * 4, (y + q) * a * 4); lie(); if (!S) { regle(gl.UNPACK_FLIP_Y_WEBGL, false); regle(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); regle(gl.UNPACK_ALIGNMENT, 4); }
          if (S && n) gl.compressedTexSubImage3D(T, i, 0, 0, k, a, b, 1, f, D); else if (S) gl.compressedTexSubImage2D(T, i, 0, 0, a, b, f, D); else if (n) gl.texSubImage3D(T, i, 0, y, k, a, q, 1, gl.RGBA, gl.UNSIGNED_BYTE, D); else gl.texSubImage2D(T, i, 0, y, a, q, gl.RGBA, gl.UNSIGNED_BYTE, D); st.unbindTexture(); } } } };
}
const nb = (c) => { let n = 1; for (let w = c; w > 4; w >>= 1) n++; return n; };
/** toutes les images d'un lieu -> { Mc, Mn, Im, Lm, So }, à libérer par dispose() ; souffle : laisse passer une image du jeu entre deux envois */
export async function parOctets(ctx, { B, meta, pk, cote, aniso, souffle }) {
  const r = ctx.renderer, g = genre(r.getContext()), serre = g === 's3tc' ? 'bc1' : g === 'etc' ? 'etc1' : null, att = new Map(), bras = [0, 1].map(() => (ctx.ouvrier ? ctx.ouvrier('src/interieurs/ouvrier_images.js') : new Worker('/__w/src/interieurs/ouvrier_images.js', { type: 'module' }))), faits = []; let nn = 0;
  for (const w of bras) { w.onmessage = ({ data: d }) => { const p = att.get(d.n); att.delete(d.n); if (p) d.erreur ? p[1](new Error(d.erreur)) : p[0](d); }; w.onerror = (x) => { for (const p of att.values()) p[1](new Error('images de la pièce : ' + (x.message || 'ouvrier arrêté'))); att.clear(); }; }
  const prend = (m) => { const p = new Promise((ok, ko) => { const n = ++nn; att.set(n, [ok, ko]); bras[n & 1].postMessage({ ...m, n }); }); p.catch(() => {}); return p; }, neuve = (o) => { const t = brute(r, o); faits.push(t); return t; }, abs = (u) => new URL(u, globalThis.location.href).href;
  try {
    const n = Math.max(1, meta.mats.length), NV = nb(cote), Mc = neuve({ l: cote, h: cote, n, niveaux: NV, srgb: true, serre, aniso, repete: true }), Mn = neuve({ l: cote, h: cote, n, niveaux: NV, aniso, repete: true });
    const M = meta.mats.map((m) => [prend({ url: abs(`${B}mat/${m.tex}_c.webp`), cote, retourne: 1, reduit: 1, serre }), prend({ url: abs(`${B}mat/${m.tex}_n.webp`), cote, retourne: 1, reduit: 1 })]), couches = (L) => L.map((q) => (pk.a(q) ? prend({ octets: pk.brut(q) }) : null)), L = couches(['lm_jour', 'lm_lampes', 'lm_soleil']), S = couches(['sonde_jour', 'sonde_lampes']), I = pk.a('images') ? prend({ octets: pk.brut('images'), serre }) : null;
    for (const [k, [c, x]] of M.entries()) { await Mc.envoie(k, await c, souffle); await Mn.envoie(k, await x, souffle); }
    const pile = async (P) => { const D = await Promise.all(P), v = D.find(Boolean), t = neuve({ l: v?.l || 1, h: v?.h || 1, n: P.length }); for (const [k, d] of D.entries()) if (d) await t.envoie(k, d, souffle); return t; }, Lm = await pile(L), So = await pile(S), i = I && (await I), Im = neuve(i ? { l: i.l, h: i.h, serre } : { l: 1, h: 1 }); if (i) await Im.envoie(0, i, souffle);
    return { Mc, Mn, Im, Lm, So, dispose() { for (const t of faits) t.dispose(); } };
  } catch (e) { for (const t of faits) t.dispose(); throw e; } finally { for (const w of bras) w.terminate(); }
}
