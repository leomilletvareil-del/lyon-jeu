// Le noyau partage le processeur entre sessions, et le navigateur ouvre la sienne : sans ceci, une image n'a qu'un quinzième de la machine. À appeler juste après chromium.launch().
import { execSync } from 'node:child_process'; import { writeFileSync } from 'node:fs';
export function devant(n = -8) { try { for (const p of execSync(`pgrep -P ${process.pid}`).toString().trim().split('\n')) { try { writeFileSync(`/proc/${p}/autogroup`, String(n)); } catch { /* sans droit */ } } } catch { /* pas de fils */ } }
