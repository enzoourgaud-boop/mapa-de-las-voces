/** La scène de combat, façon jeu de rôle : le Silencio (dans l'habitant) en haut à droite, l'élève et Totopo de dos en bas à gauche. */
import { isChoice } from '../engine/questions';
import type { Question } from '../engine/schema';
import { PERSONAJES } from '../world/graficos';

const COL = { abajo: 0, izquierda: 2, derecha: 4, arriba: 6 };

export function Sprite({ who, dir, cls }: { who: string; dir: keyof typeof COL; cls: string }) {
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

/** Le mot que l'élève lance au Silencio : sa bonne réponse, si elle est en espagnol et assez courte pour voler. */
export function palabra(q: Question): string {
  const es = q.type === 'vrai-faux' ? (q.answer === 'verdadero' ? '¡Verdadero!' : '¡Falso!') : isChoice(q) && q.answerLang === 'es' ? q.answer : '♪';
  return es.length <= 24 ? es : '♪';
}

/** Gerbe de notes de musique (la voix qui revient) ou de brume grise, `en` secondes après la réponse. */
function Estallido({ n, en, cls = '' }: { n: number; en: number; cls?: string }) {
  return (
    <div class={`cb-estallido ${cls}`}>
      {Array.from({ length: n }, (_, i) => (
        <i key={i} style={{ '--a': `${(360 * i) / n + (i % 3) * 9}deg`, '--d': `calc(${10 + ((i * 7) % 13)}px * var(--s))`, animationDelay: `${en}s` }}>{cls ? '' : '♪♫'[i % 2]}</i>
      ))}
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
  /** Bonne réponse : le mot lancé, et le coup est plus fort s'il a été écrit. */
  palabra: string;
  fuerte: boolean;
  /** Le tout premier moment : la cinématique d'entrée. */
  intro: boolean;
}

export function Escena(l: Lucha) {
  const solo = l.sprite === 'silencio';
  const quien = l.nombre.split(',')[0];
  const cae = l.golpe === 'ene' && l.ene <= 0; // le Silencio tombe
  const fin = l.golpe === 'yo' && l.pv <= 0; // l'élève n'a plus de PV
  return (
    <div class={`cb-escena ${l.mapa}${l.intro ? ' cb-intro' : ''}${l.golpe ? ` cb-golpe-${l.golpe}` : ''}${l.fuerte && l.golpe === 'ene' ? ' cb-fuerte' : ''}${cae ? ' cb-cae' : ''}${fin ? ' cb-fin' : ''}${!l.golpe && l.ene === 1 ? ' cb-debil' : ''}`}>
      <div class="cb-ambiente" aria-hidden="true">{Array.from({ length: 6 }, (_, i) => <i key={i} />)}</div>
      {l.intro && <div class="cb-bandas" aria-hidden="true" />}
      <div class="cb-ficha-pv cb-ene">
        <b>{solo ? l.nombre : `El Silencio de ${quien}`}</b>
        <Barra label={`Points de vie du Silencio : ${Math.max(0, l.ene)} sur ${l.eneMax}`} v={l.ene} max={l.eneMax} />
      </div>
      <div class="cb-lado cb-ene" aria-hidden="true">
        <div class="cb-suelo" />
        <div class="cb-mov">
          <Sprite who={l.sprite} dir="abajo" cls={solo ? 'cb-grande cb-sombra' : cae ? 'cb-grande cb-libre' : 'cb-grande cb-callado'} />
          {!solo && <Sprite who="silencio" dir="abajo" cls="cb-fantasma cb-sombra" />}
        </div>
        {l.golpe === 'ene' && <Estallido n={l.fuerte ? 12 : 6} en={0.6} />}
        {cae && <Estallido n={14} en={1.45} cls="cb-niebla" />}
        {cae && <Estallido n={16} en={1.7} />}
        {l.golpe === 'ene' && <b class="cb-numero">−1</b>}
      </div>
      <div class="cb-lado cb-yo" aria-hidden="true">
        <div class="cb-suelo" />
        <div class="cb-mov">
          <Sprite who="jugador" dir="arriba" cls="cb-grande" />
        </div>
        <div class="cb-mov cb-salto">
          <Sprite who="totopo" dir="arriba" cls="cb-perro" />
        </div>
        {l.golpe === 'yo' && <b class="cb-numero">−1</b>}
      </div>
      {l.golpe === 'ene' && <span class="cb-palabra" lang="es" aria-hidden="true">{l.palabra}</span>}
      {l.golpe === 'yo' && <div class="cb-shh" aria-hidden="true"><i /><i /><i /><b>Shhh…</b></div>}
      <div class="cb-ficha-pv cb-yo">
        <b>Tú y Totopo</b>
        <Barra label={`Tes points de vie : ${Math.max(0, l.pv)} sur ${l.pvMax}`} v={l.pv} max={l.pvMax} />
      </div>
      {l.golpe && (
        <p class="cb-accion" role="status">
          {cae ? (solo ? '¡El Silencio se va!' : `¡${quien} recupera su voz!`) : fin ? 'No te quedan PV…' : l.golpe === 'yo' ? 'El Silencio te ataca… −1 PV' : l.fuerte ? '¡Golpe fuerte! El Silencio pierde 1 PV.' : '¡Golpe! El Silencio pierde 1 PV.'}
        </p>
      )}
    </div>
  );
}
