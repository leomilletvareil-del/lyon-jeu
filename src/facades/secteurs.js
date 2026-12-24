// Vie des secteurs de 512 m : téléchargés, fabriqués, montrés en fondu quand on approche, rendus en entier quand on s'éloigne.
import { origineSecteur, COTE_SECTEUR as COTE } from '../core/const.js';
import { Plages, NBAT, estAnnule } from './atelier.js';
import { grappe, champ, dansChamp, trace } from './voile.js';
const VU = new Uint8Array(4096);
const FONDU = 1.1, MARGE = 260;                                    // secondes ; hystérésis en mètres
export class Secteurs {
  constructor(X) {
    this.X = X; this.S = new Map(); this.plages = new Plages(NBAT); this.libres = Array.from({ length: X.Q.lo }, (_, i) => i); this.nImm = 0; this.t = 9; this.rate = new Map(); this.nChange = 0;
  }
  /** distance en plan du point au carré du secteur */
  loin(s, x = this.X.cam.x, z = this.X.cam.z) { return Math.hypot(Math.max(s.x - x, 0, x - s.x - COTE), Math.max(s.z - z, 0, z - s.z - COTE)); }
  /** secteurs voulus autour du point : [I, J, distance, couche], du plus proche au plus éloigné. Sans photo (v), l'horizon montre la même chose : on les charge de moins loin. */
  voulus(R) {
    const { cam, index, ctx, Q } = this.X, loinV = Q.loin * .62, L = [], n = Math.ceil(R / COTE) + 1, I0 = Math.floor((cam.x + 1280) / COTE), J0 = Math.floor((cam.z + 2176) / COTE), v = Math.hypot(this.X.allure.x, this.X.allure.z), ax = cam.x + (v > 8 ? this.X.allure.x * 5 : 0), az = cam.z + (v > 8 ? this.X.allure.z * 5 : 0);
    for (let I = I0 - n; I <= I0 + n; I++) for (let J = J0 - n; J <= J0 + n; J++) { const [x, z] = origineSecteur(I, J), d = this.loin({ x, z }); if (d > R || (ctx.secteurs && !ctx.secteurs.includes(I + '_' + J))) continue; const c = index.a('facades/s', I, J) ? 's' : index.a('facades/v', I, J) && d < loinV ? 'v' : null; if (c) L.push([I, J, d, c, v > 8 ? Math.min(d + 60, this.loin({ x, z }, ax, az)) : d]); } return L.sort((a, b) => a[4] - b[4]);     // en roulant, d'abord ce que l'on aura sous les yeux dans cinq secondes
  }
  maj(dt) {
    const { X } = this; this.t += dt;
    if (this.t > .4) {
      this.t = 0; const V = this.voulus(X.Q.loin); let cours = 0; for (const s of this.S.values()) if (s.etat === 'arrive') cours++;
      for (const [I, J, d, c] of V) { const cle = I + '_' + J; if (this.S.has(cle) || (this.rate.get(cle) || 0) > X.horloge) continue; if (cours >= (X.vite ? 8 : 3)) break; cours++; this.amene(I, J, c, d); }
      for (const s of this.S.values()) { const d = this.loin(s); s.d = d; if (s.etat !== 'part' && d > X.Q.loin * (s.couche === 'v' ? .62 : 1) + MARGE) this.renvoie(s); else if (X.Q.quart && s.etat === 'la' && !s.change && this.nChange < 2 && (s.fin ? d > X.Q.quart * 1.4 : d < X.Q.quart) && !(s.tard > X.horloge)) this.affine(s, !s.fin); }
    }
    for (const s of this.S.values()) {
      const but = s.etat === 'la' ? 1 : 0; if (s.app !== but && (s.etat === 'la' || s.etat === 'part')) { const v = X.vite ? 1 : dt / FONDU; s.app = but ? Math.min(1, s.app + v) : Math.max(0, s.app - v); for (let i = s.idx0; i < s.idx0 + s.n; i++) { const k = i * 4 + 2; X.etat.image.data[k] = s.app * 255; } X.sale = true; X.ecritSecteur(s.I, s.J, s.app); }
      if (s.etat === 'part' && !s.app && !s.travaux) this.libere(s);
    }
  }
  /** tout est-il monté à moins de r mètres ? */
  autour(r) { return !this.reste(r); }
  reste(r) { let n = 0; for (const [I, J, d] of this.voulus(Math.min(r, this.X.Q.loin))) { const c = I + '_' + J, s = this.S.get(c); if (d <= r && !(this.rate.get(c) > this.X.horloge) && !(s?.etat === 'la')) n++; } return n; }
  async amene(I, J, couche, d) {
    const { X } = this, [x, z] = origineSecteur(I, J), cle = I + '_' + J, url = `${X.dossier}${couche}_${cle}.pk`, s = { I, J, cle, x, z, d, url, couche, k: I + J, etat: 'arrive', app: 0, n: 0, idx0: -1, lo: [], mailles: [], solides: [], bats: [], pl: [], fin: true, travaux: 1, px: null }; this.S.set(cle, s);
    const o = { prio: () => 40 + this.loin(s), cle }, ici = { x: x + COTE / 2, z: z + COTE / 2 }, mort = () => { if (s.etat !== 'arrive') throw Object.assign(new Error('annulé'), { name: 'AbortError' }); };
    try {
      const lu = await X.flux.telecharge(url, ici); mort(); const buf = lu.slice(0), q = await X.atelier.fais(s.k, 'ouvre', { cle, buf }, { ...o, passe: [buf] });   // une copie : le même tampon est rendu aux boutiques quand elles demandent ce fichier en même temps
      s.ouvert = true; mort();
      s.n = q.n; s.idx0 = this.plages.prend(q.n); if (s.idx0 >= 0) this.nImm += q.n; if (s.idx0 < 0 || this.libres.length < q.nlo || !this.loge(s, q.nlo)) { if (s.idx0 < 0) s.n = 0; let v = null; for (const p of this.S.values()) if (p.etat === 'la' && this.loin(p) > X.Q.loin && (!v || this.loin(p) > this.loin(v))) v = p; if (v) this.renvoie(v); throw Object.assign(new Error('réserve pleine'), { attente: v ? 2 : 12 }); }     // on rend d'abord le secteur gardé le plus loin, puis on redemande for (let k = 0; k < q.nlo; k++) { s.lo.push(this.libres.pop()); X.pose_page(s.lo[k], s.pl[k]); }
      for (let i = s.idx0; i < s.idx0 + s.n; i++) { X.ecrit(i, 0, 0, 0); X.ecritOmbre(i, false); }
      const images = s.pl.map(async (p, k) => { const r = await X.atelier.fais(s.k, 'pageLoin', { cle, k, page: p.q < 0 ? X.Q.page : X.Q.page / 2 }, o); await X.image(p, r.L, () => s.etat === 'arrive', ici.x, ici.z, 'image'); });
      const formes = q.morceaux.map(async (m) => { const r = await X.atelier.fais(s.k, 'morceau', { cle, m, idx0: s.idx0, lo: s.lo, sans: X.sans }, o); await X.porte(); await X.pose(() => { if (s.etat === 'arrive') this.montre(s, r); }, ici.x, ici.z, 'lointain'); });
      const F = await Promise.allSettled([...images, ...formes]); const e = F.find((f) => f.status === 'rejected'); if (e) throw e.reason; mort(); s.etat = 'la'; X.st.secteurs++;
    } catch (e) { if (!estAnnule(e)) { if (!e.attente) console.error('façades', cle, e.message); this.rate.set(cle, X.horloge + (e.attente || 20)); } s.etat = 'part'; } finally { s.travaux--; }
  }
  /** réserve les places des pages d'un secteur : entières de près, au quart de loin ; faux s'il n'y en a plus */
  loge(s, n) { const { places, Q } = this.X; s.fin = !Q.quart || this.loin(s) < Q.quart; if (places.reste(s.fin) < n && s.fin && Q.quart) s.fin = false; if (places.reste(s.fin) < n) return false; for (let k = 0; k < n; k++) s.pl.push(places.prend(s.fin)); return true; }
  /** on s'approche : les images du secteur reviennent dans toute leur finesse ; on s'éloigne : elles passent au quart. Page par page, sans que rien ne disparaisse */
  async affine(s, fin) {
    const { X } = this; s.change = true; this.nChange++; let p = null; try {
      for (let k = 0; k < s.lo.length; k++) { if ((s.pl[k].q < 0) === fin) continue; p = X.places.prend(fin); if (!p) { s.tard = X.horloge + 3; return; } const r = await X.atelier.fais(s.k, 'pageLoin', { cle: s.cle, k, page: fin ? X.Q.page : X.Q.page / 2 }, { prio: () => 60 + this.loin(s), cle: s.cle }); await X.image(p, r.L, () => s.etat === 'la', s.x + COTE / 2, s.z + COTE / 2, 'finesse'); if (s.etat !== 'la') return; const v = s.pl[k]; s.pl[k] = p; X.pose_page(s.lo[k], p); X.places.rend(v); p = null; } s.fin = fin;
    } catch (e) { if (!estAnnule(e)) { console.warn('façades', s.cle, e.message); s.tard = X.horloge + 20; } } finally { if (p) X.places.rend(p); s.change = false; this.nChange--; }
  }
  montre(s, r) {
    const { X } = this; for (const b of r.bats) { b.s = s; b.f = [0, 0]; b.v = [null, null, null]; b.att = 0; b.but = 0; s.bats.push(b); X.ecritFiche(b.idx, b.te, b.prof, b.tv); }
    s.solides.push(X.col.ajoute(r.solides, r.bats)); X.st.fenetres += r.stats.fen; X.st.immeubles += r.bats.length; if (!r.geo) return;
    const A = r.amas, na = A.length / 11, m = grappe(X.maille(r.geo, X.M.mur, 'loin_' + s.cle), na * 3 + 2, r.geo.I.BYTES_PER_ELEMENT), gros = r.geo.gros; m.frustumCulled = m.castShadow = m.receiveShadow = true; m.customDepthMaterial = X.M.ombre; X.st.triLoin += r.stats.tri;
    // un appel par morceau, mais chaque paquet de 64 m est trié à part : hors champ, ou caché derrière les murs de la rue, il n'est pas dessiné. Les fenêtres dessinées ne servent ni aux ombres ni au-delà de `fen` mètres le jour (la photo les montre déjà).
    m.onBeforeRender = (rd, sc, cam) => {
      m._multiDrawCount = 0; champ(cam); const V = X.voile, oeil = V.pour(cam), pres = X.nuit > .15 || s.couche === 'v' ? 1e9 : X.Q.fen, det = X.Q.det * (X.perche ? 3 : 1);
      for (let i = 0, a = 0; i < na; i++, a += 11) { const v = VU[i] = dansChamp(A[a], A[a + 1], A[a + 2], A[a + 3], A[a + 4], A[a + 5]) && !(oeil && V.cache(A[a], A[a + 2], A[a + 3], A[a + 5], A[a + 4])) ? 1 : 0; if (v) trace(m, A[a + 6], A[a + 7] - A[a + 6]); }
      for (let i = 0, a = 0; i < na; i++, a += 11) if (VU[i]) { const d = Math.hypot((A[a] + A[a + 3]) / 2 - X.cam.x, (A[a + 2] + A[a + 5]) / 2 - X.cam.z) - 40; if (d < pres && A[a + 9] > A[a + 8]) trace(m, gros + A[a + 8], A[a + 9] - A[a + 8]); if (d < det && A[a + 10] > A[a + 9]) trace(m, gros + A[a + 9], A[a + 10] - A[a + 9]); }
    };
    m.onBeforeShadow = (rd, o, cam, sc) => { m._multiDrawCount = 0; champ(sc); for (let a = 0; a < A.length; a += 11) if (dansChamp(A[a], A[a + 1], A[a + 2], A[a + 3], A[a + 4], A[a + 5])) trace(m, A[a + 6], A[a + 7] - A[a + 6]); };   // l'ombre se contente du volume
    X.pousse(m.geometry); X.gr.add(m); s.mailles.push(m);                     // sur la carte dès maintenant : rien à envoyer quand il apparaîtra
  }
  renvoie(s) { const { X } = this; const a = s.etat; s.etat = 'part'; if (a === 'la') X.st.secteurs--; else { X.flux.annule(s.url); X.atelier.annule(s.cle); } }
  libere(s) {
    const { X } = this; this.S.delete(s.cle); X.proches.oublie(s); for (const c of s.solides) X.col.retire(c); for (const m of s.mailles) { X.gr.remove(m); m.geometry.dispose(); m.onBeforeRender = m.onBeforeShadow = m.onAfterShadow = m.onAfterRender = () => {}; }
    if (s.idx0 >= 0) { this.plages.rend(s.idx0, s.n); this.nImm -= s.n; } this.libres.push(...s.lo); for (const p of s.pl) X.places.rend(p); s.pl = []; X.atelier.annule(s.cle); if (s.ouvert && !X.atelier.mort) X.atelier.fais(s.k, 'ferme', { cle: s.cle }, { prio: -1e6 }).catch(() => {}); s.bats = []; s.mailles = []; s.solides = []; s.lo = [];
  }
  dispose() { for (const s of [...this.S.values()]) { s.etat = 'part'; this.X.flux.annule(s.url); this.libere(s); } }
}
