/**
 * Qui dit quoi, avec quelle voix. Le jeu, l'enregistrement (scripts/voces.py, par scripts/dichos.ts) et les tests
 * partent d'ici : une réplique ajoutée au contenu apparaît dans la liste, et un test signale qu'il faut l'enregistrer.
 */
import { FALLOS } from './ruta';
import type { Mision, Quartier, Voz } from './quartier';

/** Répliques communes à tous les habitants. */
export const REPASO = { es: '¿Repasamos? Tengo una pregunta para ti.', fr: 'On révise ? J’ai une question pour toi.' };
export const REPASO_ESCRITO = { es: '¿Repasamos? Ahora, por escrito.', fr: 'On révise ? Maintenant, à l’écrit.' };
export const VUELVE = { es: 'Hmm… Vuelve más tarde, por favor.', fr: 'Hmm… Reviens plus tard, s’il te plaît.' };
export const VUELVE_SILENCIO = { es: 'Shhh… Vuelve cuando sepas más.', fr: 'Chut… Reviens quand tu en sauras plus.' };
export const NO_ENTIENDO = { es: 'Perdona, no te entiendo. ¿Lo intentas otra vez?', fr: 'Pardon, je ne te comprends pas. Tu réessaies ?' };

/** Voix qui lit l'album de révision. */
export const VOZ_ALBUM: Voz = 'mujer';

/** Fichier d'une réplique dans public/voces. */
export const archivoDicho = (voz: Voz, es: string) =>
  `${voz}/${es.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-/, '').slice(0, 28).replace(/-$/, '')}.mp3`;

const npcsDe = (m: Mision | undefined) => (m?.pasos ?? []).flatMap(p => ('npc' in p ? [p.npc] : []));

/** Voix de la mission, quand la réplique n'est pas dite par l'habitant à qui on parle (arrivée dans un lieu). */
export const vozDeMision = (q: Quartier, m: Mision): Voz | undefined => {
  const voces = npcsDe(m).map(n => q.npcs[n].voz);
  return voces.find(v => v && v !== 'silencio') ?? voces[0];
};

/** Toutes les répliques à enregistrer, sans doublon. */
export function dichos(q: Quartier): { voz: Voz; es: string }[] {
  const out = new Map<string, { voz: Voz; es: string }>();
  const di = (voz: Voz | undefined, ...textos: ({ es: string } | undefined)[]) => {
    if (voz) for (const t of textos) if (t) out.set(`${voz}|${t.es}`, { voz, es: t.es });
  };
  for (const npc of Object.values(q.npcs)) {
    di(npc.voz, ...npc.dialogo, ...npc.dialogo.flatMap(l => (l.opciones ?? []).map(o => o.respuesta)), npc.gracias);
    if (npc.pregunta) di(npc.voz, REPASO, REPASO_ESCRITO, VUELVE);
  }
  for (const n of q.notions) di(VOZ_ALBUM, ...(n.album ?? []));
  q.misiones.forEach((m, i) => m.pasos.forEach((p, k) => {
    const voz = 'npc' in p ? q.npcs[p.npc].voz : undefined;
    if (p.tipo === 'volver') di(voz, p.texto);
    if (p.tipo === 'responder') di(voz, p.texto, p.gracias, NO_ENTIENDO);
    if (p.tipo === 'prueba') di(voz, p.texto, VUELVE_SILENCIO), di(p.victoria.voz ?? voz, p.victoria);
    if (p.tipo === 'encontrar') di(voz, p.hallado);
    if (p.tipo === 'foto') di(voz, p.texto, ...p.pistas, p.hecha);
    if (p.tipo === 'ordenes') di(voz, p.texto, ...p.rondas, p.hecha);
    if (p.tipo === 'ruta') di(voz, p.texto, ...p.rondas, ...p.rondas.map(r => r.llegada), ...Object.values(FALLOS), p.hecha);
    if (p.tipo === 'ir') di(vozDeMision(q, m), p.llegada);
    if (p.tipo !== 'buscar' && p.tipo !== 'ir' && p.tipo !== 'encontrar') return;
    // un indice est donné par un habitant de cette mission ou de la précédente ; pour retrouver quelqu'un, tous ceux
    // qui ont déjà retrouvé leur voix le répètent (pas ceux qu'on cherche encore)
    const oculto = (n: string) => q.misiones.some((x, j) => x.pasos.some((y, l) => y.tipo === 'encontrar' && y.npc === n && (j > i || (j === i && l >= k))));
    const quienes = [...npcsDe(m), ...npcsDe(q.misiones.find(x => x.id === m.tras)), ...(p.tipo === 'encontrar' ? Object.keys(q.npcs).filter(n => q.npcs[n].pregunta) : [])];
    for (const n of quienes) if (!oculto(n) && q.npcs[n].voz !== 'silencio') di(q.npcs[n].voz, p.pista);
  }));
  return [...out.values()];
}
