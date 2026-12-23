import { describe, expect, it } from 'vitest';
import { CANCIONES } from '../src/ui/canciones';

describe('musiques', () => {
  for (const [id, m] of Object.entries(CANCIONES)) {
    it(`${id} se joue en entier (hors navigateur, les notes ne sonnent pas) et dure au moins 25 s`, () => {
      m.compases.forEach((c, n) => { for (let s = 0; s < m.pulsos; s++) m.toca(c, s, 0, n); });
      expect(m.paso * m.pulsos * m.compases.length).toBeGreaterThan(25);
    });
    it(`${id} : la mélodie tient dans la mesure et commence sur une note de l'accord`, () => {
      m.compases.forEach(({ acorde, melodia }, n) => {
        if (melodia.length) expect(acorde.map(x => x % 12), `mesure ${n + 1}`).toContain(melodia[0][1] % 12);
        let fin = 0;
        for (const [at, , largo] of melodia) {
          expect(at, `mesure ${n + 1}`).toBeGreaterThanOrEqual(fin);
          fin = at + largo;
        }
        expect(fin, `mesure ${n + 1}`).toBeLessThanOrEqual(m.pulsos);
      });
    });
  }
});
