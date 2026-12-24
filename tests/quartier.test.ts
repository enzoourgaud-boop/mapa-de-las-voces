import { describe, expect, it } from 'vitest';
import { Bank } from '../src/engine/bank';
import { LIMITS, orders } from '../src/engine/codigo';
import { canonicalValue, enEscrito, isWritable, judgeQuestion, wrongValue } from '../src/engine/questions';
import { objetoIds } from '../src/engine/quartier';
import { readQuartier } from '../scripts/valider';
import { Rng } from '../src/engine/rng';
import { familia, presentarse, sevilla } from './helpers';

describe('quartier Sevilla', () => {
  const data = sevilla();
  it('le contenu est valide (schéma, références, cartes)', () => {
    expect(readQuartier('4e', 'sevilla').errors).toEqual([]);
  });
  it('au moins 80 questions, et toutes se corrigent juste avec leur bonne réponse', () => {
    expect(data.questions.length).toBeGreaterThanOrEqual(80);
    const b = new Bank(data.quartier, data.questions, new Rng('X'));
    for (const q of data.questions) {
      const a = b.pickId(q.id)!;
      expect(judgeQuestion(q, a.mode, canonicalValue(q), { ignoreArticles: false, optionalSubject: true, accents: 'casi' }), q.id).toBe('ok');
    }
  });
  it('le quartier tient dans le code de sauvegarde', () => {
    const o = orders(data.quartier, objetoIds(data));
    expect(o.mapas.length).toBeLessThanOrEqual(LIMITS.mapas);
    expect(o.voces.length).toBeLessThanOrEqual(LIMITS.voces);
    expect(o.misiones.length).toBeLessThanOrEqual(LIMITS.misiones);
    expect(o.quitados.length).toBeLessThanOrEqual(LIMITS.quitados);
    expect(o.notions.length).toBeLessThanOrEqual(LIMITS.notions);
    for (const m of data.quartier.misiones) expect(m.pasos.length).toBeLessThanOrEqual(LIMITS.pasos);
  });
});

describe('banque de questions', () => {
  const data = sevilla();
  const notions = data.quartier.notions.map(n => n.id);
  it('une question réussie ne revient pas tant qu’il en reste d’autres', () => {
    const b = new Bank(data.quartier, data.questions, new Rng('A'));
    const seen = new Set<string>();
    for (let i = 0; i < data.questions.length; i++) {
      const a = b.pick(notions);
      expect(seen.has(a.id), a.id).toBe(false);
      seen.add(a.id);
      expect(b.answer(a, canonicalValue(b.question(a)!))).toBe('ok');
    }
  });
  it('une question ratée revient plus tard, puis disparaît une fois réussie', () => {
    const b = new Bank(data.quartier, data.questions, new Rng('B'));
    const a = b.pick(['monumentos-espana']);
    expect(b.answer(a, wrongValue(b.question(a)!, a.options))).toBe('ko');
    expect(b.missed).toContain(a.id);
    let back = null;
    for (let i = 0; i < 60 && !back; i++) {
      const x = b.pick(['monumentos-espana']);
      if (x.id === a.id) back = x;
      b.answer(x, canonicalValue(b.question(x)!));
    }
    expect(back?.again).toBe(true);
    expect(b.missed).not.toContain(a.id);
  });
});

describe('du QCM à l’écrit', () => {
  const data = sevilla();
  const notions = ['ciudad-vocabulario'];
  const bank = (saved = {}) => new Bank(data.quartier, data.questions, new Rng('C'), saved);
  it('réussie en QCM, une question revient une seule fois à l’écrit', () => {
    const b = bank({ done: ['sev-piscina', 'sev-calle'] });
    const a = b.pickEscrita(notions)!;
    expect([a.id, a.mode, a.escrita]).toEqual(['sev-piscina', 'write', true]);
    expect(b.answer(a, 'la piscina')).toBe('ok');
    const c = b.pickEscrita(notions)!;
    expect(c.id).toBe('sev-calle');
    b.answer(c, 'calle');
    expect(b.pickEscrita(notions)).toBeNull();
    expect([...b.escritas]).toEqual(['sev-piscina', 'sev-calle']);
  });
  it('ratée à l’écrit, elle repasse par le QCM, puis revient à l’écrit', () => {
    const b = bank({ done: ['sev-piscina'] });
    expect(b.answer(b.pickEscrita(notions)!, 'la playa')).toBe('ko');
    expect(b.pickEscrita(notions)).toBeNull();
    const again = b.pickMissed(notions)!;
    expect([again.mode, again.again]).toEqual(['qcm', true]);
    b.answer(again, 'la piscina');
    expect(b.pickId('sev-piscina')!.mode).toBe('write');
  });
  it('jamais deux fois de suite la même question', () => {
    const b = bank();
    const a = b.pickId('sev-piscina')!;
    b.answer(a, 'la piscina');
    b.pickEscrita(notions);
    expect(b.pickEscrita(notions)).toBeNull();
  });
  it('une lettre fausse passe (« casi »), mais pas dans un mot épelé ni si elle donne un autre mot du quartier', () => {
    const escribe = (d: ReturnType<typeof familia>, id: string, v: string) =>
      new Bank(d.quartier, d.questions, new Rng('E'), { done: [id] }).answer({ id, mode: 'write', options: [], escrita: true }, v);
    expect(escribe(sevilla(), 'sev-piscina', 'la pizcina')).toBe('casi');
    expect(escribe(presentarse(), 'pre-num-15', 'quinze')).toBe('casi');
    expect(escribe(presentarse(), 'pre-deletrear-5', 'guittarra')).toBe('ko');
    expect(escribe(familia(), 'fam-hermano', 'la hermana')).toBe('ko');
    expect(escribe(familia(), 'fam-65', 'setenta y cinco')).toBe('ko');
    expect(escribe(familia(), 'fam-madre', 'el padre')).toBe('ko');
  });
  it('chaque question écrite accepte ses réponses et refuse les mauvaises du QCM', () => {
    for (const d of [sevilla(), familia(), presentarse()]) {
      const b = new Bank(d.quartier, d.questions, new Rng('D'), { done: d.questions.map(q => q.id) });
      for (const q of d.questions.filter(x => (x.type === 'qcm' || x.type === 'ecoute') && isWritable(x))) {
        const e = enEscrito(q);
        if (e.type !== 'qcm' && e.type !== 'ecoute') continue;
        for (const v of [e.answer, ...e.accept]) expect(b.answer(b.pickId(q.id)!, v), `${q.id} : ${v}`).toBe('ok');
        for (const v of e.distractors) {
          expect(b.answer({ id: q.id, mode: 'write', options: [], escrita: true }, v), `${q.id} : ${v}`).toBe('ko');
        }
      }
    }
  });
});

it('album de révision : pas deux fois la même ligne dans une notion', () => {
  for (const d of [sevilla(), familia(), presentarse()]) {
    expect(d.quartier.notions.some(n => n.album)).toBe(true);
    for (const n of d.quartier.notions) expect(new Set(n.album?.map(l => l.es)).size, n.id).toBe(n.album?.length ?? 0);
  }
});
