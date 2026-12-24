/**
 * Un quartier = une séquence : ses habitants, ses dialogues, ses questions, sa carte (Tiled).
 * Validation par schéma, puis contrôles de cohérence (sources, notions, habitants présents sur la carte).
 */
import { z } from 'zod';
import { normalize } from './answer';
import { isChoice } from './questions';
import { CheckSchema, type Question, QuestionSchema } from './schema';

const id = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "l'identifiant ne doit contenir que des minuscules, chiffres et tirets");
/** Type de voix d'un habitant : le dossier de public/voces où ses répliques sont enregistrées. */
export const VOCES = ['hombre', 'mujer', 'abuelo', 'abuela', 'chico', 'chica', 'nina', 'silencio'] as const;
const Voz = z.enum(VOCES);
export type Voz = z.infer<typeof Voz>;
/** Une réplique : l'espagnol est affiché, le français sert d'aide (Totopo traduit). */
const Texto = z.object({ es: z.string().min(1), fr: z.string().min(1) }).strict();
/** Une réplique peut proposer des réponses à choisir : pas de bonne ou de mauvaise, l'habitant réagit à ce qu'on dit. */
const Linea = Texto.extend({ opciones: z.array(Texto.extend({ respuesta: Texto }).strict()).min(2).max(4).optional() }).strict();
export type Linea = z.infer<typeof Linea>;

const Hacia = z.enum(['arriba', 'derecha', 'abajo', 'izquierda']);

/**
 * Étapes de quête :
 * hablar : rendre sa voix à un habitant · buscar : trouver un objet d'après un indice (avec des leurres) ·
 * volver : rapporter l'objet · ir : suivre un itinéraire jusqu'à un lieu · responder : répondre à une question précise
 * (donner un itinéraire, dire ce qu'on va faire) · prueba : l'épreuve du Silencio, plusieurs questions d'affilée ·
 * foto : placer plusieurs personnes sur une photo, chacune décrite par une phrase (avec des personnes en trop) ·
 * ordenes : faire ce que disent des consignes, dans l'ordre, dans une salle de classe ·
 * ruta : construire un itinéraire que l'habitant suit sur la carte ·
 * encontrar : reconnaître un habitant d'après sa description (avec des sosies) ; avant, il ne fait que marmonner.
 */
const Paso = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('hablar'), npc: z.string() }).strict(),
  z.object({ tipo: z.literal('buscar'), objeto: z.string(), pista: Texto }).strict(),
  z.object({ tipo: z.literal('encontrar'), npc: z.string(), pista: Texto, hallado: Texto }).strict(),
  z.object({ tipo: z.literal('volver'), npc: z.string(), texto: Texto }).strict(),
  z.object({ tipo: z.literal('ir'), lugar: z.string(), pista: Texto, llegada: Texto }).strict(),
  z.object({ tipo: z.literal('responder'), npc: z.string(), texto: Texto, pregunta: z.string(), gracias: Texto }).strict(),
  z.object({
    tipo: z.literal('prueba'), npc: z.string(), texto: Texto, notions: z.array(z.string()).min(1),
    preguntas: z.number().int().min(1).max(10), aciertos: z.number().int().min(1),
    /** voz : si ce n'est pas le Silencio qui parle. */
    victoria: Texto.extend({ voz: Voz.optional() }).strict(),
  }).strict(),
  z.object({
    tipo: z.literal('foto'), npc: z.string(), texto: Texto,
    /** Les places (es, fr : l'étiquette) et qui doit y être. */
    sitios: z.array(Texto.extend({ npc: z.string() }).strict()).min(2).max(8),
    /** Dites par l'habitant : une phrase par personne à placer, dans un autre ordre que les places. */
    pistas: z.array(Texto.extend({ npc: z.string() }).strict()),
    /** Personnes en trop, et personnes déjà sur la photo. */
    otros: z.array(z.string()), ya: z.array(z.string()),
    hecha: Texto,
  }).strict(),
  z.object({
    tipo: z.literal('ordenes'), npc: z.string(), texto: Texto,
    /** on : ouvert, assis ou écrit au départ. Toucher un objet change son état ; aller au tableau fait se lever. */
    objetos: z.array(z.object({
      id, tipo: z.enum(['libro', 'cuaderno', 'silla', 'pizarra']), color: z.enum(['rojo', 'azul', 'verde', 'amarillo']).optional(),
      on: z.boolean().default(false), escribe: z.string().optional(),
    }).strict()).min(2),
    /** toca : les objets à toucher, dans l'ordre. oido : la consigne s'écoute, son texte est caché. */
    rondas: z.array(Texto.extend({ toca: z.array(z.string()).min(1), oido: z.boolean().optional() }).strict()).min(1),
    hecha: Texto,
  }).strict(),
  z.object({
    tipo: z.literal('ruta'), npc: z.string(), mapa: z.string(), texto: Texto,
    /** Carrefours où il s'arrête (cases de la carte) ; nombre : écrit sur le plan. */
    cruces: z.array(z.object({ id, x: z.number().int(), y: z.number().int(), nombre: z.string().optional() }).strict()).min(2),
    /** Rues entre deux carrefours, dans les deux sens ; dir : le sens de « de » vers « a ». */
    calles: z.array(z.object({ de: z.string(), a: z.string(), dir: Hacia, puente: z.boolean().optional() }).strict()).min(1),
    /** mira : vers où il regarde au départ. */
    rondas: z.array(Texto.extend({ desde: z.string(), mira: Hacia, hasta: z.string(), llegada: Texto }).strict()).min(1),
    hecha: Texto,
  }).strict(),
]);
export type Paso = z.infer<typeof Paso>;
const Mision = z
  .object({
    id,
    titulo: z.string().min(1),
    /** La mission ne commence qu'une fois celle-ci terminée. */
    tras: z.string().optional(),
    pasos: z.array(Paso).min(1),
    /** Mission en plus : le chemin vers la séquence suivante s'ouvre sans elle. */
    extra: z.boolean().optional(),
    premio: z.object({ huesos: z.number().int().min(0), abre: z.array(z.string()).optional() }).strict(),
  })
  .strict();
export type Mision = z.infer<typeof Mision>;

export const QuartierSchema = z
  .object({
    id,
    nivel: z.enum(['5e', '4e', '3e', '2de', '1re', 'Tle']),
    /** Rang de la séquence dans l'année (ordre d'affichage dans le niveau). */
    orden: z.number().int().min(1).optional(),
    nombre: z.string().min(1),
    secuencia: z.string().min(1),
    /** Message de Totopo à l'arrivée (en français : c'est l'interface). */
    intro: z.string().min(1),
    themes: z.array(z.object({ id, label: z.string(), color: z.string(), check: CheckSchema.optional() }).strict()).min(1),
    /** album : les mots et les phrases à retenir, montrés dans l'album de révision. */
    notions: z.array(z.object({ id, label: z.string(), album: z.array(Texto).min(1).optional() }).strict()).min(1),
    sources: z.array(z.object({ id, title: z.string(), file: z.string() }).strict()).min(1),
    /** Les cartes du quartier (la première est ouverte dès le départ) ; on voyage de l'une à l'autre en train. */
    mapas: z.array(z.object({ id, nombre: z.string().min(1) }).strict()).min(1),
    npcs: z.record(
      id,
      z
        .object({
          nombre: z.string().min(1),
          /** Ce qu'on voit tant qu'on ne sait pas qui c'est (étape encontrar), par exemple « Una señora ». */
          desconocido: z.string().min(1).optional(),
          /** Carte où se trouve l'habitant (par défaut la première). */
          mapa: z.string().optional(),
          sprite: z.string().min(1),
          /** Absent : ses répliques n'ont pas de bouton 🔊. */
          voz: Voz.optional(),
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

/** Objet posé sur une carte Tiled : départ, habitant, objet, lieu, gare, zone nommée. */
export interface MapObject {
  name: string;
  type: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  properties?: { name: string; value: unknown }[];
}

/** Carte Tiled (seulement ce que le jeu lit). */
export interface TiledMap {
  width: number;
  height: number;
  layers: ({ type: 'tilelayer'; name: string; data: number[] } | { type: 'objectgroup'; name: string; objects: MapObject[] })[];
  tilesets: { firstgid: number; tiles?: { id: number; properties?: { name: string; value: unknown }[] }[] }[];
}

export interface Loaded {
  quartier: Quartier;
  questions: Question[];
  /** Une carte Tiled par identifiant de carte. */
  maps: Record<string, TiledMap>;
}

export const objectsOf = (m: TiledMap) => m.layers.flatMap(l => (l.type === 'objectgroup' ? l.objects : []));
/** Noms des objets à trouver, carte après carte (ordre fixe : il sert au code de sauvegarde). */
export const objetoIds = (d: Loaded) => d.quartier.mapas.flatMap(m => objectsOf(d.maps[m.id]).filter(o => o.type === 'objeto').map(o => o.name));
/** Carte d'un habitant (la première carte par défaut). */
export const npcMap = (q: Quartier, npc: string) => q.npcs[npc]?.mapa ?? q.mapas[0].id;

export function parseQuartier(raw: { quartier: unknown; questions: unknown; maps: Record<string, unknown> }): { data: Loaded | null; errors: string[] } {
  const errors: string[] = [];
  const zerr = (where: string, e: z.ZodError) => e.issues.forEach(i => errors.push(`${where}${i.path.length ? ' › ' + i.path.join('.') : ''} : ${i.message}`));
  const q = QuartierSchema.safeParse(raw.quartier);
  if (!q.success) zerr('quartier.json', q.error);
  const qs = z.array(QuestionSchema).safeParse(raw.questions);
  if (!qs.success) zerr('questions.json', qs.error);
  if (!q.success || !qs.success) return { data: null, errors };
  const missing = q.data.mapas.filter(m => !raw.maps[m.id]).map(m => `mapas/${m.id}.tmj : carte introuvable`);
  if (missing.length) return { data: null, errors: missing };
  const data: Loaded = { quartier: q.data, questions: qs.data, maps: raw.maps as Record<string, TiledMap> };
  errors.push(...coherence(data));
  return { data: errors.length ? null : data, errors };
}

/** Tout ce que le schéma ne voit pas : références, doublons, habitants et objets sur les cartes. */
export function coherence({ quartier, questions, maps }: Loaded): string[] {
  const out: string[] = [];
  const themes = new Set(quartier.themes.map(t => t.id));
  const notions = new Set(quartier.notions.map(n => n.id));
  const sources = new Set(quartier.sources.map(s => s.id));
  const qids = new Set(questions.map(q => q.id));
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
  const mapIds = new Set(quartier.mapas.map(m => m.id));
  const all = quartier.mapas.flatMap(m => objectsOf(maps[m.id]).map(o => ({ ...o, mapa: m.id })));
  for (const m of quartier.mapas) {
    const objs = all.filter(o => o.mapa === m.id);
    if (!objs.some(o => o.type === 'inicio')) out.push(`mapas/${m.id}.tmj : il manque le point de départ (objet de type « inicio »)`);
    for (const o of objs) if (o.type === 'npc' && (!quartier.npcs[o.name] || npcMap(quartier, o.name) !== m.id)) out.push(`mapas/${m.id}.tmj : habitant « ${o.name} » inconnu, ou déclaré sur une autre carte`);
  }
  const names = new Map<string, number>();
  for (const o of all) if (o.type !== 'zona' && o.type !== 'inicio' && o.type !== 'entrada') names.set(o.name, (names.get(o.name) ?? 0) + 1);
  for (const [n, k] of names) if (k > 1) out.push(`cartes : le nom « ${n} » est utilisé ${k} fois (il doit être unique)`);
  for (const [nid, npc] of Object.entries(quartier.npcs)) {
    if (npc.mapa && !mapIds.has(npc.mapa)) out.push(`habitant ${nid} : carte inconnue « ${npc.mapa} »`);
    if (!all.some(o => o.type === 'npc' && o.name === nid)) out.push(`habitant ${nid} : absent des cartes`);
    for (const n of npc.pregunta?.notions ?? []) {
      if (!notions.has(n)) out.push(`habitant ${nid} : notion inconnue « ${n} »`);
      else if (!questions.some(q => q.notions.includes(n) && !q.disabled)) out.push(`habitant ${nid} : aucune question sur « ${n} »`);
    }
  }
  const ids = new Set<string>();
  for (const m of quartier.misiones) {
    if (ids.has(m.id)) out.push(`mission ${m.id} : identifiant en double`);
    ids.add(m.id);
    if (m.tras && !quartier.misiones.some(x => x.id === m.tras)) out.push(`mission ${m.id} : mission « ${m.tras} » inconnue`);
    for (const a of m.premio.abre ?? []) if (!mapIds.has(a)) out.push(`mission ${m.id} : carte « ${a} » inconnue`);
    for (const p of m.pasos) {
      if (p.tipo === 'buscar' && !all.some(o => o.type === 'objeto' && o.name === p.objeto)) out.push(`mission ${m.id} : objet « ${p.objeto} » absent des cartes`);
      if (p.tipo === 'ir' && !all.some(o => o.type === 'lugar' && o.name === p.lugar)) out.push(`mission ${m.id} : lieu « ${p.lugar} » absent des cartes`);
      if ('npc' in p && !quartier.npcs[p.npc]) out.push(`mission ${m.id} : habitant « ${p.npc} » inconnu`);
      if (p.tipo === 'encontrar' && !m.pasos.some(x => x.tipo === 'hablar' && x.npc === p.npc)) out.push(`mission ${m.id} : après avoir trouvé « ${p.npc} », il faut lui rendre sa voix (étape hablar)`);
      if (p.tipo === 'hablar' && !quartier.npcs[p.npc]?.pregunta) out.push(`mission ${m.id} : « ${p.npc} » ne pose pas de question, sa voix ne peut pas revenir`);
      if (p.tipo === 'responder' && !qids.has(p.pregunta)) out.push(`mission ${m.id} : question « ${p.pregunta} » inconnue`);
      if (p.tipo === 'foto') {
        const gente = [...p.sitios.map(s => s.npc), ...p.otros, ...p.ya];
        for (const n of gente) if (!quartier.npcs[n]) out.push(`mission ${m.id} : habitant « ${n} » inconnu`);
        if (new Set(gente).size !== gente.length) out.push(`mission ${m.id} : une personne est deux fois sur la photo`);
        if (p.sitios.map(s => s.npc).sort().join() !== p.pistas.map(s => s.npc).sort().join()) out.push(`mission ${m.id} : il faut une phrase (pistas) par personne à placer (sitios)`);
      }
      if (p.tipo === 'ordenes') {
        for (const o of p.objetos) if ((o.tipo === 'libro' || o.tipo === 'cuaderno') && !o.color) out.push(`mission ${m.id} : « ${o.id} » n'a pas de couleur`);
        for (const t of p.rondas.flatMap(r => r.toca)) if (!p.objetos.some(o => o.id === t)) out.push(`mission ${m.id} : objet « ${t} » absent de la classe`);
      }
      if (p.tipo === 'ruta') {
        if (!mapIds.has(p.mapa)) out.push(`mission ${m.id} : carte « ${p.mapa} » inconnue`);
        for (const c of [...p.calles.flatMap(x => [x.de, x.a]), ...p.rondas.flatMap(x => [x.desde, x.hasta])]) if (!p.cruces.some(x => x.id === c)) out.push(`mission ${m.id} : carrefour « ${c} » inconnu`);
        for (const x of p.rondas) if (!p.cruces.find(c => c.id === x.hasta)?.nombre) out.push(`mission ${m.id} : l'arrivée « ${x.hasta} » n'a pas de nom`);
      }
      if (p.tipo === 'prueba') {
        if (p.aciertos > p.preguntas) out.push(`mission ${m.id} : l'épreuve demande plus de bonnes réponses que de questions`);
        for (const n of p.notions) if (!notions.has(n)) out.push(`mission ${m.id} : notion inconnue « ${n} »`);
      }
    }
  }
  return out;
}
