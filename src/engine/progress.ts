/**
 * Progression dans un quartier : voix rendues, étapes des missions, objets trouvés, os de Totopo,
 * questions réussies et ratées (almas pendientes). Tout tient dans un objet sauvegardable.
 */
import type { Linea, Mision, Paso, Quartier } from './quartier';

export interface Save {
  v: 1;
  pos: { x: number; y: number } | null;
  voces: string[];
  /** Étape en cours de chaque mission (= nombre d'étapes faites). */
  misiones: Record<string, number>;
  /** Objets rapportés : ils disparaissent de la carte. */
  cogidos: string[];
  huesos: number;
  /** Questions réussies, et ratées pas encore réussies (almas pendientes). */
  done: string[];
  missed: string[];
}

export const HUESOS_INICIO = 3;
/** Os gagnés à chaque voix rendue. */
export const HUESOS_VOZ = 1;

export function freshSave(): Save {
  return { v: 1, pos: null, voces: [], misiones: {}, cogidos: [], huesos: HUESOS_INICIO, done: [], missed: [] };
}

/** Relit une sauvegarde, en complétant ce qui manque (ancienne version, données abîmées). */
export function readSave(raw: unknown): Save {
  const s = raw && typeof raw === 'object' && (raw as Save).v === 1 ? (raw as Save) : null;
  return { ...freshSave(), ...(s ?? {}) };
}

type Line = Pick<Linea, 'es' | 'fr'>;

export class Progress {
  constructor(readonly quartier: Quartier, public s: Save) {}

  paso(m: Mision): Paso | null {
    return m.pasos[this.s.misiones[m.id] ?? 0] ?? null;
  }

  /** Missions commencées ou à commencer, avec leur étape en cours (null = terminée). */
  misiones(): { m: Mision; paso: Paso | null; n: number }[] {
    return this.quartier.misiones.map(m => ({ m, paso: this.paso(m), n: this.s.misiones[m.id] ?? 0 }));
  }

  /** Avance les étapes « hablar » déjà remplies. Renvoie les indices des nouvelles étapes « buscar », dits par l'habitant. */
  private settle(npc: string | null): Line[] {
    const said: Line[] = [];
    for (const m of this.quartier.misiones) {
      let p = this.paso(m);
      let moved = false;
      while (p?.tipo === 'hablar' && this.s.voces.includes(p.npc)) {
        this.s.misiones[m.id] = (this.s.misiones[m.id] ?? 0) + 1;
        moved = p.npc === npc || moved;
        p = this.paso(m);
      }
      if (moved && p?.tipo === 'buscar') said.push(p.pista);
    }
    return said;
  }

  /** L'habitant retrouve sa voix. Renvoie ce qu'il demande ensuite (indices de mission). */
  voz(npc: string): Line[] {
    if (!this.s.voces.includes(npc)) {
      this.s.voces.push(npc);
      this.s.huesos += HUESOS_VOZ;
    }
    return this.settle(npc);
  }

  /** On rapporte un objet à cet habitant ? Renvoie son remerciement et le nombre d'os gagnés. */
  volver(npc: string): { texto: Line; huesos: number } | null {
    for (const m of this.quartier.misiones) {
      const p = this.paso(m);
      if (p?.tipo !== 'volver' || p.npc !== npc) continue;
      this.s.misiones[m.id] = (this.s.misiones[m.id] ?? 0) + 1;
      const end = !this.paso(m);
      if (end) this.s.huesos += m.premio.huesos;
      return { texto: p.texto, huesos: end ? m.premio.huesos : 0 };
    }
    return null;
  }

  /** On examine un objet : est-ce celui que décrit l'indice d'une mission en cours ? */
  objeto(id: string): { ok: boolean; mision: Mision | null } {
    for (const m of this.quartier.misiones) {
      const p = this.paso(m);
      if (p?.tipo === 'buscar' && p.objeto === id) {
        this.s.misiones[m.id] = (this.s.misiones[m.id] ?? 0) + 1;
        this.s.cogidos.push(id);
        return { ok: true, mision: m };
      }
    }
    return { ok: false, mision: this.quartier.misiones.find(m => this.paso(m)?.tipo === 'buscar') ?? null };
  }

  /** Objet recherché en ce moment (pour le flair de Totopo). */
  buscado(): string | null {
    for (const m of this.quartier.misiones) {
      const p = this.paso(m);
      if (p?.tipo === 'buscar') return p.objeto;
    }
    return null;
  }

  gastarHueso(): boolean {
    if (this.s.huesos <= 0) return false;
    this.s.huesos--;
    return true;
  }
}
