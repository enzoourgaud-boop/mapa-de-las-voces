import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Bank } from '../src/engine/bank';
import { canonicalValue, wrongValue } from '../src/engine/questions';
import { parseQuartier } from '../src/engine/quartier';
import { Rng } from '../src/engine/rng';
import { Grid } from '../src/world/grid';

const DIR = join(import.meta.dirname, '..', 'content', '4e', 'sevilla');
const read = (f: string) => JSON.parse(readFileSync(join(DIR, f), 'utf8'));
const raw = () => ({ quartier: read('quartier.json'), questions: read('questions.json'), map: read('mapa.tmj') });

describe('quartier Sevilla', () => {
  const { data, errors } = parseQuartier(raw());
  it('le contenu est valide', () => {
    expect(errors).toEqual([]);
    expect(data).not.toBeNull();
  });
  it('chaque habitant est sur la carte et atteignable depuis le départ', () => {
    const g = new Grid(data!.map);
    for (const id of Object.keys(data!.quartier.npcs)) expect(g.pathTo(g.start, g.npcs.get(id)!), id).not.toBeNull();
  });
  it('une référence cassée est signalée', () => {
    const r = raw();
    r.questions[0].source = 'inconnue';
    r.quartier.npcs.florista.pregunta.notions = ['nada'];
    const { errors } = parseQuartier(r);
    expect(errors.join('\n')).toMatch(/source inconnue/);
    expect(errors.join('\n')).toMatch(/notion inconnue « nada »/);
  });
});

describe('banque de questions', () => {
  const { data } = parseQuartier(raw());
  const notions = data!.quartier.notions.map(n => n.id);
  it('une question réussie ne revient pas tant qu’il en reste d’autres', () => {
    const b = new Bank(data!.quartier, data!.questions, new Rng('A'));
    const seen = new Set<string>();
    for (let i = 0; i < data!.questions.length; i++) {
      const a = b.pick(notions);
      expect(seen.has(a.id), a.id).toBe(false);
      seen.add(a.id);
      expect(b.answer(a, canonicalValue(b.get(a.id)!))).toBe('ok');
    }
  });
  it('une question ratée revient plus tard, puis disparaît une fois réussie', () => {
    const b = new Bank(data!.quartier, data!.questions, new Rng('B'));
    const a = b.pick(['monumentos-espana']);
    expect(b.answer(a, wrongValue(b.get(a.id)!, a.options))).toBe('ko');
    expect(b.missed).toContain(a.id);
    let back = null;
    for (let i = 0; i < 30 && !back; i++) {
      const x = b.pick(['monumentos-espana']);
      if (x.id === a.id) back = x;
      b.answer(x, canonicalValue(b.get(x.id)!));
    }
    expect(back?.again).toBe(true);
    expect(b.missed).not.toContain(a.id);
  });
});
