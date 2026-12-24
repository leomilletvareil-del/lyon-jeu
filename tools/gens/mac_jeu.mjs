// Le vrai jeu sur une vraie carte graphique (Mac de GitHub), étape par étape, avec photos : personnages, foule, parachute.
//   lot : { "outil": "tools/gens/mac_jeu.mjs", "args": ["tools/gens/mac_etapes.json", "chromium"], "garde": "shots/gens/mac_jeu" }
//   envoi : LOTS=lots.json OUTIL=tools/rendu/mac_lots.mjs tools/rendu/mac.sh shots/gens/macN     (étapes : { nom, js, avance, photo } comme tools/smoke.mjs)
import { mkdirSync, readFileSync } from 'node:fs'; import * as PW from 'playwright';
const [fichier = 'tools/gens/mac_etapes.json', moteurs = 'chromium', taille = '1280x720', q = 'haute'] = process.argv.slice(2), [w, h] = taille.split('x').map(Number), D = 'shots/gens/mac_jeu'; mkdirSync(D, { recursive: true });
for (const nom of moteurs.split(',')) {
  let br; try {
    br = await PW[nom].launch(nom === 'chromium' ? { headless: false, args: ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] } : { headless: false }); const pg = await (await br.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })).newPage(); let err = 0; pg.setDefaultTimeout(300000);
    pg.on('pageerror', (e) => { err++; console.log(nom, '[faute]', String(e.stack || e).slice(0, 500)); }); pg.on('console', (m) => { const t = m.text(); if (m.type() === 'error' && !/Failed to load/.test(t)) { err++; console.log(nom, '[erreur]', t.slice(0, 400)); } else if (/\[gens\]|\[jeu\]/.test(t)) console.log(nom, t.slice(0, 200)); });
    await pg.addInitScript(() => { try { localStorage.setItem('lyon-reglages', JSON.stringify({ histoire: false })); } catch { /* rien */ } }); const t = Date.now(); await pg.goto(`http://localhost:8000/?arret=1&attente=400&q=${q}`); await pg.waitForFunction(() => document.querySelector('#jouer') && !document.querySelector('#jouer').disabled); await pg.click('#jouer'); await pg.waitForFunction(() => window.__pret, null, { timeout: 400000 }); console.log(nom, br.version(), 'prêt en', ((Date.now() - t) / 1000).toFixed(1), 's');
    const image = (s) => pg.evaluate(async (s) => { __game.avance(s); await __game.force(); __game.avance(0.1); return __game.dessine(); }, s); await image(3);
    for (const e of JSON.parse(readFileSync(fichier, 'utf8'))) { try { if (e.js) console.log(nom, e.nom, ':', JSON.stringify(await pg.evaluate(`(async () => { ${e.js.includes('return') ? e.js : 'return (' + e.js + ')'} })()`))?.slice(0, 500)); if (e.photo) { await image(e.avance ?? 0.1); await pg.waitForTimeout(200); await pg.screenshot({ path: `${D}/${nom}_${e.photo}.jpg`, type: 'jpeg', quality: 88 }); } } catch (x) { err++; console.log(nom, e.nom, 'ÉCHEC', String(x).slice(0, 400)); } }
    console.log(nom, err ? err + ' erreur(s)' : 'OK : aucune erreur');
  } catch (x) { console.log(nom, 'ARRÊT', String(x.stack || x).slice(0, 700)); } finally { await br?.close().catch(() => {}); }
}
process.exit(0);
