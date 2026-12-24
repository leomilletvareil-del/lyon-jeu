// Derrière l'écran de chargement : les images de la scène partent une à une vers la carte graphique, la barre avance, rien ne se fige. (Les nuanceurs : R.precompile et R.doux, équipe LUMIÈRE.)
const estImage = (t) => t && t.isTexture && !t.isRenderTargetTexture && !t.isVideoTexture;
/** toutes les images des matières de la scène, montrées ou non, de la plus légère à la plus lourde */
export function imagesDe(scene) {
  const S = new Set(), ajoute = (v) => { if (estImage(v)) S.add(v); else if (Array.isArray(v)) v.forEach(ajoute); };
  scene.traverse((o) => { for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (!m) continue; for (const k in m) if (estImage(m[k])) S.add(m[k]); if (m.uniforms) for (const k in m.uniforms) ajoute(m.uniforms[k]?.value); } for (const k of ['_matricesTexture', '_colorsTexture', '_indirectTexture', 'morphTexture', 'boneTexture']) if (estImage(o[k])) S.add(o[k]); if (estImage(o.skeleton?.boneTexture)) S.add(o.skeleton.boneTexture); });
  const poids = (t) => { const i = t.image || {}; return (i.width || 0) * (i.height || 0) * (i.depth || 1); }; return [...S].sort((a, b) => poids(a) - poids(b));
}
/** envoie ce qui n'est pas encore sur la carte ; avance(0…1) ; morceaux d'une douzaine de millisecondes, puis on rend la main */
export async function envoieImages(R, scene, avance = () => {}) {
  const r = R.renderer, P = r.properties; if (!r.initTexture || !P) return 0; const L = imagesDe(scene).filter((t) => { const p = P.get(t); return t.version > 0 && t.source?.dataReady !== false && p.__version !== t.version && !p.__webglInit; }); let n = 0, t0 = performance.now();
  for (const t of L) { const i = t.image; if (!i || (i.complete === false) || !(i.width || i[0]?.width || t.isCompressedTexture)) { n++; continue; } try { r.initTexture(t); } catch (e) { console.warn('[chauffe]', t.name || t.uuid, e.message); } n++; if (performance.now() - t0 > 12) { avance(n / L.length); await new Promise((k) => setTimeout(k)); t0 = performance.now(); } }
  avance(1); return L.length;
}
