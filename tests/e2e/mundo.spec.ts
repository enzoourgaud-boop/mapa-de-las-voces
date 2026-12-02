import { expect, test } from '@playwright/test';
import { advance, answer, position, start, walkTo } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test('mission complète : rendre sa voix à Lola, trouver le bon panier, le lui rapporter ; tout est sauvegardé', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await start(page);
  await expect(page.locator('.huesos')).toContainText('3');
  await walkTo(page, 'florista');
  await page.keyboard.press('Space');
  const dlg = page.getByRole('dialog', { name: 'Lola, la florista' });
  await expect(dlg.locator('.replica')).toContainText('Me llamo Lola');
  // Totopo traduit ; Entrée continue (le bouton « Siguiente » garde le focus)
  await dlg.getByRole('button', { name: /Traduire/ }).click();
  await expect(dlg.locator('.traduccion')).toContainText("Je m'appelle Lola");
  await page.keyboard.press('Enter');
  await advance(page);
  await answer(page);
  await page.locator('.dialogo-mundo').getByRole('button', { name: 'Continuer' }).click();
  const said = await advance(page);
  expect(said.join(' ')).toContain('a la derecha de la fuente');
  await expect(page.locator('.voces')).toContainText('1/3');
  await expect(page.locator('.huesos')).toContainText('4');
  // le journal montre l'indice
  await page.getByRole('button', { name: /Misiones/ }).click();
  await expect(page.locator('.misiones')).toContainText('La cesta de Lola');
  await page.keyboard.press('Escape');
  // un leurre : le panier à gauche de la fontaine
  await walkTo(page, 'cesta-izquierda');
  await page.keyboard.press('Space');
  await expect(page.locator('.totopo')).toContainText('pas celui');
  await advance(page);
  // le bon panier
  await walkTo(page, 'cesta-derecha');
  await page.keyboard.press('Space');
  await expect(page.locator('.totopo')).toContainText('tu as trouvé un panier');
  await advance(page);
  await walkTo(page, 'florista', ['cesta-derecha']);
  await page.keyboard.press('Space');
  await expect(page.locator('.dialogo-mundo .replica')).toContainText('¡Mi cesta!');
  await advance(page);
  await expect(page.locator('.huesos')).toContainText('6');
  // rechargement : profil, position, panier ramassé, os et mission sont gardés
  const pos = await position(page);
  await page.reload();
  await expect(page.locator('.huesos')).toContainText('6');
  await expect(page.locator('.voces')).toContainText('1/3');
  expect(await position(page)).toEqual(pos);
  await page.getByRole('button', { name: /Misiones/ }).click();
  await expect(page.locator('.misiones .hecha')).toContainText('La cesta de Lola');
  expect(errors).toEqual([]);
});

test('Don Manuel : on choisit sa réponse, il réagit', async ({ page }) => {
  await start(page);
  await walkTo(page, 'abuelo');
  await page.keyboard.press('Space');
  const dlg = page.getByRole('dialog', { name: 'Don Manuel' });
  await dlg.getByRole('button', { name: /Busco a mi perro/ }).click();
  await expect(dlg).toContainText('¡Está detrás de ti!');
});

test('Totopo aide contre un os ; une erreur crée une alma pendiente, gardée après rechargement', async ({ page }) => {
  await start(page);
  await walkTo(page, 'guia');
  await page.keyboard.press('Space');
  await advance(page);
  const dlg = page.locator('.dialogo-mundo');
  const mode = await dlg.locator('.qa').getAttribute('data-mode');
  await dlg.getByRole('button', { name: /Aide de Totopo/ }).click();
  await expect(page.locator('.huesos')).toContainText('2');
  await expect(dlg.locator('.pista')).toBeVisible();
  if (mode === 'qcm') await expect(dlg.locator('.op.out')).toHaveCount(2);
  await answer(page, true);
  await dlg.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.locator('.voces')).toContainText('0/3');
  await expect(page.locator('.almas')).toContainText('1');
  await page.reload();
  await expect(page.locator('.almas')).toContainText('1');
});

test('les flèches ne servent plus à marcher quand un dialogue est ouvert', async ({ page }) => {
  await start(page);
  await walkTo(page, 'florista');
  await page.keyboard.press('Enter');
  const pos = await position(page);
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(300);
  expect(await position(page)).toEqual(pos);
});
