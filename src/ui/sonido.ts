/**
 * Musique et bruitages, fabriqués par le navigateur (Web Audio) : aucun fichier, aucune donnée envoyée.
 * Les musiques sont des compositions originales : une bulería (rythme flamenco à 12 temps) pour Sevilla,
 * des arpèges sur la cadence andalouse pour Córdoba et Granada, un thème de combat façon console portable.
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
/** Bus de la musique (entre la musique et master) : on le baisse quand une voix lit l'espagnol, sans toucher au réglage. */
let musBus: GainNode | null = null;
/** Où jouent les notes en cours : le bus musique pendant un morceau, sinon master (bruitages). */
let out: AudioNode | null = null;
const state = { musica: true, efectos: true };
let loop: ReturnType<typeof setInterval> | null = null;
let playing: string | null = null;

function ac(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.18;
    master.connect(ctx.destination);
    musBus = ctx.createGain();
    musBus.connect(master);
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function note(freq: number, at: number, dur: number, type: OscillatorType = 'triangle', vol = 0.5) {
  const c = ac();
  if (!c || !master) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, at + dur);
  o.connect(g).connect(out ?? master);
  o.start(at);
  o.stop(at + dur + 0.02);
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export type Efecto = 'hablar' | 'bien' | 'mal' | 'voz' | 'hallazgo' | 'viaje' | 'victoria' | 'choque';

export function efecto(e: Efecto) {
  const c = ac();
  if (!c || !state.efectos) return;
  const t = c.currentTime;
  // contre un mur : un « toc » sourd et bref, pas une note
  if (e === 'choque') return note(hz(42 + Math.random() * 2), t, 0.07, 'triangle', 0.35); // un peu différent à chaque fois
  const seq: Record<Efecto, [number, number, number][]> = {
    hablar: [[76, 0, 0.06]],
    bien: [[72, 0, 0.1], [76, 0.08, 0.1], [79, 0.16, 0.2]],
    mal: [[64, 0, 0.15], [60, 0.14, 0.3]],
    voz: [[72, 0, 0.12], [76, 0.1, 0.12], [79, 0.2, 0.12], [84, 0.3, 0.4]],
    hallazgo: [[79, 0, 0.08], [84, 0.08, 0.25]],
    viaje: [[67, 0, 0.15], [71, 0.15, 0.15], [74, 0.3, 0.15], [79, 0.45, 0.4]],
    choque: [],
    victoria: [[60, 0, 0.15], [64, 0.12, 0.15], [67, 0.24, 0.15], [72, 0.36, 0.5], [76, 0.36, 0.5]],
  };
  for (const [m, d, l] of seq[e]) note(hz(m), t + d, l, 'square', 0.25);
}

/** Instruments de la musique (en plus de `note`, qui sert d'arpège doux). */
let bruit: AudioBuffer | null = null;
function ruido(c: AudioContext) {
  if (!bruit) {
    bruit = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = bruit.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return bruit;
}
/** Corde pincée : timbre riche qu'un filtre assombrit très vite, comme une guitare. */
function guitarra(freq: number, at: number, vol = 0.3, dur = 0.9) {
  const c = ac();
  if (!c || !master) return;
  const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
  o.type = 'sawtooth';
  o.frequency.value = freq;
  f.type = 'lowpass';
  f.frequency.setValueAtTime(Math.min(5000, freq * 8), at);
  f.frequency.exponentialRampToValueAtTime(Math.max(200, freq * 1.5), at + 0.25);
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.001, at + dur);
  o.connect(f).connect(g).connect(out ?? master);
  o.start(at);
  o.stop(at + dur + 0.02);
}
/** Coup de bruit filtré : palmas, caisse claire, charleston. */
function golpe(at: number, tipo: BiquadFilterType, freq: number, dur: number, vol: number) {
  const c = ac();
  if (!c || !master) return;
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = ruido(c);
  f.type = tipo;
  f.frequency.value = freq;
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.001, at + dur);
  s.connect(f).connect(g).connect(out ?? master);
  s.start(at, Math.random() * 0.5);
  s.stop(at + dur + 0.02);
}
/** Grosse caisse : une sinusoïde qui plonge. */
function bombo(at: number, vol = 0.7) {
  const c = ac();
  if (!c || !master) return;
  const o = c.createOscillator(), g = c.createGain();
  o.frequency.setValueAtTime(150, at);
  o.frequency.exponentialRampToValueAtTime(40, at + 0.12);
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.001, at + 0.18);
  o.connect(g).connect(out ?? master);
  o.start(at);
  o.stop(at + 0.2);
}
/** Note tenue (mélodie de jeu vidéo) : le son reste plein puis s'arrête net. */
function tenue(freq: number, at: number, dur: number, type: OscillatorType, vol: number) {
  const c = ac();
  if (!c || !master) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol, at);
  g.gain.setValueAtTime(vol, at + dur * 0.85);
  g.gain.linearRampToValueAtTime(0, at + dur);
  o.connect(g).connect(out ?? master);
  o.start(at);
  o.stop(at + dur + 0.02);
}

/** Un morceau : durée d'un pas (s), nombre de pas avant de boucler, ce qui sonne au pas i. */
export interface Cancion { paso: number; largo: number; toca: (i: number, t: number) => void }

// cadence andalouse en la mineur : la m – sol – fa – mi (accord de mi majeur), demi-tons depuis la base
const ACORDES = [[0, 3, 7], [-2, 2, 5], [-4, 0, 3], [-5, -1, 2]];
const ARPEGIO = [0, 1, 2, 1, 0, 2, 1, 2];
/** L'arpège calme de Córdoba et de Granada. */
const arpegio = (paso: number, base: number, tipo: OscillatorType): Cancion => ({
  paso,
  largo: 32,
  toca: (step, t) => {
    const chord = ACORDES[Math.floor(step / 8)];
    const i = step % 8;
    note(hz(base + 12 + chord[ARPEGIO[i]]), t, paso * 1.6, tipo, 0.22);
    if (i === 0) note(hz(base - 12 + chord[0]), t, paso * 7, 'sine', 0.35);
    if (i === 4) note(hz(base + chord[2]), t, paso * 3, 'sine', 0.15);
  },
});

/*
 * Sevilla : une bulería originale. Compás de 12 temps (12, 1, 2 … 11) accentué sur 12, 3, 6, 8 et 10 :
 * rasgueados de guitare et palmas sur les accents, sur la cadence andalouse ; une falseta (mélodie)
 * au premier tour, la guitare seule au second.
 */
const ACENTOS = new Set([0, 3, 6, 8, 10]);
const GUITARRA = [[45, 52, 57, 60, 64], [43, 47, 50, 55, 59], [41, 48, 53, 57, 60], [40, 47, 52, 56, 59, 64]];
const _ = null;
const FALSETA = [
  [76, _, 77, 76, 74, 72, _, 71, 72, _, 69, _],
  [74, _, 76, 74, 72, 71, _, 69, 71, _, 67, _],
  [72, _, 74, 72, 71, 69, _, 68, 69, _, 65, _],
  [68, 69, 71, 72, 71, 69, _, 68, _, 64, _, _],
];
const sevilla: Cancion = {
  paso: 0.19,
  largo: 12 * 8,
  toca: (i, t) => {
    const compas = Math.floor(i / 12), b = i % 12, acorde = GUITARRA[compas % 4];
    const melodia = compas < 4 ? FALSETA[compas][b] : null;
    if (b === 0) guitarra(hz(acorde[0]), t, 0.35, 1.6);
    if (ACENTOS.has(b)) {
      // rasgueado : les cordes grattées l'une après l'autre, très vite
      acorde.forEach((m, k) => guitarra(hz(m), t + k * 0.012, melodia ? 0.1 : 0.16, 0.5));
      golpe(t, 'bandpass', 1800, 0.07, 0.5);
    } else golpe(t, 'bandpass', 2200, 0.04, 0.12);
    if (melodia) guitarra(hz(melodia), t, 0.32, 0.6);
    else if (compas >= 4 && b === 11) guitarra(hz(acorde[acorde.length - 1] + 12), t, 0.18, 0.4);
  },
};

/*
 * Combat : un thème original façon console portable. Mi mineur, 16 doubles croches par mesure :
 * mélodie en signal carré, arpège rapide, basse qui saute d'octave, batterie de bruit.
 */
type Nota = [paso: number, midi: number, largo: number];
const COMBATE: { bajo: number; acorde: number[]; lead: Nota[] }[] = [
  { bajo: 40, acorde: [64, 67, 71], lead: [[0, 71, 2], [2, 76, 2], [4, 79, 4], [8, 78, 2], [10, 76, 2], [12, 74, 2], [14, 76, 2]] },
  { bajo: 36, acorde: [60, 64, 67], lead: [[0, 72, 4], [4, 76, 2], [6, 79, 2], [8, 84, 4], [12, 83, 2], [14, 79, 2]] },
  { bajo: 38, acorde: [62, 66, 69], lead: [[0, 78, 2], [2, 74, 2], [4, 78, 2], [6, 81, 2], [8, 79, 4], [12, 78, 2], [14, 76, 2]] },
  { bajo: 35, acorde: [59, 63, 66], lead: [[0, 75, 6], [6, 71, 2], [8, 75, 2], [10, 78, 2], [12, 83, 4]] },
  { bajo: 40, acorde: [64, 67, 71], lead: [[0, 71, 2], [2, 76, 2], [4, 79, 4], [8, 78, 2], [10, 76, 2], [12, 74, 2], [14, 76, 2]] },
  { bajo: 36, acorde: [60, 64, 67], lead: [[0, 79, 2], [2, 76, 2], [4, 72, 2], [6, 76, 2], [8, 79, 4], [12, 81, 2], [14, 79, 2]] },
  { bajo: 33, acorde: [57, 60, 64], lead: [[0, 76, 4], [4, 72, 2], [6, 76, 2], [8, 81, 4], [12, 79, 2], [14, 78, 2]] },
  { bajo: 35, acorde: [59, 63, 66], lead: [[0, 75, 4], [4, 78, 4], [8, 71, 4], [12, 83, 2], [14, 81, 2]] },
];
const combate: Cancion = {
  paso: 0.1,
  largo: 16 * COMBATE.length,
  toca: (i, t) => {
    const m = COMBATE[Math.floor(i / 16)], s = i % 16, p = 0.1;
    for (const [at, midi, len] of m.lead) if (at === s) tenue(hz(midi), t, len * p * 0.95, 'square', 0.16);
    note(hz(m.acorde[[0, 1, 2, 1][s % 4]] - 12), t, p * 0.9, 'square', 0.07);
    if (s % 2 === 0) tenue(hz(m.bajo + (s % 4 ? 12 : 0)), t, p * 1.8, 'triangle', 0.45);
    if (s === 0 || s === 8 || s === 10) bombo(t);
    if (s === 4 || s === 12) golpe(t, 'bandpass', 1500, 0.12, 0.45);
    if (s % 2 === 0) golpe(t, 'highpass', 7000, 0.03, 0.18);
  },
};

export const CANCIONES: Record<string, Cancion> = {
  sevilla,
  cordoba: arpegio(0.26, 55, 'sine'),
  granada: arpegio(0.3, 52, 'triangle'),
  // 5e La familia : le quartier de Lucía, un arpège plus vif et plus aigu
  pueblo: arpegio(0.2, 60, 'triangle'),
  colegio: arpegio(0.22, 64, 'sine'),
  combate,
};

/** Lance (ou change) la musique d'une ville ou du combat ; ne fait rien si la musique est coupée. */
export function musica(id: string | null) {
  if (loop) clearInterval(loop);
  loop = null;
  playing = id;
  const c = ac();
  if (!c || !id || !state.musica) return;
  const song = CANCIONES[id] ?? sevilla;
  let i = 0, t = c.currentTime + 0.1;
  // on programme les notes un peu à l'avance : le rythme reste régulier même si la page est occupée
  const tick = () => {
    // tant que le navigateur n'a pas autorisé le son (avant le premier clic), on n'empile pas de notes
    if (c.state !== 'running') return;
    if (t < c.currentTime) t = c.currentTime + 0.05;
    while (t < c.currentTime + 0.3) {
      out = musBus;
      song.toca(i % song.largo, t);
      out = null;
      i++;
      t += song.paso;
    }
  };
  tick();
  loop = setInterval(tick, 60);
}

export function setSonido(s: { musica: boolean; efectos: boolean }) {
  const before = state.musica;
  state.musica = s.musica;
  state.efectos = s.efectos;
  if (before !== s.musica) musica(playing);
}

/** Une voix lit une phrase espagnole : la musique descend (vite), puis remonte (doucement) pour bien entendre. */
export function bajarMusica(on: boolean) {
  if (!ctx || !musBus) return;
  const g = musBus.gain, t = ctx.currentTime;
  g.cancelScheduledValues(t);
  g.setValueAtTime(g.value, t);
  g.linearRampToValueAtTime(on ? 0.25 : 1, t + (on ? 0.15 : 0.5));
}
