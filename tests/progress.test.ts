import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { freshSave, HUESOS_INICIO, Progress, readSave } from '../src/engine/progress';
import { parseQuartier } from '../src/engine/quartier';

const DIR = join(import.meta.dirname, '..', 'content', '4e', 'sevilla');
const read = (f: string) => JSON.parse(readFileSync(join(DIR, f), 'utf8'));
const { data } = parseQuartier({ quartier: read('quartier.json'), questions: read('questions.json'), map: read('mapa.tmj') });
const quartier = data!.quartier;

describe('progression et missions', () => {
  it('une mission avance : voix rendue → indice → bon objet → retour', () => {
    const p = new Progress(quartier, freshSave());
    expect(p.objeto('cesta-derecha').ok).toBe(false); // trop tôt : personne ne le cherche
    const pistas = p.voz('florista');
    expect(pistas[0].es).toContain('a la derecha de la fuente');
    expect(p.s.huesos).toBe(HUESOS_INICIO + 1);
    expect(p.buscado()).toBe('cesta-derecha');
    expect(p.objeto('cesta-izquierda').ok).toBe(false); // un leurre
    expect(p.objeto('cesta-derecha').ok).toBe(true);
    expect(p.s.cogidos).toContain('cesta-derecha');
    expect(p.volver('guia')).toBeNull(); // pas le bon habitant
    const back = p.volver('florista')!;
    expect(back.huesos).toBe(2);
    expect(p.paso(quartier.misiones[0])).toBeNull();
    expect(p.s.huesos).toBe(HUESOS_INICIO + 3);
  });
  it('une voix rendue ne rapporte ses os qu’une fois', () => {
    const p = new Progress(quartier, freshSave());
    p.voz('guia');
    p.voz('guia');
    expect(p.s.huesos).toBe(HUESOS_INICIO + 1);
  });
  it('on ne dépense pas d’os qu’on n’a pas', () => {
    const p = new Progress(quartier, { ...freshSave(), huesos: 1 });
    expect(p.gastarHueso()).toBe(true);
    expect(p.gastarHueso()).toBe(false);
    expect(p.s.huesos).toBe(0);
  });
  it('une sauvegarde abîmée ou ancienne repart proprement', () => {
    expect(readSave(null)).toEqual(freshSave());
    expect(readSave({ v: 99, huesos: 50 })).toEqual(freshSave());
    expect(readSave({ v: 1, huesos: 7 }).huesos).toBe(7);
    expect(readSave({ v: 1, huesos: 7 }).voces).toEqual([]);
  });
});
