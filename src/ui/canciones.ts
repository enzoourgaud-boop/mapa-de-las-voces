/**
 * Les musiques : des compositions originales, une par lieu, et un thème de combat.
 * Une mesure = un accord de guitare (du grave à l'aigu) et sa mélodie. Hauteurs en numéros MIDI (69 = la 440 Hz).
 */

import { bajo, bombo, caja, consola, flauta, guitarra, maracas, marimba, palmas, rasgueo } from './instrumentos';

/** Note de la mélodie : pas de départ dans la mesure, hauteur, durée en pas. */
export type Nota = [paso: number, midi: number, largo: number];
export interface Compas { acorde: number[]; melodia: Nota[] }
/** Un morceau : durée d'un pas (s), pas par mesure, mesures, et ce qui sonne au pas s de la mesure n. */
export interface Cancion { paso: number; pulsos: number; compases: Compas[]; toca: (c: Compas, s: number, t: number, n: number) => void }

const Am = [45, 52, 57, 60, 64], G = [43, 50, 55, 59, 62], F = [41, 48, 53, 57, 60], E = [40, 47, 52, 56, 59, 64], E7 = [40, 47, 50, 56, 59, 64];
const Dm = [50, 57, 62, 65], C = [48, 52, 55, 60, 64], D = [50, 57, 62, 66], Em = [40, 47, 52, 55, 59, 64], Bm = [47, 54, 59, 62, 66], B = [47, 54, 59, 63, 66];
const Gm = [43, 50, 55, 58, 62], Cm = [48, 55, 60, 63, 67], Eb = [51, 58, 63, 67];

const c = (acorde: number[], ...melodia: Nota[]): Compas => ({ acorde, melodia });
/** Joue les notes de la mélodie qui commencent à ce pas. */
const canta = (m: Compas, s: number, f: (midi: number, largo: number) => void) => m.melodia.forEach(([at, midi, l]) => at === s && f(midi, l));

/*
 * Sevilla : une bulería. Compás de 12 temps (12, 1, 2 … 11) accentué sur 12, 3, 6, 8 et 10 : rasgueados, palmas et cajón
 * sur les accents, cadence andalouse ; deux falsetas (mélodies), séparées par la guitare seule.
 */
const ACENTOS = new Set([0, 3, 6, 8, 10]);
const VUELTA = [Am, G, F, E];
const falseta = (...f: string[]) => f.map((l, k) => c(VUELTA[k], ...l.split(' ').flatMap((m, i): Nota[] => (m === '.' ? [] : [[i, +m, 1]]))));
const compas12 = VUELTA.map(a => c(a));
const sevilla: Cancion = {
  paso: 0.19,
  pulsos: 12,
  compases: [
    ...falseta('76 . 77 76 74 72 . 71 72 . 69 .', '74 . 76 74 72 71 . 69 71 . 67 .', '72 . 74 72 71 69 . 68 69 . 65 .', '68 69 71 72 71 69 . 68 . 64 . .'),
    ...compas12,
    ...falseta('81 . 79 81 84 83 . 81 79 . 76 .', '79 . 77 79 83 81 . 79 77 . 74 .', '77 . 76 77 81 79 . 77 76 . 72 .', '76 77 76 74 72 71 . 69 68 . 64 .'),
    ...compas12,
  ],
  toca: (m, s, t) => {
    const canto = m.melodia.length > 0;
    if (s === 0) guitarra(m.acorde[0], t, 0.5, 1.7);
    if (ACENTOS.has(s)) {
      rasgueo(m.acorde, t, canto ? 0.17 : 0.28, 0.45);
      palmas(t, 0.45);
    } else palmas(t, 0.1);
    if (s === 0 || s === 6) bombo(t, 0.4, 110);
    if (s === 3 || s === 10) caja(t, 0.16);
    canta(m, s, midi => guitarra(midi, t, 0.6, 0.7, 'der'));
    if (!canto && s === 11) guitarra(m.acorde[m.acorde.length - 1] + 12, t, 0.22, 0.5, 'der');
  },
};

/** Córdoba : les patios. Arpège de guitare à trois temps ; la flûte chante, puis la guitare lui répond. */
const cordoba: Cancion = {
  paso: 0.21,
  pulsos: 12,
  compases: [
    c(Am, [0, 76, 9], [9, 77, 3]), c(G, [0, 74, 6], [6, 71, 6]), c(F, [0, 72, 9], [9, 74, 3]), c(E, [0, 71, 6], [6, 68, 6]),
    c(Am, [0, 69, 3], [3, 71, 3], [6, 72, 3], [9, 76, 3]), c(Dm, [0, 77, 9], [9, 76, 3]), c(F, [0, 72, 6], [6, 69, 6]), c(E, [0, 68, 11]),
    c(Dm, [0, 74, 3], [3, 77, 3], [6, 81, 6]), c(Am, [0, 81, 3], [3, 76, 3], [6, 72, 6]), c(E, [0, 71, 3], [3, 76, 3], [6, 80, 6]), c(Am, [0, 81, 12]),
    c(F, [0, 84, 3], [3, 81, 3], [6, 77, 6]), c(C, [0, 79, 3], [3, 76, 3], [6, 72, 6]), c(F, [0, 77, 3], [3, 76, 3], [6, 72, 3], [9, 69, 3]), c(E, [0, 71, 3], [3, 68, 3], [6, 64, 6]),
  ],
  toca: (m, s, t, n) => {
    const a = m.acorde;
    if (s === 0) bajo(a[0], t, 1.6, 0.28);
    guitarra(a[[0, 2, 3, 1, 3, 2][s % 6]], t, s % 6 ? 0.2 : 0.3, 1.5);
    canta(m, s, (midi, l) => (n < 8 ? flauta(midi, t, l * 0.21, 0.2) : guitarra(midi, t, 0.42, 1.6, 'der')));
  },
};

/** Granada : l'Alhambra au crépuscule. Gamme orientale de ré (mi bémol, fa dièse), tambour et guitare, puis flûte. */
const granada: Cancion = {
  paso: 0.145,
  pulsos: 16,
  compases: [
    c(D, [0, 74, 6], [6, 75, 2], [8, 78, 4], [12, 75, 4]), c(D, [0, 74, 8], [8, 69, 4], [12, 74, 4]), c(Eb, [0, 75, 4], [4, 79, 4], [8, 78, 2], [10, 79, 2], [12, 75, 4]), c(D, [0, 74, 12]),
    c(Gm, [0, 82, 4], [4, 81, 2], [6, 79, 2], [8, 82, 4], [12, 79, 4]), c(Cm, [0, 79, 4], [4, 75, 2], [6, 79, 2], [8, 84, 4], [12, 82, 4]), c(Eb, [0, 82, 4], [4, 79, 4], [8, 78, 4], [12, 75, 4]), c(D, [0, 74, 16]),
    c(Gm, [0, 74, 8], [8, 79, 8]), c(D, [0, 78, 8], [8, 81, 8]), c(Eb, [0, 82, 8], [8, 79, 8]), c(D, [0, 81, 12]),
    c(Gm, [0, 86, 8], [8, 82, 8]), c(Cm, [0, 84, 8], [8, 79, 8]), c(Eb, [0, 79, 6], [6, 78, 2], [8, 75, 8]), c(D, [0, 74, 16]),
  ],
  toca: (m, s, t, n) => {
    const a = m.acorde;
    if (s === 0) bajo(a[0] - 12, t, 2, 0.35);
    if (s === 0 || s === 8) bombo(t, 0.4, 120);
    if (s === 2 || s === 6 || s === 12) caja(t, s === 2 ? 0.1 : 0.2);
    if (s % 2 === 0) guitarra(a[[0, 2, 3, 2, 1, 3, 2, 3][s / 2]], t, 0.18, 1.1);
    canta(m, s, (midi, l) => (n < 8 ? guitarra(midi, t, 0.42, Math.max(0.6, l * 0.145), 'der') : flauta(midi, t, l * 0.145, 0.19)));
  },
};

/** Le quartier de Lucía, un soir de Día de Muertos : une valse tendre ; flûte, puis marimba à deux voix. */
const pueblo: Cancion = {
  paso: 0.145,
  pulsos: 12,
  compases: [
    c(Am, [0, 69, 4], [4, 72, 4], [8, 76, 4]), c(Dm, [0, 77, 8], [8, 74, 4]), c(E7, [0, 76, 4], [4, 74, 4], [8, 71, 4]), c(Am, [0, 72, 11]),
    c(F, [0, 69, 4], [4, 72, 4], [8, 77, 4]), c(C, [0, 76, 8], [8, 79, 4]), c(E7, [0, 74, 4], [4, 71, 4], [8, 68, 4]), c(Am, [0, 69, 11]),
    c(C, [0, 79, 4], [4, 76, 2], [6, 79, 2], [8, 84, 4]), c(G, [0, 83, 6], [6, 81, 2], [8, 79, 4]), c(Am, [0, 81, 4], [4, 76, 2], [6, 81, 2], [8, 84, 4]), c(E, [0, 83, 8], [8, 80, 4]),
    c(F, [0, 81, 4], [4, 77, 2], [6, 81, 2], [8, 84, 4]), c(C, [0, 79, 6], [6, 76, 2], [8, 72, 4]), c(E7, [0, 74, 4], [4, 71, 2], [6, 74, 2], [8, 76, 4]), c(Am, [0, 69, 12]),
  ],
  toca: (m, s, t, n) => {
    const a = m.acorde;
    if (s === 0) bajo(a[0], t, 0.55);
    if (s === 4 || s === 8) {
      rasgueo(a.slice(1), t, 0.13, 0.45);
      maracas(t, 0.14);
    }
    canta(m, s, (midi, l) => {
      if (n < 8) return flauta(midi, t, l * 0.145, 0.22);
      marimba(midi, t, 0.3);
      // seconde voix : la note de l'accord juste en dessous
      const abajo = a.flatMap(x => [x, x + 12, x + 24]).filter(x => x < midi - 2);
      marimba(Math.max(...abajo), t, 0.16);
    });
    // la guitare répond à la fin des phrases
    if (n % 4 === 3 && s >= 6 && s % 2 === 0) guitarra(a[s / 2 - 2] + 12, t, 0.22, 0.8, 'der');
  },
};

/** Le collège, un matin de rentrée : marimba joyeuse sur un rythme de rumba légère. */
const colegio: Cancion = {
  paso: 0.13,
  pulsos: 16,
  compases: [
    c(G, [0, 67, 2], [2, 71, 2], [4, 74, 4], [8, 71, 2], [10, 74, 2], [12, 79, 4]), c(Em, [0, 76, 4], [4, 74, 2], [6, 71, 2], [8, 67, 4], [12, 71, 4]),
    c(C, [0, 72, 2], [2, 76, 2], [4, 79, 4], [8, 76, 2], [10, 72, 2], [12, 76, 4]), c(D, [0, 74, 6], [6, 72, 2], [8, 69, 4], [12, 66, 4]),
    c(G, [0, 67, 2], [2, 71, 2], [4, 74, 4], [8, 71, 2], [10, 74, 2], [12, 79, 4]), c(Em, [0, 76, 2], [2, 79, 2], [4, 83, 4], [8, 79, 2], [10, 76, 2], [12, 71, 4]),
    c(Am, [0, 72, 4], [4, 76, 2], [6, 74, 2], [8, 72, 2], [10, 71, 2], [12, 69, 4]), c(D, [0, 74, 2], [2, 72, 2], [4, 69, 2], [6, 66, 2], [8, 74, 6]),
    c(C, [0, 76, 3], [3, 76, 3], [6, 79, 2], [8, 76, 4], [12, 72, 4]), c(D, [0, 74, 3], [3, 74, 3], [6, 78, 2], [8, 74, 4], [12, 69, 4]),
    c(Bm, [0, 71, 3], [3, 74, 3], [6, 78, 2], [8, 78, 4], [12, 74, 4]), c(Em, [0, 76, 8], [10, 71, 2], [12, 74, 2], [14, 76, 2]),
    c(C, [0, 79, 3], [3, 76, 3], [6, 72, 2], [8, 76, 4], [12, 79, 4]), c(D, [0, 78, 3], [3, 74, 3], [6, 69, 2], [8, 74, 4], [12, 78, 4]),
    c(G, [0, 79, 8], [8, 74, 4], [12, 71, 4]), c(G, [0, 67, 8]),
  ],
  toca: (m, s, t) => {
    const a = m.acorde;
    if (s === 0 || s === 6 || s === 12) bajo(s === 6 ? a[1] : a[0], t, 0.3, 0.38);
    if (s === 4 || s === 10 || s === 14) rasgueo(a.slice(1), t, 0.11, 0.28);
    if (s % 2 === 0) maracas(t, s % 4 ? 0.07 : 0.13);
    if (s === 0 || s === 8) bombo(t, 0.25, 110);
    canta(m, s, midi => marimba(midi, t, 0.3));
  },
};

/** Combat : façon console portable, en mi mineur, 16 doubles croches par mesure ; guitare et palmas pour rester en Espagne. */
const combate: Cancion = {
  paso: 0.1,
  pulsos: 16,
  compases: [
    c(Em, [0, 71, 2], [2, 76, 2], [4, 79, 4], [8, 78, 2], [10, 76, 2], [12, 74, 2], [14, 76, 2]), c(C, [0, 72, 4], [4, 76, 2], [6, 79, 2], [8, 84, 4], [12, 83, 2], [14, 79, 2]),
    c(D, [0, 78, 2], [2, 74, 2], [4, 78, 2], [6, 81, 2], [8, 79, 4], [12, 78, 2], [14, 76, 2]), c(B, [0, 75, 6], [6, 71, 2], [8, 75, 2], [10, 78, 2], [12, 83, 4]),
    c(Em, [0, 71, 2], [2, 76, 2], [4, 79, 4], [8, 78, 2], [10, 76, 2], [12, 74, 2], [14, 76, 2]), c(C, [0, 79, 2], [2, 76, 2], [4, 72, 2], [6, 76, 2], [8, 79, 4], [12, 81, 2], [14, 79, 2]),
    c(Am, [0, 76, 4], [4, 72, 2], [6, 76, 2], [8, 81, 4], [12, 79, 2], [14, 78, 2]), c(B, [0, 75, 4], [4, 78, 4], [8, 71, 4], [12, 83, 2], [14, 81, 2]),
    c(C, [0, 79, 6], [6, 76, 2], [8, 79, 4], [12, 84, 4]), c(D, [0, 81, 6], [6, 78, 2], [8, 81, 4], [12, 86, 4]),
    c(Em, [0, 83, 6], [6, 79, 2], [8, 76, 4], [12, 79, 4]), c(Em, [0, 83, 12]),
    c(Am, [0, 84, 4], [4, 83, 2], [6, 81, 2], [8, 84, 4], [12, 81, 4]), c(Em, [0, 83, 4], [4, 79, 4], [8, 76, 4], [12, 79, 4]),
    c(C, [0, 79, 4], [4, 76, 4], [8, 72, 4], [12, 76, 4]), c(B, [0, 75, 4], [4, 78, 4], [8, 83, 8]),
  ],
  toca: (m, s, t, n) => {
    const a = m.acorde, grave = a[0] > 45 ? a[0] - 12 : a[0];
    canta(m, s, (midi, l) => consola(midi, t, l * 0.095, 0.17));
    if (s % 2 === 0) bajo(grave + (s % 4 ? 12 : 0), t, 0.15, 0.42);
    if (s === 0 || s === 6 || s === 12) rasgueo(a, t, 0.13, 0.35);
    if (n >= 8 && s % 2) guitarra(a[1 + ((s >> 1) % 3)] + 12, t, 0.14, 0.3);
    if (s === 0 || s === 8 || s === 10) bombo(t, 0.6);
    if (s === 4 || s === 12) {
      caja(t, 0.35);
      palmas(t, 0.3);
    }
    if (s % 2 === 0) maracas(t, 0.13);
  },
};

export const CANCIONES: Record<string, Cancion> = { sevilla, cordoba, granada, pueblo, colegio, combate };
