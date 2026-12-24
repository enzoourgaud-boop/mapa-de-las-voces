import { describe, expect, it } from 'vitest';
import { decodeCodigo, encodeCodigo, LIMITS, orders } from '../src/engine/codigo';
import { fotoMal, freshSave, Progress } from '../src/engine/progress';
import { objetoIds } from '../src/engine/quartier';
import { familia } from './helpers';

const data = familia();
const q = data.quartier;

describe('5e La familia : reconnaître les membres de la famille', () => {
  it('on ne sait qui est qui qu’une fois la personne reconnue, et seulement quand on la cherche', () => {
    const p = new Progress(q, freshSave());
    expect(p.oculto('carmen')).toBe(true);
    expect(p.oculto('lucia')).toBe(false);
    expect(p.encontrar('carmen')).toBeNull(); // Lucía n'a pas encore parlé
    const av = p.voz('lucia');
    expect(av[0].pista?.es).toContain('Busca a Carmen');
    expect(p.buscando()?.npc).toBe('carmen');
    expect(p.buscado()).toEqual({ tipo: 'npc', id: 'carmen' });
    expect(p.encontrar('elena')).toBeNull(); // une sosie
    expect(p.encontrar('javier')).toBeNull(); // pas encore cherché
    expect(p.encontrar('carmen')?.texto.es).toContain('Soy Carmen');
    expect(p.oculto('carmen')).toBe(false);
    expect(p.oculto('javier')).toBe(true);
    // sa voix rendue, la mission suivante s'ouvre et on cherche le père
    const next = p.voz('carmen');
    expect(next[0].fin).toBe(true);
    expect(next[0].pista?.es).toContain('busca a Javier');
  });

  it('l’ofrenda : la bonne photo d’après la description, pas son leurre', () => {
    const p = new Progress(q, freshSave());
    p.s.misiones = { madre: 3, padre: 2, hermanos: 4, abuelos: 3 };
    expect(p.objeto('retrato-trenzas').ok).toBe(false); // Rosa n'a pas encore parlé
    const av = p.voz('rosa');
    expect(av.at(-1)?.pista?.es ?? '').toContain('Busca la foto de mi madre');
    expect(p.objeto('retrato-gafas').ok).toBe(false);
    expect(p.objeto('retrato-trenzas').ok).toBe(true);
    expect(p.volver('rosa')?.avance.pista?.es).toContain('la foto de mi padre');
    expect(p.objeto('retrato-barba').ok).toBe(false);
    expect(p.objeto('retrato-bigote').ok).toBe(true);
    p.volver('rosa');
    expect(p.s.misiones.ofrenda).toBe(4);
  });

  it('la photo de famille : elle s’ouvre après le repas, dit qui est mal placé, et ne referme pas le chemin', () => {
    const p = new Progress(q, freshSave());
    p.s.misiones = { madre: 3, padre: 2, hermanos: 4, abuelos: 4, ofrenda: 4, comida: 1 };
    expect(p.pendiente('elena')).toBeNull();
    expect(p.completo()).toBe(false);
    expect(p.volver('lucia')!.avance.quien).toBe('elena');
    expect(p.completo()).toBe(true); // mission en plus : une partie déjà finie le reste
    const { m, paso } = p.pendiente('elena')!;
    if (paso.tipo !== 'foto') throw new Error('foto');
    const bien = paso.sitios.map(s => s.npc);
    expect(fotoMal(paso, bien)).toEqual([]);
    expect(fotoMal(paso, ['mercedes', ...bien.slice(1)])).toEqual([bien[0]]);
    expect(fotoMal(paso, bien.map(() => null))).toEqual(bien);
    expect(p.resuelto(m).fin).toBe(true);
    expect(p.pendiente('elena')).toBeNull();
  });

  it('tient dans le code de sauvegarde', () => {
    const o = orders(q, objetoIds(data));
    expect(o.voces.length).toBeLessThanOrEqual(LIMITS.voces);
    expect(o.misiones.length).toBeLessThanOrEqual(LIMITS.misiones);
    expect(o.notions.length).toBeLessThanOrEqual(LIMITS.notions);
    for (const m of q.misiones) expect(m.pasos.length).toBeLessThanOrEqual(LIMITS.pasos);
    const p = new Progress(q, freshSave());
    p.voz('lucia');
    p.encontrar('carmen');
    const r = decodeCodigo(q, objetoIds(data), encodeCodigo(q, objetoIds(data), p.s, data.questions));
    expect(r.ok && r.bilan.misiones.madre).toBe(2);
  });

  it('chaque combat a assez de questions sur ses notions (au moins 6)', () => {
    for (const npc of Object.values(q.npcs)) {
      for (const n of npc.pregunta?.notions ?? []) expect(data.questions.filter(x => x.notions.includes(n)).length, n).toBeGreaterThanOrEqual(6);
    }
  });
});
