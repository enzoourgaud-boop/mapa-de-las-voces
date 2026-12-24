/**
 * Les instruments, fabriqués par le navigateur (Web Audio) : aucun fichier, aucune donnée envoyée.
 * Musique : instrument → côté (gauche, centre, droite) → sala (réverbération) → musBus → master.
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
/** Bus de la musique (entre la musique et master) : on le baisse quand une voix lit l'espagnol, sans toucher au réglage. */
let musBus: GainNode | null = null;
type Lado = 'izq' | 'centro' | 'der';
let lados: Record<Lado, AudioNode> | null = null;

export function ac(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.18;
    master.connect(ctx.destination);
    musBus = ctx.createGain();
    musBus.connect(master);
    const sala = ctx.createGain(), eco = ctx.createConvolver(), humedo = ctx.createGain();
    eco.buffer = patio(ctx);
    humedo.gain.value = 0.3;
    sala.connect(musBus);
    sala.connect(eco).connect(humedo).connect(musBus);
    const lado = (pan: number) => {
      const p = ctx!.createStereoPanner();
      p.pan.value = pan;
      p.connect(sala);
      return p;
    };
    lados = { izq: lado(-0.35), centro: sala, der: lado(0.3) };
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** L'écho d'un patio : un bruit qui s'éteint en une seconde, de plus en plus sourd. */
function patio(c: AudioContext) {
  const n = Math.floor(c.sampleRate * 1.1), b = c.createBuffer(2, n, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    let y = 0;
    for (let i = 0; i < n; i++) {
      y += (Math.random() * 2 - 1 - y) * (0.5 - 0.4 * (i / n));
      d[i] = y * Math.exp((-6 * i) / n);
    }
  }
  return b;
}

/** Une voix lit une phrase espagnole : la musique descend (vite), puis remonte (doucement) pour bien entendre. */
export function bajarMusica(on: boolean) {
  if (!ctx || !musBus) return;
  const g = musBus.gain, t = ctx.currentTime;
  g.cancelScheduledValues(t);
  g.setValueAtTime(g.value, t);
  g.linearRampToValueAtTime(on ? 0.25 : 1, t + (on ? 0.15 : 0.5));
}

export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

/** Bip des bruitages (hors musique). */
export function note(freq: number, at: number, dur: number, type: OscillatorType = 'triangle', vol = 0.5) {
  const c = ac();
  if (!c || !master) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, at + dur);
  o.connect(g).connect(master);
  o.start(at);
  o.stop(at + dur + 0.02);
}

/** Cordes déjà calculées, une par hauteur. */
const cuerdas = new Map<number, { buffer: AudioBuffer; rate: number }>();
/** Corde de guitare (Karplus-Strong) : un bruit bref tourne en boucle et s'use, comme une vraie corde pincée. */
function cuerda(c: AudioContext, midi: number) {
  let k = cuerdas.get(midi);
  if (!k) {
    const sr = c.sampleRate, N = Math.round(sr / hz(midi) - 0.5), n = Math.floor(sr * 1.8);
    const buffer = c.createBuffer(1, n, sr), d = buffer.getChannelData(0);
    let y = 0, max = 0;
    for (let i = 0; i <= N; i++) d[i] = y += (Math.random() * 2 - 1 - y) * 0.45; // attaque douce : corde en nylon
    const pua = Math.max(1, Math.floor(N / 5)); // pincée au cinquième de la corde
    for (let i = N; i >= pua; i--) d[i] -= d[i - pua];
    const uso = 0.001 ** (1 / (hz(midi) * (midi < 55 ? 3.5 : 2.2)));
    for (let i = N + 1; i < n; i++) d[i] = uso * 0.5 * (d[i - N] + d[i - N - 1]);
    for (let i = 0; i < n; i++) max = Math.max(max, Math.abs(d[i]));
    for (let i = 0; i < n; i++) d[i] /= max;
    cuerdas.set(midi, (k = { buffer, rate: (hz(midi) * (N + 0.5)) / sr }));
  }
  return k;
}
export function guitarra(midi: number, at: number, vol = 0.3, dur = 1.2, lado: Lado = 'izq') {
  const c = ac();
  if (!c || !lados) return;
  const k = cuerda(c, midi);
  suena(c, k.buffer, k.rate, at, vol, dur, lado);
}
function suena(c: AudioContext, buffer: AudioBuffer, rate: number, at: number, vol: number, dur: number, lado: Lado) {
  const s = c.createBufferSource(), g = c.createGain();
  s.buffer = buffer;
  s.playbackRate.value = rate;
  g.gain.setValueAtTime(vol, at);
  g.gain.setValueAtTime(vol, at + dur * 0.7);
  g.gain.linearRampToValueAtTime(0, at + dur);
  s.connect(g).connect(lados![lado]);
  s.start(at);
  s.stop(at + dur + 0.02);
}
const rasgueos = new Map<string, AudioBuffer>();
/** Rasgueado : les cordes grattées l'une après l'autre, très vite. Mélangées une fois pour toutes : six fois moins de calcul. */
export function rasgueo(acorde: number[], at: number, vol: number, dur = 0.5) {
  const c = ac();
  if (!c || !lados) return;
  const id = acorde.join();
  let b = rasgueos.get(id);
  if (!b) {
    b = c.createBuffer(1, Math.floor(c.sampleRate * 0.6), c.sampleRate);
    const d = b.getChannelData(0);
    acorde.forEach((m, k) => {
      const { buffer, rate } = cuerda(c, m), x = buffer.getChannelData(0), ini = Math.floor(k * 0.012 * c.sampleRate);
      for (let i = ini; i < d.length; i++) {
        const p = (i - ini) * rate, j = Math.floor(p);
        d[i] += x[j] + (x[j + 1] - x[j]) * (p - j);
      }
    });
    rasgueos.set(id, b);
  }
  suena(c, b, 1, at, vol, dur, 'izq');
}

/** Son tenu : attaque, tenue, extinction ; le vibrato arrive après l'attaque, comme quand on souffle. */
function voz(partes: [OscillatorType, number, number][], midi: number, at: number, dur: number, vol: number, corte: number, vibra: number) {
  const c = ac();
  if (!c || !lados) return;
  const g = c.createGain(), f = c.createBiquadFilter(), prof = c.createGain(), fin = at + dur;
  const vibrato = dur > 0.35; // sur une note plus courte, il ne s'entend pas
  const ataque = Math.min(0.05, dur / 4);
  f.type = 'lowpass';
  f.frequency.value = corte;
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + ataque);
  g.gain.setValueAtTime(vol, at + dur * 0.75);
  g.gain.linearRampToValueAtTime(0, fin + 0.06);
  if (vibrato) {
    const lfo = c.createOscillator();
    lfo.frequency.value = 5.2;
    prof.gain.setValueAtTime(0, at);
    prof.gain.linearRampToValueAtTime(vibra, at + 0.35);
    lfo.connect(prof);
    lfo.start(at);
    lfo.stop(fin + 0.08);
  }
  for (const [tipo, mult, nivel] of partes) {
    const o = c.createOscillator(), n = c.createGain();
    o.type = tipo;
    o.frequency.value = hz(midi) * mult;
    n.gain.value = nivel;
    if (vibrato) {
      o.detune.automationRate = 'k-rate'; // beaucoup moins de calcul, même vibrato à l'oreille
      prof.connect(o.detune);
    }
    o.connect(n).connect(f);
    o.start(at);
    o.stop(fin + 0.08);
  }
  f.connect(g).connect(lados.der);
}
export const flauta = (midi: number, at: number, dur: number, vol: number) =>
  voz([['sine', 1, 0.8], ['triangle', 2, 0.12], ['sine', 3, 0.05]], midi, at, dur, vol, 4000, 14);
/** Mélodie du combat : deux ondes carrées à peine désaccordées, adoucies. */
export const consola = (midi: number, at: number, dur: number, vol: number) =>
  voz([['square', 1, 0.6], ['square', 1.006, 0.4]], midi, at, dur, vol, 3200, 8);

/** Lame de marimba : une note ronde et le « toc » de la mailloche. */
export function marimba(midi: number, at: number, vol: number) {
  const c = ac();
  if (!c || !lados) return;
  for (const [mult, nivel, dur] of [[1, 1, 0.7], [4, 0.25, 0.12]]) {
    const o = c.createOscillator(), g = c.createGain();
    o.frequency.value = hz(midi) * mult;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vol * nivel, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, at + dur);
    o.connect(g).connect(lados.der);
    o.start(at);
    o.stop(at + dur + 0.02);
  }
}
/** Contrebasse : ronde, au centre. */
export function bajo(midi: number, at: number, dur: number, vol = 0.4) {
  const c = ac();
  if (!c || !musBus) return;
  const o = c.createOscillator(), g = c.createGain();
  o.type = 'triangle';
  o.frequency.value = hz(midi);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.012);
  g.gain.exponentialRampToValueAtTime(vol * 0.3, at + dur);
  g.gain.linearRampToValueAtTime(0, at + dur + 0.04);
  o.connect(g).connect(musBus);
  o.start(at);
  o.stop(at + dur + 0.06);
}

let bruit: AudioBuffer | null = null;
function ruido(c: AudioContext) {
  if (!bruit) {
    bruit = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = bruit.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return bruit;
}
/** Coup de bruit filtré : palmas, cajón, caisse claire, maracas. */
function golpe(at: number, tipo: BiquadFilterType, freq: number, dur: number, vol: number) {
  const c = ac();
  if (!c || !lados) return;
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = ruido(c);
  f.type = tipo;
  f.frequency.value = freq;
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.001, at + dur);
  s.connect(f).connect(g).connect(lados.centro);
  s.start(at, Math.random() * 0.5);
  s.stop(at + dur + 0.02);
}
/** Souffle : le filtre glisse d'une hauteur à l'autre, le son enfle puis retombe (un mot lancé, un « shhh »). */
export function soplo(at: number, dur: number, de: number, a: number, vol: number) {
  const c = ac();
  if (!c || !lados) return;
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = ruido(c);
  f.type = 'bandpass';
  f.frequency.setValueAtTime(de, at);
  f.frequency.exponentialRampToValueAtTime(a, at + dur);
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + dur * 0.4);
  g.gain.linearRampToValueAtTime(0, at + dur);
  s.connect(f).connect(g).connect(lados.centro);
  s.start(at);
  s.stop(at + dur + 0.02);
}
export const palmas = (at: number, vol: number) => golpe(at, 'bandpass', 1900, 0.06, vol);
export const maracas = (at: number, vol: number) => golpe(at, 'highpass', 6500, 0.04, vol);
export const caja = (at: number, vol: number) => golpe(at, 'bandpass', 1500, 0.12, vol);
/** Grosse caisse, ou grave du cajón : une sinusoïde qui plonge. */
export function bombo(at: number, vol = 0.7, freq = 150) {
  const c = ac();
  if (!c || !musBus) return;
  const o = c.createOscillator(), g = c.createGain();
  o.frequency.setValueAtTime(freq, at);
  o.frequency.exponentialRampToValueAtTime(freq / 3, at + 0.12);
  g.gain.setValueAtTime(vol, at);
  g.gain.exponentialRampToValueAtTime(0.001, at + 0.18);
  o.connect(g).connect(musBus);
  o.start(at);
  o.stop(at + 0.2);
}
