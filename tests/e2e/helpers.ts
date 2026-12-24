/** Outils des tests navigateur : marcher jusqu'à un habitant, répondre juste à la question affichée. */
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';
import { Grid, type Dir, STEP } from '../../src/world/grid';

// tous les quartiers : content/<niveau>/<séquence>/
const DIRS = globSync(join(import.meta.dirname, '..', '..', 'content', '*', '*', 'quartier.json')).map(f => join(f, '..'));
const mapOf = (id: string) => JSON.parse(readFileSync(globSync(join(import.meta.dirname, '..', '..', 'content', '*', '*', 'mapas', `${id}.tmj`))[0], 'utf8'));
export const bank: Record<string, { answer?: string; tokens?: string[]; type: string; escribir?: { answer?: string } }> = Object.fromEntries(
  DIRS.flatMap(d => JSON.parse(readFileSync(join(d, 'questions.json'), 'utf8')) as { id: string; answer?: string; type: string }[]).map(q => [q.id, q]),
);
const KEY: Record<Dir, string> = { abajo: 'ArrowDown', arriba: 'ArrowUp', izquierda: 'ArrowLeft', derecha: 'ArrowRight' };

export async function position(page: Page) {
  // juste après un chargement, le monde n'a pas encore placé l'élève
  await page.waitForFunction(() => !!document.querySelector('.lienzo')?.getAttribute('data-pos'));
  const [x, y] = ((await page.locator('.lienzo').getAttribute('data-pos')) ?? '0,0').split(',').map(Number);
  return { x, y };
}

/** Crée un profil et entre dans un quartier (Sevilla par défaut ; les autres sont rejoints directement, sans finir les précédents). */
export async function start(page: Page, pseudo = 'Bot', lugar: 'sevilla' | 'presentarse' | 'familia' = 'sevilla') {
  await page.fill('#pseudo', pseudo);
  await page.getByRole('button', { name: 'Créer et jouer' }).click();
  await page.getByRole('button', { name: lugar === 'sevilla' ? /4e/ : /5e/ }).click();
  if (lugar === 'familia') {
    await page.evaluate(() => localStorage.setItem(`mapa:secuencia:${JSON.parse(localStorage.getItem('mapa:perfil')!)}`, '"familia"'));
    await page.reload();
  }
  await page.getByRole('button', { name: '¡Vamos!' }).click();
}

/** Fait défiler la conversation (Entrée) jusqu'à la question ou la fin. Renvoie les textes vus. */
export async function advance(page: Page): Promise<string[]> {
  const seen: string[] = [];
  for (let k = 0; k < 20; k++) {
    const dlg = page.locator('.dialogo-mundo');
    if (!(await dlg.count()) || (await dlg.locator('.qa[data-qid]').count())) break;
    seen.push(((await dlg.locator('.replica, .totopo').first().textContent()) ?? '').trim());
    await dlg.locator('.fila .btn:not(.sec)').click();
  }
  return seen;
}

/** Marche case par case jusqu'à se trouver face à l'habitant ou à l'objet. */
export async function walkTo(page: Page, target: string, gone: string[] = []) {
  const g = new Grid(mapOf((await page.locator('.lienzo').getAttribute('data-mapa')) ?? 'sevilla'));
  for (const id of gone) g.gone.add(id);
  const path = g.pathTo(await position(page), g.npcs.get(target) ?? g.objetos.get(target) ?? g.estaciones.get(target) ?? g.lugares.get(target) ?? g.salidas.get(target)!);
  if (!path) throw new Error(`pas de chemin vers ${target}`);
  const pos = () => page.locator('.lienzo').getAttribute('data-pos');
  const press = async (d: Dir) => {
    const before = await pos();
    await page.keyboard.press(KEY[d]);
    await page.waitForFunction(b => document.querySelector('.lienzo')?.getAttribute('data-pos') !== b, before, { timeout: 800 }).catch(() => {});
  };
  for (const d of path) {
    // un appui bref dans une nouvelle direction fait seulement tourner ; un second appui fait le pas
    const antes = await position(page);
    if (!(await pos())!.endsWith(`,${d}`)) await press(d);
    const p = await position(page), [dx, dy] = STEP[d];
    // appuyé avant la fin du pas précédent : l'élève a avancé au lieu de seulement tourner
    if (p.x !== antes.x || p.y !== antes.y) continue;
    if (g.free(p.x + dx, p.y + dy)) await press(d);
  }
  // un chemin vers un autre quartier : si le tout premier appui s'est perdu (monde encore en train de s'ouvrir), on insiste
  const mapa = await page.locator('.lienzo').getAttribute('data-mapa');
  for (let k = 0; k < 2 && g.salidas.has(target) && (await page.locator('.lienzo').getAttribute('data-mapa')) === mapa && path.length; k++) await press(path.at(-1)!);
  if (g.salidas.has(target)) return;
  const end = await position(page);
  const t = g.npcs.get(target) ?? g.objetos.get(target) ?? g.estaciones.get(target) ?? g.lugares.get(target) ?? g.salidas.get(target)!;
  // un chemin vers un autre quartier se franchit : on est alors ailleurs
  if (!g.salidas.has(target) && Math.abs(end.x - t.x) + Math.abs(end.y - t.y) > 1) throw new Error(`arrivé en ${end.x},${end.y}, pas à côté de ${target}`);
}

/** Marche jusque sur un lieu (fin d'itinéraire). */
export async function walkOnto(page: Page, lugar: string) {
  await walkTo(page, lugar);
  const g = new Grid(mapOf((await page.locator('.lienzo').getAttribute('data-mapa')) ?? 'sevilla'));
  const t = g.lugares.get(lugar)!, p = await position(page);
  const d: Dir = t.x > p.x ? 'derecha' : t.x < p.x ? 'izquierda' : t.y > p.y ? 'abajo' : 'arriba';
  await page.keyboard.press(KEY[d]);
}

/** Répond juste (ou faux) à la question affichée. */
export async function answer(page: Page, wrong = false) {
  const qa = page.locator('.qa[data-qid]');
  const q = bank[(await qa.getAttribute('data-qid'))!];
  await qa.locator('.op, .vf-si, .ficha, .palabra, .escr input').first().waitFor();
  const mode = await qa.getAttribute('data-mode');
  if (mode === 'qcm') {
    for (const o of await qa.locator('.op:not([disabled])').all()) if (((await o.textContent())!.slice(1) === q.answer) !== wrong) return o.click();
  } else if (mode === 'tf') return qa.locator((q.answer === 'verdadero') !== wrong ? '.vf-si' : '.vf-no').click();
  else if (mode === 'order') {
    const toks = q.tokens ?? q.answer!.split(/\s+/);
    for (const t of wrong ? [...toks].reverse() : toks) await qa.locator('.banco .ficha', { hasText: new RegExp(`^${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }).first().click();
    return qa.locator('.tablero .btn').first().click();
  }
  else if (mode === 'match') {
    const pairs = (q as unknown as { pairs: [string, string][] }).pairs;
    for (let i = 0; i < pairs.length; i++) {
      await qa.locator('.palabra', { hasText: pairs[i][0] }).first().click();
      await qa.locator(`.imagen[data-img="${wrong ? pairs[(i + 1) % pairs.length][1] : pairs[i][1]}"]`).click();
    }
    return qa.locator('.tablero .btn').first().click();
  } else if (mode === 'write') {
    await qa.locator('.escr input').fill(wrong ? 'zzz' : (!!(await page.locator('.escrita-chip').count()) && q.escribir?.answer) || q.answer!);
    return qa.locator('.escr button[type=submit]').click();
  }
  throw new Error(`mode non géré : ${mode}`);
}

/** Répond juste à toutes les questions de la conversation en cours (combat compris), jusqu'à la fin. Renvoie les textes vus. */
export async function talkThrough(page: Page): Promise<string[]> {
  const seen: string[] = [];
  for (let k = 0; k < 12; k++) {
    seen.push(...(await advance(page)));
    if (!(await page.locator('.dialogo-mundo .qa[data-qid]').count())) return seen;
    await answer(page);
    await page.locator('.dialogo-mundo').getByRole('button', { name: 'Continuer' }).click();
  }
  return seen;
}
