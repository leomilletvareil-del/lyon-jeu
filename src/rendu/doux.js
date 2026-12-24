// Compilation douce. Un programme de la carte graphique met de 20 ms à une seconde à se fabriquer, et autant à son premier emploi sur un Mac : sans précaution le jeu se fige en arrivant dans un lieu (mesuré : 4 à 5 s).
//   au chargement   R.precompile() : tout ce que contient la scène, montré ou caché, est fabriqué (image, ombres, vue du dessus) puis dessiné une fois dans un coin de quelques points : le premier emploi est fait lui aussi
//   en jeu          ce qui arrive de neuf est lancé à côté et n'apparaît que lorsqu'il est prêt : `premiers` programme neuf par image, `budget` millisecondes au plus ; jamais d'attente
// Un programme fabriqué est gardé, même quand le quartier qui l'avait demandé s'en va. Les autres équipes n'ont rien à faire.
import * as THREE from 'three';
const rien = () => {}, pause = (ms) => new Promise((r) => setTimeout(r, ms));
/** ce qui, dans un objet, change le programme de sa matière */
const variante = (o, g) => { const a = g.attributes, m = g.morphAttributes; return (o.isInstancedMesh ? 1 | (o.instanceColor ? 2 : 0) | (o.morphTexture ? 4 : 0) : 0) | (o.isBatchedMesh ? 8 | (o._colorsTexture ? 16 : 0) : 0) | (o.isSkinnedMesh ? 32 : 0) | (m.position ? 64 : 0) | (m.normal ? 128 : 0) | (m.color ? 256 : 0) | (a.color ? (a.color.itemSize === 4 ? 512 : 1024) : 0) | (a.tangent ? 2048 : 0) | (a.uv1 ? 4096 : 0) | (a.normal ? 8192 : 0) | (a.uv ? 16384 : 0); };
export function creerDoux(renderer, scene, camera) {
  const direct = renderer.renderBufferDirect, props = renderer.properties, gardes = new Set(), employes = new WeakSet(), connus = [new WeakMap(), new WeakMap()], fiches = new WeakMap(), lumieres = [];
  let image = 0, depense = 0, neufs = 0, vues = -1, ombreSale = false, manques = null; const vol = new Set(); // programmes en fabrication
  let delai = 350; // Safari : attente avant de demander, apprise en jouant (une question qui attend l'allonge, une réponse immédiate la raccourcit)
  const demande = (p) => { if (!D.prudent || D.charge) return p.isReady(); const t = performance.now(), oui = p.isReady(), q = performance.now() - t; delai = q > 30 ? Math.min(900, delai * 1.5) : Math.max(60, delai * .7); return oui; };
  const D = {
    /** faux : tout se fait sur-le-champ */ actif: false, /** Safari : demander si un programme est prêt attend que la carte ait vidé toute sa file (mesuré : 1,4 à 2 s) ; on en fabrique donc un à la fois (quatre au chargement) et on ne demande qu'un peu plus tard */ prudent: /^Apple/.test(globalThis.navigator?.vendor || ''), /** vrai pendant la répétition du chargement : pas de limite */ charge: false, /** faux : la répétition fabrique sans dessiner, donc sans envoyer d'image à la carte (petits appareils : JEU réduit les photos juste après) */ emploie: true,
    budget: 5, premiers: 1, /** essais : images d'attente ajoutées à chaque programme neuf */ retard: 0, /** dessins remis à plus tard à l'image d'avant : 0 = tout est là */ attente: 0,
    stats: { programmes: 0, remis: 0, repetes: 0, duree: 0 }, /** les premiers dessins qui ont pris plus de 16 ms en jeu (image ou forme envoyée d'un coup) : [ms, matière, objet] */ lourds: [],
    /** au début de chaque image ; vrai quand une ombre incomplète est à refaire */
    image() { image++; depense = neufs = 0; D.attente = remis; remis = 0; if (vol.size) { const t = performance.now(); for (const s of vol) if (t - s.t > 3000) vol.delete(s); /* lancé, puis plus jamais regardé */ } if (ombreSale && image % 12 === 0) { ombreSale = false; return true; } return false; },
    /** attend que plus rien ne manque (sous un fondu au noir, par exemple), `max` secondes au plus */
    async pret(max = 6) { const t = performance.now(); let calme = 0; while (calme < 3 && performance.now() - t < max * 1000) { calme = D.attente ? 0 : calme + 1; await pause(30); } return calme >= 3; },
  };
  let remis = 0; const plusTard = (ombre, o) => { remis++; D.stats.remis++; if (ombre) ombreSale = true; manques?.push(o); };
  /** lance la fabrication du programme de cette matière pour cet objet, sans attendre ni dessiner ; à appeler pendant un dessin de la scène */
  const lance = (m, o) => {
    if (vues !== image) { vues = image; lumieres.length = 0; THREE.Object3D.prototype.traverseVisible.call(scene, (l) => { if (l.isLight) lumieres.push(l); }); }
    const p = Object.create(o, { material: { value: m }, traverse: { value(f) { f(this); } }, traverseVisible: { value: rien } }); scene.traverseVisible = (f) => { for (const l of lumieres) f(l); };
    try { renderer.compile(p, camera, scene); } finally { delete scene.traverseVisible; }
    const q = props.get(m).currentProgram; if (q && !gardes.has(q)) { D.stats.programmes++; if (gardes.size < 500) { gardes.add(q); q.usedTimes++; } } return q;
  };
  renderer.renderBufferDirect = (cam, sc, geometry, material, object, group) => {
    const ombre = sc === null; if (!D.actif || !(ombre || sc === scene) || (!D.charge && scene.overrideMaterial)) return direct(cam, sc, geometry, material, object, group);
    const V = connus[+ombre], seul = !Array.isArray(object.material), e = seul ? V.get(object) : undefined; if (e !== undefined && e.m === material && (e.v === material.version || e.f.libre)) return direct(cam, sc, geometry, material, object, group);
    let f = fiches.get(material); if (!f) fiches.set(material, (f = { version: material.version, fois: 0, libre: false, etats: new Map() })); else if (f.version !== material.version && !f.libre) { f.version = material.version; f.etats.clear(); if (++f.fois > 8) f.libre = true; } // libre : version changée à chaque image (transparent à deux faces), on ne la regarde plus
    const k = variante(object, geometry); let s = f.etats.get(k);
    if (!s?.pret) {
      if (depense > D.budget && !D.charge) return plusTard(ombre, object); const t = performance.now();
      if (!s) { if (vol.size >= (D.charge ? (D.prudent ? 4 : 999) : D.prudent ? 1 : 8)) return plusTard(ombre, object); f.etats.set(k, (s = { p: lance(material, object), ne: image, t, vue: -1, fini: false, pret: false })); if (s.p && !employes.has(s.p)) vol.add(s); } const p = s.p;
      if (p && !employes.has(p)) { if (!s.fini && s.vue !== image) { s.vue = image; s.fini = !(D.prudent && t - s.t < (D.charge ? 40 : delai)) && demande(p) && image - s.ne >= D.retard; if (s.fini) vol.delete(s); } if (!s.fini || (neufs >= D.premiers && !D.charge)) { depense += performance.now() - t; return plusTard(ombre, object); } neufs++; employes.add(p); vol.delete(s); }
      s.pret = true; if (D.charge && !D.emploie) return; const t1 = performance.now(); direct(cam, sc, geometry, material, object, group); const t2 = performance.now(); depense += t2 - t; if (t2 - t1 > 16 && !D.charge && D.lourds.length < 40) D.lourds.push([Math.round(t2 - t1), material.name || material.type, object.name || object.parent?.name || '']); if (seul) V.set(object, { m: material, v: material.version, f }); return;
    }
    if (seul) V.set(object, { m: material, v: material.version, f }); direct(cam, sc, geometry, material, object, group);
  };
  /** un double de chaque sorte d'objet (matière, forme de programme, ombre), toujours visible, réduit à cent triangles ; `rends` remet les formes en état */
  const doubles = (racine) => {
    const L = [], faits = new Set(), remet = [], calques = new THREE.Layers(); calques.enableAll();
    racine.traverse((o) => { const g = o.geometry; if (o.isMesh || o.isPoints || o.isLine || o.isSprite ? !o.material || !g?.attributes?.position && !g?.attributes || o.userData?.sansRepetition : true) return;
      const M = Array.isArray(o.material) ? o.material : [o.material], v = variante(o, g); let neuf = false; for (const m of M) { if (m.transparent && m.side === THREE.DoubleSide && !m.forceSinglePass) m.forceSinglePass = true; const c = m.uuid + v + (o.castShadow ? o.customDepthMaterial?.uuid || 'o' : ''); if (!faits.has(c)) { faits.add(c); neuf = true; } } if (!neuf) return;
      const p = Object.create(o, { visible: { value: true }, frustumCulled: { value: false }, layers: { value: calques }, children: { value: [] }, parent: { value: null }, updateMatrixWorld: { value: rien }, updateWorldMatrix: { value: rien }, matrixWorldAutoUpdate: { value: false } });
      if (o.isInstancedMesh && !o.count) Object.defineProperty(p, 'count', { value: 1 });
      if (o.isBatchedMesh) for (const x of [o._matricesTexture, o._indirectTexture, o._colorsTexture]) if (x && x.version === 0) x.needsUpdate = true; // sinon three branche une image ordinaire à la place d'un tableau d'entiers, et la carte refuse le dessin
      if (o.isBatchedMesh) Object.defineProperties(p, { onBeforeRender: { value: rien }, onBeforeShadow: { value: rien }, _multiDrawCount: { value: 1 }, _multiDrawStarts: { value: new Int32Array([0]) }, _multiDrawCounts: { value: new Int32Array([3]) } });
      if (g.isInstancedBufferGeometry) { const n = g.instanceCount; g.instanceCount = 1; remet.push(() => { g.instanceCount = n; }); }
      if (M.length === 1 && !g.userData.lyReduit) { const d = g.drawRange, n = d.count, a = d.start; d.count = Math.min(300, n || 3); g.userData.lyReduit = true; remet.push(() => { d.count = n; d.start = a; delete g.userData.lyReduit; }); }
      L.push(p); });
    return { L, rends() { for (const f of remet) f(); } };
  };
  /** répétition générale : passes = [(liste, lumières) => dessine], chacune refaite jusqu'à ce que tous ses programmes soient faits et employés une fois */
  D.repete = async (passes, avance = rien, max = 40) => {
    const t0 = performance.now(), avant = D.actif, { L, rends } = doubles(scene), enfants = scene.children, auto = scene.matrixWorldAutoUpdate, lum = []; scene.traverse((o) => { if (o.isLight) lum.push(o); });
    const file = passes.map(() => L); D.stats.repetes = L.length;
    try { while (file.some((l) => l.length) && performance.now() - t0 < max * 1000) {
      for (let i = 0; i < passes.length; i++) if (file[i].length) { manques = []; D.image(); D.actif = D.charge = true; scene.matrixWorldAutoUpdate = false; try { passes[i](file[i], lum); } finally { scene.children = enfants; scene.matrixWorldAutoUpdate = auto; D.actif = avant; D.charge = false; } file[i] = [...new Set(manques)]; manques = null; }
      avance(1 - file.reduce((n, l) => n + l.length, 0) / Math.max(1, L.length * passes.length)); if (file.some((l) => l.length)) await pause(12); }
    } finally { rends(); D.stats.duree = Math.round(performance.now() - t0); }
    return file.every((l) => !l.length);
  };
  return D;
}
