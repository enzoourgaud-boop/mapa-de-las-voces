/** Bruitages, et lecture des musiques de canciones.ts avec les instruments d'instrumentos.ts. */

import { CANCIONES } from './canciones';
import { ac, bombo, caja, flauta, hz, marimba, note, rasgueo, soplo } from './instrumentos';

const state = { musica: true, efectos: true };
let loop: ReturnType<typeof setInterval> | null = null;
let playing: string | null = null;
/** Mesure où chaque morceau s'est arrêté : après un combat, il reprend là au lieu de recommencer. */
const parada: Record<string, number> = {};

export type Efecto = 'hablar' | 'bien' | 'mal' | 'voz' | 'hallazgo' | 'viaje' | 'victoria' | 'choque' | 'combate' | 'foto' | 'golpe' | 'golpazo' | 'cae' | 'ataque' | 'foto';

export function efecto(e: Efecto) {
  const c = ac();
  if (!c || !state.efectos) return;
  const t = c.currentTime;
  // contre un mur : un « toc » sourd et bref, pas une note
  if (e === 'choque') return note(hz(42 + Math.random() * 2), t, 0.07, 'triangle', 0.35); // un peu différent à chaque fois
  // les coups d'un combat : les instants sont ceux des animations de mundo.css (lancer 0,1 s, choc 0,6 s, chute 1,15 s)
  const lames = (at: number, paso: number, ...midi: number[]) => midi.forEach((m, i) => marimba(m, at + i * paso, 0.7));
  const k = 0.9 + Math.random() * 0.2; // jamais deux fois tout à fait le même coup
  switch (e) {
    case 'combate': return [0, 0.14, 0.28].forEach((d, i) => { rasgueo([45, 52, 57, 60, 64], t + d, 0.4 + i * 0.1); bombo(t + d, 0.8, 110); });
    case 'foto': return caja(t, 0.5), caja(t + 0.09, 0.8), soplo(t + 0.12, 0.35, 3000, 7000, 0.25);
    case 'golpe': return soplo(t + 0.1, 0.45, 500, 2600, 0.7), lames(t, 0.07, 84, 88, 91), caja(t + 0.6, 0.6), bombo(t + 0.6, 1, 190 * k);
    case 'golpazo': return soplo(t + 0.1, 0.45, 400, 3200, 0.9), lames(t, 0.055, 79, 84, 88, 91, 96), caja(t + 0.6, 0.9), bombo(t + 0.6, 1.3, 230 * k), bombo(t + 0.7, 0.8, 140);
    // il se tait pour de bon, puis la voix remonte
    case 'cae': return soplo(t + 1.15, 0.5, 2400, 300, 0.8), rasgueo([48, 55, 60, 64, 67], t + 1.6, 0.6, 0.6), lames(t + 1.6, 0.09, 72, 76, 79, 84), flauta(91, t + 1.95, 0.7, 0.35);
    case 'ataque': return soplo(t + 0.05, 0.5, 5200, 3400, 0.8), bombo(t + 0.5, 1.2, 105), lames(t + 0.5, 0.13, 64, 58);
  }
  const seq: Record<Exclude<Efecto, 'choque' | 'combate' | 'foto' | 'golpe' | 'golpazo' | 'cae' | 'ataque'>, [number, number, number][]> = {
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

/** Lance (ou change) la musique d'une ville ou du combat ; ne fait rien si la musique est coupée. */
export function musica(id: string | null) {
  if (loop) clearInterval(loop);
  loop = null;
  playing = id;
  const c = ac();
  if (!c || !id || !state.musica) return;
  const song = CANCIONES[id] ?? CANCIONES.sevilla;
  let i = (parada[id] ?? 0) * song.pulsos, t = c.currentTime + 0.1;
  // on programme les notes un peu à l'avance : le rythme reste régulier même si la page est occupée
  const tick = () => {
    // tant que le navigateur n'a pas autorisé le son (avant le premier clic), on n'empile pas de notes
    if (c.state !== 'running') return;
    if (t < c.currentTime) t = c.currentTime + 0.05;
    while (t < c.currentTime + 0.3) {
      const n = Math.floor(i / song.pulsos) % song.compases.length;
      parada[id] = n;
      song.toca(song.compases[n], i % song.pulsos, t, n);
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
