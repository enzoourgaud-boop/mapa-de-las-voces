import { existsSync, readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
import { readQuartier } from '../scripts/valider';
import { archivoDicho, dichos } from '../src/engine/voces';
import { archivo } from '../src/ui/speech';

test('chaque question d’écoute a sa phrase enregistrée (sinon : scripts/voces.py)', () => {
  const textos = readdirSync('content').flatMap(n => readdirSync(`content/${n}`).flatMap(id =>
    readQuartier(n, id).data!.questions.flatMap(q => (q.type === 'ecoute' ? [q.say ?? q.answer] : []))));
  expect(textos.filter(t => !existsSync(`public/voces/${archivo(t)}`))).toEqual([]);
  // deux phrases différentes ne partagent pas un fichier
  expect(new Set(textos.map(archivo)).size).toBe(new Set(textos).size);
});

test('chaque réplique d’un habitant est enregistrée avec sa voix (sinon : scripts/voces.py)', () => {
  const quartiers = readdirSync('content').flatMap(n => readdirSync(`content/${n}`).map(id => readQuartier(n, id).data!.quartier));
  const todo = quartiers.flatMap(dichos);
  expect(todo.map(d => archivoDicho(d.voz, d.es)).filter(f => !existsSync(`public/voces/${f}`))).toEqual([]);
  // deux répliques différentes ne partagent pas un fichier, et aucun enregistrement ne traîne
  const usados = new Set(todo.map(d => archivoDicho(d.voz, d.es)));
  expect(usados.size).toBe(new Set(todo.map(d => `${d.voz}|${d.es}`)).size);
  const hay = readdirSync('public/voces', { withFileTypes: true }).filter(d => d.isDirectory()).flatMap(d => readdirSync(`public/voces/${d.name}`).map(f => `${d.name}/${f}`));
  expect(hay.filter(f => !usados.has(f))).toEqual([]);
  // seul le chien n'a pas de voix enregistrée
  expect(quartiers.flatMap(q => Object.entries(q.npcs).filter(([, n]) => !n.voz).map(([id]) => id))).toEqual(['toby']);
});
