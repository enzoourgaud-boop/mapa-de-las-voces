/**
 * Banque de questions d'un quartier : tirage sans répétition, correction (reprise du jeu Cempasúchil).
 * Une question réussie ne revient pas ; une question ratée revient plus tard (almas pendientes, à l'étape 1).
 */
import type { CheckOptions, Verdict } from './answer';
import { fixedMode, isChoice, judgeQuestion, type Mode, orderTokens, TF_OPTIONS } from './questions';
import type { Rng } from './rng';
import type { Question } from './schema';
import type { Quartier } from './quartier';

export interface Asked {
  id: string;
  mode: Mode;
  options: string[];
  again?: boolean;
}

export class Bank {
  private byId: Map<string, Question>;
  /** Questions réussies (ne reviennent plus) et ratées (reviennent en priorité, mais pas tout de suite). */
  readonly done: Set<string>;
  readonly missed: string[];
  private recent: string[] = [];

  /** done et missed : repris de la sauvegarde (les almas pendientes survivent d'une séance à l'autre). */
  constructor(readonly quartier: Quartier, readonly questions: Question[], private rng: Rng, saved: { done?: string[]; missed?: string[] } = {}) {
    this.byId = new Map(questions.map(q => [q.id, q]));
    this.done = new Set((saved.done ?? []).filter(id => this.byId.has(id)));
    this.missed = (saved.missed ?? []).filter(id => this.byId.has(id));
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

  get(id: string): Question | undefined {
    return this.byId.get(id);
  }

  /** Une question sur ces notions : d'abord une question ratée (pas parmi les 3 dernières), sinon une jamais réussie. */
  pick(notions: string[]): Asked {
    const fits = (q: Question) => !q.disabled && q.notions.some(n => notions.includes(n)) && !this.recent.includes(q.id);
    const again = this.missed.map(id => this.byId.get(id)!).filter(fits);
    const fresh = this.questions.filter(q => fits(q) && !this.done.has(q.id) && !this.missed.includes(q.id));
    const pool = again.length && (this.rng.chance(0.5) || !fresh.length) ? again : fresh.length ? fresh : this.questions.filter(q => !q.disabled && q.notions.some(n => notions.includes(n)));
    const q = this.rng.pick(pool);
    this.recent = [...this.recent, q.id].slice(-3);
    return this.asked(q, this.missed.includes(q.id));
  }

  private asked(q: Question, again: boolean): Asked {
    const mode = fixedMode(q) ?? 'qcm';
    let options: string[] = [];
    if (mode === 'qcm' && isChoice(q)) options = this.rng.shuffle([q.answer, ...this.rng.shuffle(q.distractors).slice(0, 3)]);
    else if (mode === 'tf') options = [...TF_OPTIONS];
    else if (mode === 'order' && q.type === 'ordre') {
      const toks = [...orderTokens(q), ...q.extra];
      options = this.rng.shuffle(toks);
      for (let k = 0; k < 5 && options.join(' ') === orderTokens(q).join(' '); k++) options = this.rng.shuffle(toks);
    } else if (mode === 'match' && q.type === 'association') options = this.rng.shuffle(q.pairs.map(p => p[1]));
    return { id: q.id, mode, options, again: again || undefined };
  }

  /** Corrige et mémorise le résultat. */
  answer(asked: Asked, value: string): Verdict | null {
    const q = this.byId.get(asked.id);
    if (!q) return null;
    const theme = this.quartier.themes.find(t => t.id === q.theme);
    const opts: CheckOptions = {
      ignoreArticles: q.check?.ignoreArticles ?? theme?.check?.ignoreArticles ?? false,
      optionalSubject: q.check?.optionalSubject ?? theme?.check?.optionalSubject ?? true,
      accents: 'casi',
    };
    const v = judgeQuestion(q, asked.mode, value, opts);
    if (!v) return null;
    const i = this.missed.indexOf(q.id);
    if (v === 'ko') {
      if (i < 0) this.missed.push(q.id);
    } else {
      if (i >= 0) this.missed.splice(i, 1);
      this.done.add(q.id);
    }
    return v;
  }
}
