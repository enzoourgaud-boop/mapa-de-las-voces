import { describe, expect, it } from 'vitest';
import { Bank } from '../src/engine/bank';
import { LIMITS, orders } from '../src/engine/codigo';
import { canonicalValue, judgeQuestion, wrongValue } from '../src/engine/questions';
import { objetoIds } from '../src/engine/quartier';
import { readQuartier } from '../scripts/valider';
import { Rng } from '../src/engine/rng';
import { sevilla } from './helpers';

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
      expect(b.answer(a, canonicalValue(b.get(a.id)!))).toBe('ok');
    }
  });
  it('une question ratée revient plus tard, puis disparaît une fois réussie', () => {
    const b = new Bank(data.quartier, data.questions, new Rng('B'));
    const a = b.pick(['monumentos-espana']);
    expect(b.answer(a, wrongValue(b.get(a.id)!, a.options))).toBe('ko');
    expect(b.missed).toContain(a.id);
    let back = null;
    for (let i = 0; i < 60 && !back; i++) {
      const x = b.pick(['monumentos-espana']);
      if (x.id === a.id) back = x;
      b.answer(x, canonicalValue(b.get(x.id)!));
    }
    expect(back?.again).toBe(true);
    expect(b.missed).not.toContain(a.id);
  });
});
