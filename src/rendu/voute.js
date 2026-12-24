// « Voûte » : vue du dessus autour de la caméra (hauteur des toits, des arbres, du sol), d'où l'on tire la part de ciel visible depuis chaque point.
// C'est ce qui rend les rues étroites plus sombres en bas, les façades plus claires en haut, et garde le sol sec sous un abri.
// Deux niveaux dans une même texture : 300 m autour de nous à 1,2 m près, et 3,6 km à 7 m près pour les vues lointaines (refait rarement).
import * as THREE from 'three';
import { Quad } from './quad.js';
const COTE = 300, LOIN = 3600;
export function creerVoute(R, U, niveau) {
  const { renderer } = R, n1 = niveau === 'legere' ? 128 : 256, n2 = niveau === 'legere' ? 256 : 512, lw = n2, lh = n1 + 2 * n2; // trois étages : près, loin, clarté des lampes lointaines (lueurs.js)
  const cible = (w, h, d, f) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: d, minFilter: f, magFilter: f, generateMipmaps: false }), pres = cible(n1, n1, true, THREE.NearestFilter), loin = niveau === 'legere' ? null : cible(n2, n2, true, THREE.NearestFilter), b = cible(lw, lh, false, THREE.LinearFilter); b.scissorTest = true;
  const camera2 = (c) => { const k = new THREE.OrthographicCamera(-c / 2, c / 2, c / 2, -c / 2, 1, 1400); k.rotation.x = -Math.PI / 2; k.updateMatrixWorld(); return k; }, camP = camera2(COTE), camL = camera2(LOIN);
  const hauteur = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); hauteur.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying float vH;\nvoid main() {').replace(/}\s*$/, 'vH = ( ( vec4( mvPosition.xyz, 0. ) * viewMatrix ).xyz + cameraPosition ).y;\n}');
    s.fragmentShader = 'varying float vH;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'gl_FragColor = vec4( vH, 0., 0., 1. );').replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', ''); };
  const calcul = new Quad(/* glsl */`
    uniform sampler2D t; uniform float inv, r0; varying vec2 vUv;
    float H( vec2 u ) { vec4 q = texture2D( t, u ); return q.a < .5 ? -999. : q.x; }
    void main() {
      float h = H( vUv ), g = h < -900. ? 1e4 : h;
      for ( int j = -1; j <= 1; j ++ ) for ( int i = -1; i <= 1; i ++ ) { float q = H( vUv + vec2( i, j ) * r0 * .92 * inv ); if ( q > -900. ) g = min( g, q ); }
      if ( g > 9e3 ) { gl_FragColor = vec4( -999., 1., 0., 0. ); return; }
      float vis = 0., hs = 0., w = 1e-4, ph = fract( 52.98 * fract( dot( gl_FragCoord.xy, vec2( .0671, .00584 ) ) ) );
      for ( int k = 0; k < 16; k ++ ) { float an = ( float( k ) + ph ) * .3926991, best = 0., hb = g; vec2 d = vec2( cos( an ), sin( an ) ) * inv;
        for ( int s = 0; s < 8; s ++ ) { float r = r0 * pow( 1.5, float( s ) ), q = H( vUv + d * r ), ta = ( q - g - .4 ) / r; if ( ta > best ) { best = ta; hb = q; } }
        float si = best / sqrt( 1. + best * best ); vis += 1. - si; hs += hb * si; w += si; }
      gl_FragColor = vec4( h, vis / 16., g, w > .2 ? max( hs / w, g ) : g );
    }`, { t: { value: null }, inv: { value: 1 / COTE }, r0: { value: 2.6 } });
  let age = 1e9, ageL = 1e9, geo = -1, geoP = -1; const centre = new THREE.Vector3(1e9, 0, 0), centreL = new THREE.Vector3(1e9, 0, 0), cc = new THREE.Color();
  U.lyVouteQ.value.set(n1 / lw, n1 / lh, 1, n2 / lh); // part de la texture : près (largeur, hauteur), loin (largeur, hauteur)
  /** vue du dessus puis calcul, dans la partie (x, y, w, h) de la texture */
  const fais = (cam, a, cote, r0, y, h, w) => {
    const { scene } = R, om = scene.overrideMaterial, bg = scene.background, env = scene.environment, cr = renderer.getRenderTarget(), ca = renderer.getClearAlpha(), act = R.ombres.actif; renderer.getClearColor(cc);
    R.ombres.actif = false; scene.overrideMaterial = hauteur; scene.background = null; renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(a); renderer.clear(); renderer.render(scene, cam);
    scene.overrideMaterial = om; scene.background = bg; scene.environment = env; renderer.setClearColor(cc, ca); calcul.u.t.value = a.texture; calcul.u.inv.value = 1 / cote; calcul.u.r0.value = r0; b.viewport.set(0, y, w, h); b.scissor.set(0, y, w, h); renderer.setRenderTarget(b); calcul.rend(renderer); renderer.setRenderTarget(cr); R.ombres.actif = act;
  };
  const cale = (cam, c, p, pas) => { c.set(Math.round(p.x / pas) * pas, p.y, Math.round(p.z / pas) * pas); cam.position.set(c.x, p.y + 700, c.z); cam.updateMatrixWorld(); };
  const V = {
    tex: b, a: pres, matiere: hauteur, active: true, compte: 0, COTE, LOIN,
    maj(dt, camera, force) {
      if (!V.active) { U.lyVouteP.value.w = 0; U.lyVouteL.value.w = 0; return; }
      age += dt; ageL += dt; const p = camera.position, bouge = Math.hypot(p.x - centre.x, p.z - centre.z);
      if (force || bouge > 34 || (V.compte < 3 && age > .4) || (age > 5 && geoP !== renderer.info.memory.geometries) || age > 40) { age = 0; geoP = renderer.info.memory.geometries; V.compte++; cale(camP, centre, p, COTE / n1); fais(camP, pres, COTE, 2.6, 0, n1, n1); /* v de la texture : haut de l'image = nord (-z) */ U.lyVouteP.value.set(centre.x - COTE / 2, centre.z + COTE / 2, 1 / COTE, 1); return; }
      // au loin : à une autre image que le près, quand on s'est vraiment déplacé ou que la ville a fini d'arriver
      const bl = Math.hypot(p.x - centreL.x, p.z - centreL.z); if (loin && (bl > 420 || ageL > (V.compteL < 4 ? 3 : 90) || (ageL > 12 && geo !== renderer.info.memory.geometries))) { ageL = 0; geo = renderer.info.memory.geometries; V.compteL++; cale(camL, centreL, p, LOIN / n2); fais(camL, loin, LOIN, LOIN / n2, n1, n2, n2); U.lyVouteL.value.set(centreL.x - LOIN / 2, centreL.z + LOIN / 2, 1 / LOIN, 1); V.clarte(); }
    },
    /** clarté des lampes au sol, sur la même emprise que le niveau lointain */
    clarte() { const cr = renderer.getRenderTarget(), ca = renderer.getClearAlpha(); if (!V.compteL) return; renderer.getClearColor(cc); b.viewport.set(0, n1 + n2, n2, n2); b.scissor.set(0, n1 + n2, n2, n2); renderer.setRenderTarget(b); renderer.setClearColor(0x000000, 0); renderer.clear(true, false, false); R.lueurs?.sol?.(renderer, centreL.x, centreL.z, LOIN, n2); renderer.setClearColor(cc, ca); renderer.setRenderTarget(cr); },
    compteL: 0, /** refait les deux niveaux tout de suite (départ, téléportation, photo) */ tout(camera) { V.maj(1, camera, true); ageL = 1e9; centreL.x = 1e9; V.maj(0, camera, false); },
  };
  U.lyVouteT.value = b.texture; return V;
}
