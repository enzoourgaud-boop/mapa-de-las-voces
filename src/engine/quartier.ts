/**
 * Un quartier = une séquence : ses habitants, ses dialogues, ses questions, sa carte (Tiled).
 * Validation par schéma, puis contrôles de cohérence (sources, notions, habitants présents sur la carte).
 */
import { z } from 'zod';
import { normalize } from './answer';
import { isChoice } from './questions';
import { CheckSchema, type Question, QuestionSchema } from './schema';

const id = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "l'identifiant ne doit contenir que des minuscules, chiffres et tirets");
/** Une réplique : l'espagnol est affiché, le français sert d'aide (Totopo traduit). */
const Texto = z.object({ es: z.string().min(1), fr: z.string().min(1) }).strict();
/** Une réplique peut proposer des réponses à choisir : pas de bonne ou de mauvaise, l'habitant réagit à ce qu'on dit. */
const Linea = Texto.extend({ opciones: z.array(Texto.extend({ respuesta: Texto }).strict()).min(2).max(4).optional() }).strict();
export type Linea = z.infer<typeof Linea>;

/** Étapes de quête : rendre sa voix à un habitant, trouver un objet d'après un indice en espagnol, revenir le donner. */
const Paso = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('hablar'), npc: z.string() }).strict(),
  z.object({ tipo: z.literal('buscar'), objeto: z.string(), pista: Texto }).strict(),
  z.object({ tipo: z.literal('volver'), npc: z.string(), texto: Texto }).strict(),
]);
export type Paso = z.infer<typeof Paso>;
const Mision = z.object({ id, titulo: z.string().min(1), pasos: z.array(Paso).min(1), premio: z.object({ huesos: z.number().int().min(0) }).strict() }).strict();
export type Mision = z.infer<typeof Mision>;

export const QuartierSchema = z
  .object({
    id,
    nivel: z.enum(['5e', '4e', '3e', '2de', '1re', 'Tle']),
    nombre: z.string().min(1),
    secuencia: z.string().min(1),
    /** Message de Totopo à l'arrivée (en français : c'est l'interface). */
    intro: z.string().min(1),
    themes: z.array(z.object({ id, label: z.string(), color: z.string(), check: CheckSchema.optional() }).strict()).min(1),
    notions: z.array(z.object({ id, label: z.string() }).strict()).min(1),
    sources: z.array(z.object({ id, title: z.string(), file: z.string() }).strict()).min(1),
    npcs: z.record(
      id,
      z
        .object({
          nombre: z.string().min(1),
          sprite: z.string().min(1),
          dialogo: z.array(Linea).min(1),
          /** L'habitant pose une question sur ces notions ; réussie, il retrouve sa voix. */
          pregunta: z.object({ notions: z.array(z.string()).min(1) }).strict().optional(),
          gracias: Texto.optional(),
        })
        .strict(),
    ),
    misiones: z.array(Mision).default([]),
  })
  .strict();
export type Quartier = z.infer<typeof QuartierSchema>;
export type Npc = Quartier['npcs'][string];

/** Carte Tiled (seulement ce que le jeu lit). */
export interface TiledMap {
  width: number;
  height: number;
  layers: ({ type: 'tilelayer'; name: string; data: number[] } | { type: 'objectgroup'; name: string; objects: { name: string; type: string; x: number; y: number; properties?: { name: string; value: unknown }[] }[] })[];
  tilesets: { firstgid: number; tiles?: { id: number; properties?: { name: string; value: unknown }[] }[] }[];
}

export interface Loaded {
  quartier: Quartier;
  questions: Question[];
  map: TiledMap;
}

export function parseQuartier(raw: { quartier: unknown; questions: unknown; map: unknown }): { data: Loaded | null; errors: string[] } {
  const errors: string[] = [];
  const zerr = (where: string, e: z.ZodError) => e.issues.forEach(i => errors.push(`${where}${i.path.length ? ' › ' + i.path.join('.') : ''} : ${i.message}`));
  const q = QuartierSchema.safeParse(raw.quartier);
  if (!q.success) zerr('quartier.json', q.error);
  const qs = z.array(QuestionSchema).safeParse(raw.questions);
  if (!qs.success) zerr('questions.json', qs.error);
  if (!q.success || !qs.success) return { data: null, errors };
  const data: Loaded = { quartier: q.data, questions: qs.data, map: raw.map as TiledMap };
  errors.push(...coherence(data));
  return { data: errors.length ? null : data, errors };
}

/** Tout ce que le schéma ne voit pas : références, doublons, habitants sur la carte. */
export function coherence({ quartier, questions, map }: Loaded): string[] {
  const out: string[] = [];
  const themes = new Set(quartier.themes.map(t => t.id));
  const notions = new Set(quartier.notions.map(n => n.id));
  const sources = new Set(quartier.sources.map(s => s.id));
  const seen = new Set<string>();
  for (const q of questions) {
    const w = `question ${q.id}`;
    if (seen.has(q.id)) out.push(`${w} : identifiant en double`);
    seen.add(q.id);
    if (!themes.has(q.theme)) out.push(`${w} : thème inconnu « ${q.theme} »`);
    for (const n of q.notions) if (!notions.has(n)) out.push(`${w} : notion inconnue « ${n} »`);
    if (!sources.has(q.source)) out.push(`${w} : source inconnue « ${q.source} »`);
    if (isChoice(q)) {
      const good = [q.answer, ...q.accept].map(normalize);
      for (const d of q.distractors) if (good.includes(normalize(d))) out.push(`${w} : le distracteur « ${d} » est une bonne réponse`);
    }
  }
  const objs = map.layers.flatMap(l => (l.type === 'objectgroup' ? l.objects : []));
  if (!objs.some(o => o.type === 'inicio')) out.push('mapa.tmj : il manque le point de départ (objet de type « inicio »)');
  for (const [nid, npc] of Object.entries(quartier.npcs)) {
    if (!objs.some(o => o.type === 'npc' && o.name === nid)) out.push(`habitant ${nid} : absent de la carte`);
    for (const n of npc.pregunta?.notions ?? []) {
      if (!notions.has(n)) out.push(`habitant ${nid} : notion inconnue « ${n} »`);
      else if (!questions.some(q => q.notions.includes(n) && !q.disabled)) out.push(`habitant ${nid} : aucune question sur « ${n} »`);
    }
  }
  for (const o of objs) if (o.type === 'npc' && !quartier.npcs[o.name]) out.push(`mapa.tmj : habitant « ${o.name} » inconnu de quartier.json`);
  const ids = new Set<string>();
  for (const m of quartier.misiones) {
    if (ids.has(m.id)) out.push(`mission ${m.id} : identifiant en double`);
    ids.add(m.id);
    for (const p of m.pasos) {
      if (p.tipo === 'buscar' && !objs.some(o => o.type === 'objeto' && o.name === p.objeto)) out.push(`mission ${m.id} : objet « ${p.objeto} » absent de la carte`);
      if (p.tipo !== 'buscar' && !quartier.npcs[p.npc]) out.push(`mission ${m.id} : habitant « ${p.npc} » inconnu`);
      if (p.tipo === 'hablar' && !quartier.npcs[p.npc]?.pregunta) out.push(`mission ${m.id} : « ${p.npc} » ne pose pas de question, sa voix ne peut pas revenir`);
    }
  }
  return out;
}
