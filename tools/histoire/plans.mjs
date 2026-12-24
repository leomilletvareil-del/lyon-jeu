// Toutes les scènes d'une mission, plan par plan, dans le vrai navigateur : une image au milieu de chaque plan (les lèvres bougent, le geste est en cours).
//   node tools/histoire/plans.mjs --joue h00,h01 [--q haute|moyenne|legere]     -> shots/smoke/<mission>_<n>.jpg, et la liste « image : réplique »
//   node tools/histoire/plans.mjs --joue h01 --honnete   joue pour de bon, sans image ni téléportation : dit où le pilote s'est arrêté
//   sur la ferme : {"outil":"tools/histoire/plans.mjs","args":["--joue","h00","--q","moyenne"],"garde":"shots/smoke"}
// C'est tools/smoke.mjs, dont on change seulement la prise d'images : une copie est écrite à côté de lui, exécutée, puis effacée.
import { readFileSync, writeFileSync, rmSync } from 'node:fs'; import { spawnSync } from 'node:child_process'; import path from 'node:path';
const ici = path.dirname(new URL(import.meta.url).pathname), S = path.join(ici, '..', 'smoke.mjs'), T = path.join(ici, '..', `.plans-${process.pid}.mjs`); let s = readFileSync(S, 'utf8');
const change = (de, vers) => { if (!s.includes(de)) { console.error('plans.mjs : tools/smoke.mjs a changé, passage introuvable : ' + de.slice(0, 80)); process.exit(2); } s = s.replace(de, vers); };
if (process.argv.includes('--honnete')) { // sans image et sans aucune téléportation : vraie conduite, vraie marche, vraies portes ; chaque aide donnée au pilote est écrite
  change("I.length < 30 && n++ < 60", "false && n++ < 0"); change("id, { vrai, max: vrai ? 1500 : 900 }", "id, { vrai, honnete: true, max: 2400 }"); change("journal.slice(ok ? -4 : -22)", "journal.filter((l) => /AIDE|ERREUR/.test(l)).concat(ok ? [] : journal.slice(-22))"); change("if (!r.ok) { err++; console.log(r.journal.join('\\n')); }", "if (!r.ok) err++; if (r.journal.length) console.log(r.journal.join('\\n'));");
} else {
change("let att = -1, n = 0; j.bus.on('scene', (e) => { if (e.active) att = 0.2; });", "let att = -1, n = 0, vuS = null, vuI = -1, tJ = 0, ligneJ = '';");
change("const r = pas(dt, x); if (att > 0 && (att -= dt) <= 0 && I.length < 30 && n++ < 60) {", "const r = pas(dt, x), S = j.sceneActive; if (S && (S !== vuS || S.i !== vuI)) { vuS = S; vuI = S.i; att = 0.42; } if (!S && j.partie.m && j.partie.m.ligne !== ligneJ && (tJ += dt) > 1.6) { tJ = 0; ligneJ = j.partie.m.ligne; att = 0.01; } if (att > 0 && (att -= dt) <= 0 && I.length < 170 && n++ < 1200) {");
change("id, { vrai, max:", "id, { vrai, plans: true, max:");
}
writeFileSync(T, s); let c = 1; try { c = spawnSync(process.execPath, [T, ...process.argv.slice(2)], { stdio: 'inherit' }).status ?? 1; } finally { rmSync(T, { force: true }); } process.exit(c);
