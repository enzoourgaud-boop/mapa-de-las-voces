/**
 * Le monde dessiné par Phaser : la carte Tiled, l'élève, Totopo qui le suit, les habitants.
 * Déplacement case par case (flèches, ZQSD ou WASD, ou croix tactile), Espace ou Entrée pour parler.
 * Le monde ne sait rien des questions : il signale seulement « l'élève parle à tel habitant » (onTalk).
 */
import * as Phaser from 'phaser';
import type { Quartier, TiledMap } from '../engine/quartier';
import { type Dir, Grid, STEP } from './grid';

const T = 16;
/** Ordre des tuiles dans teselas.png (scripts/dibujar.py) : sert à dessiner les objets. */
const TESELAS = ['adoquin', 'cesped', 'calle', 'pared', 'tejado', 'puerta', 'ventana', 'agua', 'piedra', 'naranjo', 'banco', 'azulejo', 'farola', 'cesta', 'plano'];
const DIRS: Dir[] = ['abajo', 'izquierda', 'derecha', 'arriba'];
/** Lignes de personajes.png (voir scripts/dibujar.py). */
const SHEET_ROW: Record<string, number> = { jugador: 0, florista: 1, guia: 2, abuelo: 3, totopo: 4 };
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

/** Ce que l'interface peut demander au monde. */
export interface WorldApi {
  controls: Controls;
  /** Retire un objet ramassé. */
  remove(id: string): void;
  destroy(): void;
}

export interface WorldOptions {
  parent: HTMLElement;
  quartier: Quartier;
  map: TiledMap;
  /** Le monde attend (dialogue ou question à l'écran). */
  paused(): boolean;
  /** L'élève parle à un habitant ou examine un objet. */
  onTalk(what: { kind: 'npc' | 'objeto'; id: string }): void;
  /** Position de départ (sauvegarde), et objets déjà ramassés. */
  start?: { x: number; y: number } | null;
  gone?: string[];
  /** Position de l'élève, à chaque pas (sert aussi aux tests). */
  onMove?(x: number, y: number, dir: Dir): void;
}

class Plaza extends Phaser.Scene {
  grid!: Grid;
  private items = new Map<string, Phaser.GameObjects.Image>();
  private player!: Phaser.GameObjects.Sprite;
  private dog!: Phaser.GameObjects.Sprite;
  private pos = { x: 0, y: 0 };
  private dogPos = { x: 0, y: 0 };
  private facing: Dir = 'arriba';
  private moving = false;

  constructor(private opts: WorldOptions, readonly controls: Controls) {
    super('plaza');
  }

  preload() {
    this.load.image('teselas', 'graficos/teselas.png');
    this.load.spritesheet('cosas', 'graficos/teselas.png', { frameWidth: T, frameHeight: T });
    this.load.spritesheet('personajes', 'graficos/personajes.png', { frameWidth: T, frameHeight: T });
    this.load.tilemapTiledJSON('mapa', this.opts.map);
  }

  create() {
    const map = this.add.tilemap('mapa');
    const tiles = map.addTilesetImage('teselas', 'teselas')!;
    map.createLayer('suelo', tiles);
    map.createLayer('alto', tiles);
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
    const at = (x: number, y: number) => [x * T + T / 2, y * T + T / 2] as const;
    for (const [id, c] of this.grid.npcs) {
      const sprite = this.opts.quartier.npcs[id]?.sprite ?? 'florista';
      this.add.sprite(...at(c.x, c.y), 'personajes', SHEET_ROW[sprite] * 8).play(`${sprite}-abajo`);
    }
    this.pos = this.opts.start && this.grid.free(this.opts.start.x, this.opts.start.y) ? { ...this.opts.start } : { ...this.grid.start };
    this.dogPos = { x: this.pos.x, y: Math.min(this.grid.h - 1, this.pos.y + 1) };
    this.dog = this.add.sprite(...at(this.dogPos.x, this.dogPos.y), 'personajes', SHEET_ROW.totopo * 8 + 6);
    this.player = this.add.sprite(...at(this.pos.x, this.pos.y), 'personajes', SHEET_ROW.jugador * 8 + 6);

    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.grid.w * T, this.grid.h * T);
    cam.startFollow(this.player, true);
    this.opts.onMove?.(this.pos.x, this.pos.y, this.facing);

    // clavier : on écoute la page nous-mêmes, pour ne jamais gêner la saisie dans les champs de réponse
    const typing = (e: KeyboardEvent) => e.target instanceof HTMLElement && !!e.target.closest('input, textarea, select, button, [contenteditable]');
    const down = (e: KeyboardEvent) => {
      if (this.opts.paused() || typing(e) || e.repeat && !(e.code in KEYS)) return;
      if (e.code in KEYS) {
        this.controls.held = this.controls.tap = KEYS[e.code];
        e.preventDefault();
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

  /** Parle à l'habitant de la case d'en face. */
  private talk() {
    if (this.opts.paused() || this.moving) return;
    const [dx, dy] = STEP[this.facing];
    const what = this.grid.thingAt(this.pos.x + dx, this.pos.y + dy);
    if (what) this.opts.onTalk(what);
  }

  remove(id: string) {
    this.grid.gone.add(id);
    this.items.get(id)?.destroy();
    this.items.delete(id);
  }

  update() {
    const d = this.controls.held ?? this.controls.tap;
    if (this.moving || !d || this.opts.paused()) {
      if (!this.moving) {
        this.player.anims.stop();
        this.dog.anims.stop();
      }
      return;
    }
    this.facing = d;
    this.controls.tap = null;
    const [dx, dy] = STEP[d];
    const nx = this.pos.x + dx, ny = this.pos.y + dy;
    if (!this.grid.free(nx, ny)) {
      // mur ou habitant : on se tourne seulement
      this.player.setFrame(SHEET_ROW.jugador * 8 + DIRS.indexOf(d) * 2);
      this.opts.onMove?.(this.pos.x, this.pos.y, d);
      return;
    }
    // Totopo prend la place que l'élève quitte
    const dogDir = (Object.keys(STEP) as Dir[]).find(k => STEP[k][0] === this.pos.x - this.dogPos.x && STEP[k][1] === this.pos.y - this.dogPos.y) ?? d;
    this.dogPos = { ...this.pos };
    this.pos = { x: nx, y: ny };
    this.moving = true;
    this.player.play(`jugador-${d}`, true);
    this.dog.play(`totopo-${dogDir}`, true);
    const dur = this.reduced() ? 1 : 170;
    this.tweens.add({ targets: this.dog, x: this.dogPos.x * T + T / 2, y: this.dogPos.y * T + T / 2, duration: dur });
    this.tweens.add({
      targets: this.player, x: nx * T + T / 2, y: ny * T + T / 2, duration: dur,
      onComplete: () => {
        this.moving = false;
        this.opts.onMove?.(nx, ny, d);
      },
    });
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
    width: 320,
    height: 208,
    pixelArt: true,
    backgroundColor: '#1a0f2b',
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    banner: false,
    // pas de son ni de clavier Phaser : l'interface gère tout
    audio: { noAudio: true },
    input: { keyboard: false },
    scene: plaza,
  });
  return { controls, remove: id => plaza.remove(id), destroy: () => game.destroy(true) };
}
