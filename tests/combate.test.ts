import { expect, it } from 'vitest';
import { readdirSync } from 'node:fs';
import { readQuartier } from '../scripts/valider';
import { palabra } from '../src/ui/Combate';

it('le mot lancé au Silencio est la bonne réponse en espagnol, ou une note si elle est en français ou trop longue', () => {
  const todas = readdirSync('content').flatMap(n => readdirSync(`content/${n}`).flatMap(id => readQuartier(n, id).data!.questions));
  const de = (id: string) => palabra(todas.find(q => q.id === id)!);
  expect(de('sev-piscina')).toBe('la piscina');
  expect(de('fam-madre')).toBe('♪'); // réponse en français
  expect(de('sev-guggenheim-que')).toBe('♪'); // trop longue
  for (const q of todas) expect(palabra(q).length, q.id).toBeLessThanOrEqual(24);
});
