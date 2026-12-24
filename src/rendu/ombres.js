// Ombres du soleil en cascade dans un seul atlas (une seule texture dans les shaders).
// On réutilise le moteur d'ombres de three (instances, squelettes, alphaTest, customDepthMaterial) avec une fausse lumière par cascade,
// ce qui permet de ne pas redessiner les cascades lointaines à chaque image. Calage au texel : l'ombre ne scintille pas quand la caméra avance.
// La dernière cascade couvre la ville (4 km) : elle n'est refaite que lorsqu'on s'est déplacé, que le soleil a tourné ou que des immeubles sont arrivés.
import * as THREE from 'three';
export const GRILLES = { haute: [3, 2], moyenne: [2, 2], legere: [1, 1] };
const REGLAGES = {
  haute:   { fins: [11, 36, 120, 460, 4200], cote: 2048, cadence: [1, 2, 3, 6, 0] },
  moyenne: { fins: [18, 75, 320, 3200], cote: 1536, cadence: [1, 2, 4, 0] },
  legere:  { fins: [55], cote: 1024, cadence: [2] },
};
const v = new THREE.Vector3(), c = new THREE.Vector3(), o = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), Mp = new THREE.Matrix4(), biais = new THREE.Matrix4();
/** pyramide de vue qui écarte aussi les objets trop petits pour laisser une ombre dans cette cascade (taille de l'objet, pas du lot d'instances) */
const tamis = (mini) => { const f = new THREE.Frustum(), base = f.intersectsObject; f.intersectsObject = function (ob) { const g = ob.geometry; if (g) { if (!g.boundingSphere) g.computeBoundingSphere(); const e = ob.matrixWorld.elements, k = Math.max(e[0] * e[0] + e[1] * e[1] + e[2] * e[2], e[4] * e[4] + e[5] * e[5] + e[6] * e[6], e[8] * e[8] + e[9] * e[9] + e[10] * e[10]) ** .5; if (g.boundingSphere.radius * k < mini) return false; } return base.call(f, ob); }; return f; };
export function creerOmbres(renderer, niveau, U, inverse) {
  const cfg = REGLAGES[niveau], n = cfg.fins.length, [gx, gy] = GRILLES[niveau], cote = cfg.cote;
  const atlas = new THREE.WebGLRenderTarget(cote * gx, cote * gy, { depthBuffer: true, generateMipmaps: false, format: THREE.RedFormat }); /* seule la profondeur sert : une image d'un octet par point au lieu de quatre (72 Mo de moins) */ atlas.scissorTest = true;
  const prof = atlas.depthTexture = new THREE.DepthTexture(cote * gx, cote * gy, THREE.UnsignedIntType);
  prof.format = THREE.DepthFormat; prof.compareFunction = inverse ? THREE.GreaterEqualCompare : THREE.LessEqualCompare; prof.minFilter = prof.magFilter = THREE.LinearFilter;
  const M = [], P = [], cas = cfg.fins.map((fin, i) => {
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fr = tamis(fin / cote * (cfg.cadence[i] ? 1.6 : 2)), ext = new THREE.Vector2(gx, gy), vp = new THREE.Vector4(i % gx, (i / gx) | 0, 1, 1);
    if (inverse) cam._reversedDepth = true;
    M.push(new THREE.Matrix4()); P.push(new THREE.Vector4());
    const shadow = { map: atlas, mapSize: new THREE.Vector2(cote, cote), camera: cam, autoUpdate: true, needsUpdate: true, getFrameExtents: () => ext, getViewportCount: () => 1, getCamera: () => cam, getViewport: () => vp, getFrustum: () => fr, updateMatrices() {} };
    return { i, fin, cam, fr, vp, lum: { isDirectionalLight: true, name: 'cascade' + i, shadow }, rayon: 0, sale: true, centre: new THREE.Vector3(1e9, 0, 0), soleil: new THREE.Vector3(), age: 0, ville: cfg.cadence[i] === 0 };
  });
  biais.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, inverse ? 1 : .5, inverse ? 0 : .5, 0, 0, 0, 1);
  U.lyOmbreT.value = prof; U.lyOmbreM.value = M; U.lyOmbreP.value = P;
  const place = (k, camera, soleil) => { // boîte de lumière autour de la sphère englobant la tranche de pyramide de vue
    let r, recul; k.cam.position.set(0, 0, 0); k.cam.up.copy(Math.abs(soleil.y) > .995 ? v.set(0, 0, 1) : UP); k.cam.lookAt(o.copy(soleil).negate()); k.cam.updateMatrixWorld(); camera.getWorldDirection(v); c.setFromMatrixPosition(camera.matrixWorld);
    if (k.ville) { r = k.fin * .5; v.y = 0; if (v.lengthSq() > 1e-4) v.normalize(); c.addScaledVector(v, r * .72); c.y = 0; recul = 900 + r * .5; } // la ville devant nous
    else {
      const near = k.i ? cfg.fins[k.i - 1] * .8 : camera.near, t = Math.tan(camera.fov * Math.PI / 360) / (camera.zoom || 1), q = t * t * (1 + camera.aspect * camera.aspect), f = k.fin;
      let d = (f + near) * .5 * (1 + q); if (d > f) { d = f; r = f * Math.sqrt(q); } else r = Math.sqrt((f - d) ** 2 + f * f * q); r = Math.ceil(r * 1.04 * 4) / 4; c.addScaledVector(v, d); recul = 60 + r + Math.min(420, 45 / Math.max(soleil.y, .1)); // assez loin pour les immeubles qui font de l'ombre quand le soleil est bas
    }
    const tx = 2 * r / cote; c.applyMatrix4(k.cam.matrixWorldInverse); c.x = Math.round(c.x / tx) * tx; c.y = Math.round(c.y / tx) * tx; c.z = Math.round(c.z / 4) * 4;
    c.z += recul; k.cam.position.copy(c.applyMatrix4(k.cam.matrixWorld)); const far = recul + r + (k.ville ? 900 : 60);
    if (k.rayon !== r || k.cam.far !== far) { Object.assign(k.cam, { left: -r, right: r, top: r, bottom: -r, near: 0, far }); k.cam.updateProjectionMatrix(); k.rayon = r; }
    k.cam.updateMatrixWorld();
    Mp.multiplyMatrices(k.cam.projectionMatrix, k.cam.matrixWorldInverse); k.fr.setFromProjectionMatrix(Mp, k.cam.coordinateSystem, k.cam.reversedDepth);
    const m = M[k.i].multiplyMatrices(biais, Mp), e = m.elements;
    for (let j = 0; j < 4; j++) { e[j * 4] = (e[j * 4] + (j === 3 ? k.vp.x : 0)) / gx; e[j * 4 + 1] = (e[j * 4 + 1] + (j === 3 ? k.vp.y : 0)) / gy; }
    P[k.i].set(tx, Math.max(3 / cote, .004), 1 / (cote * gx), 1 / far); k.centre.setFromMatrixPosition(camera.matrixWorld); k.dir ??= new THREE.Vector3(); k.dir.copy(v); k.soleil.copy(soleil); k.age = 0;
  };
  const dessine = renderer.shadowMap.render.bind(renderer.shadowMap);
  const O = {
    cfg, n, prof, actif: false, force: 1, /** une seule grande cascade par image */ etale: false, image: 0, refaits: 0, lenteur: 0,
    prepare(camera, soleil, force, dt = .016) { // à appeler juste avant le rendu principal
      O.image++; O.liste = []; let grande = false; // une grande cascade au plus par image (sauf essais) : arriver dans un lieu ne refait pas tout d'un coup
      for (const k of cas) {
        if (k.ville) { k.age += dt; const p = camera.matrixWorld.elements, bouge = Math.hypot(p[12] - k.centre.x, p[14] - k.centre.z), tourne = k.soleil.angleTo(soleil); camera.getWorldDirection(v); v.y = 0; v.normalize(); const vire = k.dir ? k.dir.dot(v) < .55 : true;
          if (!(force || k.sale || k.age > 25 || (k.age > 1.2 && (bouge > 260 || tourne > .02 || vire)) || (O.neuf && k.age > .8) || (k.age > 5 && k.geo !== renderer.info.memory.geometries))) continue; if (O.etale && grande) { k.sale = true; continue; } O.neuf = false; O.refaits++; k.geo = renderer.info.memory.geometries; }
        else if (!(force || k.sale || (O.image + k.i) % (cfg.cadence[k.i] * (k.i > 1 ? 1 + (O.lenteur > 0) : k.i === 1 && O.lenteur > 1 ? 2 : 1)) === 0)) continue;
        if (k.i > 1) { if (O.etale && grande) { k.sale = true; continue; } grande = true; }
        place(k, camera, soleil); O.liste.push(k); k.sale = false; }
    },
    /** des immeubles viennent d'arriver : la cascade de la ville se refera à son prochain tour */ neuf: false,
    toutRefaire() { for (const k of cas) k.sale = true; }, /** des objets viennent d'apparaître : les ombres proches se refont */ presque() { for (const k of cas) if (!k.ville) k.sale = true; },
  };
  // la cascade de la ville : les collines font de l'ombre (abaissées de 4 m, pour ne pas s'ombrer elles-mêmes quand le soleil rase), le mobilier et les arbres proches n'y sont pas dessinés
  const pourLaVille = (scene) => { const rend = []; for (const g of scene.children) if (g.name !== 'ciel') g.traverseVisible((o) => { if (!o.isMesh) return; if (o.parent?.name === 'sol lointain') { if (!o.castShadow) { o.castShadow = true; o.matrixWorld.elements[13] -= 4; rend.push(() => { o.castShadow = false; o.matrixWorld.elements[13] += 4; }); } } else if (o.castShadow && !o.frustumCulled && (o.isBatchedMesh || o.isInstancedMesh)) { const b = o.geometry; if (!b.boundingSphere) b.computeBoundingSphere(); if (b.boundingSphere.radius < 7 && !/monument|immeuble|facade/.test(o.name)) { o.castShadow = false; rend.push(() => { o.castShadow = true; }); } } }); return () => { for (const f of rend) f(); }; };
  // au-delà de 200 m, un point d'ombre couvre 45 cm à 4 m : mobilier, devantures, passants, voitures, arbres proches (les lointains suffisent) et détails des monuments n'y laissent rien de visible
  const auLoin = (scene) => { const V = [], cache = (o) => { if (o.visible) { o.visible = false; V.push(o); } }; for (const g of scene.children) { if (/^(mobilier|boutiques|gens|vehicules_ombre)$/.test(g.name)) cache(g); else if (g.name === 'vegetation') { if (g.children.some((c) => c.name === 'arbres lointains')) for (const c of g.children) { if (c.name !== 'arbres lointains') cache(c); } } else if (g.name === 'monuments') for (const c of g.children) if (/_fin$/.test(c.name)) cache(c); } return () => { for (const o of V) o.visible = true; }; };
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.render = (lumieres, scene, camera) => {
    if (O.repetition) { const L = O.repetition.filter((o) => o.castShadow), calques = new THREE.Layers(); calques.enableAll(); O.repetition = null; atlas.scissor.set(0, 0, cote, cote); if (L.length) dessine([cas[0].lum], { visible: true, layers: calques, children: L }, camera); return dessine(lumieres, scene, camera); }
    if (O.actif && O.force > .01 && O.liste.length) { const L = O.liste; O.liste = []; for (const k of L) { O.marque?.(k.ville ? 'ombres ville' : 'ombres'); const loin = k.fin > 200 && n > 1 ? auLoin(scene) : null, fin = k.ville ? pourLaVille(scene) : null; atlas.scissor.set(k.vp.x * cote, k.vp.y * cote, cote, cote); dessine([k.lum], scene, camera); fin?.(); loin?.(); } }   // une seule fois par image : la passe des particules rappelle cette fonction et les redessinerait à vide
    if (O.actif) O.marque?.('scène');
    dessine(lumieres, scene, camera);
  };
  return O;
}
