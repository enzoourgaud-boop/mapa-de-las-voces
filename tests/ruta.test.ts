import { describe, expect, it } from 'vitest';
import { Progress, freshSave } from '../src/engine/progress';
import { type Orden, recorre, type Ruta } from '../src/engine/ruta';
import { Grid, STEP } from '../src/world/grid';
import { sevilla } from './helpers';

const data = sevilla();
const paso = data.quartier.misiones.find(m => m.id === 'guiar')!.pasos[0] as Ruta;
const [R, I, D, P]: Orden[] = ['recto', 'izquierda', 'derecha', 'puente'];

describe('guider Hans', () => {
  it('les consignes mènent au but, par tout chemin possible', () => {
    expect(recorre(paso, 0, [R, I, R, P]).fallo).toBeNull();
    expect(recorre(paso, 0, [R, I, R, R]).fallo).toBeNull(); // « tout droit » sur le pont est vrai aussi
    expect(recorre(paso, 1, [P, D, R, R]).fallo).toBeNull(); // par la rive
    expect(recorre(paso, 1, [P, R, D, R, R, D, R, I, R]).fallo).toBeNull(); // par l'avenue
    expect(recorre(paso, 2, [R, D, R, I, R, D, R]).fallo).toBeNull();
  });

  it('un mauvais chemin l’arrête ou le perd', () => {
    expect(recorre(paso, 0, [R, D, R])).toMatchObject({ fallo: 'muro', pasos: [{ en: 'camino' }, { dir: 'arriba' }] });
    expect(recorre(paso, 0, [P]).fallo).toBe('puente');
    expect(recorre(paso, 0, [R]).fallo).toBe('perdido');
  });

  it('chaque rue du plan se marche vraiment sur la carte, dans la direction annoncée', () => {
    const g = new Grid(data.maps[paso.mapa]);
    for (const id of [...g.npcs.keys(), ...g.objetos.keys()]) g.gone.add(id);
    const c = (id: string) => paso.cruces.find(x => x.id === id)!;
    for (const k of paso.calles) {
      const a = c(k.de), b = c(k.a), ruta = g.routeTo(a, b), [dx, dy] = STEP[k.dir];
      expect(ruta, `${k.de} → ${k.a}`).not.toBeNull();
      expect(g.routeTo(b, a)).not.toBeNull();
      expect((b.x - a.x) * dx + (b.y - a.y) * dy, `${k.de} → ${k.a}`).toBeGreaterThan(Math.abs((b.x - a.x) * dy + (b.y - a.y) * dx));
      // pas de grand détour : la rue est bien une ligne droite, à un arbre près
      expect(ruta!.length).toBeLessThanOrEqual(Math.abs(b.x - a.x) + Math.abs(b.y - a.y) + 2);
    }
  });

  it('elle vient après « Un turista perdido » et ne bloque pas le chemin', () => {
    const p = new Progress(data.quartier, freshSave());
    expect(p.pendiente('turista')?.m.id).toBe('turista');
    p.s.misiones.turista = 1;
    expect(p.pendiente('turista')?.m.id).toBe('guiar');
    p.s.misiones = Object.fromEntries(data.quartier.misiones.filter(m => !m.extra).map(m => [m.id, m.pasos.length]));
    expect(p.completo()).toBe(true);
  });
});
