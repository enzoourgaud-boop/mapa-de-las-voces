/**
 * Ce qui vit dans le décor peint : l'eau qui brille, les jets des fontaines, la fumée, les nuages qui passent,
 * les papillons, les feuilles, le halo des réverbères. Jamais appelé avec les animations réduites.
 */
import type * as Phaser from 'phaser';
import type { TiledMap } from '../engine/quartier';
import { DECORADOS } from './decorados';
import { TESELAS } from './graficos';

const T = 16;
const azar = <X>(a: X[]) => a[Math.floor(Math.random() * a.length)];

export function ambiente(s: Phaser.Scene, id: string, map: TiledMap) {
  const dec = DECORADOS[id];
  const fiesta = !!dec?.fiesta;
  const w = map.width * T, h = map.height * T;
  /** Petite image dessinée une fois. */
  const textura = (k: string, tw: number, th: number, f: (g: Phaser.GameObjects.Graphics) => void) => {
    const g = s.add.graphics();
    f(g);
    g.generateTexture(k, tw, th);
    g.destroy();
  };
  textura('px', 1, 1, g => g.fillStyle(0xffffff).fillRect(0, 0, 1, 1));
  textura('ola', 5, 1, g => g.fillStyle(0xf4fffa, 0.6).fillRect(0, 0, 5, 1).fillStyle(0xf4fffa).fillRect(1, 0, 3, 1));
  textura('humo', 5, 5, g => g.fillStyle(0xfff6ea).fillRect(1, 0, 3, 5).fillRect(0, 1, 5, 3));
  textura('halo', 64, 64, g => { for (let r = 32; r > 0; r -= 6) g.fillStyle(0xffc65a, 0.1).fillCircle(32, 32, r); });
  textura('nube', 150, 80, g => {
    g.fillStyle(0x2a1c4a);
    for (const [x, y, r] of [[40, 44, 26], [70, 32, 30], [104, 42, 28], [124, 52, 18], [66, 54, 24], [22, 52, 16]]) g.fillCircle(x, y, r);
  });
  // un soir de fête, ce sont des pétales qui tombent
  textura('hoja', 3, 2, g => g.fillStyle(fiesta ? 0xf07d12 : 0x6da345).fillRect(0, 0, 2, 1).fillStyle(fiesta ? 0xffb021 : 0xa0c552).fillRect(1, 1, 2, 1));
  for (const [k, f] of [['mariposa0', [[0, 0, 2, 2], [3, 0, 2, 2], [0, 2, 2, 1], [3, 2, 2, 1]]], ['mariposa1', [[1, 0, 1, 3], [3, 0, 1, 3]]]] as const) {
    textura(k, 5, 4, g => {
      g.fillStyle(0xffffff);
      for (const [x, y, a, b] of f) g.fillRect(x, y, a, b);
      g.fillStyle(0x2e1b3a).fillRect(2, 0, 1, 4);
    });
  }

  // l'eau : des reflets naissent, glissent et s'éteignent
  const celdas = (re: RegExp, capa: string) => {
    const l = map.layers.find(x => x.type === 'tilelayer' && x.name === capa);
    return l?.type === 'tilelayer' ? l.data.flatMap((g, i) => (g && re.test(TESELAS[g - 1]) ? [{ x: (i % map.width) * T, y: Math.floor(i / map.width) * T }] : [])) : [];
  };
  const agua = celdas(/^agua($|-[ns])/, 'alto');
  if (agua.length) {
    s.add.particles(0, 0, 'ola', {
      emitZone: { type: 'random', source: { getRandomPoint: (p: { x: number; y: number }) => {
        const c = azar(agua), borde = c.y > 0 && agua.some(o => o.x === c.x && o.y === c.y - T);
        p.x = c.x + 3 + Math.random() * 10;
        p.y = c.y + (borde ? 0 : 12) + Math.random() * (borde ? 9 : 4);
      } } as never },
      lifespan: 1900, frequency: Math.max(25, 2600 / agua.length), speedX: { min: 1, max: 4 },
      alpha: { values: [0, 0.85, 0], interpolation: 'linear' }, scaleX: { min: 0.5, max: 1.3 },
    }).setDepth(0.2);
  }
  for (const [x, y, grande] of dec?.fuentes ?? []) {
    s.add.particles(x, y, 'px', {
      lifespan: grande ? 780 : 520, frequency: grande ? 22 : 45, speedX: { min: -13, max: 13 }, speedY: grande ? { min: -44, max: -30 } : { min: -26, max: -18 }, gravityY: 110,
      tint: [0xffffff, 0xc9f2ea, 0x8fdad8], alpha: { start: 1, end: 0.5 },
    }).setDepth(11);
  }
  for (const [x, y] of dec?.humos ?? []) {
    s.add.particles(x, y, 'humo', { lifespan: 3400, frequency: 620, speedX: { min: 2, max: 6 }, speedY: { min: -9, max: -6 }, scale: { start: 0.5, end: 1.7 }, alpha: { start: 0.55, end: 0 } }).setDepth(12);
  }
  for (const [x, y] of dec?.luces ?? []) {
    const l = s.add.image(x, y, 'halo').setBlendMode('ADD').setDepth(12).setAlpha(fiesta ? 0.2 : 0.28);
    s.tweens.add({ targets: l, alpha: fiesta ? 0.08 : 0.18, scale: 0.94, duration: (fiesta ? 500 : 1300) + Math.random() * 900, ease: 'Sine.easeInOut', yoyo: true, repeat: -1 });
  }
  // l'ombre des nuages passe lentement sur le village
  for (let k = 0; k < (fiesta ? 0 : 3); k++) {
    const n = s.add.image(((k + 0.5) / 3) * w, h * (0.2 + 0.3 * k), 'nube').setAlpha(0.13).setDepth(13).setScale(1.2 + k * 0.25);
    const cruza = () => s.tweens.add({ targets: n, x: w + 130, duration: ((w + 130 - n.x) / 7) * 1000, onComplete: () => { n.setPosition(-130, Math.random() * h); cruza(); } });
    cruza();
  }
  // papillons autour des fleurs
  const flores = [...celdas(/^(girasol|flor-roja|margarita|maceta|florecillas)$/, 'alto'), ...celdas(/^flores$/, 'suelo')];
  for (let k = 0; k < Math.min(6, flores.length); k++) {
    const c = azar(flores);
    const m = s.add.image(c.x + 8, c.y, 'mariposa0').setTint(fiesta ? 0xff9f2c : [0xffd84f, 0xfff6e0, 0xf576a8, 0x8fc0f0][k % 4]).setDepth(11);
    s.time.addEvent({ delay: 130, loop: true, callback: () => m.setTexture(m.texture.key === 'mariposa0' ? 'mariposa1' : 'mariposa0') });
    const vuela = () => {
      const f = azar(flores.filter(o => Math.hypot(o.x - m.x, o.y - m.y) < 120).concat(c));
      s.tweens.add({ targets: m, x: f.x + 2 + Math.random() * 12, y: f.y - 2 + Math.random() * 8, duration: 1400 + Math.random() * 1800, ease: 'Sine.easeInOut', delay: Math.random() * 900, onComplete: vuela });
    };
    vuela();
  }
  // quelques feuilles tombent des arbres
  const arboles = celdas(/^(grande-s|naranjo$)/, 'alto');
  if (arboles.length) {
    s.add.particles(0, 0, 'hoja', {
      emitZone: { type: 'random', source: { getRandomPoint: (p: { x: number; y: number }) => { const c = azar(arboles); p.x = c.x + Math.random() * T; p.y = c.y - 12; } } as never },
      lifespan: 3600, frequency: fiesta ? 160 : 420, speedX: { min: 2, max: 9 }, speedY: { min: 5, max: 9 }, rotate: { start: 0, end: 200 }, alpha: { values: [0, 1, 1, 0], interpolation: 'linear' },
    }).setDepth(11);
  }
}
