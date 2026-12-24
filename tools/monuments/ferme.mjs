// Fabrique des monuments sur une machine de la ferme. Lancé par tools/ferme/images.sh avec un lot { outil: 'tools/monuments/ferme.mjs', args: ['cle1,cle2…'], garde: 'shots/ferme_monuments' }
//   résultat : glb/<cle>.glb (près), npz/<cle>.npz (moyen, loin, volumes), ap/<cle>.jpg (aperçu), journal. À ranger ensuite chez nous par ferme.sh.
import { spawnSync } from 'node:child_process'; import { mkdirSync, cpSync, existsSync, writeFileSync } from 'node:fs';
const S = 'shots/ferme_monuments', sh = (c) => { const r = spawnSync('bash', ['-c', c], { encoding: 'utf8', maxBuffer: 1 << 28 }); const t = (r.stdout || '') + (r.stderr || ''); console.log(t.split('\n').filter((l) => l && !/quantize/.test(l)).slice(-60).join('\n').slice(-6000)); return r.status; };
for (const d of ['glb', 'npz', 'ap']) mkdirSync(`${S}/${d}`, { recursive: true });
if (process.env.CI) {
  sh('sudo mkdir -p /home/claude/raw /tmp/v && sudo chown -R "$USER" /home/claude /tmp/v && pip install -q --break-system-packages numpy scipy shapely numba opencv-python-headless mapbox_earcut embreex matplotlib imagecodecs 2>&1 | tail -2');
  for (const b of ['kit/monuments', 'kit/monuments-centre']) sh(`git fetch -q --depth 1 origin ${b} && git --work-tree=/home/claude/raw checkout -q -f FETCH_HEAD -- . ; git reset -q; du -sh /home/claude/raw | cut -f1`);
}
for (const c of (process.argv[2] || '').split(',').filter(Boolean)) {
  const t = Date.now(), e = sh(`cd tools/monuments && timeout 1500 python3 fabrique.py ${c} 2>&1`); console.log(`== ${c} : ${e === 0 ? 'fait' : 'ÉCHEC ' + e} en ${Math.round((Date.now() - t) / 1000)} s`);
  if (e === 0) for (const [a, b] of [[`public/ville/monuments/${c}.glb`, `glb/${c}.glb`], [`/home/claude/raw/eq_monuments/etapes/${c}.npz`, `npz/${c}.npz`], [`/tmp/v/ap_${c}.jpg`, `ap/${c}.jpg`]]) if (existsSync(a)) cpSync(a, `${S}/${b}`);
}
writeFileSync(`${S}/fin_${(process.argv[2] || 'x').split(',')[0]}.txt`, new Date().toISOString());
