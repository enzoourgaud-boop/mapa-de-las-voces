/**
 * Musique et bruitages, fabriqués par le navigateur (Web Audio) : aucun fichier, aucune donnée envoyée.
 * La musique est une boucle originale sur la cadence andalouse (la – sol – fa – mi), une tournure
 * de la musique populaire espagnole, libre de droits ; chaque ville a son tempo et son timbre.
 */

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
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
  o.connect(g).connect(master);
  o.start(at);
  o.stop(at + dur + 0.02);
}

const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

export type Efecto = 'hablar' | 'bien' | 'mal' | 'voz' | 'hallazgo' | 'viaje' | 'victoria';

export function efecto(e: Efecto) {
  const c = ac();
  if (!c || !state.efectos) return;
  const t = c.currentTime;
  const seq: Record<Efecto, [number, number, number][]> = {
    hablar: [[76, 0, 0.06]],
    bien: [[72, 0, 0.1], [76, 0.08, 0.1], [79, 0.16, 0.2]],
    mal: [[64, 0, 0.15], [60, 0.14, 0.3]],
    voz: [[72, 0, 0.12], [76, 0.1, 0.12], [79, 0.2, 0.12], [84, 0.3, 0.4]],
    hallazgo: [[79, 0, 0.08], [84, 0.08, 0.25]],
    viaje: [[67, 0, 0.15], [71, 0.15, 0.15], [74, 0.3, 0.15], [79, 0.45, 0.4]],
    victoria: [[60, 0, 0.15], [64, 0.12, 0.15], [67, 0.24, 0.15], [72, 0.36, 0.5], [76, 0.36, 0.5]],
  };
  for (const [m, d, l] of seq[e]) note(hz(m), t + d, l, 'square', 0.25);
}

/** Les trois villes : tempo (pas en secondes), registre, timbre de l'arpège. */
const ESTILOS: Record<string, { paso: number; base: number; tipo: OscillatorType }> = {
  sevilla: { paso: 0.22, base: 57, tipo: 'triangle' },
  cordoba: { paso: 0.26, base: 55, tipo: 'sine' },
  granada: { paso: 0.3, base: 52, tipo: 'triangle' },
  combate: { paso: 0.14, base: 45, tipo: 'square' },
};
// cadence andalouse en la mineur : la m – sol – fa – mi (accord de mi majeur), demi-tons depuis la base
const ACORDES = [[0, 3, 7], [-2, 2, 5], [-4, 0, 3], [-5, -1, 2]];
const ARPEGIO = [0, 1, 2, 1, 0, 2, 1, 2];

/** Lance (ou change) la musique d'une ville ; ne fait rien si la musique est coupée. */
export function musica(mapa: string | null) {
  if (loop) clearInterval(loop);
  loop = null;
  playing = mapa;
  const c = ac();
  if (!c || !mapa || !state.musica) return;
  const e = ESTILOS[mapa] ?? ESTILOS.sevilla;
  let step = 0;
  const tick = () => {
    // tant que le navigateur n'a pas autorisé le son (avant le premier clic), on n'empile pas de notes
    if (c.state !== 'running') return;
    const t = c.currentTime + 0.05;
    const chord = ACORDES[Math.floor(step / 8) % ACORDES.length];
    const i = step % 8;
    note(hz(e.base + 12 + chord[ARPEGIO[i]]), t, e.paso * 1.6, e.tipo, 0.22);
    if (i === 0) note(hz(e.base - 12 + chord[0]), t, e.paso * 7, 'sine', 0.35);
    if (i === 4) note(hz(e.base + chord[2]), t, e.paso * 3, 'sine', 0.15);
    step++;
  };
  tick();
  loop = setInterval(tick, e.paso * 1000);
}

export function setSonido(s: { musica: boolean; efectos: boolean }) {
  const before = state.musica;
  state.musica = s.musica;
  state.efectos = s.efectos;
  if (before !== s.musica) musica(playing);
}
