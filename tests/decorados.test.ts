import { createHash } from 'node:crypto';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { expect, test } from 'vitest';
import type { TiledMap } from '../src/engine/quartier';
import { DECORADOS } from '../src/world/decorados';

const raiz = join(import.meta.dirname, '..');

test.each(globSync(join(raiz, 'content/*/*/mapas/*.tmj')).map(f => [basename(f, '.tmj'), f]))('%s : le décor peint correspond à la carte (sinon : python3 scripts/pintar.py)', (id, f) => {
  const m = JSON.parse(readFileSync(f, 'utf8')) as TiledMap;
  const capas = m.layers.flatMap(l => (l.type === 'tilelayer' ? [l.data] : []));
  expect(DECORADOS[id]?.huella).toBe(createHash('sha256').update(JSON.stringify(capas)).digest('hex').slice(0, 16));
  for (const c of ['-suelo', '-techo']) expect(existsSync(join(raiz, `public/graficos/mapas/${id}${c}.png`))).toBe(true);
  expect(existsSync(join(raiz, `public/graficos/mapas/combate-${id}.png`))).toBe(true);
});
