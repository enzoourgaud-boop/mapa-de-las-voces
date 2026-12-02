import { expect, test } from '@playwright/test';
import { answer, position, walkTo } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test('arriver, marcher au clavier, parler à Lola et lui rendre sa voix', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.getByRole('button', { name: '¡Vamos!' }).click();
  const start = await position(page);
  await walkTo(page, 'florista');
  expect(await position(page)).not.toEqual(start);
  await page.keyboard.press('Space');
  const dlg = page.getByRole('dialog', { name: 'Lola, la florista' });
  await expect(dlg).toBeVisible();
  await expect(dlg.locator('.replica')).toContainText('Me llamo Lola');
  // Totopo traduit
  await dlg.getByRole('button', { name: /Traduire/ }).click();
  await expect(dlg.locator('.traduccion')).toContainText("Je m'appelle Lola");
  // Entrée fait avancer le dialogue (le bouton a le focus)
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(dlg.locator('.qa[data-qid]')).toBeVisible();
  await answer(page);
  await expect(dlg.locator('.fb')).toBeVisible();
  await dlg.getByRole('button', { name: 'Continuer' }).click();
  await expect(dlg.locator('.replica')).toContainText('¡Gracias!');
  await dlg.getByRole('button', { name: 'Au revoir' }).click();
  await expect(page.locator('.voces')).toHaveText(/1\/3/);
  // la voix retrouvée est gardée après un rechargement
  await page.reload();
  await expect(page.locator('.voces')).toHaveText(/1\/3/);
  expect(errors).toEqual([]);
});

test('une mauvaise réponse ne rend pas la voix', async ({ page }) => {
  await page.getByRole('button', { name: '¡Vamos!' }).click();
  await walkTo(page, 'guia');
  await page.keyboard.press('Space');
  const dlg = page.getByRole('dialog', { name: 'Paco, el guía' });
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await answer(page, true);
  await dlg.getByRole('button', { name: 'Continuer' }).click();
  await expect(dlg.locator('.replica')).toContainText('Vuelve más tarde');
  await dlg.getByRole('button', { name: 'Au revoir' }).click();
  await expect(page.locator('.voces')).toHaveText(/0\/3/);
});

test('les flèches ne servent plus à marcher quand un dialogue est ouvert', async ({ page }) => {
  await page.getByRole('button', { name: '¡Vamos!' }).click();
  await walkTo(page, 'abuelo');
  await page.keyboard.press('Enter');
  const pos = await position(page);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(300);
  expect(await position(page)).toEqual(pos);
});
