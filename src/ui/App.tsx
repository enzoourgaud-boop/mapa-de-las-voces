/**
 * L'interface au-dessus du monde : arrivée, dialogues, questions, options.
 * Tout ce qui se lit est du texte HTML (police dyslexie, lecteur d'écran, zoom) ; Phaser ne dessine que le monde.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import quartierRaw from '../../content/4e/sevilla/quartier.json';
import questionsRaw from '../../content/4e/sevilla/questions.json';
import mapRaw from '../../content/4e/sevilla/mapa.tmj?raw';
import type { Verdict } from '../engine/answer';
import { type Asked, Bank } from '../engine/bank';
import { parseQuartier } from '../engine/quartier';
import { Rng } from '../engine/rng';
import { type Controls, startWorld } from '../world/World';
import type { Dir } from '../world/grid';
import { QuizView } from './Answer';

const NO_SCENES = { decors: [], objects: [] };

/** Donne le focus à un bouton quand il apparaît (autoFocus ne marche pas sur un élément ajouté après le chargement). */
const autoF = (el: HTMLElement | null) => {
  if (el && !el.dataset.focused) {
    el.dataset.focused = '1';
    el.focus({ preventScroll: true });
  }
};
const VOICES = ['es-ES', 'es-MX', 'es'];

/** Petite mémoire locale (progression, options). Peut être indisponible : le jeu marche quand même. */
const store = {
  get<T>(k: string, d: T): T {
    try {
      const v = localStorage.getItem(`mapa:${k}`);
      return v ? (JSON.parse(v) as T) : d;
    } catch {
      return d;
    }
  },
  set(k: string, v: unknown) {
    try {
      localStorage.setItem(`mapa:${k}`, JSON.stringify(v));
    } catch {
      /* navigation privée : rien n'est gardé */
    }
  },
};

interface Talk {
  npc: string;
  /** Réplique affichée ; au-delà du dialogue : la question, puis le remerciement. */
  i: number;
  quiz: { asked: Asked; fb: { verdict: Verdict; given: string } | null } | null;
  end: boolean;
}

export function App() {
  const loaded = useMemo(() => parseQuartier({ quartier: quartierRaw, questions: questionsRaw, map: JSON.parse(mapRaw) }), []);
  if (!loaded.data) {
    return (
      <main id="app">
        <h1>Contenu invalide</h1>
        <ul>{loaded.errors.slice(0, 30).map((e, k) => <li key={k}>{e}</li>)}</ul>
      </main>
    );
  }
  return <Mundo data={loaded.data} />;
}

function Mundo({ data }: { data: NonNullable<ReturnType<typeof parseQuartier>['data']> }) {
  const { quartier } = data;
  const bank = useMemo(() => new Bank(quartier, data.questions, new Rng(`${Date.now()}`)), []);
  const [intro, setIntro] = useState(true);
  const [talk, setTalk] = useState<Talk | null>(null);
  const [fr, setFr] = useState(false);
  const [voces, setVoces] = useState<string[]>(() => store.get(`voces:${quartier.id}`, []));
  const [opts, setOpts] = useState(() => store.get('opciones', { dys: false, reduit: false }));
  const [showOpts, setShowOpts] = useState(false);
  const [pos, setPos] = useState('');
  const worldRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement | null>(null);
  const controls = useRef<Controls | null>(null);
  const busy = useRef(true);
  busy.current = intro || !!talk || showOpts;
  const asking = useRef<(id: string) => void>(() => {});
  asking.current = (npc: string) => {
    setFr(false);
    setTalk({ npc, i: 0, quiz: null, end: false });
  };

  useEffect(() => {
    const w = startWorld({
      parent: worldRef.current!,
      quartier,
      map: data.map,
      paused: () => busy.current,
      onTalk: id => asking.current(id),
      onMove: (x, y, d) => setPos(`${x},${y},${d}`),
    });
    controls.current = w.controls;
    return () => w.destroy();
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle('dys', opts.dys);
    document.documentElement.classList.toggle('reduit', opts.reduit);
    store.set('opciones', opts);
  }, [opts]);
  useEffect(() => store.set(`voces:${quartier.id}`, voces), [voces]);

  const npc = talk ? quartier.npcs[talk.npc] : null;
  const solved = !!talk && voces.includes(talk.npc);
  const next = () => {
    if (!talk || !npc) return;
    if (talk.i + 1 < npc.dialogo.length) return setTalk({ ...talk, i: talk.i + 1 });
    if (npc.pregunta && !solved && !talk.quiz) return setTalk({ ...talk, quiz: { asked: bank.pick(npc.pregunta.notions), fb: null } });
    setTalk({ ...talk, end: true });
  };
  const close = () => {
    setTalk(null);
    if (controls.current) controls.current.held = controls.current.tap = null;
  };
  const answer = (v: string) => {
    if (!talk?.quiz || talk.quiz.fb) return;
    const verdict = bank.answer(talk.quiz.asked, v);
    if (!verdict) return;
    if (verdict !== 'ko' && !voces.includes(talk.npc)) setVoces([...voces, talk.npc]);
    setTalk({ ...talk, quiz: { ...talk.quiz, fb: { verdict, given: v } } });
  };

  const line = talk && npc && !talk.quiz && !talk.end ? npc.dialogo[talk.i] : null;
  const endLine = talk?.end && npc ? (solved ? npc.gracias : null) : null;
  const q = talk?.quiz ? bank.get(talk.quiz.asked.id) : null;
  const total = Object.values(quartier.npcs).filter(n => n.pregunta).length;

  return (
    <main id="app" class="mundo">
      <header class="barra">
        <span class="lugar">
          {quartier.nombre} <small>· {quartier.nivel}</small>
        </span>
        <span class="voces" aria-label={`Voix retrouvées : ${voces.length} sur ${total}`}>
          🗣️ {voces.length}/{total}
        </span>
        <button class="btn-opciones" onClick={() => setShowOpts(true)} aria-label="Options">⚙️</button>
      </header>

      <div class="lienzo" ref={worldRef} data-pos={pos} aria-label="Le monde : déplace-toi avec les flèches, parle avec Espace" role="application" />

      <Pad controls={controls} disabled={busy.current} />

      {intro && (
        <div class="panel" role="dialog" aria-modal="true" aria-labelledby="intro-t">
          <h2 id="intro-t">Totopo</h2>
          <p>{quartier.intro}</p>
          <p class="muted">Flèches (ou Z Q S D) pour marcher · Espace ou Entrée pour parler à quelqu'un en face de toi.</p>
          <button class="btn" ref={autoF} onClick={() => setIntro(false)}>
            ¡Vamos!
          </button>
        </div>
      )}

      {talk && npc && (
        <div class="panel dialogo-mundo" role="dialog" aria-modal="true" aria-labelledby="npc-t">
          <h2 id="npc-t">{npc.nombre}</h2>
          {(line || endLine) && (
            <>
              <p class="replica" lang="es" aria-live="polite">{(line ?? endLine)!.es}</p>
              {fr && <p class="traduccion">{(line ?? endLine)!.fr}</p>}
            </>
          )}
          {talk.end && !solved && <p class="replica" lang="es">Hmm… Vuelve más tarde, por favor.</p>}
          {talk.quiz && q && (
            <QuizView q={q} asked={talk.quiz.asked} fb={talk.quiz.fb} onAnswer={answer} scenes={NO_SCENES} voices={VOICES}>
              {talk.quiz.fb && (
                <button class="btn" ref={autoF} onClick={() => setTalk({ ...talk, quiz: null, end: true })}>
                  Continuer
                </button>
              )}
            </QuizView>
          )}
          {!talk.quiz && (
            <div class="fila">
              {(line || endLine) && (
                <button class="btn sec" onClick={() => { setFr(!fr); nextRef.current?.focus(); }} aria-pressed={fr} title="Totopo flaire les mots : traduction en français">
                  🐾 {fr ? 'Cacher la traduction' : 'Traduire'}
                </button>
              )}
              {talk.end ? (
                <button class="btn" ref={el => { nextRef.current = el; autoF(el); }} onClick={close}>
                  Au revoir
                </button>
              ) : (
                <button class="btn" ref={el => { nextRef.current = el; autoF(el); }} key={talk.i} onClick={next}>
                  Siguiente ▶
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {showOpts && (
        <div class="panel" role="dialog" aria-modal="true" aria-labelledby="opt-t" onKeyDown={e => e.key === 'Escape' && setShowOpts(false)}>
          <h2 id="opt-t">Options</h2>
          <label class="check">
            <input type="checkbox" checked={opts.dys} onChange={e => setOpts({ ...opts, dys: (e.target as HTMLInputElement).checked })} /> Police adaptée à la dyslexie
          </label>
          <label class="check">
            <input type="checkbox" checked={opts.reduit} onChange={e => setOpts({ ...opts, reduit: (e.target as HTMLInputElement).checked })} /> Réduire les animations
          </label>
          <button class="btn" ref={autoF} onClick={() => setShowOpts(false)}>
            Fermer
          </button>
        </div>
      )}
    </main>
  );
}

/** Croix de déplacement pour le toucher et la souris (le clavier marche aussi). */
function Pad({ controls, disabled }: { controls: { current: Controls | null }; disabled: boolean }) {
  const hold = (d: Dir | null) => {
    if (!controls.current) return;
    controls.current.held = d;
    if (d) controls.current.tap = d;
  };
  const btn = (d: Dir, label: string, ico: string) => (
    <button
      class={`pad-${d}`}
      aria-label={label}
      disabled={disabled}
      onPointerDown={e => {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        hold(d);
      }}
      onPointerUp={() => hold(null)}
      onPointerCancel={() => hold(null)}
      onContextMenu={e => e.preventDefault()}
    >
      {ico}
    </button>
  );
  return (
    <div class="mando" aria-label="Commandes tactiles">
      <div class="cruz">
        {btn('arriba', 'Monter', '▲')}
        {btn('izquierda', 'Aller à gauche', '◀')}
        {btn('derecha', 'Aller à droite', '▶')}
        {btn('abajo', 'Descendre', '▼')}
      </div>
      <button class="btn hablar" disabled={disabled} onClick={() => controls.current?.talk()}>
        💬 Parler
      </button>
    </div>
  );
}
