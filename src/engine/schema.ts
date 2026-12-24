/**
 * Schémas du contenu (zod), repris du jeu « El Camino de Cempasúchil ».
 * Le moteur ne suppose rien du thème : tout le contenu d'un quartier vit dans content/<niveau>/<quartier>/.
 */
import { z } from 'zod';

/* ---------- Questions ---------- */

/** Niveau : 1, 2, 3 ou "jefe" (niveau spécial des jefes finaux). En interne, "jefe" = 4. */
export const LevelSchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal('jefe')]);

export const CheckSchema = z
  .object({
    /** Les articles (el, la, los, las, un, una…) sont facultatifs. */
    ignoreArticles: z.boolean().optional(),
    /** Le pronom sujet (yo, tú, nosotros…) est facultatif. */
    optionalSubject: z.boolean().optional(),
    /** Aucune faute de lettre acceptée (mot épelé). */
    exact: z.boolean().optional(),
  })
  .strict();

const idSchema = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]*$/, "l'identifiant ne doit contenir que des minuscules, chiffres et tirets");

/** Champs communs à tous les types de questions. */
const commonFields = {
  id: idSchema,
  theme: z.string().min(1),
  notions: z.array(z.string().min(1)).min(1, 'au moins une notion'),
  level: LevelSchema,
  /** Consigne courte affichée au-dessus de l'énoncé (en français). */
  label: z.string().optional(),
  prompt: z.string().min(1, "l'énoncé est vide"),
  promptLang: z.enum(['es', 'fr']).default('es'),
  emoji: z.string().optional(),
  /** Langue des réponses (es par défaut). */
  answerLang: z.enum(['es', 'fr']).default('es'),
  translation: z.string().default(''),
  explanation: z.string().min(1, "l'explication est vide"),
  source: z.string().min(1),
  check: CheckSchema.optional(),
  /** Le professeur peut désactiver une question sans la supprimer. */
  disabled: z.boolean().optional(),
};

/** Champs des questions à choix (QCM, écrit, écoute). */
const choiceFields = {
  answer: z.string().min(1, 'la réponse est vide'),
  accept: z.array(z.string().min(1)).default([]),
  distractors: z.array(z.string().min(1)).min(3, 'il faut au moins 3 distracteurs'),
};

/**
 * Une question réussie en QCM revient à l'écrit : `writable` la repose telle quelle, `escribir` change ce qui est donné ici
 * (consigne, énoncé, réponse toujours en espagnol, autres réponses acceptées).
 */
const writeFields = {
  writable: z.boolean().default(false),
  escribir: z
    .object({
      label: z.string().optional(),
      prompt: z.string().min(1).optional(),
      promptLang: z.enum(['es', 'fr']).optional(),
      answer: z.string().min(1).optional(),
      accept: z.array(z.string().min(1)).optional(),
    })
    .strict()
    .optional(),
};

/** Placement d'un objet sur une scène. row / col absents = position libre sur cet axe. */
export const PlacementSchema = z
  .object({ object: z.string(), row: z.string().optional(), col: z.string().optional() })
  .strict();
export type Placement = z.infer<typeof PlacementSchema>;
export const SceneRefSchema = z.object({ decor: z.string(), items: z.array(PlacementSchema).min(1).max(5) }).strict();
export type SceneRef = z.infer<typeof SceneRefSchema>;

export const QcmQuestionSchema = z
  .object({
    ...commonFields,
    ...choiceFields,
    type: z.literal('qcm'),
    ...writeFields,
    /** Image de scène affichée avec la question (décrire une image). */
    scene: SceneRefSchema.optional(),
  })
  .strict();

export const EcritQuestionSchema = z.object({ ...commonFields, ...choiceFields, type: z.literal('ecrit') }).strict();

/** Compréhension orale : la phrase est lue par la synthèse vocale. */
export const EcouteQuestionSchema = z
  .object({
    ...commonFields,
    ...choiceFields,
    type: z.literal('ecoute'),
    /** Texte lu à voix haute (par défaut : la réponse, pour une dictée ou une reconnaissance). */
    say: z.string().optional(),
    ...writeFields,
  })
  .strict();

/** Vrai / faux culturel ou grammatical. */
export const VraiFauxQuestionSchema = z
  .object({ ...commonFields, type: z.literal('vrai-faux'), answer: z.enum(['verdadero', 'falso']) })
  .strict();

/** Remettre une phrase dans l'ordre (glisser-déposer). */
export const OrdreQuestionSchema = z
  .object({
    ...commonFields,
    type: z.literal('ordre'),
    answer: z.string().min(1),
    accept: z.array(z.string().min(1)).default([]),
    /** Étiquettes dans le bon ordre (par défaut : les mots de la réponse). */
    tokens: z.array(z.string().min(1)).min(2).optional(),
    /** Étiquettes pièges à ne pas utiliser. */
    extra: z.array(z.string().min(1)).max(3).default([]),
  })
  .strict();

/** Associer chaque mot à son image. */
export const AssociationQuestionSchema = z
  .object({ ...commonFields, type: z.literal('association'), pairs: z.array(z.tuple([z.string().min(1), z.string().min(1)])).min(3).max(5) })
  .strict();

/** Placer des objets sur une scène d'après une consigne en espagnol. */
export const SceneQuestionSchema = z.object({ ...commonFields, type: z.literal('scene'), scene: SceneRefSchema }).strict();

export const QuestionSchema = z.discriminatedUnion('type', [
  QcmQuestionSchema, EcritQuestionSchema, EcouteQuestionSchema, VraiFauxQuestionSchema,
  OrdreQuestionSchema, AssociationQuestionSchema, SceneQuestionSchema,
]);
export const QuestionListSchema = z.array(QuestionSchema);

export type QuestionInput = z.input<typeof QuestionSchema>;
export type Question = z.output<typeof QuestionSchema>;
export type QuestionType = Question['type'];
export type ChoiceQuestion = Extract<Question, { type: 'qcm' | 'ecrit' | 'ecoute' }>;
export const QUESTION_TYPES: { id: QuestionType; label: string }[] = [
  { id: 'qcm', label: 'QCM' },
  { id: 'ecrit', label: 'Réponse écrite' },
  { id: 'ecoute', label: 'Compréhension orale' },
  { id: 'vrai-faux', label: 'Vrai / faux' },
  { id: 'ordre', label: 'Phrase à remettre dans l’ordre' },
  { id: 'association', label: 'Associer mot et image' },
  { id: 'scene', label: 'Placer sur une scène' },
];

/* ---------- Scènes (décors et objets à placer) ---------- */

export const ScenesSchema = z
  .object({
    decors: z.array(
      z
        .object({
          id: idSchema,
          name: z.string(),
          /** Rangées de haut en bas : [identifiant, expression espagnole]. */
          rows: z.array(z.tuple([z.string(), z.string()])).min(1),
          /** Colonnes de gauche à droite : [identifiant, expression espagnole]. */
          cols: z.array(z.tuple([z.string(), z.string()])).min(1),
          /** Taille relative des objets par rangée (perspective). */
          scale: z.array(z.number()).optional(),
        })
        .strict(),
    ),
    objects: z.array(
      z.object({ id: idSchema, es: z.string(), un: z.string(), fr: z.string(), emoji: z.string() }).strict(),
    ),
  })
  .strict();
export type Scenes = z.infer<typeof ScenesSchema>;

export const levelNum = (l: Question['level']): 1 | 2 | 3 | 4 => (l === 'jefe' ? 4 : l);
