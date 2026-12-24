import { describe, expect, it } from 'vitest';
import { decodeCodigo, encodeCodigo, LIMITS, orders } from '../src/engine/codigo';
import { estadoClase, freshSave, Progress } from '../src/engine/progress';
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

  it('la classe d’espagnol : chaque consigne trouve la salle dans l’état qu’elle suppose', () => {
    const paso = q.misiones.find(m => m.id === 'clase')!.pasos[0];
    if (paso.tipo !== 'ordenes') throw new Error('étape inattendue');
    const verbos = { silla: ['sentaos'], pizarra: ['escribid'], libro: ['cerrad', 'abrid'], cuaderno: ['cerrad', 'abrid'] };
    paso.rondas.forEach((r, i) => {
      let desde = 0;
      r.toca.forEach((id, n) => {
        const o = paso.objetos.find(x => x.id === id)!, antes = estadoClase(paso, i, n)[id];
        // on n'ouvre que ce qui est fermé, on ne ferme que ce qui est ouvert, et dans l'ordre de la phrase
        const v = verbos[o.tipo][o.tipo === 'silla' || o.tipo === 'pizarra' || antes ? 0 : 1];
        const en = r.es.toLowerCase().indexOf(v, desde);
        expect(en, `${r.es} → ${id}`).toBeGreaterThanOrEqual(0);
        expect(antes && (o.tipo === 'silla' || o.tipo === 'pizarra')).toBe(false);
        desde = en + 1;
        // sans couleur dans la phrase, un seul objet de ce genre peut être visé
        if (o.color && !r.es.includes(`${o.tipo} ${o.color}`)) expect(paso.objetos.filter(x => x.tipo === o.tipo && estadoClase(paso, i, n)[x.id] === antes).map(x => x.id)).toEqual([id]);
      });
    });
    expect(estadoClase(paso, 1, 3).silla).toBe(false); // aller au tableau fait se lever
  });

  it('la huitième mission tient dans le code, sans changer les anciens', () => {
    const ids = objetoIds(data), hechas = Object.fromEntries(q.misiones.filter(m => !m.extra).map(m => [m.id, m.pasos.length]));
    const s = { ...freshSave(), mapa: q.mapas[0].id, misiones: hechas };
    // produit par la version d'avant la huitième mission
    const viejo = 'H2104-9J210-G1000-00MC1-51';
    expect(new Progress(q, s).completo()).toBe(true);
    expect(encodeCodigo(q, ids, s, [], new Date('2026-12-24T12:00:00Z'))).toBe(viejo);
    const c = encodeCodigo(q, ids, { ...s, misiones: { ...hechas, clase: 1 } }, []);
    const r = decodeCodigo(q, ids, c);
    expect(r.ok && r.bilan.misiones).toEqual({ ...hechas, clase: 1 });
    // une faute de recopie dans la partie ajoutée est refusée
    expect(decodeCodigo(q, ids, c.slice(0, -1) + (c.endsWith('0') ? '1' : '0')).ok).toBe(false);
  });
});
