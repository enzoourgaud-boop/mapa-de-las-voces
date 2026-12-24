/**
 * Voix espagnole : des phrases enregistrées à l'avance (public/voces, faites par scripts/voces.py),
 * pour ne dépendre d'aucune voix installée sur l'appareil ni d'aucun service en ligne.
 */

import { bajarMusica } from './instrumentos';

/** Fichier d'une phrase. Même règle que `nombre` dans scripts/voces.py. */
export const archivo = (text: string) =>
  text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '.mp3';

let audio: HTMLAudioElement | null = null;

/** Charge un fichier de public/voces. En blob : Safari refuse un son servi par le cache hors ligne (requêtes partielles). */
export async function cargar(fichero: string): Promise<string> {
  const r = await fetch(`voces/${fichero}`);
  if (!r.ok || r.headers.get('content-type')?.includes('html')) throw new Error(`voix absente : ${fichero}`);
  return URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'audio/mpeg' }));
}

/** Lit un son chargé ; `rate` ralentit sans rendre la voix grave. onFail si le son est illisible. */
export function speak(url: string, rate: number, onFail: () => void) {
  stopSpeaking();
  const a = (audio = new Audio(url));
  a.playbackRate = rate;
  a.onplaying = () => bajarMusica(true);
  a.onended = () => bajarMusica(false);
  a.play().catch((e: DOMException) => {
    // NotAllowedError : le navigateur attend un geste, le bouton « Écouter » suffit ; AbortError : on a changé de question
    if (e.name !== 'NotAllowedError' && e.name !== 'AbortError') onFail();
  });
}

export function stopSpeaking() {
  if (!audio) return;
  audio.pause();
  audio = null;
  bajarMusica(false);
}
