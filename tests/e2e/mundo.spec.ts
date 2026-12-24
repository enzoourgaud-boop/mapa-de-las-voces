import { expect, test } from '@playwright/test';
import { advance, answer, position, start, talkThrough, walkOnto, walkTo } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  // dans toutes les parties jouées ici, une réplique sans enregistrement est une erreur (le serveur renvoie alors une page)
  sinVoz.length = 0;
  page.on('response', r => {
    if (r.url().includes('/voces/') && (!r.ok() || r.headers()['content-type']?.includes('html'))) sinVoz.push(decodeURI(r.url()));
  });
});
const sinVoz: string[] = [];
test.afterEach(() => expect(sinVoz).toEqual([]));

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
  // la question devient un combat contre le Silencio : 3 bonnes réponses le font tomber
  await advance(page);
  await expect(page.locator('.cb-escena')).toBeVisible();
  await expect(page.locator('.cb-ficha-pv.cb-ene')).toContainText('3/3');
  const said = await talkThrough(page);
  expect(said.join(' ')).toContain('a la derecha de la fuente');
  await expect(page.locator('.voces')).toContainText('1/5');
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
  await expect(page.locator('.voces')).toContainText('1/5');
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
  // le Silencio contre-attaque : un PV de moins, le combat continue
  await expect(dlg.locator('.cb-ficha-pv.cb-yo')).toContainText('2/3');
  await dlg.getByRole('button', { name: 'Continuer' }).click();
  await expect(dlg.locator('.qa[data-qid]')).toBeVisible();
  await expect(page.locator('.voces')).toContainText('0/5');
  await expect(page.locator('.almas')).toContainText('1');
  await page.reload();
  await expect(page.locator('.almas')).toContainText('1');
});

for (const reducedMotion of ['no-preference', 'reduce'] as const) test(`dernier coup (${reducedMotion}) : le Silencio s'en va, Lola reprend ses couleurs`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion });
  await start(page);
  await walkTo(page, 'florista');
  await page.keyboard.press('Space');
  await advance(page);
  const lola = page.locator('.cb-ene .cb-grande');
  await expect(lola).toHaveCSS('filter', /grayscale/);
  for (let i = 0; i < 3; i++) {
    if (i) await page.getByRole('button', { name: 'Continuer' }).click();
    await answer(page);
  }
  await expect(page.locator('.cb-accion')).toHaveText('¡Lola recupera su voz!');
  await expect(lola).toHaveCSS('filter', /^(none|grayscale\(0\) brightness\(1\))$/);
  await expect(page.locator('.cb-fantasma')).toHaveCSS('opacity', '0');
});

test('un habitant se fait entendre, normalement ou plus lentement', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { oido: number[] };
    w.oido = [];
    HTMLMediaElement.prototype.play = function () { w.oido.push(this.playbackRate); return Promise.resolve(); };
  });
  await page.reload();
  await start(page);
  await walkTo(page, 'florista');
  const son = page.waitForResponse(r => r.url().includes('/voces/mujer/hola-me-llamo-lola'));
  await page.keyboard.press('Space');
  expect((await son).headers()['content-type']).toContain('audio');
  await page.getByRole('button', { name: 'Écouter', exact: true }).click();
  await page.getByRole('button', { name: 'Écouter plus lentement' }).click();
  expect(await page.evaluate(() => (window as unknown as { oido: number[] }).oido)).toEqual([1, 0.65]);
  await expect(page.locator('.replica')).toContainText('Me llamo Lola');
  await page.getByRole('button', { name: /Siguiente/ }).click();
  await expect(page.locator('.replica')).toContainText('El Silencio está borrando');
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

test('le train : vaincre le Silencio, répondre à Carmen, partir à Granada et y suivre un itinéraire', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await start(page);
  // la gare est fermée tant que le Silencio est là
  await walkTo(page, 'taquillera');
  await page.keyboard.press('Space');
  await expect(page.locator('.dialogo-mundo .replica')).toContainText('El Silencio está delante de la puerta');
  await advance(page);
  await walkTo(page, 'silencio-estacion');
  await page.keyboard.press('Space');
  await expect(page.locator('.dialogo-mundo')).toContainText('Aquí no se habla');
  await talkThrough(page);
  await walkTo(page, 'taquillera', ['silencio-estacion']);
  await page.keyboard.press('Space');
  await expect(page.locator('.dialogo-mundo .replica')).toContainText('¿Qué vas a hacer en Granada?');
  await talkThrough(page);
  // la gare s'ouvre
  await walkTo(page, 'estacion-sevilla', ['silencio-estacion']);
  await page.keyboard.press('Space');
  await page.getByRole('dialog', { name: /Estación de Sevilla/ }).getByRole('button', { name: 'Granada' }).click();
  await expect(page.locator('.lienzo')).toHaveAttribute('data-mapa', 'granada');
  await expect(page.locator('.lugar')).toContainText('Granada');
  // on arrive au départ de la nouvelle carte, devant la gare
  await expect(page.locator('.lienzo')).toHaveAttribute('data-pos', /^2,3,/);
  // à Granada : le jardinier, puis le patio des mosaïques
  await walkTo(page, 'jardinero');
  await page.keyboard.press('Space');
  await talkThrough(page);
  await walkOnto(page, 'patio-mosaicos');
  await expect(page.locator('.dialogo-mundo .replica')).toContainText('mosaicos');
  await expect(page.locator('.zona')).toContainText('patio de los mosaicos');
  await advance(page);
  // rechargement : on est toujours à Granada
  await page.reload();
  await expect(page.locator('.lienzo')).toHaveAttribute('data-mapa', 'granada');
  expect(errors).toEqual([]);
});

test('code de sauvegarde : continuer sur un autre profil, et le professeur le lit', async ({ page }) => {
  await start(page, 'Ana');
  await walkTo(page, 'florista');
  await page.keyboard.press('Space');
  await talkThrough(page);
  await expect(page.locator('.voces')).toContainText('1/');
  await page.getByRole('button', { name: /Options/ }).click();
  const code = (await page.locator('.codigo').textContent())!.trim();
  await page.getByRole('button', { name: 'Changer de profil' }).click();
  // un autre élève (ou un autre appareil) reprend avec le code
  await start(page, 'Ana-2');
  await expect(page.locator('.voces')).toContainText('0/');
  await page.getByRole('button', { name: /Options/ }).click();
  await page.fill('#codigo-in', code);
  page.once('dialog', d => d.accept());
  await page.getByRole('button', { name: 'Reprendre' }).click();
  await expect(page.locator('.voces')).toContainText('1/');
  // espace professeur
  await page.goto('./#prof');
  await page.selectOption('#sec-prof', 'sevilla');
  await page.fill('#codes', `Ana ${code}\nHugo ZZZZZ-ZZZZZ-ZZZZZ-ZZZZZ-ZZ`);
  await expect(page.locator('table')).toContainText('Ana');
  await expect(page.locator('table')).toContainText('1/5');
  await expect(page.locator('tr.error')).toContainText('faute de recopie');
});

test('le jeu fonctionne hors ligne une fois chargé', async ({ page, context }) => {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.reload();
  await start(page, 'Hors ligne');
  await walkTo(page, 'florista');
  await page.keyboard.press('Space');
  await expect(page.locator('.dialogo-mundo .replica')).toContainText('Me llamo Lola');
  await context.setOffline(false);
});

test('à la souris ou au doigt : on clique une case, l’élève y va ; un appui bref dans une autre direction fait seulement tourner', async ({ page }) => {
  await start(page);
  expect(await position(page)).toEqual({ x: 12, y: 12 });
  // un appui bref vers la gauche : l'élève se tourne, sans avancer
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.lienzo')).toHaveAttribute('data-pos', '12,12,izquierda');
  // clic trois cases à gauche (la caméra est centrée sur l'élève : 240 × 160 pixels de jeu)
  const box = (await page.locator('.lienzo canvas').boundingBox())!;
  const scale = box.width / 240;
  await page.mouse.click(box.x + box.width / 2 - 3 * 16 * scale, box.y + box.height / 2);
  await expect(page.locator('.lienzo')).toHaveAttribute('data-pos', /^9,12,/);
});

test('5e La familia : reconnaître la mère de Lucía d’après sa description, malgré ses sosies', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await start(page, 'Fam', 'familia');
  await expect(page.locator('.lugar')).toContainText('Valencia');
  // Lucía d'abord : un combat pour sa voix, puis elle décrit sa mère
  await walkTo(page, 'lucia');
  await page.keyboard.press('Space');
  await expect(page.locator('.dialogo-mundo .replica')).toContainText('Me llamo Lucía');
  const said = await talkThrough(page);
  expect(said.join(' ')).toContain('Busca a Carmen');
  await expect(page.locator('.voces')).toContainText('1/7');
  // une sosie : cheveux longs et châtains, mais pas de lunettes
  await walkTo(page, 'elena');
  await page.keyboard.press('Space');
  await expect(page.locator('.dialogo-mundo .replica')).toContainText('no llevo gafas');
  await page.locator('.dialogo-mundo .fila .btn:not(.sec)').click();
  await expect(page.locator('.dialogo-mundo .totopo')).toContainText('pas la personne décrite');
  await advance(page);
  // Totopo flaire la personne cherchée
  await page.getByRole('button', { name: /Misiones/ }).click();
  await expect(page.locator('.misiones')).toContainText('Busca a Carmen');
  await page.getByRole('button', { name: /flaire la piste/ }).click();
  await expect(page.locator('.pista')).toContainText('Totopo tire vers');
  await page.keyboard.press('Escape');
  // la bonne personne : elle se présente, puis le combat pour sa voix
  await walkTo(page, 'carmen');
  await page.keyboard.press('Space');
  await expect(page.getByRole('dialog', { name: /Carmen/ }).locator('.replica')).toContainText('¡Sí, soy yo!');
  await talkThrough(page);
  await expect(page.locator('.voces')).toContainText('2/7');
  // le grand-père : on ne le cherche pas encore, on ne sait pas qui c'est, il marmonne
  await walkTo(page, 'antonio');
  await page.keyboard.press('Space');
  await expect(page.getByRole('dialog', { name: 'Un señor mayor' }).locator('.replica')).toContainText('Mmm');
  await page.locator('.dialogo-mundo .fila .btn:not(.sec)').click();
  await expect(page.locator('.dialogo-mundo .totopo')).toContainText('busca a Javier');
  expect(errors).toEqual([]);
});

test('animations réduites (réglage fréquent sur PC) : l’élève saute de case, mais toujours au rythme de la marche', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page);
  await position(page); // le monde est prêt : le clic ne se perd pas
  const box = (await page.locator('.lienzo canvas').boundingBox())!;
  const scale = box.width / 240;
  await page.mouse.click(box.x + box.width / 2 - 3 * 16 * scale, box.y + box.height / 2);
  await page.waitForTimeout(500);
  expect((await position(page)).x).toBeGreaterThan(9);
  await expect(page.locator('.lienzo')).toHaveAttribute('data-pos', /^9,12,/);
});

test('5e Presentarse : le jour de la rentrée, faire l’appel en reconnaissant les absents', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.fill('#pseudo', 'Pre');
  await page.getByRole('button', { name: 'Créer et jouer' }).click();
  // en 5e, on commence au collège : la première séquence de l'année
  await expect(page.getByRole('button', { name: /5e/ })).toContainText('Presentarse → La familia');
  await page.getByRole('button', { name: /5e/ }).click();
  await page.getByRole('button', { name: '¡Vamos!' }).click();
  await expect(page.locator('.lugar')).toContainText('El colegio');
  await walkTo(page, 'sara');
  await page.keyboard.press('Space');
  await expect(page.locator('.dialogo-mundo .replica')).toContainText('Me llamo Sara');
  await talkThrough(page);
  await walkTo(page, 'profesora');
  await page.keyboard.press('Space');
  const said = await talkThrough(page);
  expect(said.join(' ')).toContain('hache – u – ge – o');
  await expect(page.locator('.voces')).toContainText('2/7');
  // Luis épelle son prénom : ce n'est pas lui
  await walkTo(page, 'luis');
  await page.keyboard.press('Space');
  await expect(page.locator('.dialogo-mundo .replica')).toContainText('ele – u – i – ese');
  await page.locator('.dialogo-mundo .fila .btn:not(.sec)').click();
  await expect(page.locator('.dialogo-mundo .totopo')).toContainText('pas la personne décrite');
  await advance(page);
  await walkTo(page, 'hugo');
  await page.keyboard.press('Space');
  await expect(page.getByRole('dialog', { name: /Hugo/ }).locator('.replica')).toContainText('¡Sí, soy yo!');
  await talkThrough(page);
  await expect(page.locator('.voces')).toContainText('3/7');
  expect(errors).toEqual([]);
});

test('un monde continu : le chemin du quartier suivant s’ouvre quand tout est fini ; on peut toujours revenir en arrière', async ({ page }) => {
  await start(page, 'Camino', 'familia');
  await expect(page.locator('.lugar')).toContainText('Valencia');
  // un chemin se franchit en marchant dessus
  // vers Sevilla (4e) : les missions de Lucía ne sont pas finies, le Silencio bloque la route
  await walkTo(page, 'sevilla');
  await expect(page.locator('.dialogo-mundo .totopo')).toContainText('bloque encore la route');
  await page.getByRole('button', { name: 'Au revoir' }).click();
  // vers le collège (la séquence d'avant) : toujours ouvert, on arrive par la rue du collège
  await walkTo(page, 'presentarse');
  await expect(page.locator('.lugar')).toContainText('El colegio');
  await expect(page.locator('.lienzo')).toHaveAttribute('data-pos', /^28,20,/);
  // et l'on revient dans le quartier de Lucía, à l'entrée du chemin du collège
  // (première vraie visite du collège : Totopo le présente d'abord)
  const vamos = page.getByRole('button', { name: '¡Vamos!' });
  if (await vamos.isVisible()) await vamos.click();
  await walkTo(page, 'familia');
  await expect(page.locator('.lugar')).toContainText('Valencia');
  await expect(page.locator('.lienzo')).toHaveAttribute('data-pos', /^1,10,/);
  // après un rechargement, on reprend là où l'on était
  await page.reload();
  await expect(page.locator('.lugar')).toContainText('Valencia');
});

test('le collège terminé, le chemin mène au quartier de Lucía, où Totopo accueille l’élève', async ({ page }) => {
  await start(page, 'Fin', 'presentarse');
  // une sauvegarde où toutes les missions du collège sont finies
  await page.evaluate(() => {
    const id = JSON.parse(localStorage.getItem('mapa:perfil')!);
    const k = `mapa:save:${id}:presentarse`;
    const s = JSON.parse(localStorage.getItem(k)!);
    s.misiones = { llegada: 2, hugo: 2, nina: 2, diego: 2, fecha: 2, musica: 1, patio: 2 };
    localStorage.setItem(k, JSON.stringify(s));
  });
  await page.reload();
  await walkTo(page, 'familia');
  await expect(page.locator('.lugar')).toContainText('Valencia');
  await expect(page.getByRole('dialog', { name: 'Totopo' })).toContainText('quartier de Lucía');
  await page.getByRole('button', { name: '¡Vamos!' }).click();
  await expect(page.locator('.lienzo')).toHaveAttribute('data-pos', /^1,10,/);
});

test('au PC, après un clic sur « Parler » ou « Misiones », les flèches font toujours marcher', async ({ page }) => {
  await start(page, 'Clic', 'presentarse');
  const a = await position(page);
  await page.getByRole('button', { name: /Parler/ }).click();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect.poll(async () => (await position(page)).x).toBe(a.x - 1);
  await page.getByRole('button', { name: /Misiones/ }).click();
  await page.getByRole('button', { name: 'Fermer' }).click();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect.poll(async () => (await position(page)).x).toBe(a.x);
});

test('5e La familia : l’ofrenda, retrouver la photo décrite et la rapporter à Rosa', async ({ page }) => {
  await start(page, 'Ofrenda', 'familia');
  await page.evaluate(() => {
    const k = `mapa:save:${JSON.parse(localStorage.getItem('mapa:perfil')!)}:familia`;
    const s = JSON.parse(localStorage.getItem(k)!);
    s.misiones = { madre: 3, padre: 2, hermanos: 4, abuelos: 4 };
    s.voces = ['lucia', 'carmen', 'javier', 'pablo', 'sara', 'antonio', 'rosa'];
    localStorage.setItem(k, JSON.stringify(s));
  });
  await page.reload();
  // le leurre : cheveux blancs, mais des lunettes et pas de tresses
  await walkTo(page, 'retrato-gafas');
  await page.keyboard.press('Space');
  await expect(page.locator('.dialogo-mundo .totopo')).toContainText('mais pas celui qu');
  await advance(page);
  await walkTo(page, 'retrato-trenzas');
  await page.keyboard.press('Space');
  await expect(page.locator('.dialogo-mundo .totopo')).toContainText('un portrait de famille');
  await advance(page);
  await walkTo(page, 'rosa', ['retrato-trenzas']);
  await page.keyboard.press('Space');
  await expect(page.locator('.dialogo-mundo .replica')).toContainText('es mi madre');
});

test('5e La familia : la photo, placer chacun d’après les phrases d’Elena ; une partie finie garde son chemin ouvert', async ({ page }) => {
  await start(page, 'Foto', 'familia');
  await page.evaluate(() => {
    const k = `mapa:save:${JSON.parse(localStorage.getItem('mapa:perfil')!)}:familia`;
    const s = JSON.parse(localStorage.getItem(k)!);
    s.misiones = { madre: 3, padre: 2, hermanos: 4, abuelos: 4, ofrenda: 4, comida: 2 };
    s.voces = ['lucia', 'carmen', 'javier', 'pablo', 'sara', 'antonio', 'rosa'];
    s.cogidos = ['silencio-mesa', 'retrato-trenzas', 'retrato-bigote'];
    localStorage.setItem(k, JSON.stringify(s));
  });
  await page.reload();
  await walkTo(page, 'elena', ['silencio-mesa', 'retrato-trenzas', 'retrato-bigote']);
  await page.keyboard.press('Space');
  const dlg = page.locator('.dialogo-mundo');
  await expect(dlg.locator('.replica')).toContainText('una foto de mi familia');
  await page.keyboard.press('Enter');
  const foto = dlg.getByRole('button', { name: '¡Foto!' });
  await expect(foto).toBeDisabled();
  const poner = (n: string) => dlg.getByRole('button', { name: new RegExp(`^${n}\\.`) }).click();
  // les places se remplissent dans l'ordre ; Mercedes n'est pas la grand-mère, et l'oncle et le père sont inversés
  for (const n of ['Mercedes', 'Luis', 'Inés', 'Marta', 'Miguel', 'Nuria']) await poner(n);
  await foto.click();
  await expect(dlg.locator('.pista')).toContainText('3 places ne vont pas');
  for (const [sitio, n] of [['la abuela', 'Pilar'], ['el padre', 'Diego'], ['el tío', 'Luis'], ['el padre', 'Miguel']]) {
    await dlg.getByRole('button', { name: new RegExp(`^${sitio} de Hugo`) }).click();
    await poner(n);
  }
  await foto.click();
  await expect(dlg.getByRole('img', { name: /Pilar/ })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(dlg.locator('.replica')).toContainText('Qué foto tan bonita');
  await page.keyboard.press('Enter');
  await expect(dlg.locator('.totopo')).toContainText('Mission accomplie');
  await page.keyboard.press('Enter');
  await expect(dlg).toHaveCount(0);
  await page.getByRole('button', { name: /Misiones/ }).click();
  await expect(page.locator('.misiones li.hecha')).toHaveCount(7);
});

test('5e Presentarse : le cours d’espagnol, suivre les consignes dans l’ordre', async ({ page }) => {
  await start(page, 'Clase', 'presentarse');
  await page.evaluate(() => {
    const k = `mapa:save:${JSON.parse(localStorage.getItem('mapa:perfil')!)}:presentarse`;
    const s = JSON.parse(localStorage.getItem(k)!);
    s.misiones = { llegada: 2, hugo: 2, nina: 2, diego: 2, fecha: 2, musica: 1, patio: 2 };
    s.voces = ['sara', 'profesora', 'hugo', 'nina', 'diego', 'conserje', 'musica'];
    s.cogidos = ['silencio-patio'];
    localStorage.setItem(k, JSON.stringify(s));
  });
  await page.reload();
  await walkTo(page, 'profesora', ['silencio-patio']);
  await page.keyboard.press('Space');
  const dlg = page.locator('.dialogo-mundo');
  await expect(dlg.locator('.replica')).toContainText('Empieza la clase');
  await page.keyboard.press('Enter');
  const toca = (id: string) => dlg.locator(`.clase-objeto[data-id="${id}"]`).click();
  await toca('silla');
  await toca('libro-azul'); // la consigne dit rojo : on la reprend au début
  await expect(dlg.locator('.pista')).toContainText('on reprend');
  await expect(dlg.getByRole('button', { name: 'ta chaise, tu es debout' })).toBeVisible();
  for (const id of ['silla', 'libro-rojo', 'cuaderno-verde']) await toca(id);
  await page.keyboard.press('Enter');
  for (const id of ['libro-rojo', 'cuaderno-amarillo', 'pizarra']) await toca(id);
  await expect(dlg.locator('.clase-pizarra')).toHaveText('jueves, 15 de octubre');
  await page.keyboard.press('Enter');
  // la dernière s'écoute : le texte est caché, mais on peut le demander
  await expect(dlg.locator('.replica')).not.toContainText('Abrid');
  await dlg.getByRole('button', { name: /Lire la consigne/ }).click();
  await expect(dlg.locator('.replica')).toContainText('Abrid el libro azul');
  for (const id of ['libro-azul', 'cuaderno-amarillo', 'silla']) await toca(id);
  await page.keyboard.press('Enter');
  await expect(dlg.locator('.replica')).toContainText('Ahora entiendes');
  await page.keyboard.press('Enter');
  await expect(dlg.locator('.totopo')).toContainText('Mission accomplie');
  await page.keyboard.press('Enter');
  await expect(dlg).toHaveCount(0);
  await page.getByRole('button', { name: /Misiones/ }).click();
  await expect(page.locator('.misiones li.hecha')).toHaveCount(8);
});

test('4e Sevilla : guider Hans, qui suit les consignes sur la carte et peut se perdre', async ({ page }) => {
  await start(page, 'Guia');
  await position(page);
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find(x => x.startsWith('mapa:save:') && x.endsWith(':sevilla'))!;
    localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)!), misiones: { turista: 1 } }));
  });
  await page.reload();
  await walkTo(page, 'turista');
  await page.keyboard.press('Space');
  const dlg = page.locator('.dialogo-mundo');
  await expect(dlg.locator('.replica')).toContainText('Quiero visitar Sevilla');
  await page.keyboard.press('Enter');
  const di = async (v: string, c: string) => {
    await dlg.getByRole('button', { name: v, exact: true }).click();
    await dlg.getByRole('button', { name: c, exact: true }).click();
  };
  const recto = () => di('Sigue', 'todo recto'), izquierda = () => di('Gira', 'a la izquierda'), derecha = () => di('Gira', 'a la derecha'), puente = () => di('Cruza', 'el puente');
  const vamos = () => dlg.getByRole('button', { name: '¡Vamos!' }).click();
  // un verbe avec le mauvais complément n'est pas compris, et ne s'ajoute pas
  await di('Gira', 'el puente');
  await expect(dlg.locator('.pista')).toContainText('ne comprend pas');
  await expect(dlg.locator('.guiar-lista li:not(.nueva)')).toHaveCount(0);
  // tourner du mauvais côté : il va au bout de ce qui est possible, puis s'arrête
  await recto();
  await derecha();
  await recto();
  await vamos();
  await expect(dlg.locator('.replica')).toContainText('no puedo pasar');
  await expect(dlg.locator('.guiar-plano')).toHaveAttribute('data-en', '8,13,arriba');
  for (let k = 0; k < 2; k++) await dlg.getByRole('button', { name: /^Enlever/ }).last().click();
  await expect(dlg.locator('.guiar-plano')).toHaveAttribute('data-en', '12,13,izquierda');
  await izquierda();
  await recto();
  await vamos();
  await expect(dlg.locator('.replica')).toContainText('Estoy perdido');
  await puente();
  await vamos();
  await expect(dlg.locator('.replica')).toContainText('Qué torre tan bonita');
  await page.keyboard.press('Enter');
  await puente();
  await derecha();
  await recto();
  await recto();
  await vamos();
  await expect(dlg.locator('.replica')).toContainText('Ya estoy en la estación', { timeout: 15000 });
  await page.keyboard.press('Enter');
  for (const paso of [recto, derecha, recto, izquierda, recto, derecha, recto]) await paso();
  await vamos();
  await expect(dlg.locator('.replica')).toContainText('La plaza', { timeout: 15000 });
  await page.keyboard.press('Enter');
  await expect(dlg.locator('.replica')).toContainText('Ahora conozco toda la ciudad');
  await page.keyboard.press('Enter');
  await expect(dlg.locator('.totopo')).toContainText('Mission accomplie');
});

test('l’album : les mots de chaque quartier, avec leur voix, les notions ratées signalées, le français à cacher', async ({ page }) => {
  await start(page, 'Album');
  await position(page);
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find(x => x.startsWith('mapa:save:') && x.endsWith(':sevilla'))!;
    localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)!), missed: ['sev-girar'] }));
  });
  await page.reload();
  await position(page);
  await page.getByRole('button', { name: /Álbum/ }).click();
  const alb = page.getByRole('dialog', { name: /Álbum/ });
  await expect(alb.locator('.album-tema small')).toHaveCount(1);
  await alb.getByRole('button', { name: /Indiquer un itinéraire.*à revoir/ }).click();
  const fila = alb.locator('li', { hasText: 'Gira a la izquierda.' });
  await expect(fila).toContainText('Tourne à gauche');
  await expect(fila.getByRole('button', { name: 'Écouter', exact: true })).toBeEnabled();
  await alb.getByRole('checkbox').check();
  await expect(fila).not.toContainText('Tourne à gauche');
  await fila.getByRole('button', { name: /Voir le français/ }).click();
  await expect(fila).toContainText('Tourne à gauche');
  // un autre quartier, même jamais visité
  await alb.getByRole('button', { name: /El barrio de Lucía/ }).click();
  await alb.getByRole('button', { name: /La famille/ }).click();
  await expect(alb.locator('li').first()).toContainText('la familia');
  await page.keyboard.press('Escape');
  await expect(alb).toHaveCount(0);
  // pas d'album pendant une conversation : les réponses y sont
  await walkTo(page, 'florista');
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: /Álbum/ })).toBeDisabled();
});

test('question d’écoute : la phrase enregistrée se lit, même hors ligne, sans jamais afficher la réponse', async ({ page, context }) => {
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      (window as unknown as { voz: HTMLMediaElement }).voz = this;
      return play.call(this);
    };
  });
  await page.evaluate(() => navigator.serviceWorker.ready);
  await start(page, 'Oreille');
  await position(page);
  // un habitant qui a retrouvé sa voix fait réviser la question d'écoute ratée
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find(x => x.startsWith('mapa:save:') && x.endsWith(':sevilla'))!;
    localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)!), voces: ['vecina'], missed: ['sev-eco-biblioteca'], mapa: 'cordoba', abiertos: ['sevilla', 'cordoba'], pos: null }));
  });
  await context.setOffline(true);
  await page.reload();
  const vamos = page.getByRole('button', { name: '¡Vamos!' });
  await vamos.or(page.locator('.lienzo[data-pos]')).first().waitFor();
  if (await vamos.isVisible()) await vamos.click();
  await position(page);
  await walkTo(page, 'vecina');
  await page.keyboard.press('Space');
  await advance(page);
  await expect(page.locator('.qa')).toHaveAttribute('data-qid', 'sev-eco-biblioteca');
  const oida = () => page.evaluate(() => { const v = (window as unknown as { voz?: HTMLMediaElement }).voz; return v ? [v.currentTime > 0.2, v.playbackRate] : null; });
  await expect.poll(oida).toEqual([true, 1]);
  await page.getByRole('button', { name: /Plus lentement/ }).click();
  await expect.poll(oida).toEqual([true, 0.65]);
  await expect(page.locator('.flash-texto')).toHaveCount(0);
  await context.setOffline(false);
});

test('le coup de grâce se donne à l’écrit, avec une question déjà réussie en QCM', async ({ page }) => {
  await start(page, 'Pluma');
  await position(page);
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find(x => x.startsWith('mapa:save:') && x.endsWith(':sevilla'))!;
    localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)!), done: ['sev-girar', 'sev-izquierda'] }));
  });
  await page.reload();
  const vamos = page.getByRole('button', { name: '¡Vamos!' });
  await vamos.or(page.locator('.lienzo[data-pos]')).first().waitFor();
  if (await vamos.isVisible()) await vamos.click();
  await walkTo(page, 'florista');
  await page.keyboard.press('Space');
  await advance(page);
  const qa = page.locator('.qa[data-qid]');
  for (let k = 0; k < 2; k++) {
    await expect(page.locator('.escrita-chip')).toHaveCount(0);
    await answer(page);
    await page.getByRole('button', { name: 'Continuer' }).click();
  }
  // 3e coup : l'énoncé propre à l'écrit, et une réponse sans accent ni majuscule passe
  await expect(qa).toHaveAttribute('data-qid', 'sev-girar');
  await expect(qa).toHaveAttribute('data-mode', 'write');
  await expect(qa.locator('.enun')).toContainText('Tourne à droite');
  await page.getByRole('button', { name: /Aide de Totopo/ }).click();
  await expect(page.locator('.pista')).toContainText('commence par « G »');
  await qa.locator('input').fill('gira a la derecha');
  await page.keyboard.press('Enter');
  await expect(page.locator('.fb.ok')).toBeVisible();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await advance(page);
  await expect(page.locator('.voces')).toContainText('1/5');
  // gardé dans la sauvegarde
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(x => x.startsWith('mapa:save:') && x.endsWith(':sevilla'))!)!).escritas)).toEqual(['sev-girar']);
});

test('un habitant qui a retrouvé sa voix fait réviser à l’écrit : une écoute devient une dictée', async ({ page }) => {
  await start(page, 'Dictado');
  await position(page);
  await page.evaluate(() => {
    const k = Object.keys(localStorage).find(x => x.startsWith('mapa:save:') && x.endsWith(':sevilla'))!;
    localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)!), voces: ['abuelo'], done: ['sev-eco-hay-que'] }));
  });
  await page.reload();
  const vamos = page.getByRole('button', { name: '¡Vamos!' });
  await vamos.or(page.locator('.lienzo[data-pos]')).first().waitFor();
  if (await vamos.isVisible()) await vamos.click();
  await walkTo(page, 'abuelo');
  await page.keyboard.press('Space');
  expect((await advance(page)).join(' ')).toContain('por escrito');
  const qa = page.locator('.qa[data-qid="sev-eco-hay-que"]');
  await expect(qa).toHaveAttribute('data-mode', 'write');
  await expect(qa.locator('.enun')).toContainText('écris ce que tu entends');
  // sur téléphone, « Valider » se voit sans défiler
  await page.setViewportSize({ width: 390, height: 664 });
  await expect(page.getByRole('button', { name: 'Valider' })).toBeInViewport({ ratio: 1 });
  await expect(qa).not.toContainText('Hay que tomar');
  await answer(page);
  await expect(page.locator('.fb.ok')).toBeVisible();
  await page.getByRole('button', { name: 'Continuer' }).click();
  // tout est écrit : il ne redemande plus
  await page.keyboard.press('Space');
  await expect(page.locator('.dialogo-mundo .replica')).toContainText('Hay que practicar mucho');
});
