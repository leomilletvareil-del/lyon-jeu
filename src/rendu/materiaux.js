// Bibliothèque de matériaux : toutes les photos sont rangées dans deux tableaux de textures (2 unités de texture en tout, un seul programme).
//   A = couleur sRGB + hauteur ; B = normale x, y + rugosité + occlusion.   Image droite : v monte vers le haut du mur, ou vers le faîtage d'un toit.
import * as THREE from 'three';
import { chargePaquet, oublie, Paquet } from '../core/paquet.js';
import { creerBranche } from './branche.js';
import { Quad } from './quad.js';
/** clarté des sols secs au soleil : l'enrobé vieilli d'une rue renvoie 10 à 15 % de la lumière, plus que la photo d'origine */
/** photos comprimées pendant la partie (voir plus bas, « serre ») : échange vu dans Chrome et Safari sur un Mac le 24 décembre ; dans nos essais sans carte, ?serre l'allume et ?serre=panne essaie le secours */
const SERRE = true;
/* clarté des sols */ const CLARTE = { asphalte: 1.42, asphalte_use: 1.32, trottoir: 1.12 };
export async function creerMateriaux({ renderer, niveau, base = '', U, inverse, reflets, ultra, mobile, simulee, force = /[?&]serre/.test(globalThis.location?.search || '') }) {
  const nomPk = niveau === 'legere' ? 'legere' : 'haute', url = (k) => `${base}assets/mat/${nomPk}_${k}.pk`;
  const p0 = await chargePaquet(url(0)), meta = await p0.json('meta'), Ns = meta.cote, N = niveau === 'moyenne' || mobile ? Ns / 2 : Ns /* moitié de la photo : 95 Mo au lieu de 380 au niveau moyen, 24 au lieu de 95 sur téléphone */, noms = meta.noms, D = noms.length;
  // Mémoire de la carte : la couleur et la hauteur (A) sont montrées d'abord en demi-taille, puis remplacées pendant la partie par les photos entières comprimées en BC3 (45 Mo au lieu de 181) ; normale, rugosité et occlusion (B) restent exactes, en demi-taille (45 Mo au lieu de 181).
  const gl0 = renderer.getContext(), BC = niveau !== 'legere' && !mobile && (force || (SERRE && !simulee)) && typeof Worker !== 'undefined' && gl0.getExtension?.('WEBGL_compressed_texture_s3tc') && gl0.getExtension('WEBGL_compressed_texture_s3tc_srgb'), NA = BC ? N / 2 : N, NB = niveau === 'haute' && !ultra ? N / 2 : N, gardes = [];
  const table = noms.map((n) => { const t = meta.table[n]; const l = .2126 * t.moy[0] + .7152 * t.moy[1] + .0722 * t.moy[2]; return { nom: n, ...t, gain: t.neutre ? .92 / l : CLARTE[n] || 1 }; });
  const cible = (srgb, n) => { const c = new THREE.WebGLArrayRenderTarget(n, n, D, { depthBuffer: false, type: THREE.UnsignedByteType, format: THREE.RGBAFormat, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    const t = c.texture; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), niveau === 'haute' ? 8 : niveau === 'moyenne' ? 4 : 2); t.mipmapsAutoUpdate = false; return c; };
  const A = cible(true, NA), B = cible(false, NB), lib = { A: { value: A.texture }, B: { value: B.texture } };
  const u = { c: { value: null }, n: { value: null }, r: { value: null } };
  const vert = 'varying vec2 vUv; void main(){ vUv = vec2( uv.x, 1. - uv.y ); gl_Position = vec4( position.xy, 0., 1. ); }';
  // chaque plan est une vignette d'une image grise : on reste à un demi-pixel du bord
  const pl = (t, k, n) => `texture2D( ${t}, vec2( ( clamp( vUv.x, .5 / ${(n === 3 ? Ns / 2 : Ns).toFixed(1)}, 1. - .5 / ${(n === 3 ? Ns / 2 : Ns).toFixed(1)} ) + ${k}. ) / ${n}., vUv.y ) ).r`;
  const FA = `uniform sampler2D c, r; varying vec2 vUv; void main(){ gl_FragColor = vec4( texture2D( c, vUv ).rgb, ${pl('r', 2, 3)} ); }`, qa = new Quad(FA, u, vert), qb = new Quad(`uniform sampler2D n, r; varying vec2 vUv; void main(){ gl_FragColor = vec4( ${pl('n', 0, 2)}, ${pl('n', 1, 2)}, ${pl('r', 0, 3)}, ${pl('r', 1, 3)} ); }`, u, vert);
  const avant = renderer.getRenderTarget(), prop = (t) => renderer.properties.get(t);
  const texture = (b, srgb) => { const t = new THREE.Texture(b); t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; return t; };
  let faits = 0; const pose = async (pk, i) => {
    const [c, n, r] = await Promise.all(['c', 'n', 'r'].map((q) => pk.image(`${noms[i]}.${q}`))); const t = [texture(c, true), texture(n), texture(r)]; u.c.value = t[0]; u.n.value = t[1]; u.r.value = t[2];
    const rt = renderer.getRenderTarget(); renderer.setRenderTarget(A, i); qa.rend(renderer); renderer.setRenderTarget(B, i); faits++; qb.rend(renderer); renderer.setRenderTarget(rt); for (const x of t) { x.dispose(); x.image.close?.(); }
  };
  await Promise.all(Array.from({ length: meta.lots }, async (_, k) => { const pk = await chargePaquet(url(k)); for (const nom in pk.index) if (nom.endsWith('.c')) await pose(pk, noms.indexOf(nom.slice(0, -2))); oublie(url(k)); if (BC) gardes[k] = pk.buf; }));
  const reduis = (L) => { const gl = renderer.getContext(); for (const c of L) { renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY, prop(c.texture).__webglTexture); gl.generateMipmap(gl.TEXTURE_2D_ARRAY); renderer.state.unbindTexture(); } }; reduis([A, B]);
  renderer.setRenderTarget(avant); qa.dispose(); qb.dispose();

  const prepare = creerBranche({ U, niveau, table, lib, inverse, reflets, ultra }), cache = new Map(), SOLS = /^(asphalte|asphalte_use|trottoir|dalle_granit|pave|pave_vieux|bordure|gore_rouge|terre|gravier|quai)$/;
  const fabrique = (nom, multi) => {
    const i = noms.indexOf(nom), t = multi ? { r: 1, me: 0 } : table[i];
    const m = new THREE.MeshStandardMaterial({ name: nom, color: 0xffffff, roughness: t.r, metalness: t.me, vertexColors: true });
    m.defaultAttributeValues = { color: [1, 1, 1], uv: [0, 0], aMat: [0] }; // sans couleur de sommet : blanc
    prepare(m, multi ? { biblio: {}, multi: true, sol: multi === 'sol' } : { biblio: { lyMi: { value: i }, lyMa: { value: new THREE.Vector4(1 / t.t, t.r, t.me, t.al) }, lyMb: { value: new THREE.Vector4(t.ma, t.pa, t.ro, t.gain) } }, sol: SOLS.test(nom), route: t.ro > 0 });
    return m;
  };
  const sans = { // matériaux sans photo
    verre: () => new THREE.MeshStandardMaterial({ color: 0x0b0f12, roughness: .06, metalness: 0, transparent: true, opacity: .55, envMapIntensity: 1.3 }),
    vitre_sombre: () => new THREE.MeshStandardMaterial({ color: 0x11161b, roughness: .05, metalness: 0, envMapIntensity: 1.4 }),
    chrome: () => new THREE.MeshStandardMaterial({ color: 0xd8dadd, roughness: .08, metalness: 1 }),
    laiton: () => new THREE.MeshStandardMaterial({ color: 0xc9a25a, roughness: .28, metalness: 1 }),
    caoutchouc: () => new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: .82 }),
  };
  // --- photos comprimées : un ouvrier rend une couche à la fois, on l'envoie à la carte (1,3 Mo par image), et tout est échangé d'un coup quand la dernière est là ; les autres équipes lisent lib.A.value, donc suivent
  const serre = { etat: BC ? 'attend' : 'sans', couches: 0,
    depart() {
      if (serre.etat !== 'attend') return; serre.etat = 'part'; const f = BC.COMPRESSED_SRGB_ALPHA_S3TC_DXT5_EXT, mips = []; for (let n = N; n >= 4; n >>= 1) mips.push({ width: n, height: n, data: null });
      const t = new THREE.CompressedArrayTexture(mips, N, N, D, THREE.RGBA_S3TC_DXT5_Format, THREE.UnsignedByteType), m = A.texture; t.name = 'matieres'; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = m.anisotropy; t.generateMipmaps = false; t.source.dataReady = false; t.needsUpdate = true; renderer.initTexture(t);
      // secours : l'ouvrier a échoué, on revient aux photos entières non comprimées, une couche à la fois
      const pleine = async () => { const P = cible(true, N), q = new Quad(FA, u, vert); for (const b of gardes) { const pk = new Paquet(b); for (const nom in pk.index) if (nom.endsWith('.c')) { const n = nom.slice(0, -2), T = [texture(await pk.image(n + '.c'), true), texture(await pk.image(n + '.r'))]; await new Promise((f) => requestAnimationFrame(f)); u.c.value = T[0]; u.r.value = T[1]; const rt = renderer.getRenderTarget(); renderer.setRenderTarget(P, noms.indexOf(n)); q.rend(renderer); renderer.setRenderTarget(rt); for (const x of T) { x.dispose(); x.image.close?.(); } } } reduis([P]); q.dispose(); lib.A.value = P.texture; A.dispose(); gardes.length = 0; serre.etat = 'secours'; };
      const abandonne = (e) => { if (serre.etat !== 'part') return; serre.etat = 'panne'; console.warn('[rendu] matières comprimées', e); w?.terminate(); t.dispose(); pleine().catch((x) => { serre.etat = 'sans'; console.warn('[rendu] matières', x.message); }); }, lance = (u) => { try { return new Worker(u, { type: 'module' }); } catch { return null; } }; let w = null, essais = 0;
      const branche = (u) => { w = lance(u); if (!w) return abandonne('pas d’ouvrier'); w.onerror = (e) => { if (!essais++ && !serre.couches) { w.terminate(); branche('/__w/src/rendu/ouvrier.js'); /* pages d'essai */ } else abandonne(e.message || 'ouvrier absent'); };
        w.onmessage = (e) => { const { i, niveaux, fini, erreur } = e.data; if (erreur) return abandonne(erreur);
          if (fini) { w.terminate(); if (serre.couches < D) return abandonne(`${serre.couches} couches sur ${D}`); lib.A.value = t; A.dispose(); gardes.length = 0; serre.etat = 'fait'; return; }
          requestAnimationFrame(() => { const h = renderer.properties.get(t).__webglTexture, st = renderer.state; if (!h) return abandonne('texture absente'); st.activeTexture(gl0.TEXTURE0); st.bindTexture(gl0.TEXTURE_2D_ARRAY, h); gl0.bindBuffer(gl0.PIXEL_UNPACK_BUFFER, null); niveaux.forEach((d, l) => gl0.compressedTexSubImage3D(gl0.TEXTURE_2D_ARRAY, l, 0, 0, i, N >> l, N >> l, 1, f, d)); st.unbindTexture(); serre.couches++; w.postMessage('suite'); }); };
        const l = gardes.map((b) => b.slice(0)); w.postMessage({ paquets: l, noms, cote: Ns, taille: N }, l); };
      if (/[?&]serre=panne/.test(globalThis.location?.search || '')) abandonne('panne demandée pour un essai'); else branche(new URL('w/rendu.js', document.baseURI)); } };
  const mat = {
    noms, table: meta.table, prepare, textures: lib, uniformes: U, serre,
    /** matériau partagé : ne pas le modifier. Inconnu -> magenta et avertissement */
    get(nom) {
      if (!cache.has(nom)) {
        let m; if (noms.includes(nom)) m = fabrique(nom); else if (sans[nom]) { m = prepare(sans[nom]()); m.name = nom; } else { console.warn('matériau inconnu : ' + nom); m = prepare(new THREE.MeshStandardMaterial({ name: nom, color: 0xff00ff })); }
        cache.set(nom, m);
      }
      return cache.get(nom);
    },
    /** copie modifiable : color multiplie la photo ; roughness et metalness remplacent les valeurs moyennes ; opts.taille = nouvelle taille réelle de la photo (m) */
    variante(nom, props = {}) {
      const { taille, sol, ...reste } = props; let m;
      if (noms.includes(nom)) {
        const i = noms.indexOf(nom), t = table[i]; m = new THREE.MeshStandardMaterial({ name: nom, color: 0xffffff, roughness: t.r, metalness: t.me, vertexColors: true }); m.setValues(reste); m.defaultAttributeValues = { color: [1, 1, 1], uv: [0, 0] };
        prepare(m, { biblio: { lyMi: { value: i }, lyMa: { value: new THREE.Vector4(1 / (taille || t.t), t.r, t.me, t.al) }, lyMb: { value: new THREE.Vector4(t.ma, t.pa, t.ro, t.gain) } }, sol: sol ?? SOLS.test(nom), route: t.ro > 0 });
      } else { m = mat.get(nom).clone(); m.setValues(reste); }
      return m;
    },
    /** numéro d'un matériau pour l'attribut de sommet `aMat` */
    indice: (nom) => noms.indexOf(nom),
    /** UN matériau pour toute la bibliothèque : la géométrie porte un attribut `aMat` (1 nombre par sommet, constant par face) = mat.indice(nom). Un seul appel de dessin pour tout un immeuble. */
    multi(sol = false) { const k = sol ? '*sol' : '*'; if (!cache.has(k)) cache.set(k, fabrique(k, sol ? 'sol' : 'mur')); return cache.get(k); },
  };
  return mat;
}
