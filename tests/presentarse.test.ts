import { describe, expect, it } from 'vitest';
import { decodeCodigo, encodeCodigo, LIMITS, orders } from '../src/engine/codigo';
import { freshSave, Progress } from '../src/engine/progress';
import { objetoIds } from '../src/engine/quartier';
import { presentarse } from './helpers';

const data = presentarse();
const q = data.quartier;

describe('5e Presentarse : le premier jour au collège', () => {
  it('on fait l’appel : chaque absent se reconnaît à sa description, dans l’ordre', () => {
    const p = new Progress(q, freshSave());
    expect(p.oculto('hugo')).toBe(true);
    p.voz('sara');
    const av = p.voz('profesora');
    expect(av.at(-1)?.pista?.es).toContain('hache – u – ge – o');
    expect(p.encontrar('luis')).toBeNull(); // un autre élève
    expect(p.encontrar('nina')).toBeNull(); // pas encore cherchée
    expect(p.encontrar('hugo')?.texto.es).toContain('Me llamo Hugo');
    expect(p.voz('hugo')[0].pista?.es).toContain('triste');
    expect(p.encontrar('nina')).not.toBeNull();
    expect(p.voz('nina')[0].pista?.es).toContain('veintidós de marzo');
  });

  it('tient dans le code de sauvegarde', () => {
    const o = orders(q, objetoIds(data));
    expect(o.voces.length).toBeLessThanOrEqual(LIMITS.voces);
    expect(o.misiones.length).toBeLessThanOrEqual(LIMITS.misiones);
    expect(o.notions.length).toBeLessThanOrEqual(LIMITS.notions);
    for (const m of q.misiones) expect(m.pasos.length).toBeLessThanOrEqual(LIMITS.pasos);
    const p = new Progress(q, freshSave());
    p.voz('sara');
    const r = decodeCodigo(q, objetoIds(data), encodeCodigo(q, objetoIds(data), p.s, data.questions));
    expect(r.ok && r.bilan.misiones.llegada).toBe(1);
  });

  it('chaque combat a assez de questions sur ses notions (au moins 6)', () => {
    for (const npc of Object.values(q.npcs)) {
      for (const n of npc.pregunta?.notions ?? []) expect(data.questions.filter(x => x.notions.includes(n)).length, n).toBeGreaterThanOrEqual(6);
    }
  });
});
