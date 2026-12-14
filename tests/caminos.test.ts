import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { Grid } from '../src/world/grid';
import { readQuartier } from '../scripts/valider';

const content = join(import.meta.dirname, '..', 'content');
const todos = readdirSync(content).flatMap(n => readdirSync(join(content, n)).map(id => readQuartier(n, id).data!));

describe('les chemins entre quartiers', () => {
  it('chaque chemin mène à un quartier qui a une entrée venant d’ici, sur une case libre', () => {
    let n = 0;
    for (const d of todos) {
      for (const m of d.quartier.mapas) {
        for (const destino of new Grid(d.maps[m.id]).salidas.keys()) {
          n++;
          const otro = todos.find(x => x.quartier.id === destino);
          expect(otro, `${d.quartier.id} → ${destino}`).toBeDefined();
          const entradas = otro!.quartier.mapas.map(x => ({ g: new Grid(otro!.maps[x.id]), c: new Grid(otro!.maps[x.id]).entradas.get(d.quartier.id) })).filter(e => e.c);
          expect(entradas.length, `${destino} : entrée depuis ${d.quartier.id}`).toBe(1);
          expect(entradas[0].g.free(entradas[0].c!.x, entradas[0].c!.y)).toBe(true);
          // on peut revenir : le quartier d'arrivée a un chemin de retour
          expect([...otro!.quartier.mapas].some(x => new Grid(otro!.maps[x.id]).salidas.has(d.quartier.id)), `${destino} → ${d.quartier.id}`).toBe(true);
        }
      }
    }
    expect(n).toBeGreaterThanOrEqual(4);
  });
});
