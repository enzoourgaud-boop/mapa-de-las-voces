/** Guider un habitant sur la carte (étape de mission « ruta ») : les consignes possibles et où elles le mènent. */
import type { Dir } from '../world/grid';
import type { Paso } from './quartier';

export type Ruta = Extract<Paso, { tipo: 'ruta' }>;
export type Orden = keyof typeof ORDENES;

export const ORDENES = {
  recto: { es: 'Sigue todo recto.', fr: 'Continue tout droit.' },
  izquierda: { es: 'Gira a la izquierda.', fr: 'Tourne à gauche.' },
  derecha: { es: 'Gira a la derecha.', fr: 'Tourne à droite.' },
  puente: { es: 'Cruza el puente.', fr: 'Traverse le pont.' },
};
export const COMPLEMENTOS: Record<Orden, string> = { recto: 'todo recto', izquierda: 'a la izquierda', derecha: 'a la derecha', puente: 'el puente' };
/** Chaque verbe et les compléments qui vont avec : les autres phrases, l'habitant ne les comprend pas. */
export const VERBOS: Record<string, Orden[]> = { Sigue: ['recto'], Gira: ['izquierda', 'derecha'], Cruza: ['puente'] };

/** Ce que répond l'habitant quand l'itinéraire ne va pas. */
export const FALLOS = {
  muro: { es: 'Por aquí no puedo pasar.', fr: 'Par ici, je ne peux pas passer.' },
  puente: { es: 'Aquí no hay puente.', fr: 'Ici, il n’y a pas de pont.' },
  perdido: { es: '¡Estoy perdido! ¿Me lo explicas otra vez?', fr: 'Je suis perdu ! Tu m’expliques encore une fois ?' },
};

/** Les quatre directions dans le sens des aiguilles d'une montre : tourner à droite, c'est prendre la suivante. */
const GIRO: Dir[] = ['arriba', 'derecha', 'abajo', 'izquierda'];
const girar = (d: Dir, n: number) => GIRO[(GIRO.indexOf(d) + n + 4) % 4];

/** Suit les consignes de carrefour en carrefour et s'arrête à la première impossible. Tout chemin qui mène au but est bon. */
export function recorre(p: Ruta, ronda: number, ordenes: Orden[]) {
  const r = p.rondas[ronda];
  let en = r.desde, dir: Dir = r.mira;
  const pasos: { en: string; dir: Dir }[] = [];
  for (const o of ordenes) {
    if (o === 'izquierda' || o === 'derecha') dir = girar(dir, o === 'derecha' ? 1 : -1);
    else {
      const ida = p.calles.find(c => c.de === en && c.dir === dir), vuelta = p.calles.find(c => c.a === en && girar(c.dir, 2) === dir);
      const calle = ida ?? vuelta;
      if (o === 'puente' && !calle?.puente) return { pasos, fallo: 'puente' as const };
      if (!calle) return { pasos, fallo: 'muro' as const };
      en = ida ? calle.a : calle.de;
    }
    pasos.push({ en, dir });
  }
  return { pasos, fallo: en === r.hasta ? null : ('perdido' as const) };
}
