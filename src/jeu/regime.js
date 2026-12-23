// Régime des petits appareils. Un téléphone ferme la page qui prend trop de mémoire : avant la première image, les très grandes photos sont réduites de moitié ;
// après, les copies restées en mémoire vive sont rendues (sur tous les appareils), puisque la carte graphique a la sienne.
//   await allege(R, { cote: 2048, sauf })   textures d'au moins « cote » points de côté, encore jamais envoyées     rends(R) : oublie les images déjà envoyées -> octets rendus
const estImage = (i) => (typeof ImageBitmap !== 'undefined' && i instanceof ImageBitmap) || (typeof HTMLImageElement !== 'undefined' && i instanceof HTMLImageElement);
/** textures images employées par ce qui se dessine : source -> { l: textures, qui: noms } */
export function images(R) {
  const S = new Map(), P = R.renderer.properties, note = (t, qui) => { if (!t?.isTexture || !t.source || !estImage(t.source.data)) return; let e = S.get(t.source); if (!e) S.set(t.source, (e = { l: new Set(), qui: new Set() })); e.l.add(t); e.qui.add(qui); };
  const lit = (m, nom) => { for (const k in m) { const v = m[k]; if (v?.isTexture) note(v, nom + '.' + k); } for (const u of [m.uniforms, P.get(m).uniforms]) if (u) for (const k in u) { const v = u[k]?.value; if (Array.isArray(v)) for (const q of v) note(q, nom + '.' + k); else note(v, nom + '.' + k); } };
  for (const s of [R.scene, R.apres]) s?.traverse((o) => { if (!o.material) return; const nom = o.name || o.parent?.name || o.type; if (Array.isArray(o.material)) for (const m of o.material) lit(m, nom); else lit(o.material, nom); if (o.customDepthMaterial) lit(o.customDepthMaterial, nom); }); return S;
}
const envoyee = (R, t) => { const p = R.renderer.properties.get(t); return !!p.__webglTexture && p.__version === t.version; };
/** sauf : noms « objet.uniforme » à garder en pleine taille (enseignes, lettres) */
export async function allege(R, { cote = 2048, sauf = /uEns|uLet/ } = {}) {
  if (typeof createImageBitmap !== 'function') return 0; let gagne = 0;
  for (const [src, { l, qui }] of images(R)) {
    const i = src.data, w = i.naturalWidth || i.width, h = i.naturalHeight || i.height, T = [...l]; if (Math.max(w, h) < cote || [...qui].some((q) => sauf.test(q)) || T.some((t) => envoyee(R, t))) continue;
    const html = !(i instanceof ImageBitmap), flip = html && T[0].flipY; if (T.some((t) => t.flipY !== T[0].flipY || t.premultiplyAlpha !== T[0].premultiplyAlpha)) continue;
    try { const b = await createImageBitmap(i, { resizeWidth: Math.max(1, w >> 1), resizeHeight: Math.max(1, h >> 1), resizeQuality: 'high', colorSpaceConversion: 'none', premultiplyAlpha: html && T[0].premultiplyAlpha ? 'premultiply' : 'none', ...(flip ? { imageOrientation: 'flipY' } : {}) }); if (b.width > (w >> 1) + 1) { b.close(); continue; } src.data = b; src.needsUpdate = true; for (const t of T) { if (flip) t.flipY = false; t.needsUpdate = true; } i.close?.(); gagne += w * h * 4; } catch (e) { console.warn('[régime]', [...qui][0], e.message); }
  } return gagne;
}
/** une image envoyée à la carte graphique n'a plus à rester en mémoire vive ; mini : octets en dessous desquels on ne s'en occupe pas */
export function rends(R, mini = 1e6) {
  let n = 0; for (const [src, { l }] of images(R)) { const i = src.data, w = i.naturalWidth || i.width, h = i.naturalHeight || i.height; if (w * h * 4 < mini || [...l].some((t) => !envoyee(R, t))) continue; src.data = { width: w, height: h }; src.dataReady = false; i.close?.(); n += w * h * 4; } return n;
}
