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

export const LISTE = [h00, h01, h02, h03, h04, h05, h06, h07, h08, h09, h10, ...h11, h12];
/** les départs sont des noms de lieux (« bouchon », « bourse@auto ») : résolus ici, une fois les vraies portes connues */
export const place = (d) => { if (typeof d !== 'string') return d; const [c, m] = d.split('@'), L = LIEUX[c]; return !L ? null : m === 'auto' && L.auto ? L.auto : [L.x, L.z, L.cap]; };
export const missions = () => LISTE.map((d) => ({ ...d, depart: place(d.depart) }));
/** missions qui s'enchaînent d'elles-mêmes : même nuit, même souffle */
export const ENCHAINE = { h00: 'h01', h01: 'h02', h02: 'h03' };
/** ce qui arrive au téléphone après une mission pour annoncer la suivante : { faite: [[fichier, bloc, secondes]] } */
export const ANNONCES = { h04: [['h05', 'convocation', 60]] };
