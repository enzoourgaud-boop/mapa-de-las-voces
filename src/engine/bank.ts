/**
 * Banque de questions d'un quartier : tirage sans répétition, correction (reprise du jeu Cempasúchil).
 * Une question se pose d'abord en QCM ; réussie, elle revient une fois à l'écrit (si elle s'y prête), puis plus du tout.
 * Une question ratée revient plus tard, en QCM (almas pendientes).
 */
import { type CheckOptions, normalize, stripAccents, type Verdict } from './answer';
import { enEscrito, fixedMode, isChoice, isWritable, judgeQuestion, type Mode, orderTokens, TF_OPTIONS } from './questions';
import type { Rng } from './rng';
import type { Question } from './schema';
import type { Quartier } from './quartier';

export interface Asked {
  id: string;
  mode: Mode;
  options: string[];
  again?: boolean;
  /** Déjà réussie en QCM : c'est le tour de l'écrit. */
  escrita?: boolean;
}

export class Bank {
  private byId: Map<string, Question>;
  /** Questions réussies (ne reviennent plus) et ratées (reviennent en priorité, mais pas tout de suite). */
  readonly done: Set<string>;
  readonly missed: string[];
  /** Questions réussies aussi à l'écrit. */
  readonly escritas: Set<string>;
  private recent: string[] = [];
  /** Les mots espagnols des réponses, bonnes ou mauvaises. */
  private palabras: Set<string>;

  /** done et missed : repris de la sauvegarde (les almas pendientes survivent d'une séance à l'autre). */
  constructor(readonly quartier: Quartier, readonly questions: Question[], private rng: Rng, saved: { done?: string[]; missed?: string[]; escritas?: string[] } = {}) {
    this.byId = new Map(questions.map(q => [q.id, q]));
    this.done = new Set((saved.done ?? []).filter(id => this.byId.has(id)));
    this.missed = (saved.missed ?? []).filter(id => this.byId.has(id));
    this.escritas = new Set((saved.escritas ?? []).filter(id => this.byId.has(id)));
    this.palabras = new Set(questions.flatMap(q => {
      if (!isChoice(q)) return q.type === 'ordre' ? [q.answer] : [];
      return q.answerLang === 'es' ? [q.answer, ...q.accept, ...q.distractors] : [enEscrito(q)].flatMap(e => (isChoice(e) && e !== q ? [e.answer] : []));
    }).flatMap(t => stripAccents(normalize(t)).split(' ')));
  }

  /** Une question précise (étape « responder » d'une mission). */
  pickId(id: string): Asked | null {
    const q = this.byId.get(id);
    return q ? this.asked(q, this.missed.includes(id)) : null;
  }

  /** Questions ratées sur ces notions, à reposer en priorité. */
  missedFor(notions: string[]): string[] {
    return this.missed.filter(id => this.byId.get(id)!.notions.some(n => notions.includes(n)));
  }

  /** Une question ratée sur ces notions (révision chez un habitant qui a déjà retrouvé sa voix), ou null. */
  pickMissed(notions: string[]): Asked | null {
    const ids = this.missedFor(notions);
    if (!ids.length) return null;
    const q = this.byId.get(this.rng.pick(ids))!;
    this.recent = [...this.recent, q.id].slice(-3);
    return this.asked(q, true);
  }

  /** La question telle qu'elle est posée (l'écrit peut avoir son propre énoncé). */
  question(asked: Asked): Question | undefined {
    const q = this.byId.get(asked.id);
    return q && asked.escrita ? enEscrito(q) : q;
  }

  /** Questions réussies en QCM, pas encore à l'écrit, de la plus ancienne à la plus récente. */
  private porEscribir(notions: string[]): Question[] {
    return [...this.done].map(id => this.byId.get(id)!).filter(q =>
      !q.disabled && !fixedMode(q) && isWritable(q) && !this.escritas.has(q.id) && !this.missed.includes(q.id) && q.notions.some(n => notions.includes(n)));
  }

  quedaEscribir(notions: string[]): boolean {
    return this.porEscribir(notions).length > 0;
  }

  /** Une question déjà réussie en QCM sur ces notions, à l'écrit cette fois (jamais celle qu'on vient de poser), ou null. */
  pickEscrita(notions: string[]): Asked | null {
    const q = this.porEscribir(notions).find(x => x.id !== this.recent.at(-1));
    if (!q) return null;
    this.recent = [...this.recent, q.id].slice(-3);
    return this.asked(q, false);
  }

  /** Une question sur ces notions : d'abord une question ratée (pas parmi les 3 dernières), sinon une jamais réussie, sinon une à écrire. */
  pick(notions: string[]): Asked {
    const fits = (q: Question) => !q.disabled && q.notions.some(n => notions.includes(n)) && !this.recent.includes(q.id);
    const again = this.missed.map(id => this.byId.get(id)!).filter(fits);
    const fresh = this.questions.filter(q => fits(q) && !this.done.has(q.id) && !this.missed.includes(q.id));
    const pool = again.length && (this.rng.chance(0.5) || !fresh.length) ? again : fresh.length ? fresh : this.porEscribir(notions).length ? this.porEscribir(notions) : this.questions.filter(q => !q.disabled && q.notions.some(n => notions.includes(n)));
    const q = this.rng.pick(pool);
    this.recent = [...this.recent, q.id].slice(-3);
    return this.asked(q, this.missed.includes(q.id));
  }

  private asked(q: Question, again: boolean): Asked {
    const escrita = !fixedMode(q) && isWritable(q) && this.done.has(q.id) && !this.missed.includes(q.id);
    const mode = fixedMode(q) ?? (escrita ? 'write' : 'qcm');
    let options: string[] = [];
    if (mode === 'qcm' && isChoice(q)) options = this.rng.shuffle([q.answer, ...this.rng.shuffle(q.distractors).slice(0, 3)]);
    else if (mode === 'tf') options = [...TF_OPTIONS];
    else if (mode === 'order' && q.type === 'ordre') {
      const toks = [...orderTokens(q), ...q.extra];
      options = this.rng.shuffle(toks);
      for (let k = 0; k < 5 && options.join(' ') === orderTokens(q).join(' '); k++) options = this.rng.shuffle(toks);
    } else if (mode === 'match' && q.type === 'association') options = this.rng.shuffle(q.pairs.map(p => p[1]));
    return { id: q.id, mode, options, again: again || undefined, escrita: escrita || undefined };
  }

  /** Corrige et mémorise le résultat. */
  answer(asked: Asked, value: string): Verdict | null {
    const q = this.question(asked);
    if (!q) return null;
    const theme = this.quartier.themes.find(t => t.id === q.theme);
    const opts: CheckOptions = {
      ignoreArticles: q.check?.ignoreArticles ?? theme?.check?.ignoreArticles ?? false,
      optionalSubject: q.check?.optionalSubject ?? theme?.check?.optionalSubject ?? true,
      accents: 'casi',
      palabras: q.check?.exact ? undefined : this.palabras,
    };
    const v = judgeQuestion(q, asked.mode, value, opts);
    if (!v) return null;
    const i = this.missed.indexOf(q.id);
    if (v === 'ko') {
      if (i < 0) this.missed.push(q.id);
      this.escritas.delete(q.id);
    } else {
      if (i >= 0) this.missed.splice(i, 1);
      this.done.add(q.id);
      if (asked.escrita) this.escritas.add(q.id);
    }
    return v;
  }
}
