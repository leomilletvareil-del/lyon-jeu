// Matériaux du sol : ceux de ctx.mat, plus la peinture routière, les décalques et la grille des garde-corps.
import * as THREE from 'three';
// Teintes lyonnaises : trottoirs en enrobé gris, gore de Bellecour rose brun à l'ouest, sable clair à l'est
export const TEINTE = { trottoir: [0.70, 0.70, 0.73], gore_rouge: [0.70, 0.88, 1.0], sable: [1.02, 1.28, 1.38], bordure: [0.86, 0.86, 0.88], herbe: [0.72, 0.74, 0.62] };
export function materiauxSol(ctx) {
  const lib = new Map();
  const bruit = (() => { const n = 128, d = new Uint8Array(n * n * 4); let g = 7; const r = () => ((g = (g * 16807) % 2147483647) / 2147483647); for (let i = 0; i < d.length; i++) d[i] = r() * 255; const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; })();
  function peinture() {
    const m = new THREE.MeshStandardMaterial({ name: 'peinture', color: 0xdedcd4, vertexColors: true, roughness: 0.62, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    m.onBeforeCompile = (s) => {
      s.uniforms.uBruit = { value: bruit };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSolW;').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_BATCHING\nvSolW = (modelMatrix * batchingMatrix * vec4(position, 1.0)).xz;\n#else\nvSolW = (modelMatrix * vec4(position, 1.0)).xz;\n#endif');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSolW; uniform sampler2D uBruit;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          { float a = texture2D(uBruit, vSolW * 0.045).r, b = texture2D(uBruit, vSolW * 0.21 + 0.3).g, c = texture2D(uBruit, vSolW * 1.7).b, d = texture2D(uBruit, vSolW * 0.012).a;
            float use = smoothstep(0.30, 0.62, a * 0.45 + b * 0.3 + c * 0.45 - 0.12 + d * 0.12);
            diffuseColor.a *= mix(0.9, 0.18, use * 0.75); diffuseColor.rgb *= 0.86 + 0.14 * b; }`);
    };
    m.customProgramCacheKey = () => 'sol-peinture2'; return ctx.mat.prepare(m, { sol: true });
  }
  function grille() {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d'); g.clearRect(0, 0, 128, 128); g.fillStyle = '#23282a';
    for (let x = 4; x < 128; x += 16) g.fillRect(x, 0, 3, 128); g.fillRect(0, 2, 128, 4); g.fillRect(0, 14, 128, 3); g.fillRect(0, 112, 128, 5);
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return ctx.mat.prepare(new THREE.MeshStandardMaterial({ name: 'grille', map: t, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.55, metalness: 0.4 }));
  }
  function decalque() {
    const m = new THREE.MeshStandardMaterial({ name: 'decalque', vertexColors: true, roughness: 0.8, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, visible: false });
    fetch((ctx.base || '') + 'assets/rues/decalques.webp').then((r) => r.blob()).then((b) => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then((im) => {
      const t = new THREE.Texture(im); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; m.map = t; m.visible = true; m.needsUpdate = true;
    }).catch((e) => console.warn('[sol] décalques', e.message));
    return ctx.mat.prepare(m, { sol: true });
  }
  const de = (nom) => {
    if (!lib.has(nom)) {
      let m;
      if (nom === 'base') m = ctx.mat.multi(true); else if (nom === 'peinture') m = peinture(); else if (nom === 'grille') m = grille(); else if (nom === 'decalque') m = decalque();
      else m = ctx.mat.variante(nom === 'sable' ? 'gore_rouge' : nom, { vertexColors: true, ...(TEINTE[nom] ? { color: new THREE.Color(...TEINTE[nom]) } : {}) });
      lib.set(nom, m);
    }
    return lib.get(nom);
  };
  return { de, bruit, teintes: TEINTE, indice: (nom) => Math.max(0, ctx.mat.indice(nom === 'sable' ? 'gore_rouge' : nom)) };
}
