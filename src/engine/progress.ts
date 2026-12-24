/**
 * Progression dans un quartier : carte où l'on est, voix rendues, étapes des missions, objets trouvés,
 * cartes ouvertes, os de Totopo, questions réussies et ratées (almas pendientes). Tout tient dans un objet sauvegardable.
 */
import { type Mision, type Paso, type Quartier } from './quartier';

export interface Save {
  v: 1;
  /** Carte actuelle et position dessus (null : au point de départ de la carte). */
  mapa: string | null;
  pos: { x: number; y: number } | null;
  /** Cartes où l'on peut aller en train. */
  abiertos: string[];
  voces: string[];
  /** Étape en cours de chaque mission (= nombre d'étapes faites). */
  misiones: Record<string, number>;
  /** Objets rapportés et habitants partis (le Silencio vaincu) : ils disparaissent de la carte. */
  cogidos: string[];
  huesos: number;
  /** Questions réussies, et ratées pas encore réussies (almas pendientes). */
  done: string[];
  missed: string[];
  /** Questions réussies en QCM, puis à l'écrit. */
  escritas: string[];
}

export const HUESOS_INICIO = 3;
/** Os gagnés à chaque voix rendue. */
export const HUESOS_VOZ = 1;

export function freshSave(): Save {
  return { v: 1, mapa: null, pos: null, abiertos: [], voces: [], misiones: {}, cogidos: [], huesos: HUESOS_INICIO, done: [], missed: [], escritas: [] };
}

/** Relit une sauvegarde, en complétant ce qui manque (ancienne version, données abîmées). */
export function readSave(raw: unknown): Save {
  const s = raw && typeof raw === 'object' && (raw as Save).v === 1 ? (raw as Save) : null;
  return { ...freshSave(), ...(s ?? {}) };
}

/** Étape où un habitant attend l'élève pour une épreuve : question, combat, photo ou consignes. */
/** Étape qui se joue dans son propre panneau. */
export type Taller = Extract<Paso, { tipo: 'foto' | 'ordenes' | 'ruta' }>;
export const esTaller = (p: Paso | null | undefined): p is Taller => p?.tipo === 'foto' || p?.tipo === 'ordenes' || p?.tipo === 'ruta';
type Espera = Extract<Paso, { tipo: 'responder' | 'prueba' }> | Taller;
const espera = (p: Paso | null): p is Espera => p?.tipo === 'responder' || p?.tipo === 'prueba' || esTaller(p);

/** Photo : les personnes attendues dont la place est mal remplie. */
export const fotoMal = (p: Extract<Paso, { tipo: 'foto' }>, puestos: (string | null)[]) => p.sitios.filter((s, k) => puestos[k] !== s.npc).map(s => s.npc);

/** Salle de classe : ce qui est ouvert, assis ou écrit après les consignes d'avant et `n` gestes de celle-ci. */
export function estadoClase(p: Extract<Paso, { tipo: 'ordenes' }>, ronda: number, n: number): Record<string, boolean> {
  const on = Object.fromEntries(p.objetos.map(o => [o.id, o.on]));
  const gestos = [...p.rondas.slice(0, ronda).flatMap(r => r.toca), ...p.rondas[ronda].toca.slice(0, n)];
  for (const id of gestos) {
    on[id] = !on[id];
    if (p.objetos.find(o => o.id === id)?.tipo === 'pizarra') for (const o of p.objetos) if (o.tipo === 'silla') on[o.id] = false;
  }
  return on;
}

/** Ce qu'une étape franchie apporte : la réplique suivante à dire, et la récompense si la mission est finie. */
export interface Avance {
  mision: Mision;
  /** Indice de l'étape suivante (buscar ou ir), à faire dire à l'habitant. */
  pista: { es: string; fr: string } | null;
  /** Habitant qui attend la suite (étape responder, prueba, foto, ordenes ou ruta), sinon null. */
  quien: string | null;
  fin: boolean;
  huesos: number;
  abre: string[];
}

export class Progress {
  constructor(readonly quartier: Quartier, public s: Save) {
    if (!s.mapa) s.mapa = quartier.mapas[0].id;
    if (!s.abiertos.includes(quartier.mapas[0].id)) s.abiertos.unshift(quartier.mapas[0].id);
  }

  /** Une mission est ouverte si celle qu'elle suit est terminée. */
  abierta(m: Mision): boolean {
    const prev = m.tras && this.quartier.misiones.find(x => x.id === m.tras);
    return !prev || this.terminada(prev);
  }
  terminada(m: Mision): boolean {
    return (this.s.misiones[m.id] ?? 0) >= m.pasos.length;
  }
  /** Tout ce qui ouvre le chemin vers la séquence suivante est fait. */
  completo(): boolean {
    return this.quartier.misiones.every(m => m.extra || this.terminada(m));
  }
  /** Étape en cours (null : mission terminée ou pas encore ouverte). */
  paso(m: Mision): Paso | null {
    return this.abierta(m) ? m.pasos[this.s.misiones[m.id] ?? 0] ?? null : null;
  }

  /** Missions ouvertes, avec leur étape en cours (null = terminée). */
  misiones(): { m: Mision; paso: Paso | null; n: number }[] {
    return this.quartier.misiones.filter(m => this.abierta(m)).map(m => ({ m, paso: this.paso(m), n: this.s.misiones[m.id] ?? 0 }));
  }

  /** Mission en cours dont l'étape actuelle répond à ce test. */
  private find(test: (p: Paso) => boolean): Mision | null {
    return this.quartier.misiones.find(m => {
      const p = this.paso(m);
      return !!p && test(p);
    }) ?? null;
  }

  /** Franchit l'étape en cours, puis les étapes « hablar » déjà remplies ; donne la récompense en fin de mission. */
  private avanzar(m: Mision): Avance {
    this.s.misiones[m.id] = (this.s.misiones[m.id] ?? 0) + 1;
    this.settle();
    const fin = this.terminada(m);
    const abre = fin ? (m.premio.abre ?? []).filter(a => !this.s.abiertos.includes(a)) : [];
    if (fin) {
      this.s.huesos += m.premio.huesos;
      this.s.abiertos.push(...abre);
    }
    // la suite : l'étape suivante de cette mission, ou la première d'une mission qui s'ouvre
    const next = this.paso(m) ?? this.quartier.misiones.map(x => (x.tras === m.id ? this.paso(x) : null)).find(Boolean) ?? null;
    const pista = next && (next.tipo === 'buscar' || next.tipo === 'ir' || next.tipo === 'encontrar') ? next.pista : espera(next) ? next.texto : null;
    const quien = espera(next) ? next.npc : null;
    return { mision: m, pista, quien, fin, huesos: fin ? m.premio.huesos : 0, abre };
  }

  /** Les étapes « hablar » dont l'habitant a déjà retrouvé sa voix sont franchies d'office. */
  private settle() {
    for (let moved = true; moved; ) {
      moved = false;
      for (const m of this.quartier.misiones) {
        const p = this.paso(m);
        if (p?.tipo === 'hablar' && this.s.voces.includes(p.npc)) {
          this.s.misiones[m.id] = (this.s.misiones[m.id] ?? 0) + 1;
          moved = true;
        }
      }
    }
  }

  /** L'habitant retrouve sa voix. Renvoie ce que ça fait avancer (pour qu'il dise la suite). */
  voz(npc: string): Avance[] {
    if (this.s.voces.includes(npc)) return [];
    this.s.voces.push(npc);
    this.s.huesos += HUESOS_VOZ;
    const out: Avance[] = [];
    for (let m = this.find(p => p.tipo === 'hablar' && p.npc === npc); m; m = this.find(p => p.tipo === 'hablar' && p.npc === npc)) out.push(this.avanzar(m));
    return out;
  }

  /** On rapporte un objet à cet habitant ? */
  volver(npc: string): { texto: { es: string; fr: string }; avance: Avance } | null {
    const m = this.find(p => p.tipo === 'volver' && p.npc === npc);
    if (!m) return null;
    const p = this.paso(m) as Extract<Paso, { tipo: 'volver' }>;
    return { texto: p.texto, avance: this.avanzar(m) };
  }

  /** On examine un objet : est-ce celui que décrit l'indice d'une mission en cours ? */
  objeto(id: string): { ok: boolean; mision: Mision | null; avance: Avance | null } {
    const m = this.find(p => p.tipo === 'buscar' && p.objeto === id);
    if (m) {
      this.s.cogidos.push(id);
      return { ok: true, mision: m, avance: this.avanzar(m) };
    }
    return { ok: false, mision: this.find(p => p.tipo === 'buscar'), avance: null };
  }

  /** L'élève marche sur un lieu : arrive-t-il au bout d'un itinéraire ? */
  llegar(lugar: string): { llegada: { es: string; fr: string }; avance: Avance } | null {
    const m = this.find(p => p.tipo === 'ir' && p.lugar === lugar);
    if (!m) return null;
    const p = this.paso(m) as Extract<Paso, { tipo: 'ir' }>;
    return { llegada: p.llegada, avance: this.avanzar(m) };
  }

  /** On parle à cet habitant : est-ce la personne décrite par une mission en cours ? */
  encontrar(npc: string): { texto: { es: string; fr: string }; avance: Avance } | null {
    const m = this.find(p => p.tipo === 'encontrar' && p.npc === npc);
    if (!m) return null;
    const p = this.paso(m) as Extract<Paso, { tipo: 'encontrar' }>;
    return { texto: p.hallado, avance: this.avanzar(m) };
  }

  /** On ne sait pas encore qui est cet habitant : une étape encontrar le concernant n'est pas encore franchie. */
  oculto(npc: string): boolean {
    return this.quartier.misiones.some(m => m.pasos.some((p, i) => p.tipo === 'encontrar' && p.npc === npc && i >= (this.s.misiones[m.id] ?? 0)));
  }

  /** Étape « encontrar » en cours (la personne qu'on cherche). */
  buscando(): Extract<Paso, { tipo: 'encontrar' }> | null {
    for (const m of this.quartier.misiones) {
      const p = this.paso(m);
      if (p?.tipo === 'encontrar') return p;
    }
    return null;
  }

  /** Étape « responder », « prueba », « foto », « ordenes » ou « ruta » qui attend cet habitant. */
  pendiente(npc: string): { m: Mision; paso: Espera } | null {
    const m = this.find(p => espera(p) && p.npc === npc);
    return m ? { m, paso: this.paso(m) as Espera } : null;
  }

  /** La question demandée (responder) est réussie, ou l'épreuve (prueba) gagnée, ou la photo ou les consignes réussies. */
  resuelto(m: Mision): Avance {
    const p = this.paso(m);
    if (p?.tipo === 'prueba') this.s.cogidos.push(p.npc);
    return this.avanzar(m);
  }

  /** Objet, lieu ou personne recherché en ce moment sur cette carte (pour le flair de Totopo). */
  buscado(): { tipo: 'objeto' | 'lugar' | 'npc'; id: string } | null {
    for (const m of this.quartier.misiones) {
      const p = this.paso(m);
      if (p?.tipo === 'encontrar') return { tipo: 'npc', id: p.npc };
      if (p?.tipo === 'buscar') return { tipo: 'objeto', id: p.objeto };
      if (p?.tipo === 'ir') return { tipo: 'lugar', id: p.lugar };
    }
    return null;
  }

  gastarHueso(): boolean {
    if (this.s.huesos <= 0) return false;
    this.s.huesos--;
    return true;
  }

  /** Change de carte (en train) : on arrive au point de départ de la nouvelle carte. */
  viajar(mapa: string): boolean {
    if (!this.s.abiertos.includes(mapa) || mapa === this.s.mapa) return false;
    this.s.mapa = mapa;
    this.s.pos = null;
    return true;
  }
}
