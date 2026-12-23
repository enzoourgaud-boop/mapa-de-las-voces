import { existsSync, readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readQuartier } from '../scripts/valider';
import { archivo } from '../src/ui/speech';

test('chaque question d’écoute a sa phrase enregistrée (sinon : scripts/voces.py)', () => {
  const textos = readdirSync('content').flatMap(n => readdirSync(`content/${n}`).flatMap(id =>
    readQuartier(n, id).data!.questions.flatMap(q => (q.type === 'ecoute' ? [q.say ?? q.answer] : []))));
  expect(textos.filter(t => !existsSync(`public/voces/${archivo(t)}`))).toEqual([]);
  // deux phrases différentes ne partagent pas un fichier
  expect(new Set(textos.map(archivo)).size).toBe(new Set(textos).size);
});
