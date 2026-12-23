/**
 * Le monde dessiné par Phaser : la carte Tiled, l'élève, Totopo qui le suit, les habitants.
 * Déplacement case par case (flèches, ZQSD ou WASD, ou croix tactile), Espace ou Entrée pour parler.
 * Le monde ne sait rien des questions : il signale seulement « l'élève parle à tel habitant » (onTalk).
 */
import * as Phaser from 'phaser';
import type { Quartier, TiledMap } from '../engine/quartier';
import { ambiente } from './ambiente';
import { PERSONAJES, TESELAS } from './graficos';
import { type Dir, Grid, STEP } from './grid';

const T = 16;
/** Le monde est calculé 4 fois plus fin que ses pixels : à l'écran, ils restent tous de la même taille et le défilement est doux. */
const Z = 4;
const DIRS: Dir[] = ['abajo', 'izquierda', 'derecha', 'arriba'];
/** Ligne de chaque personnage dans personajes.png. */
const SHEET_ROW: Record<string, number> = Object.fromEntries(PERSONAJES.map((p, i) => [p, i]));
const KEYS: Record<string, Dir> = {
  ArrowDown: 'abajo', ArrowUp: 'arriba', ArrowLeft: 'izquierda', ArrowRight: 'derecha',
  KeyS: 'abajo', KeyW: 'arriba', KeyZ: 'arriba', KeyA: 'izquierda', KeyQ: 'izquierda', KeyD: 'derecha',
};

/** Commandes partagées avec l'interface (clavier et croix tactile). */
export interface Controls {
  /** Direction tenue (null = aucune). */
  held: Dir | null;
  /** Un appui bref fait au moins un pas, même relâché avant le prochain tour de jeu. */
  tap: Dir | null;
  /** Demande de parler à l'habitant d'en face. */
  talk(): void;
}

type Tint = { colorMatrix: { reset(): unknown; saturate(v: number, multiply?: boolean): unknown } };

/** Temps d'un pas (ms) : assez lent pour s'arrêter pile où l'on veut. */
const PASO = 260;
/** Appui plus court que ça dans une nouvelle direction : on se tourne seulement, sans avancer. */
const GIRO = 140;

/** Ce que l'interface peut demander au monde. */
export interface WorldApi {
  controls: Controls;
  /** Retire un objet ramassé ou un habitant parti. */
  remove(id: string): void;
  /** Habitants qui attendent l'élève : un « ! » au-dessus d'eux. */
  marks(ids: string[]): void;
  /** Une voix revient : petite fête au-dessus de l'habitant. */
  celebrate(id: string): void;
  /** Couleurs du monde, de 0 (gris, le Silencio partout) à 1 (toutes les voix rendues). */
  color(ratio: number): void;
  destroy(): void;
}

export interface WorldOptions {
  parent: HTMLElement;
  quartier: Quartier;
  map: TiledMap;
  /** Nom de la carte (sevilla, pueblo…) : celui de ses images. */
  id: string;
  /** Le monde attend (dialogue ou question à l'écran). */
  paused(): boolean;
  /** L'élève parle à un habitant, examine un objet, ou entre dans une gare. */
  onTalk(what: { kind: 'npc' | 'objeto' | 'estacion'; id: string }): void;
  /** Position de départ (sauvegarde), objets ramassés et habitants partis. */
  start?: { x: number; y: number } | null;
  gone?: string[];
  /** Position de l'élève, à chaque pas (sert aussi aux tests). */

  onMove?(x: number, y: number, dir: Dir): void;
  /** L'élève bute contre un mur ou un habitant (petit bruit). */
  onBump?(): void;
}

class Plaza extends Phaser.Scene {
  grid!: Grid;
  private items = new Map<string, Phaser.GameObjects.Image | Phaser.GameObjects.Sprite>();
  private player!: Phaser.GameObjects.Sprite;
  private dog!: Phaser.GameObjects.Sprite;
  private pos = { x: 0, y: 0 };
  private dogPos = { x: 0, y: 0 };
  private facing: Dir = 'arriba';
  private moving = false;
  /** Tant que l'heure n'est pas passée, on vient seulement de se tourner : pas encore de pas. */
  private turnUntil = 0;
  /** Chemin suivi après un clic (ou un toucher) sur la carte, et ce qu'on fait au bout. */
  private route: Dir[] = [];
  private routeTalk = false;
  private target?: Phaser.GameObjects.Rectangle;
  private bangs = new Map<string, Phaser.GameObjects.Image>();
  /** Ombre douce sous chaque personnage : il pose sur le sol (DA épurée). */
  private sombras = new Map<Phaser.GameObjects.GameObject, Phaser.GameObjects.Image>();
  /** Au bord de l'écran : « ! » et flèche vers un habitant qui attend hors de la vue. */
  private pistas = new Map<string, [Phaser.GameObjects.Image, Phaser.GameObjects.Image]>();
  private tint?: Tint;
  /** Demandes reçues avant que la scène soit prête (l'interface peut parler au monde avant son premier affichage). */
  private early: { marks?: string[]; color?: number } = {};
  /** Dernier « toc » contre un mur : un seul par appui, même si la touche reste tenue. */
  private bumpAt = -1e9;

  constructor(private opts: WorldOptions, readonly controls: Controls) {
    super('plaza');
  }

  preload() {
    // le décor est peint d'avance par scripts/pintar.py : une image sous les personnages, une au-dessus
    for (const c of ['suelo', 'techo']) this.load.image(c, `graficos/mapas/${this.opts.id}-${c}.png`);
    this.load.spritesheet('cosas', 'graficos/teselas.png', { frameWidth: T, frameHeight: T });
    this.load.spritesheet('personajes', 'graficos/personajes.png', { frameWidth: T, frameHeight: T });
  }

  create() {
    this.add.image(0, 0, 'suelo').setOrigin(0);
    this.grid = new Grid(this.opts.map);
    for (const id of this.opts.gone ?? []) this.grid.gone.add(id);
    // les objets sont dessinés avec leur tuile
    for (const [id, o] of this.grid.objetos) {
      if (!this.grid.gone.has(id)) this.items.set(id, this.add.image(o.x * T + T / 2, o.y * T + T / 2, 'cosas', Math.max(0, TESELAS.indexOf(o.tesela))));
    }

    for (const who of Object.keys(SHEET_ROW)) {
      DIRS.forEach((d, i) => {
        const f = SHEET_ROW[who] * 8 + i * 2;
        this.anims.create({ key: `${who}-${d}`, frames: this.anims.generateFrameNumbers('personajes', { frames: [f, f + 1] }), frameRate: 6, repeat: -1 });
      });
    }
    const sh = this.add.graphics();
    sh.fillStyle(0x1a0f2b, 0.28).fillEllipse(6, 2.5, 12, 5);
    sh.generateTexture('sombra', 12, 5);
    sh.destroy();
    const sombra = (o: Phaser.GameObjects.Sprite) => {
      this.sombras.set(o, this.add.image(o.x, o.y + 7, 'sombra').setDepth(0.5));
      return o.setDepth(1);
    };
    const at = (x: number, y: number) => [x * T + T / 2, y * T + T / 2] as const;
    for (const [id, c] of this.grid.npcs) {
      if (this.grid.gone.has(id)) continue;
      const sprite = this.opts.quartier.npcs[id]?.sprite ?? 'florista';
      const npc = sombra(this.add.sprite(...at(c.x, c.y), 'personajes', SHEET_ROW[sprite] * 8));
      this.items.set(id, npc);
      if (this.reduced()) continue;
      // le Silencio flotte ; les habitants se tiennent tranquilles et jettent un œil autour d'eux de temps en temps
      if (sprite === 'silencio') this.tweens.add({ targets: npc, y: npc.y - 3, duration: 900, ease: 'Sine.easeInOut', yoyo: true, repeat: -1 });
      else this.vida(npc, sprite);
    }
    this.pos = this.opts.start && this.grid.free(this.opts.start.x, this.opts.start.y) ? { ...this.opts.start } : { ...this.grid.start };
    this.dogPos = { x: this.pos.x, y: Math.min(this.grid.h - 1, this.pos.y + 1) };
    this.dog = sombra(this.add.sprite(...at(this.dogPos.x, this.dogPos.y), 'personajes', SHEET_ROW.totopo * 8 + 6));
    this.player = sombra(this.add.sprite(...at(this.pos.x, this.pos.y), 'personajes', SHEET_ROW.jugador * 8 + 6));
    // feuillages et haut des réverbères : au-dessus des personnages
    this.add.image(0, 0, 'techo').setOrigin(0).setDepth(10);
    // au bout de chaque chemin vers un autre quartier : une flèche qui bouge vers le bord (le nom du lieu s'affiche sous la carte)
    const f = this.add.graphics();
    f.fillStyle(0x1a0f2b).fillRect(0, 2, 6, 5).fillTriangle(5, 0, 11, 4.5, 5, 9);
    f.fillStyle(0xffd23f).fillRect(1, 3, 6, 3).fillTriangle(6, 2, 9.5, 4.5, 6, 7);
    f.generateTexture('flecha', 11, 9);
    f.destroy();
    for (const c of this.grid.salidas.values()) {
      const [dx, dy] = c.x === 0 ? [-1, 0] : c.x === this.grid.w - 1 ? [1, 0] : c.y === 0 ? [0, -1] : [0, 1];
      const a = this.add.image(c.x * T + T / 2, c.y * T + T / 2, 'flecha').setDepth(6).setAngle(dx < 0 ? 180 : dy < 0 ? -90 : dy > 0 ? 90 : 0);
      if (!this.reduced()) this.tweens.add({ targets: a, x: a.x + dx * 3, y: a.y + dy * 3, duration: 500, yoyo: true, repeat: -1 });
    }

    const cam = this.cameras.main;
    cam.setZoom(Z);
    cam.setBounds(0, 0, this.grid.w * T, this.grid.h * T);
    cam.centerOn(this.player.x, this.player.y); // déjà sur l'élève : pas de glissement depuis le coin de la carte
    cam.startFollow(this.player, true, 0.2, 0.2);
    if (!this.reduced()) cam.fadeIn(500, 26, 15, 43);
    // l'air, l'eau, la lumière (rien avec les animations réduites)
    if (!this.reduced()) ambiente(this, this.opts.id, this.opts.map);
    // ordinateur sans carte graphique : on calcule moins fin (×3, puis ×2) plutôt que de laisser le jeu ramer
    let z = Z;
    const mide = this.time.addEvent({ delay: 1500, loop: true, callback: () => {
      if (this.game.loop.actualFps >= 50) return;
      this.scale.setGameSize(240 * --z, 160 * z);
      cam.setZoom(z).centerOn(this.player.x, this.player.y);
      if (z === 2) mide.remove();
    } });
    // le Silencio a volé les couleurs : elles reviennent avec les voix (filtre WebGL ; sans WebGL, le monde reste en couleurs)
    try {
      this.tint = (cam as unknown as { filters?: { internal: { addColorMatrix(): Tint } } }).filters?.internal.addColorMatrix();
    } catch {
      this.tint = undefined;
    }
    // « ! » au-dessus des habitants qui attendent : dessiné une fois, en pixels
    const g = this.add.graphics();
    g.fillStyle(0x1a0f2b).fillRect(0, 0, 7, 10).fillStyle(0xffd23f).fillRect(1, 1, 5, 8).fillStyle(0x1a0f2b).fillRect(3, 2, 1, 4).fillRect(3, 7, 1, 1);
    g.generateTexture('bang', 7, 10);
    g.destroy();
    this.opts.onMove?.(this.pos.x, this.pos.y, this.facing);
    if (this.early.marks) this.marks(this.early.marks);
    if (this.early.color !== undefined) this.color(this.early.color);

    // souris et toucher : on va où l'on clique ; sur un habitant ou un objet, on y va et on lui parle
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.opts.paused()) return;
      const x = Math.floor(p.worldX / T), y = Math.floor(p.worldY / T);
      const thing = this.grid.thingAt(x, y);
      const r = thing ? this.grid.pathTo(this.pos, { x, y }) : this.grid.routeTo(this.pos, { x, y });
      if (!r) return;
      this.route = r;
      this.routeTalk = !!thing;
      this.controls.held = this.controls.tap = null;
      this.target?.destroy();
      this.target = this.add.rectangle(x * T + T / 2, y * T + T / 2, T - 2, T - 2).setStrokeStyle(1, 0xffd23f).setDepth(5);
      if (!r.length && thing) this.talk();
    });

    // clavier : on écoute la page nous-mêmes, pour ne jamais gêner la saisie dans les champs de réponse
    // les flèches marchent même si un bouton a le focus (après un clic sur « Parler ») ; Espace et Entrée restent au bouton
    const typing = (e: KeyboardEvent) => e.target instanceof HTMLElement && !!e.target.closest(e.code in KEYS ? 'input, textarea, select, [contenteditable]' : 'input, textarea, select, button, [contenteditable]');
    const down = (e: KeyboardEvent) => {
      if (this.opts.paused() || typing(e) || e.repeat && !(e.code in KEYS)) return;
      if (e.code in KEYS) {
        const d = KEYS[e.code];
        e.preventDefault();
        this.route = [];
        this.target?.destroy();
        if (e.repeat || this.controls.held === d) return;
        // nouvelle direction, à l'arrêt : on se tourne d'abord ; si la touche reste appuyée, on marche
        if (!this.moving && d !== this.facing) {
          this.face(d);
          this.turnUntil = this.time.now + GIRO;
          this.controls.held = d;
          this.controls.tap = null;
        } else this.controls.held = this.controls.tap = d;
      } else if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        this.controls.talk();
      }
    };
    const up = (e: KeyboardEvent) => {
      if (KEYS[e.code] && this.controls.held === KEYS[e.code]) this.controls.held = null;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    this.events.once('destroy', () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    });
    this.controls.talk = () => this.talk();
  }

  private face(d: Dir) {
    this.facing = d;
    this.player.anims.stop();
    this.player.setFrame(SHEET_ROW.jugador * 8 + DIRS.indexOf(d) * 2);
    this.opts.onMove?.(this.pos.x, this.pos.y, d);
  }

  /** Un habitant regarde autour de lui, puis revient vers nous. */
  private vida(npc: Phaser.GameObjects.Sprite, sprite: string) {
    this.time.delayedCall(Phaser.Math.Between(2500, 9000), () => {
      if (!npc.active) return;
      if (!this.opts.paused()) {
        npc.setFrame(SHEET_ROW[sprite] * 8 + Phaser.Math.RND.pick([2, 4]));
        this.time.delayedCall(Phaser.Math.Between(700, 1600), () => npc.active && !this.opts.paused() && npc.setFrame(SHEET_ROW[sprite] * 8));
      }
      this.vida(npc, sprite);
    });
  }

  marks(ids: string[]) {
    if (!this.grid) return void (this.early.marks = ids);
    for (const [id, b] of this.bangs) if (!ids.includes(id)) (b.destroy(), this.bangs.delete(id), this.quitaPista(id));
    for (const id of ids) {
      const c = this.grid.npcs.get(id);
      if (!c || this.bangs.has(id) || this.grid.gone.has(id)) continue;
      const b = this.add.image(c.x * T + T / 2, c.y * T - 5, 'bang').setDepth(6);
      if (!this.reduced()) this.tweens.add({ targets: b, y: b.y - 2, duration: 400, yoyo: true, repeat: -1 });
      this.bangs.set(id, b);
    }
  }

  celebrate(id: string) {
    const c = this.grid?.npcs.get(id);
    if (!c || this.reduced()) return;
    // l'habitant saute de joie
    const npc = this.items.get(id);
    if (npc) this.tweens.add({ targets: npc, y: c.y * T + T / 2 - 4, duration: 140, ease: 'Quad.easeOut', yoyo: true, repeat: 2, onComplete: () => npc.setY(c.y * T + T / 2) });
    for (let k = 0; k < 6; k++) {
      const n = this.add.text(c.x * T + T / 2, c.y * T, '♪', { fontFamily: 'sans-serif', fontSize: '10px', resolution: Z, color: ['#ffd23f', '#ff3d8b', '#22d1c6'][k % 3] }).setOrigin(0.5).setDepth(7);
      this.tweens.add({ targets: n, x: n.x + (k - 2.5) * 6, y: n.y - 18 - (k % 2) * 6, alpha: 0, duration: 1100, delay: k * 90, onComplete: () => n.destroy() });
    }
  }

  color(ratio: number) {
    if (!this.grid) return void (this.early.color = ratio);
    if (!this.tint) return;
    this.tint.colorMatrix.reset();
    // gris au départ, mais jamais complètement : il faut lire la carte
    this.tint.colorMatrix.saturate(-0.28 * (1 - Math.max(0, Math.min(1, ratio))));
  }

  /** Parle à l'habitant de la case d'en face. */
  private talk() {
    if (this.opts.paused() || this.moving) return;
    const [dx, dy] = STEP[this.facing];
    const what = this.grid.thingAt(this.pos.x + dx, this.pos.y + dy);
    if (!what) return;
    // on se regarde pour se parler
    const npc = what.kind === 'npc' ? this.items.get(what.id) : undefined;
    const fila = SHEET_ROW[this.opts.quartier.npcs[what.id]?.sprite ?? ''];
    if (npc && fila !== undefined) npc.setFrame(fila * 8 + [3, 2, 1, 0][DIRS.indexOf(this.facing)] * 2);
    this.opts.onTalk(what);
  }

  remove(id: string) {
    if (!this.grid) return;
    this.bangs.get(id)?.destroy();
    this.bangs.delete(id);
    this.quitaPista(id);
    this.grid.gone.add(id);
    const it = this.items.get(id);
    this.items.delete(id);
    if (!it) return;
    const so = this.sombras.get(it);
    this.sombras.delete(it);
    so?.destroy();
    if (this.reduced()) return void it.destroy();
    // ramassé ou parti : il monte un peu et s'efface au lieu de disparaître d'un coup
    this.tweens.killTweensOf(it);
    this.tweens.add({ targets: it, y: it.y - 6, scale: 1.3, alpha: 0, duration: 280, ease: 'Back.easeIn', onComplete: () => it.destroy() });
  }

  private quitaPista(id: string) {
    this.pistas.get(id)?.forEach(i => i.destroy());
    this.pistas.delete(id);
  }

  /** Les habitants qui attendent hors de l'écran : un repère au bord, du côté où ils sont. */
  private bordes() {
    const v = this.cameras.main.worldView, m = 7;
    for (const id of this.bangs.keys()) {
      const c = this.grid.npcs.get(id)!, tx = c.x * T + T / 2, ty = c.y * T + T / 2;
      const fuera = !v.contains(tx, ty);
      let p = this.pistas.get(id);
      if (!fuera) {
        p?.forEach(i => i.setVisible(false));
        continue;
      }
      p ??= [this.add.image(0, 0, 'bang').setDepth(20), this.add.image(0, 0, 'flecha').setDepth(20)];
      this.pistas.set(id, p);
      const x = Phaser.Math.Clamp(tx, v.x + m, v.right - m), y = Phaser.Math.Clamp(ty, v.y + m, v.bottom - m);
      const ang = Math.atan2(ty - y, tx - x);
      p[1].setPosition(x, y).setRotation(ang).setVisible(true);
      p[0].setPosition(x - Math.cos(ang) * 9, y - Math.sin(ang) * 9).setVisible(true);
    }
  }

  update() {
    if (this.grid) this.bordes();
    for (const o of [this.player, this.dog]) this.sombras.get(o)?.setPosition(o.x, o.y + 7);
    if (this.opts.paused()) this.route = [];
    const auto = this.route[0];
    const d = auto ?? (this.time.now < this.turnUntil ? null : this.controls.held ?? this.controls.tap);
    if (!this.moving && auto && this.route.length === 1 && this.routeTalk) {
      // dernier pas d'un chemin vers un habitant : on se tourne vers lui et on lui parle
      this.route = [];
      this.target?.destroy();
      this.face(auto);
      this.talk();
      return;
    }
    if (this.moving || !d || this.opts.paused()) {
      if (!this.moving) {
        this.player.anims.stop();
        this.dog.anims.stop();
      }
      return;
    }
    this.facing = d;
    this.controls.tap = null;
    if (auto) this.route.shift();
    if (auto && !this.route.length) this.target?.destroy();
    const [dx, dy] = STEP[d];
    const nx = this.pos.x + dx, ny = this.pos.y + dy;
    if (!this.grid.free(nx, ny)) {
      this.route = [];
      // mur ou habitant : on se tourne, et un petit « toc » dit qu'on ne passe pas
      this.player.setFrame(SHEET_ROW.jugador * 8 + DIRS.indexOf(d) * 2);
      this.opts.onMove?.(this.pos.x, this.pos.y, d);
      if (this.time.now - this.bumpAt > 350) {
        this.bumpAt = this.time.now;
        this.opts.onBump?.();
        if (!this.reduced()) {
          const bx = this.pos.x * T + T / 2, by = this.pos.y * T + T / 2;
          this.tweens.add({ targets: this.player, x: bx + dx * 2, y: by + dy * 2, duration: 60, yoyo: true, onComplete: () => this.player.setPosition(bx, by) });
        }
      }
      return;
    }
    // Totopo prend la place que l'élève quitte
    const dogDir = (Object.keys(STEP) as Dir[]).find(k => STEP[k][0] === this.pos.x - this.dogPos.x && STEP[k][1] === this.pos.y - this.dogPos.y) ?? d;
    this.dogPos = { ...this.pos };
    this.pos = { x: nx, y: ny };
    this.moving = true;
    this.tweens.killTweensOf(this.player); // un « toc » encore en cours ne doit pas ramener l'élève en arrière
    this.player.play(`jugador-${d}`, true);
    // de face et de dos, un pas sur deux est en miroir : jambe gauche, jambe droite
    this.player.setFlipX((d === 'arriba' || d === 'abajo') && (nx + ny) % 2 === 0);
    this.dog.play(`totopo-${dogDir}`, true);
    const dur = PASO;
    const fin = () => {
      this.moving = false;
      this.opts.onMove?.(nx, ny, d);
    };
    if (this.reduced()) {
      // animations réduites (souvent réglé ainsi sur les PC Windows) : on saute de case, mais au même rythme
      this.dog.setPosition(this.dogPos.x * T + T / 2, this.dogPos.y * T + T / 2);
      this.player.setPosition(nx * T + T / 2, ny * T + T / 2);
      this.time.delayedCall(dur, fin);
      return;
    }
    this.tweens.add({ targets: this.dog, x: this.dogPos.x * T + T / 2, y: this.dogPos.y * T + T / 2, duration: dur });
    this.tweens.add({ targets: this.player, x: nx * T + T / 2, y: ny * T + T / 2, duration: dur, onComplete: fin });
  }

  private reduced() {
    return document.documentElement.classList.contains('reduit') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
}

/** Démarre le monde dans l'élément donné. Renvoie les commandes et de quoi l'arrêter. */
export function startWorld(opts: WorldOptions): WorldApi {
  const controls: Controls = { held: null, tap: null, talk: () => {} };
  const plaza = new Plaza(opts, controls);
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: opts.parent,
    // vue rapprochée : 15 × 10 cases, les personnages sont plus grands
    width: 240 * Z,
    height: 160 * Z,
    pixelArt: true,
    backgroundColor: '#1a0f2b',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    banner: false,
    // pas de son ni de clavier Phaser : l'interface gère tout
    audio: { noAudio: true },
    input: { keyboard: false },
    scene: plaza,
  });
  return {
    controls, remove: id => plaza.remove(id), marks: ids => plaza.marks(ids), celebrate: id => plaza.celebrate(id), color: r => plaza.color(r),
    destroy: () => game.destroy(true),
  };
}
