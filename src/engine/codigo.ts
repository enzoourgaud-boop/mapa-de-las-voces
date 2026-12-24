/**
 * Code de sauvegarde et de bilan : 22 caractères à recopier (ou à photographier).
 * - L'élève le saisit sur un autre appareil pour retrouver sa progression (voix, missions, objets, os, villes ouvertes).
 * - Le professeur le colle dans sa page pour voir où en est l'élève et quelles notions il rate.
 * Aucune donnée personnelle : seulement la progression, des compteurs et la date. Alphabet de Crockford (pas de I, L, O, U),
 * somme de contrôle contre les fautes de recopie.
 */
import type { Save } from './progress';
import type { Question } from './schema';
import type { Quartier } from './quartier';

const ALPHA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const EPOCH = Date.UTC(2026, 0, 1);
const DAY = 86400000;
/** Limites du code : un quartier doit tenir dedans (vérifié par les tests). */
export const LIMITS = { mapas: 4, voces: 8, misiones: 8, pasos: 7, quitados: 12, notions: 12 };

const LAYOUT: [string, number][] = [
  ['version', 3], ['quartier', 8], ['mapa', 2], ['voces', 8], ['misiones', 21], ['quitados', 12], ['huesos', 6],
  ['done', 8], ['missed', 7], ['notions', 12], ['day', 12],
];
const DATA_BITS = LAYOUT.reduce((n, [, b]) => n + b, 0); // 99
/** 99 + 8 de contrôle + 3 pour la huitième mission (toujours à 0 dans les anciens codes) = 22 caractères × 5 bits. */
const TOTAL_BITS = 110;
const OCTAVA = BigInt(DATA_BITS + 8);

export interface Bilan {
  mapa: string;
  voces: string[];
  /** Étapes faites par mission. */
  misiones: Record<string, number>;
  quitados: string[];
  huesos: number;
  /** Questions réussies, et ratées pas encore rattrapées. */
  done: number;
  missed: number;
  /** Notions des questions ratées. */
  notions: string[];
  date: Date;
}

/** Ordres fixes : habitants qui ont une voix à rendre, choses qui disparaissent (objets trouvés, Silencio vaincu). */
export function orders(q: Quartier, objetos: string[]) {
  const voces = Object.keys(q.npcs).filter(n => q.npcs[n].pregunta);
  const pruebas = q.misiones.flatMap(m => m.pasos).flatMap(p => (p.tipo === 'prueba' ? [p.npc] : []));
  return { voces, quitados: [...objetos, ...pruebas], misiones: q.misiones.map(m => m.id), notions: q.notions.map(n => n.id), mapas: q.mapas.map(m => m.id) };
}

function tag(id: string): number {
  let h = 11;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) & 0xff;
  return h;
}
/** La huitième mission entre dans le contrôle ; à 0, il est celui des anciens codes. */
function checksum(v: bigint, octava: number): number {
  let c = 0x3c;
  for (let i = 0; i < DATA_BITS; i += 8) c = (c * 33 + Number((v >> BigInt(i)) & 0xffn)) & 0xff;
  return c ^ (octava * 37);
}
const mask = (all: string[], on: string[]) => all.reduce((m, x, i) => (on.includes(x) ? m | (1 << i) : m), 0);
const unmask = (all: string[], m: number) => all.filter((_, i) => m & (1 << i));

export function encodeCodigo(q: Quartier, objetos: string[], s: Save, questions: Question[], now = new Date()): string {
  const o = orders(q, objetos);
  const byId = new Map(questions.map(x => [x.id, x]));
  const notions = [...new Set(s.missed.flatMap(id => byId.get(id)?.notions ?? []))];
  const pasos = (id: string) => Math.min(7, s.misiones[id] ?? 0);
  const octava = pasos(o.misiones[7]);
  const vals: Record<string, number> = {
    version: 1,
    quartier: tag(`${q.nivel}/${q.id}`),
    mapa: Math.max(0, o.mapas.indexOf(s.mapa ?? '')),
    voces: mask(o.voces, s.voces),
    misiones: o.misiones.reduce((m, id, i) => (i < 7 ? m | (pasos(id) << (3 * i)) : m), 0),
    quitados: mask(o.quitados, s.cogidos),
    huesos: Math.min(63, s.huesos),
    done: Math.min(255, s.done.length),
    missed: Math.min(127, s.missed.length),
    notions: mask(o.notions, notions),
    day: Math.max(0, Math.floor((now.getTime() - EPOCH) / DAY)) % 4096,
  };
  let v = 0n, shift = 0n;
  for (const [k, b] of LAYOUT) {
    v |= (BigInt(vals[k] >>> 0) & ((1n << BigInt(b)) - 1n)) << shift;
    shift += BigInt(b);
  }
  v |= (BigInt(checksum(v, octava)) << BigInt(DATA_BITS)) | (BigInt(octava) << OCTAVA);
  let out = '';
  for (let i = 0; i < TOTAL_BITS / 5; i++) out += ALPHA[Number((v >> BigInt(i * 5)) & 31n)];
  return out.match(/.{1,5}/g)!.join('-');
}

export type Decoded = { ok: true; bilan: Bilan } | { ok: false; error: string };

export function decodeCodigo(q: Quartier, objetos: string[], code: string): Decoded {
  const clean = code.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1').replace(/U/g, 'V');
  if (clean.length !== TOTAL_BITS / 5) return { ok: false, error: `Le code doit faire ${TOTAL_BITS / 5} caractères (sans compter les tirets).` };
  let v = 0n;
  for (let i = 0; i < clean.length; i++) {
    const n = ALPHA.indexOf(clean[i]);
    if (n < 0) return { ok: false, error: `Caractère inconnu : « ${clean[i]} ».` };
    v |= BigInt(n) << BigInt(i * 5);
  }
  const data = v & ((1n << BigInt(DATA_BITS)) - 1n);
  const octava = Number((v >> OCTAVA) & 7n);
  if (Number((v >> BigInt(DATA_BITS)) & 0xffn) !== checksum(data, octava)) return { ok: false, error: 'Code invalide : il y a sans doute une faute de recopie.' };
  const vals: Record<string, number> = {};
  let shift = 0n;
  for (const [k, b] of LAYOUT) {
    vals[k] = Number((data >> shift) & ((1n << BigInt(b)) - 1n));
    shift += BigInt(b);
  }
  if (vals.version !== 1) return { ok: false, error: 'Version de code inconnue.' };
  if (vals.quartier !== tag(`${q.nivel}/${q.id}`)) return { ok: false, error: 'Ce code vient d’un autre quartier du jeu.' };
  const o = orders(q, objetos);
  return {
    ok: true,
    bilan: {
      mapa: o.mapas[vals.mapa] ?? o.mapas[0],
      voces: unmask(o.voces, vals.voces),
      misiones: Object.fromEntries(o.misiones.map((id, i) => [id, i < 7 ? (vals.misiones >> (3 * i)) & 7 : octava]).filter(([, n]) => n)),
      quitados: unmask(o.quitados, vals.quitados),
      huesos: vals.huesos,
      done: vals.done,
      missed: vals.missed,
      notions: unmask(o.notions, vals.notions),
      date: new Date(EPOCH + vals.day * DAY),
    },
  };
}

/** Rebâtit une sauvegarde à partir d'un code (les questions déjà vues ne sont pas dans le code : elles pourront revenir). */
export function saveFromBilan(q: Quartier, b: Bilan): Save {
  const abiertos = [q.mapas[0].id, ...q.misiones.filter(m => (b.misiones[m.id] ?? 0) >= m.pasos.length).flatMap(m => m.premio.abre ?? [])];
  return {
    v: 1, mapa: abiertos.includes(b.mapa) ? b.mapa : q.mapas[0].id, pos: null, abiertos: [...new Set(abiertos)],
    voces: b.voces, misiones: b.misiones, cogidos: b.quitados, huesos: b.huesos, done: [], missed: [], escritas: [],
  };
}
