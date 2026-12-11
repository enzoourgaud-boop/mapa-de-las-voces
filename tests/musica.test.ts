import { describe, expect, it } from 'vitest';
import { CANCIONES } from '../src/ui/sonido';

describe('musiques', () => {
  it('chaque morceau se joue en entier sans erreur (hors navigateur, les notes ne sonnent pas)', () => {
    for (const [id, c] of Object.entries(CANCIONES)) {
      expect(c.paso, id).toBeGreaterThan(0);
      for (let i = 0; i < c.largo; i++) c.toca(i, 0);
    }
  });
});
