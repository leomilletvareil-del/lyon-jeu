// Récupère la ville et les modèles (branche « donnees » du dépôt) dans public/. Ne fait rien s'ils sont déjà là, sauf avec --force. Lancé par « npm run donnees » et par la mise en ligne.
import { existsSync, readFileSync, rmSync, mkdirSync, createWriteStream } from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { Readable } from 'node:stream'; import { pipeline } from 'node:stream/promises'; import os from 'node:os';
const RAC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), DEPOT = JSON.parse(readFileSync(path.join(RAC, 'package.json'), 'utf8')).repository?.depot;
export async function donnees(force = false) {
  if (!force && existsSync(path.join(RAC, 'public/ville/index.json')) && existsSync(path.join(RAC, 'public/assets'))) return false;
  const u = `https://codeload.github.com/${DEPOT}/tar.gz/refs/heads/donnees`, f = path.join(os.tmpdir(), `lyon-donnees-${process.pid}.tgz`); console.log('téléchargement de la ville :', u);
  const r = await fetch(u); if (!r.ok) throw new Error('données introuvables : ' + r.status); await pipeline(Readable.fromWeb(r.body), createWriteStream(f));
  mkdirSync(path.join(RAC, 'public'), { recursive: true }); execFileSync('tar', ['-xzf', f, '-C', RAC, '--strip-components=1']); rmSync(f); console.log('ville en place'); return true;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) await donnees(process.argv.includes('--force'));
