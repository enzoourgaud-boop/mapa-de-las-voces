/** La photo de famille : placer chaque personne d'après plusieurs descriptions (étape de mission « foto »). */
import { useState } from 'preact/hooks';
import { fotoMal } from '../engine/progress';
import type { Paso, Quartier } from '../engine/quartier';
import { archivoDicho } from '../engine/voces';
import { Oir } from './Boards';
import { Sprite } from './Combate';
import { efecto } from './sonido';

export function Foto({ quartier, paso, fr, frBtn, onDone, onClose }: {
  quartier: Quartier; paso: Extract<Paso, { tipo: 'foto' }>; fr: boolean; frBtn: preact.ComponentChildren; onDone: () => void; onClose: () => void;
}) {
  const { sitios, otros, ya, pistas } = paso;
  // ordre stable qui ne donne pas la réponse
  const [gente] = useState(() => [...sitios.map(s => s.npc), ...otros].sort());
  const [puestos, setPuestos] = useState<(string | null)[]>(() => sitios.map(() => null));
  const [activo, setActivo] = useState(0);
  const [fallos, setFallos] = useState(0);
  const [mal, setMal] = useState<string[]>([]);
  const [hecha, setHecha] = useState(false);
  const voz = quartier.npcs[paso.npc].voz;
  const corto = (id: string) => quartier.npcs[id].nombre.split(',')[0];
  const retrato = (id: string) => <Sprite who={quartier.npcs[id].sprite} dir="abajo" cls="foto-sprite" />;

  const colocar = (id: string) => {
    if (activo < 0) return;
    const p = puestos.map((x, k) => (k === activo ? id : x));
    setPuestos(p);
    setMal([]);
    setActivo(p.indexOf(null));
    efecto('hablar');
  };
  const tocar = (k: number) => {
    setPuestos(puestos.map((x, j) => (j === k ? null : x)));
    setMal([]);
    setActivo(k);
  };
  const disparar = () => {
    const m = fotoMal(paso, puestos);
    efecto('foto');
    if (!m.length) return setHecha(true);
    efecto('mal');
    setFallos(fallos + 1);
    setMal(m);
  };

  if (hecha) {
    return (
      <div class="foto">
        <div class="foto-marco" role="img" aria-label={`La photo : ${[...ya, ...sitios.map(s => s.npc)].map(corto).join(', ')}`}>
          {[...sitios.map(s => s.npc), ...ya].map(id => <span key={id}>{retrato(id)}</span>)}
        </div>
        <div class="fila"><button class="btn" ref={el => el?.focus({ preventScroll: true })} onClick={onDone}>Siguiente ▶</button></div>
      </div>
    );
  }
  return (
    <div class="foto">
      <ul class="foto-pistas">
        {pistas.map(p => (
          <li key={p.npc} class={fallos > 1 && mal.includes(p.npc) ? 'relire' : ''}>
            <div>
              <p lang="es">{p.es}</p>
              {fr && <p class="traduccion">{p.fr}</p>}
            </div>
            {voz && <Oir fichero={archivoDicho(voz, p.es)} />}
          </li>
        ))}
      </ul>
      <p class={mal.length ? 'pista' : 'muted'} role="status">
        {!mal.length
          ? 'Choisis une place, puis la personne qui y va. Touche une place occupée pour la libérer.'
          : `🐾 ${mal.length === 1 ? 'Une place ne va pas.' : `${mal.length} places ne vont pas.`} ${fallos > 1 ? 'Relis les phrases encadrées.' : 'Relis les descriptions, puis change ces personnes.'}`}
      </p>
      <div class="foto-sitios" role="group" aria-label="Les places sur la photo">
        {sitios.map((s, k) => {
          const id = puestos[k];
          return (
            <button key={s.npc} class={`foto-sitio${k === activo ? ' activo' : ''}`} aria-pressed={k === activo} aria-label={`${s.es} : ${id ? corto(id) : 'place vide'}`} onClick={() => tocar(k)}>
              <span class="foto-hueco">{id ? retrato(id) : '?'}</span>
              <b lang="es">{s.es}</b>
              {fr && <small>{s.fr}</small>}
            </button>
          );
        })}
      </div>
      <div class="foto-gente" role="group" aria-label="Les personnes">
        {gente.map(id => {
          const es = quartier.npcs[id].dialogo.at(-1)!.es;
          return (
            <button key={id} class="foto-persona" disabled={puestos.includes(id) || activo < 0} aria-label={`${corto(id)}. ${es}`} title={corto(id)} onClick={() => colocar(id)}>
              {retrato(id)}
              <small>{corto(id)}</small>
            </button>
          );
        })}
      </div>
      <div class="fila">
        {frBtn}
        <button class="btn sec" onClick={onClose}>Plus tard</button>
        <button class="btn" disabled={puestos.includes(null)} onClick={disparar}>📸 ¡Foto!</button>
      </div>
    </div>
  );
}
