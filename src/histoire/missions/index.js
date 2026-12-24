// Les missions de l'histoire, dans l'ordre. Une mission = un fichier ; textes dans docs/histoire/scenes/, carte dans docs/histoire/missions.md.
import { LIEUX } from '../lieux.js';
import h00 from './h00.js';
import h01 from './h01.js';
import h02 from './h02.js';
import h03 from './h03.js';
import h04 from './h04.js';
import h05 from './h05.js';
import h06 from './h06.js';
import h07 from './h07.js';
import h08 from './h08.js';
import h09 from './h09.js';
import h10 from './h10.js';
import { h11 } from './h11.js';
import h12 from './h12.js';
import h13 from './h13.js';
import h14 from './h14.js';
import { h15 } from './h15.js';
import h16 from './h16.js';
import h17 from './h17.js';
import h18 from './h18.js';
import h19 from './h19.js';
import { h20 } from './h20.js';
import h21 from './h21.js';
import h22 from './h22.js';
import h23 from './h23.js';
import h24 from './h24.js';
import h25 from './h25.js';
import h26 from './h26.js';
import h27 from './h27.js';
import h28 from './h28.js';
import h29 from './h29.js';
import h30 from './h30.js';
import h31 from './h31.js';
import { h32 } from './h32.js';
import h33 from './h33.js';
import h34 from './h34.js';
import s08 from './s08.js';
import s09 from './s09.js';
import s10 from './s10.js';
import s13 from './s13.js';
import s14 from './s14.js';
import s15 from './s15.js';
import s17 from './s17.js';
import s18 from './s18.js';
import s19 from './s19.js';
import s20 from './s20.js';
import s22 from './s22.js';
import s23 from './s23.js';
import s24 from './s24.js';
import s25 from './s25.js';
import s33 from './s33.js';
import { c1, c6 } from './contrats.js';
import { c2, c3, c5 } from './contrats2.js';

export const LISTE = [h00, h01, h02, h03, h04, h05, h06, h07, h08, h09, h10, ...h11, h12, h13, h14, ...h15, h16, h17, h18, h19, ...h20, h21, h22, h23, h24, h25, h26, h27, h28, h29, h30, h31, ...h32, h33, h34];
/** les originaux et les proches : missions secondaires, indépendantes de l'ordre du récit */
export const ANNEXES = [s08, s09, s10, s13, s14, s15, s17, s18, s19, s20, s22, s23, s24, s25, s33, c1, c2, c3, c5, c6];
/** les départs sont des noms de lieux (« bouchon », « bourse@auto ») : résolus ici, une fois les vraies portes connues */
export const place = (d) => { if (typeof d !== 'string') return d; const [c, m] = d.split('@'), L = LIEUX[c]; return !L ? null : m === 'auto' && L.auto ? L.auto : [L.x, L.z, L.cap]; };
/** ville : toute la ville est ouverte ; sinon, les missions marquées « loin » attendent */
export const missions = (ville = true) => [...LISTE, ...ANNEXES].filter((d) => ville || !d.loin).map((d) => ({ ...d, depart: place(d.depart) }));
/** missions qui s'enchaînent d'elles-mêmes : même nuit, même souffle */
export const ENCHAINE = { h00: 'h01', h01: 'h02', h02: 'h03', h20d: 'h20e', h20e: 'h20f', h22: 'h23', h24: 'h25', h32c: 'h33' };
/** ce qui arrive au téléphone après une mission pour annoncer la suivante : { faite: [[fichier, bloc, secondes]] } */
export const ANNONCES = { h04: [['h05', 'convocation', 60]], h08: [['s17', 'annonce', 260]], h12: [['h13', 'invitation', 70], ['s10', 'annonce', 420], ['s20', 'annonce', 900], ['s08', 'annonce', 1500]], h13: [['s23', 'annonce', 380]], s08: [['s09', 'annonce', 600]], s18: [['s19', 'annonce', 700]], s13: [['s15', 'annonce', 300], ['s14', 'annonce', 1100]], h14: [['h15a', 'annonce', 80], ['s18', 'annonce', 700]], h15d: [['h16', 'annonce', 150]], h16: [['h17', 'annonce', 260]], h17: [['h18', 'annonce', 200]], h18: [['h19', 'annonce', 110]], h19: [['h20a', 'annonce', 90]], h20f: [['h21', 'annonce', 150]], h21: [['h22', 'annonce', 25]], h23: [['h24', 'annonce', 200]], h25: [['h26', 'annonce', 90]], h26: [['h27', 'annonce', 60]], h27: [['h28', 'annonce', 120]], h28: [['h29', 'annonce', 60], ['s25', 'annonce', 420]], h29: [['h30', 'annonce', 120]], h30: [['h31', 'annonce', 160]] };
/** jour de la semaine de chaque mission (0 = lundi) : l'horloge du jeu l'affiche */
export const JOURS = { h00: 1, h01: 4, h02: 4, h03: 4, h04: 6, h05: 0, h06: 1, h07: 2, h08: 3, h09: 4, h10: 5, h11a: 5, h11b: 5, h11c: 5, h11d: 6, h12: 3, h13: 4, h14: 5, h15a: 6, h15b: 6, h15d: 0, h16: 1, h17: 2, h18: 3, h19: 3, h20a: 4, h20b: 4, h20c: 4, h20d: 4, h20e: 4, h20f: 4, h21: 5, h22: 5, h23: 6, h24: 0, h25: 1, h26: 1, h27: 2, h28: 3, h29: 4, h30: 5, h31: 0, h32a: 1, h32b: 1, h32c: 1, h33: 1, h34: 6, s24: 6 };
