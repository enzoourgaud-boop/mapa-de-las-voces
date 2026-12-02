/** Outils des tests navigateur : marcher jusqu'à un habitant, répondre juste à la question affichée. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { Grid, type Dir } from '../../src/world/grid';

const DIR = join(import.meta.dirname, '..', '..', 'content', '4e', 'sevilla');
export const map = JSON.parse(readFileSync(join(DIR, 'mapa.tmj'), 'utf8'));
export const bank: Record<string, { answer?: string; tokens?: string[]; type: string }> = Object.fromEntries(
  (JSON.parse(readFileSync(join(DIR, 'questions.json'), 'utf8')) as { id: string; answer?: string; type: string }[]).map(q => [q.id, q]),
);
const KEY: Record<Dir, string> = { abajo: 'ArrowDown', arriba: 'ArrowUp', izquierda: 'ArrowLeft', derecha: 'ArrowRight' };

export async function position(page: Page) {
  const [x, y] = ((await page.locator('.lienzo').getAttribute('data-pos')) ?? '0,0').split(',').map(Number);
  return { x, y };
}

/** Marche case par case jusqu'à se trouver face à l'habitant. */
export async function walkTo(page: Page, npc: string) {
  const g = new Grid(map);
  const path = g.pathTo(await position(page), g.npcs.get(npc)!);
  if (!path) throw new Error(`pas de chemin vers ${npc}`);
  for (const d of path) {
    const before = await page.locator('.lienzo').getAttribute('data-pos');
    // un appui bref = un pas (ou un demi-tour face à un obstacle, qui peut ne rien changer)
    await page.keyboard.press(KEY[d]);
    await page.waitForFunction(b => document.querySelector('.lienzo')?.getAttribute('data-pos') !== b, before, { timeout: 600 }).catch(() => {});
  }
  const end = await position(page);
  if (Math.abs(end.x - g.npcs.get(npc)!.x) + Math.abs(end.y - g.npcs.get(npc)!.y) !== 1) throw new Error(`arrivé en ${end.x},${end.y}, pas à côté de ${npc}`);
}

/** Répond juste (ou faux) à la question affichée. */
export async function answer(page: Page, wrong = false) {
  const qa = page.locator('.qa[data-qid]');
  const q = bank[(await qa.getAttribute('data-qid'))!];
  const mode = await qa.getAttribute('data-mode');
  if (mode === 'qcm') {
    for (const o of await qa.locator('.op').all()) if (((await o.textContent())!.slice(1) === q.answer) !== wrong) return o.click();
  } else if (mode === 'tf') return qa.locator((q.answer === 'verdadero') !== wrong ? '.vf-si' : '.vf-no').click();
  else if (mode === 'order') {
    const toks = q.tokens ?? q.answer!.split(/\s+/);
    for (const t of wrong ? [...toks].reverse() : toks) await qa.locator('.banco .ficha', { hasText: t }).first().click();
    return qa.locator('.tablero .btn').first().click();
  }
  throw new Error(`mode non géré : ${mode}`);
}
