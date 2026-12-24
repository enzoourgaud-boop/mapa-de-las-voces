import { describe, expect, it } from 'vitest';
import { decodeCodigo, encodeCodigo, saveFromBilan } from '../src/engine/codigo';
import { freshSave, HUESOS_INICIO, Progress, readSave } from '../src/engine/progress';
import { objetoIds } from '../src/engine/quartier';
import { sevilla } from './helpers';

const data = sevilla();
const q = data.quartier;
const mision = (id: string) => q.misiones.find(m => m.id === id)!;

describe('missions', () => {
  it('panier de Lola : voix → indice → bon objet (pas un leurre) → retour', () => {
    const p = new Progress(q, freshSave());
    expect(p.objeto('cesta-derecha').ok).toBe(false); // trop tôt
    const av = p.voz('florista');
    expect(av[0].pista?.es).toContain('a la derecha de la fuente');
    expect(p.s.huesos).toBe(HUESOS_INICIO + 1);
    expect(p.objeto('cesta-izquierda').ok).toBe(false);
    expect(p.objeto('cesta-derecha').ok).toBe(true);
    expect(p.volver('guia')).toBeNull();
    const back = p.volver('florista')!;
    expect(back.avance.fin).toBe(true);
    expect(p.s.huesos).toBe(HUESOS_INICIO + 3);
  });
  it('la tour ne s’ouvre qu’après le plan de Paco, puis se gagne en arrivant au pied de la tour', () => {
    const p = new Progress(q, freshSave());
    expect(p.paso(mision('torre'))).toBeNull();
    expect(p.llegar('pie-torre')).toBeNull();
    p.voz('guia');
    p.objeto('plano-puerta-derecha');
    const back = p.volver('guia')!;
    expect(back.avance.pista?.es).toContain('calle del Sol'); // Paco donne l'itinéraire de la tour
    const r = p.llegar('pie-torre')!;
    expect(r.avance.fin).toBe(true);
  });
  it('le touriste : une question précise à réussir', () => {
    const p = new Progress(q, freshSave());
    const pend = p.pendiente('turista')!;
    expect(pend.paso.tipo).toBe('responder');
    expect(pend.paso.tipo === 'responder' && pend.paso.pregunta).toBe('sev-dar-itinerario');
    expect(p.resuelto(pend.m).fin).toBe(true);
    expect(p.pendiente('turista')?.m.id).toBe('guiar'); // il a encore besoin d'aide, sans obligation
  });
  it('le train : vaincre le Silencio, répondre à la guichetière, et Córdoba et Granada s’ouvrent', () => {
    const p = new Progress(q, freshSave());
    expect(p.viajar('granada')).toBe(false);
    expect(p.pendiente('taquillera')).toBeNull(); // le Silencio d'abord
    const av = p.resuelto(p.pendiente('silencio-estacion')!.m);
    expect(p.s.cogidos).toContain('silencio-estacion');
    expect(av.quien).toBe('taquillera');
    const fin = p.resuelto(p.pendiente('taquillera')!.m);
    expect(fin.abre).toEqual(['cordoba', 'granada']);
    expect(p.viajar('granada')).toBe(true);
    expect(p.s.mapa).toBe('granada');
    expect(p.s.pos).toBeNull();
    // à Córdoba : la voisine, puis deux itinéraires
    p.viajar('cordoba');
    p.voz('vecina');
    expect(p.llegar('puente-viejo')).toBeNull(); // dans l'ordre !
    expect(p.llegar('delante-arcos')!.avance.pista?.es).toContain('puente');
    expect(p.llegar('puente-viejo')!.avance.fin).toBe(true);
  });
  it('on ne dépense pas d’os qu’on n’a pas ; une sauvegarde abîmée repart proprement', () => {
    const p = new Progress(q, { ...freshSave(), huesos: 1 });
    expect(p.gastarHueso()).toBe(true);
    expect(p.gastarHueso()).toBe(false);
    expect(readSave(null)).toEqual(freshSave());
    expect(readSave({ v: 99, huesos: 50 })).toEqual(freshSave());
    expect(readSave({ v: 1, huesos: 7 }).huesos).toBe(7);
  });
});

describe('code de sauvegarde', () => {
  const objetos = objetoIds(data);
  const played = () => {
    const p = new Progress(q, freshSave());
    p.voz('florista');
    p.objeto('cesta-derecha');
    p.volver('florista');
    p.resuelto(p.pendiente('silencio-estacion')!.m);
    p.resuelto(p.pendiente('taquillera')!.m);
    p.viajar('cordoba');
    p.s.done = ['sev-todo-recto', 'sev-alhambra-donde'];
    p.s.missed = ['sev-hay-que', 'sev-mas-que'];
    return p.s;
  };
  it('aller-retour : le code redonne la progression', () => {
    const s = played();
    const code = encodeCodigo(q, objetos, s, data.questions, new Date('2026-12-03'));
    expect(code).toMatch(/^[0-9A-Z]{5}(-[0-9A-Z]{5}){3}-[0-9A-Z]{2}$/);
    const r = decodeCodigo(q, objetos, code.toLowerCase().replace(/-/g, ' '));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.bilan.voces).toEqual(['florista']);
    expect(r.bilan.misiones).toEqual(s.misiones);
    expect(r.bilan.quitados.sort()).toEqual([...s.cogidos].sort());
    expect(r.bilan.huesos).toBe(s.huesos);
    expect(r.bilan.done).toBe(2);
    expect(r.bilan.missed).toBe(2);
    expect(r.bilan.notions.sort()).toEqual(['comparacion', 'obligacion']);
    expect(r.bilan.date.toISOString().slice(0, 10)).toBe('2026-12-03');
    const back = saveFromBilan(q, r.bilan);
    expect(back.mapa).toBe('cordoba');
    expect(back.abiertos.sort()).toEqual(['cordoba', 'granada', 'sevilla']);
  });
  it('une faute de recopie est repérée', () => {
    const code = encodeCodigo(q, objetos, played(), data.questions);
    const typo = (code[0] === 'A' ? 'B' : 'A') + code.slice(1);
    const r = decodeCodigo(q, objetos, typo);
    expect(r.ok).toBe(false);
  });
});
