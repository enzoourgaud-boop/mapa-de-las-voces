/** La salle de classe : faire ce que dit la professeure, dans l'ordre (étape de mission « ordenes »). */
import { useState } from 'preact/hooks';
import { estadoClase } from '../engine/progress';
import type { Paso, Quartier } from '../engine/quartier';
import { archivoDicho } from '../engine/voces';
import { Oir } from './Boards';
import { Sprite } from './Combate';
import { efecto } from './sonido';

type Ordenes = Extract<Paso, { tipo: 'ordenes' }>;
type Objeto = Ordenes['objetos'][number];
const COLOR = { rojo: ['#d8344a', 'rouge'], azul: ['#2f6fd6', 'bleu'], verde: ['#2f9e57', 'vert'], amarillo: ['#f0b41c', 'jaune'] } as const;
const TINTA = '#1a0f2b';

function Dibujo({ o, on }: { o: Objeto; on: boolean }) {
  const c = o.color ? COLOR[o.color][0] : '';
  const espiral = o.tipo === 'cuaderno';
  if (o.tipo === 'pizarra') return <span class="clase-pizarra" lang="es">{on ? o.escribe : ''}</span>;
  if (o.tipo === 'silla') {
    return (
      <span class="clase-silla">
        <svg viewBox="0 0 32 32" aria-hidden="true"><path d="M6 2h4v4h12V2h4v16h2v5h-2v8h-4v-8H10v8H6v-8H4v-5h2zM10 10v3h12v-3zM10 16.5v1.5h12v-1.5z" fill="#e0a05c" fill-rule="evenodd" stroke={TINTA} stroke-width="1.6" /></svg>
        <Sprite who="jugador" dir="abajo" cls={on ? 'sentado' : 'de-pie'} />
      </span>
    );
  }
  return (
    <svg viewBox="0 0 48 32" aria-hidden="true">
      {on ? (
        <>
          <path d="M3 5h42v23H3z" fill={c} stroke={TINTA} stroke-width="2" />
          <path d="M6 7h17v18H6zM25 7h17v18H25z" fill="#fff4df" />
          <path d="M8 11h13M8 15h13M8 19h13M27 11h13M27 15h13M27 19h13" stroke={espiral ? '#8fb7e8' : '#8a7a95'} stroke-width="1.4" stroke-dasharray={espiral ? undefined : '3 1'} />
          {espiral && <path d="M24 6v20" stroke={TINTA} stroke-width="4" stroke-dasharray="2 2" />}
        </>
      ) : (
        <>
          <path d="M13 3h22v26H13z" fill={c} stroke={TINTA} stroke-width="2" />
          {espiral ? <><path d="M13 5v22" stroke="#fff4df" stroke-width="5" stroke-dasharray="2 2" /><path d="M20 9h11v6H20z" fill="#fff4df" /></> : <><path d="M17 3v26" stroke={TINTA} stroke-width="1.5" /><path d="M14 26h20" stroke="#fff4df" stroke-width="2.5" /><path d="M22 9h9M22 13h9" stroke="#ffe9b0" stroke-width="2" /></>}
        </>
      )}
    </svg>
  );
}

function nombre(o: Objeto, on: boolean) {
  if (o.tipo === 'pizarra') return `le tableau${on ? ', la date est écrite' : ', vide'}`;
  if (o.tipo === 'silla') return `ta chaise${on ? ', tu es assis' : ', tu es debout'}`;
  return `${o.tipo === 'libro' ? 'le livre' : 'le cahier'} ${COLOR[o.color!][1]}, ${on ? 'ouvert' : 'fermé'}`;
}

export function Clase({ quartier, paso, fr, frBtn, onDone, onClose }: {
  quartier: Quartier; paso: Ordenes; fr: boolean; frBtn: preact.ComponentChildren; onDone: () => void; onClose: () => void;
}) {
  const [ronda, setRonda] = useState(0);
  /** Objets déjà touchés dans cette consigne. */
  const [n, setN] = useState(0);
  const [fallos, setFallos] = useState(0);
  const [mal, setMal] = useState<string | null>(null);
  const [leer, setLeer] = useState(false);
  const r = paso.rondas[ronda];
  const hecha = n >= r.toca.length;
  const estado = estadoClase(paso, ronda, n);
  const voz = quartier.npcs[paso.npc].voz;
  // une consigne à écouter se lit aussi : sur demande, ou après deux erreurs
  const texto = !r.oido || leer || fallos > 1 || hecha;

  const tocar = (id: string) => {
    if (hecha) return;
    const bien = r.toca[n] === id;
    setMal(bien ? null : id);
    if (bien) {
      setN(n + 1);
      efecto(n + 1 >= r.toca.length ? 'bien' : 'hallazgo');
    } else {
      efecto('mal');
      setFallos(fallos + 1);
      setN(0);
    }
  };
  const sigue = () => {
    if (ronda + 1 >= paso.rondas.length) return onDone();
    setRonda(ronda + 1);
    setN(0);
    setFallos(0);
    setLeer(false);
  };
  return (
    <div class="clase">
      <p class="muted">Consigne {ronda + 1} sur {paso.rondas.length}{r.oido ? ' · 🎧 à l’écoute' : ''}</p>
      {texto ? <p class="replica" lang="es">{r.es}</p> : <p class="replica">🎧 Écoute la professeure, puis fais ce qu’elle dit.</p>}
      <div class="fila">
        {voz && <Oir key={ronda} fichero={archivoDicho(voz, r.es)} />}
        {!texto && <button class="btn sec" onClick={() => setLeer(true)}>👁 Lire la consigne</button>}
      </div>
      {fr && texto && <p class="traduccion">{r.fr}</p>}
      <div class="clase-sala" role="group" aria-label="La salle de classe">
        {paso.objetos.map(o => (
          <button key={o.id} data-id={o.id} class={`clase-objeto ${o.tipo}${mal === o.id ? ' mal' : ''}`} aria-label={nombre(o, estado[o.id])} aria-disabled={hecha} onClick={() => tocar(o.id)}>
            <Dibujo o={o} on={estado[o.id]} />
          </button>
        ))}
      </div>
      <p class={mal || hecha ? 'pista' : 'muted'} role="status">
        {hecha ? '✔ ¡Muy bien!' : mal ? `🐾 Ce n’était pas ça : on reprend cette consigne au début.${fallos > 1 ? ' Fais bien attention au verbe, à la couleur et à l’ordre.' : ''}` : `Touche les objets dans l’ordre de la consigne (${n} sur ${r.toca.length}).`}
      </p>
      <div class="fila">
        {texto && frBtn}
        {hecha ? <button class="btn" key={ronda} ref={el => el?.focus({ preventScroll: true })} onClick={sigue}>Siguiente ▶</button> : <button class="btn sec" onClick={onClose}>Plus tard</button>}
      </div>
    </div>
  );
}
