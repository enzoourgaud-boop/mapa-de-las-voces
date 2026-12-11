/** La scène de combat, façon jeu de rôle : le Silencio (dans l'habitant) en haut à droite, l'élève et Totopo de dos en bas à gauche. */
import { PERSONAJES } from '../world/graficos';

const COL = { abajo: 0, arriba: 6 };

function Sprite({ who, dir, cls }: { who: string; dir: keyof typeof COL; cls: string }) {
  return <div class={`cb-sprite ${cls}`} style={{ backgroundImage: 'url(graficos/personajes.png)', '--c': String(COL[dir]), '--r': String(Math.max(0, PERSONAJES.indexOf(who))) }} />;
}

function Barra({ label, v, max }: { label: string; v: number; max: number }) {
  const pct = Math.max(0, v) / max;
  return (
    <div class="cb-pv" role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.max(0, v)}>
      <span>PV</span>
      <span class="cb-tubo">
        <i class={pct > 0.5 ? '' : pct > 0.25 ? 'cb-medio' : 'cb-bajo'} style={{ width: `${pct * 100}%` }} />
      </span>
      <small>
        {Math.max(0, v)}/{max}
      </small>
    </div>
  );
}

export interface Lucha {
  /** L'habitant pris par le Silencio (ou le Silencio lui-même). */
  npc: string;
  nombre: string;
  sprite: string;
  mapa: string;
  ene: number;
  eneMax: number;
  pv: number;
  pvMax: number;
  /** Qui vient d'être touché par la dernière réponse. */
  golpe: 'ene' | 'yo' | null;
  /** Le tout premier moment : la cinématique d'entrée. */
  intro: boolean;
}

export function Escena(l: Lucha) {
  const solo = l.sprite === 'silencio';
  return (
    <div class={`cb-escena ${l.mapa}${l.intro ? ' cb-intro' : ''}${l.golpe ? ` cb-golpe-${l.golpe}` : ''}`}>
      {l.intro && <div class="cb-bandas" aria-hidden="true" />}
      <div class="cb-ficha-pv cb-ene">
        <b>{solo ? l.nombre : `El Silencio de ${l.nombre.split(',')[0]}`}</b>
        <Barra label={`Points de vie du Silencio : ${Math.max(0, l.ene)} sur ${l.eneMax}`} v={l.ene} max={l.eneMax} />
      </div>
      <div class="cb-lado cb-ene" aria-hidden="true">
        <div class="cb-suelo" />
        <Sprite who={l.sprite} dir="abajo" cls={solo ? 'cb-grande' : 'cb-grande cb-callado'} />
        {!solo && <Sprite who="silencio" dir="abajo" cls="cb-fantasma" />}
      </div>
      <div class="cb-lado cb-yo" aria-hidden="true">
        <div class="cb-suelo" />
        <Sprite who="jugador" dir="arriba" cls="cb-grande" />
        <Sprite who="totopo" dir="arriba" cls="cb-perro" />
      </div>
      <div class="cb-ficha-pv cb-yo">
        <b>Tú y Totopo</b>
        <Barra label={`Tes points de vie : ${Math.max(0, l.pv)} sur ${l.pvMax}`} v={l.pv} max={l.pvMax} />
      </div>
      {l.golpe && (
        <p class="cb-accion" role="status">
          {l.golpe === 'ene' ? '¡Golpe! El Silencio pierde 1 PV.' : 'El Silencio te ataca… −1 PV'}
        </p>
      )}
    </div>
  );
}
