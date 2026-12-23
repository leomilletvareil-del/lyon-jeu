// Planche de rendu de modèles .glb candidats (choix des sources). Chaque ligne : 3/4 avant, profil, 3/4 arrière, dessus.
//   node tools/vehicules/planche.mjs <sortie.jpg> fichier1.glb fichier2.glb …   [LARGEUR=420] [VUES=avant,profil,arriere,dessus,face,dos] [ZOOM=1] [MODE=fil|id] [NOEUDS=regex]
// NOEUDS : ne garde que les maillages dont le chemin (noeud/matériau) correspond.
import { spawnSync } from 'node:child_process'; import { readFileSync, writeFileSync } from 'node:fs'; import http from 'node:http'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const RAC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
if (!process.env.LYON_VERROU) { const r = spawnSync(path.join(RAC, 'tools/verrou.sh'), [process.execPath, ...process.argv.slice(1)], { stdio: 'inherit', env: { ...process.env, LYON_VERROU: '1' } }); process.exit(r.status ?? 1); }
const [sortie, ...F] = process.argv.slice(2); const W = +(process.env.LARGEUR || 420), VUES = (process.env.VUES || 'avant,profil,arriere,dessus').split(',');
const esbuild = await import('esbuild');
const js = `
import * as THREE from 'three'; import { chargeurGLB } from './src/core/glb.js'; import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
window.__rend = async (n, W, V, nom, op) => {
  const H = Math.round(W*0.62), c = document.createElement('canvas'); c.width = W*V.length; c.height = H*n; const g = c.getContext('2d'); g.font='12px sans-serif';
  const r = new THREE.WebGLRenderer({ antialias:true, preserveDrawingBuffer:true }); r.setSize(W,H,false); r.toneMapping = THREE.ACESFilmicToneMapping;
  const env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(),0.04).texture; const infos=[];
  for (let i=0;i<n;i++) { try {
    const gl = await fetch('/m/'+i).then(x=>x.arrayBuffer()).then(b=>chargeurGLB().parseAsync(b,''));
    const s = new THREE.Scene(); s.background = new THREE.Color(0x8f979f); s.environment = env; const l = new THREE.DirectionalLight(0xffffff,2.2); l.position.set(3,6,4); s.add(l); s.add(gl.scene); gl.scene.updateMatrixWorld(true);
    if (op.noeuds) { const re=new RegExp(op.noeuds,'i'); gl.scene.traverse(o=>{ if(o.isMesh){ let ch=(o.material.name||''); for(let p=o;p;p=p.parent) ch=p.name+'/'+ch; if(!re.test(ch)) o.userData.no=1; } }); const L=[]; gl.scene.traverse(o=>{ if(o.userData.no) L.push(o); }); L.forEach(o=>o.removeFromParent()); }
    if (op.mode==='id') { let k=0; gl.scene.traverse(o=>{ if(o.isMesh){ k++; o.material=new THREE.MeshStandardMaterial({color:new THREE.Color().setHSL((k*0.381)%1,0.75,0.35+0.3*((k*0.27)%1)),roughness:0.5,side:2}); infos.push('   #'+k+' '+o.name+' < '+(o.parent?.name||'')); } }); }
    if (op.mode==='gris') gl.scene.traverse(o=>{ if(o.isMesh) o.material=new THREE.MeshStandardMaterial({color:0x9a3030,roughness:0.18,metalness:0.0,side:2}); });
    if (op.mode==='fil') { const L=[]; gl.scene.traverse(o=>{ if(o.isMesh) L.push(o); }); L.forEach(o=>{ const w=new THREE.LineSegments(new THREE.WireframeGeometry(o.geometry), new THREE.LineBasicMaterial({color:0x111111})); w.position.copy(o.position);w.quaternion.copy(o.quaternion);w.scale.copy(o.scale); o.parent.add(w); o.material=new THREE.MeshStandardMaterial({color:0xcccccc,roughness:0.6,side:2,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1}); }); }
    const b = new THREE.Box3().setFromObject(gl.scene), ce = b.getCenter(new THREE.Vector3()), t = b.getSize(new THREE.Vector3()), R = t.length()/2; let tri=0, me=0; const mats=new Set(); gl.scene.traverse(o=>{ if(o.isMesh){ me++; [].concat(o.material).forEach(m=>mats.add(m.name)); tri += (o.geometry.index?o.geometry.index.count:o.geometry.attributes.position.count)/3; } });
    const lx = t.x > t.z; const dir = { avant: lx?[1,0.45,0.9]:[0.9,0.45,1], profil: lx?[0,0.08,1]:[1,0.08,0], arriere: lx?[-1,0.45,-0.9]:[-0.9,0.45,-1], dessus:[0.001,1,0.0], face: lx?[1,0.1,0]:[0,0.1,1], dos: lx?[-1,0.1,0]:[0,0.1,-1] };
    V.forEach((v,k)=>{ const cam = new THREE.PerspectiveCamera(28,W/H,R*0.02,R*20); cam.position.copy(ce).addScaledVector(new THREE.Vector3(...dir[v]).normalize(), R*3.1/op.zoom); cam.lookAt(ce); r.render(s,cam); g.drawImage(r.domElement,k*W,i*H); });
    g.fillStyle='#ffff66'; g.fillText(nom[i]+'  '+Math.round(tri)+' tri  '+me+' maillages  '+[t.x,t.y,t.z].map(x=>x.toFixed(2)).join('x'), 6, i*H+14); infos.push(nom[i]+' | '+Math.round(tri)+' | '+me+' | '+[...mats].join(', ')); gl.scene.traverse(o=>o.geometry?.dispose?.());
  } catch(e) { infos.push(nom[i]+' ÉCHEC '+e.message); } }
  return { url:c.toDataURL('image/jpeg',0.88), infos };
}; window.__pret = 1;`.replace("fetch('/m/'+i).then(x=>x.arrayBuffer()).then(b=>chargeurGLB().parseAsync(b,''))", "fetch('/m/'+i).then(x=>x.arrayBuffer()).then(b=>chargeurGLB().parseAsync(b,''))");
const o = await esbuild.build({ stdin: { contents: js, resolveDir: RAC, loader: 'js' }, bundle: true, format: 'esm', write: false, logLevel: 'warning' });
const srv = http.createServer((q, r) => { const u = q.url; if (u === '/') { r.setHeader('content-type', 'text/html'); return r.end('<!doctype html><script type=module src=/a.js></script>'); } if (u === '/a.js') { r.setHeader('content-type', 'text/javascript'); return r.end(o.outputFiles[0].text); } if (u.startsWith('/m/')) return r.end(readFileSync(F[+u.slice(3)])); r.statusCode = 404; r.end(); });
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const { chromium } = await import('playwright'); const launch = { headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage'] };
let br; try { br = await chromium.launch(launch); } catch { br = await chromium.launch({ ...launch, channel: 'chrome' }); }
const pg = await br.newPage(); pg.setDefaultTimeout(400000); pg.on('pageerror', (e) => console.log('[erreur]', e.message));
await pg.goto(`http://127.0.0.1:${srv.address().port}/`); await pg.waitForFunction(() => window.__pret);
const x = await pg.evaluate(([n, W, V, nom, o]) => window.__rend(n, W, V, nom, o), [F.length, W, VUES, F.map((f) => path.basename(f, '.glb')), { zoom: +(process.env.ZOOM || 1), mode: process.env.MODE || '', noeuds: process.env.NOEUDS || '' }]);
writeFileSync(sortie, Buffer.from(x.url.split(',')[1], 'base64')); console.log(x.infos.join('\n')); await br.close(); srv.close();
