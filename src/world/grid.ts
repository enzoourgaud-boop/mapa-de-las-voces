/** La carte vue comme une grille : cases bloquées, habitants, chemin le plus court. Sans Phaser : testable. */
import type { TiledMap } from '../engine/quartier';

export type Dir = 'abajo' | 'izquierda' | 'derecha' | 'arriba';
export const STEP: Record<Dir, [number, number]> = { abajo: [0, 1], izquierda: [-1, 0], derecha: [1, 0], arriba: [0, -1] };
export interface Cell {
  x: number;
  y: number;
}

export class Grid {
  readonly w: number;
  readonly h: number;
  private blocked: boolean[];
  readonly start: Cell;
  readonly npcs: Map<string, Cell>;
  /** Objets posés sur la carte (paniers, plans…) ; « tesela » = leur dessin dans le jeu de tuiles. */
  readonly objetos: Map<string, Cell & { tesela: string }>;
  /** Lieux à atteindre (itinéraires), invisibles. */
  readonly lugares: Map<string, Cell>;
  /** Gares : on y prend le train vers une autre carte. */
  readonly estaciones: Map<string, Cell>;
  /** Bords de carte qui mènent à un autre quartier (nom = id du quartier d'arrivée). */
  readonly salidas: Map<string, Cell>;
  /** Où l'on arrive en venant d'un autre quartier (nom = id du quartier de départ). */
  readonly entradas: Map<string, Cell>;
  /** Zones nommées (rues, places) : leur nom s'affiche quand on y marche. */
  readonly zonas: { name: string; x: number; y: number; w: number; h: number }[];
  /** Objets ramassés et habitants partis (le Silencio vaincu) : ils ne bloquent plus. */
  readonly gone = new Set<string>();

  constructor(map: TiledMap) {
    this.w = map.width;
    this.h = map.height;
    // une tuile bloque si son type porte la propriété « bloquea » dans Tiled
    const solid = new Set<number>();
    for (const ts of map.tilesets) for (const t of ts.tiles ?? []) if (t.properties?.some(p => p.name === 'bloquea' && p.value === true)) solid.add(ts.firstgid + t.id);
    this.blocked = Array(this.w * this.h).fill(false);
    for (const l of map.layers) if (l.type === 'tilelayer') l.data.forEach((g, i) => solid.has(g) && (this.blocked[i] = true));
    const objs = map.layers.flatMap(l => (l.type === 'objectgroup' ? l.objects : []));
    const cell = (o: { x: number; y: number }) => ({ x: Math.round(o.x / 16), y: Math.round(o.y / 16) });
    this.start = cell(objs.find(o => o.type === 'inicio') ?? { x: 0, y: 0 });
    this.npcs = new Map(objs.filter(o => o.type === 'npc').map(o => [o.name, cell(o)]));
    this.objetos = new Map(objs.filter(o => o.type === 'objeto').map(o => [o.name, { ...cell(o), tesela: String(o.properties?.find(p => p.name === 'tesela')?.value ?? '') }]));
    this.lugares = new Map(objs.filter(o => o.type === 'lugar').map(o => [o.name, cell(o)]));
    this.estaciones = new Map(objs.filter(o => o.type === 'estacion').map(o => [o.name, cell(o)]));
    this.salidas = new Map(objs.filter(o => o.type === 'salida').map(o => [o.name, cell(o)]));
    this.entradas = new Map(objs.filter(o => o.type === 'entrada').map(o => [o.name, cell(o)]));
    this.zonas = objs.filter(o => o.type === 'zona').map(o => ({ name: o.name, ...cell(o), w: Math.round((o.width ?? 16) / 16), h: Math.round((o.height ?? 16) / 16) }));
  }

  /** Ce qui occupe une case : un habitant, un objet, une gare, ou rien. */
  thingAt(x: number, y: number): { kind: 'npc' | 'objeto' | 'estacion'; id: string } | null {
    for (const [id, c] of this.npcs) if (c.x === x && c.y === y && !this.gone.has(id)) return { kind: 'npc', id };
    for (const [id, c] of this.objetos) if (c.x === x && c.y === y && !this.gone.has(id)) return { kind: 'objeto', id };
    for (const [id, c] of this.estaciones) if (c.x === x && c.y === y) return { kind: 'estacion', id };
    return null;
  }

  lugarAt(x: number, y: number): string | null {
    for (const [id, c] of this.lugares) if (c.x === x && c.y === y) return id;
    return null;
  }

  salidaAt(x: number, y: number): string | null {
    for (const [id, c] of this.salidas) if (c.x === x && c.y === y) return id;
    return null;
  }

  zonaAt(x: number, y: number): string | null {
    return this.zonas.find(z => x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h)?.name ?? null;
  }

  free(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.w && y < this.h && !this.blocked[y * this.w + x] && !this.thingAt(x, y);
  }

  /** Directions pour aller de a jusque sur la case libre b (null si impossible). */
  routeTo(a: Cell, b: Cell): Dir[] | null {
    if (!this.free(b.x, b.y)) return null;
    if (a.x === b.x && a.y === b.y) return [];
    const r = this.pathTo(a, b);
    // pathTo s'arrête à côté de b, tourné vers lui : le dernier pas entre dans b
    return r;
  }

  /** Directions pour aller de a jusqu'à une case libre voisine de b, tourné vers b (null si impossible). */
  pathTo(a: Cell, b: Cell): Dir[] | null {
    const key = (c: Cell) => c.y * this.w + c.x;
    const prev = new Map<number, [number, Dir]>();
    const q: Cell[] = [a];
    const seen = new Set([key(a)]);
    const dirs = Object.keys(STEP) as Dir[];
    while (q.length) {
      const c = q.shift()!;
      for (const d of dirs) {
        const [dx, dy] = STEP[d];
        if (c.x + dx === b.x && c.y + dy === b.y) {
          const out: Dir[] = [d];
          for (let k = key(c); prev.has(k); k = prev.get(k)![0]) out.unshift(prev.get(k)![1]);
          return out;
        }
        const n = { x: c.x + dx, y: c.y + dy };
        if (!this.free(n.x, n.y) || seen.has(key(n))) continue;
        seen.add(key(n));
        prev.set(key(n), [key(c), d]);
        q.push(n);
      }
    }
    return null;
  }
}
