/**
 * L'interface au-dessus du monde : profils, conversations, questions, missions, aide de Totopo, options.
 * Tout ce qui se lit est du texte HTML (police dyslexie, lecteur d'écran, zoom) ; Phaser ne dessine que le monde.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import quartierRaw from '../../content/4e/sevilla/quartier.json';
import questionsRaw from '../../content/4e/sevilla/questions.json';
import mapRaw from '../../content/4e/sevilla/mapa.tmj?raw';
import { autoHint, type Verdict } from '../engine/answer';
import { type Asked, Bank } from '../engine/bank';
import { Progress, readSave } from '../engine/progress';
import { isChoice } from '../engine/questions';
import { type Linea, type Loaded, parseQuartier } from '../engine/quartier';
import { Rng } from '../engine/rng';
import { Grid, type Dir } from '../world/grid';
import { type Controls, startWorld, type WorldApi } from '../world/World';
import { QuizView } from './Answer';

const NO_SCENES = { decors: [], objects: [] };
const VOICES = ['es-ES', 'es-MX', 'es'];

/** Petite mémoire locale (profils, progression, options). Peut être indisponible : le jeu marche quand même. */
export const store = {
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

/** Donne le focus à un bouton quand il apparaît (autoFocus ne marche pas sur un élément ajouté après le chargement). */
const autoF = (el: HTMLElement | null) => {
  if (el && !el.dataset.focused) {
    el.dataset.focused = '1';
    el.focus({ preventScroll: true });
  }
};

interface Perfil {
  id: string;
  nombre: string;
}

export function App() {
  const loaded = useMemo(() => parseQuartier({ quartier: quartierRaw, questions: questionsRaw, map: JSON.parse(mapRaw) }), []);
  const [perfil, setPerfil] = useState<Perfil | null>(() => {
    const id = store.get<string | null>('perfil', null);
    return store.get<Perfil[]>('perfiles', []).find(p => p.id === id) ?? null;
  });
  if (!loaded.data) {
    return (
      <main id="app">
        <h1>Contenu invalide</h1>
        <ul>{loaded.errors.slice(0, 30).map((e, k) => <li key={k}>{e}</li>)}</ul>
      </main>
    );
  }
  if (!perfil) return <Perfiles onPick={p => { store.set('perfil', p.id); setPerfil(p); }} />;
  return <Mundo key={perfil.id} data={loaded.data} perfil={perfil} onSalir={() => { store.set('perfil', null); setPerfil(null); }} />;
}

/** Choisir ou créer son profil : sur un PC partagé, chacun garde sa progression. */
function Perfiles({ onPick }: { onPick: (p: Perfil) => void }) {
  const [lista] = useState(() => store.get<Perfil[]>('perfiles', []));
  const [nombre, setNombre] = useState('');
  const crear = (e: Event) => {
    e.preventDefault();
    const n = nombre.trim().slice(0, 20);
    if (!n) return;
    const p = { id: `p${Date.now().toString(36)}`, nombre: n };
    store.set('perfiles', [...lista, p]);
    onPick(p);
  };
  return (
    <main id="app" class="perfiles">
      <h1>El Mapa de las Voces</h1>
      <h2>¿Quién juega?</h2>
      {lista.length > 0 && (
        <div class="fila">
          {lista.map(p => (
            <button key={p.id} class="btn sec" onClick={() => onPick(p)}>
              {p.nombre}
            </button>
          ))}
        </div>
      )}
      <form class="fila" onSubmit={crear}>
        <label for="pseudo">Nouveau profil</label>
        <input id="pseudo" class="campo" value={nombre} maxLength={20} placeholder="un surnom" autocomplete="off" onInput={e => setNombre((e.target as HTMLInputElement).value)} />
        <button class="btn" type="submit" disabled={!nombre.trim()}>
          Créer et jouer
        </button>
      </form>
      <p class="muted">Conseil : choisis un surnom plutôt que ton vrai nom. Ta progression reste sur cet appareil, rien n'est envoyé.</p>
    </main>
  );
}

/** Un moment de conversation : une réplique, un mot de Totopo, ou une question. */
type Beat =
  | ({ t: 'line' } & Linea)
  | { t: 'totopo'; text: string }
  | { t: 'quiz'; notions: string[]; review: boolean };

interface Talk {
  title: string;
  /** Habitant concerné (null : un objet). */
  npc: string | null;
  beats: Beat[];
  i: number;
  /** Réponse choisie dans une réplique à choix. */
  picked: number | null;
  quiz: { asked: Asked; fb: { verdict: Verdict; given: string } | null; hidden: string[]; help: string | null } | null;
}

function Mundo({ data, perfil, onSalir }: { data: Loaded; perfil: Perfil; onSalir: () => void }) {
  const { quartier } = data;
  const key = `save:${perfil.id}:${quartier.id}`;
  const prog = useMemo(() => new Progress(quartier, readSave(store.get(key, null))), []);
  const bank = useMemo(() => new Bank(quartier, data.questions, new Rng(`${Date.now()}`), prog.s), []);
  const grid = useMemo(() => new Grid(data.map), []);
  const [, rerender] = useState(0);
  const save = () => {
    prog.s.done = [...bank.done];
    prog.s.missed = [...bank.missed];
    store.set(key, prog.s);
    rerender(x => x + 1);
  };
  const [intro, setIntro] = useState(() => !prog.s.pos);
  const [talk, setTalk] = useState<Talk | null>(null);
  const [fr, setFr] = useState(false);
  const [panel, setPanel] = useState<'misiones' | 'opciones' | null>(null);
  const [flair, setFlair] = useState<string | null>(null);
  const [opts, setOpts] = useState(() => store.get('opciones', { dys: false, reduit: false }));
  const [pos, setPos] = useState('');
  const worldRef = useRef<HTMLDivElement>(null);
  const world = useRef<WorldApi | null>(null);
  const nextRef = useRef<HTMLButtonElement | null>(null);
  const busy = useRef(true);
  busy.current = intro || !!talk || !!panel;
  const onTalk = useRef<(w: { kind: 'npc' | 'objeto'; id: string }) => void>(() => {});

  useEffect(() => {
    const w = startWorld({
      parent: worldRef.current!,
      quartier,
      map: data.map,
      start: prog.s.pos,
      gone: prog.s.cogidos,
      paused: () => busy.current,
      onTalk: what => onTalk.current(what),
      onMove: (x, y, d) => {
        setPos(`${x},${y},${d}`);
        prog.s.pos = { x, y };
        store.set(key, prog.s);
      },
    });
    world.current = w;
    return () => w.destroy();
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle('dys', opts.dys);
    document.documentElement.classList.toggle('reduit', opts.reduit);
    store.set('opciones', opts);
  }, [opts]);

  /** Entrer dans un moment de la conversation : une question se tire à ce moment-là. */
  const enter = (t: Talk): Talk => {
    const b = t.beats[t.i];
    if (b?.t !== 'quiz') return { ...t, quiz: null };
    const asked = (b.review ? bank.pickMissed(b.notions) : null) ?? bank.pick(b.notions);
    return { ...t, quiz: { asked, fb: null, hidden: [], help: null } };
  };
  const open = (t: Pick<Talk, 'title' | 'npc' | 'beats'>) => {
    setFr(false);
    setFlair(null);
    setTalk(enter({ ...t, i: 0, picked: null, quiz: null }));
  };

  onTalk.current = what => {
    if (what.kind === 'objeto') {
      const thing = grid.objetos.get(what.id)!;
      const name = thing.tesela === 'cesta' ? 'un panier de fleurs' : thing.tesela === 'plano' ? 'un plan de la ville' : 'un objet';
      const r = prog.objeto(what.id);
      if (r.ok) {
        world.current?.remove(what.id);
        save();
        const owner = r.mision!.pasos.find(p => p.tipo === 'volver');
        return open({ title: 'Totopo', npc: null, beats: [{ t: 'totopo', text: `Ouaf ! C'est bien ça : tu as trouvé ${name}.${owner?.tipo === 'volver' ? ` Rapporte-le à ${quartier.npcs[owner.npc].nombre}.` : ''}` }] });
      }
      const pista = r.mision && prog.paso(r.mision);
      return open({
        title: 'Totopo',
        npc: null,
        beats: [{ t: 'totopo', text: pista?.tipo === 'buscar' ? `C'est ${name}… mais pas celui qu'on cherche. Relis bien l'indice : « ${pista.pista.es} »` : `C'est ${name}. Personne ne le cherche pour l'instant.` }],
      });
    }
    const id = what.id, npc = quartier.npcs[id];
    const back = prog.volver(id);
    if (back) {
      save();
      return open({ title: npc.nombre, npc: id, beats: [{ t: 'line', ...back.texto }, ...(back.huesos ? [{ t: 'totopo' as const, text: `Mission accomplie ! +${back.huesos} 🦴` }] : [])] });
    }
    if (!prog.s.voces.includes(id)) {
      return open({ title: npc.nombre, npc: id, beats: [...npc.dialogo.map(l => ({ t: 'line' as const, ...l })), ...(npc.pregunta ? [{ t: 'quiz' as const, notions: npc.pregunta.notions, review: false }] : [])] });
    }
    // voix déjà rendue : révision des almas pendientes, sinon rappel de ce qu'il attend
    if (npc.pregunta && bank.missedFor(npc.pregunta.notions).length) {
      return open({ title: npc.nombre, npc: id, beats: [{ t: 'line', es: '¿Repasamos? Tengo una pregunta para ti.', fr: 'On révise ? J’ai une question pour toi.' }, { t: 'quiz', notions: npc.pregunta.notions, review: true }] });
    }
    const waiting = prog.misiones().find(x => x.paso?.tipo === 'buscar' && x.m.pasos.some(p => p.tipo === 'volver' && p.npc === id));
    const line = waiting?.paso?.tipo === 'buscar' ? waiting.paso.pista : npc.gracias ?? npc.dialogo[npc.dialogo.length - 1];
    open({ title: npc.nombre, npc: id, beats: [{ t: 'line', ...line }] });
  };

  const close = () => {
    setTalk(null);
    const c = world.current?.controls;
    if (c) c.held = c.tap = null;
  };
  const next = () => {
    if (!talk) return;
    if (talk.i + 1 >= talk.beats.length) return close();
    setTalk(enter({ ...talk, i: talk.i + 1, picked: null }));
  };
  const answer = (v: string) => {
    if (!talk?.quiz || talk.quiz.fb) return;
    const verdict = bank.answer(talk.quiz.asked, v);
    if (!verdict) return;
    setTalk({ ...talk, quiz: { ...talk.quiz, fb: { verdict, given: v } } });
    save();
  };
  /** Après la correction : la suite dépend de la réponse. */
  const afterQuiz = () => {
    if (!talk?.quiz?.fb) return;
    const ok = talk.quiz.fb.verdict !== 'ko';
    const npc = talk.npc ? quartier.npcs[talk.npc] : null;
    const review = (talk.beats[talk.i] as { review?: boolean }).review;
    const more: Beat[] = [];
    if (ok && talk.quiz.asked.again) more.push({ t: 'totopo', text: '👻 Alma liberada : tu avais raté cette question, tu l’as réussie !' });
    if (talk.npc && npc && !review) {
      if (ok) {
        const pistas = prog.voz(talk.npc);
        if (npc.gracias) more.push({ t: 'line', ...npc.gracias });
        more.push(...pistas.map(p => ({ t: 'line' as const, ...p })));
        more.push({ t: 'totopo', text: `${npc.nombre.split(',')[0]} a retrouvé sa voix ! +1 🦴` });
      } else more.push({ t: 'line', es: 'Hmm… Vuelve más tarde, por favor.', fr: 'Hmm… Reviens plus tard, s’il te plaît.' });
    } else if (!ok) more.push({ t: 'totopo', text: 'Pas grave : cette question reviendra plus tard.' });
    save();
    const beats = [...talk.beats.slice(0, talk.i + 1), ...more, ...talk.beats.slice(talk.i + 1)];
    if (talk.i + 1 >= beats.length) return close();
    setTalk(enter({ ...talk, beats, i: talk.i + 1, picked: null }));
  };
  /** Totopo aide pendant une question, contre un os : deux mauvaises réponses en moins, ou un indice. */
  const totopoHelp = () => {
    if (!talk?.quiz || talk.quiz.fb || talk.quiz.help !== null || !prog.gastarHueso()) return;
    const q = bank.get(talk.quiz.asked.id)!;
    let hidden: string[] = [];
    let help: string;
    if (talk.quiz.asked.mode === 'qcm' && isChoice(q)) {
      hidden = talk.quiz.asked.options.filter(o => o !== q.answer).slice(0, 2);
      help = 'Totopo a flairé deux mauvaises réponses : elles ont disparu.';
    } else help = q.translation ? `En français : ${q.translation}` : isChoice(q) ? autoHint(q.answer) : q.explanation;
    setTalk({ ...talk, quiz: { ...talk.quiz, hidden, help } });
    save();
  };
  /** Totopo flaire l'objet recherché et montre la direction. */
  const sniff = () => {
    const id = prog.buscado();
    if (!id || !prog.gastarHueso()) return;
    const o = grid.objetos.get(id)!;
    const [x, y] = pos.split(',').map(Number);
    const h = o.x > x ? 'la droite' : o.x < x ? 'la gauche' : '';
    const v = o.y > y ? 'le bas' : o.y < y ? 'le haut' : '';
    setFlair(`Totopo tire vers ${[h, v].filter(Boolean).join(' et vers ') || 'toi : c’est juste à côté'} !`);
    save();
  };

  const beat = talk?.beats[talk.i];
  const q = talk?.quiz ? bank.get(talk.quiz.asked.id) : null;
  const total = Object.values(quartier.npcs).filter(n => n.pregunta).length;
  const almas = bank.missed.length;
  // une mission apparaît dans le journal dès que sa première étape est faite
  const misiones = prog.misiones().filter(x => x.n > 0);
  const choosing = beat?.t === 'line' && !!beat.opciones && talk!.picked === null;
  const frBtn = (
    <button class="btn sec" onClick={() => { setFr(!fr); nextRef.current?.focus(); }} aria-pressed={fr} title="Totopo flaire les mots : traduction en français">
      🐾 {fr ? 'Cacher la traduction' : 'Traduire'}
    </button>
  );

  return (
    <main id="app" class="mundo">
      <header class="barra">
        <span class="lugar">
          {quartier.nombre} <small>· {quartier.nivel}</small>
        </span>
        <span class="chip voces" aria-label={`Voix retrouvées : ${prog.s.voces.length} sur ${total}`} title="Voix retrouvées">🗣️ {prog.s.voces.length}/{total}</span>
        <span class="chip huesos" aria-label={`${prog.s.huesos} os pour Totopo`} title="Os : Totopo t'aide contre un os">🦴 {prog.s.huesos}</span>
        {almas > 0 && <span class="chip almas" aria-label={`${almas} almas pendientes`} title="Almas pendientes : des questions ratées qui reviendront">👻 {almas}</span>}
        <button class="btn sec diario" onClick={() => setPanel('misiones')}>📜 Misiones</button>
        <button class="btn-opciones" onClick={() => setPanel('opciones')} aria-label="Options">⚙️</button>
      </header>

      <div class="lienzo" ref={worldRef} data-pos={pos} aria-label="Le monde : déplace-toi avec les flèches, parle avec Espace" role="application" />

      <Pad world={world} disabled={busy.current} />

      {intro && (
        <div class="panel" role="dialog" aria-modal="true" aria-labelledby="intro-t">
          <h2 id="intro-t">Totopo</h2>
          <p>{quartier.intro}</p>
          <p class="muted">Flèches (ou Z Q S D) pour marcher · Espace ou Entrée pour parler à quelqu'un, ou examiner un objet, en face de toi.</p>
          <button class="btn" ref={autoF} onClick={() => setIntro(false)}>¡Vamos!</button>
        </div>
      )}

      {talk && beat && (
        <div class="panel dialogo-mundo" role="dialog" aria-modal="true" aria-labelledby="npc-t">
          <h2 id="npc-t">{beat.t === 'totopo' ? 'Totopo' : talk.title}</h2>
          {beat.t === 'totopo' && <p class="totopo" role="status">🐾 {beat.text}</p>}
          {beat.t === 'line' && (
            <>
              <p class="replica" lang="es" aria-live="polite">{beat.es}</p>
              {fr && <p class="traduccion">{beat.fr}</p>}
              {choosing && (
                <div class="opciones-dialogo" role="group" aria-label="Que réponds-tu ?">
                  {beat.opciones!.map((o, k) => (
                    <button key={k} class="eleccion" ref={k === 0 ? autoF : undefined} onClick={() => setTalk({ ...talk, picked: k })}>
                      <span lang="es">{o.es}</span>
                      {fr && <small>{o.fr}</small>}
                    </button>
                  ))}
                </div>
              )}
              {beat.opciones && talk.picked !== null && (
                <>
                  <p class="tu-respuesta" lang="es">— {beat.opciones[talk.picked].es}</p>
                  <p class="replica" lang="es">{beat.opciones[talk.picked].respuesta.es}</p>
                  {fr && <p class="traduccion">{beat.opciones[talk.picked].respuesta.fr}</p>}
                </>
              )}
            </>
          )}
          {talk.quiz && q && (
            <>
              {talk.quiz.asked.again && <p class="alma-chip">👻 Alma pendiente : tu avais raté cette question</p>}
              <QuizView
                q={q}
                asked={talk.quiz.asked}
                fb={talk.quiz.fb}
                onAnswer={answer}
                scenes={NO_SCENES}
                voices={VOICES}
                hidden={talk.quiz.hidden}
                help={talk.quiz.help ? <p class="pista">🐾 {talk.quiz.help}</p> : !talk.quiz.fb && (
                  <button class="btn sec ayuda" disabled={prog.s.huesos <= 0} onClick={totopoHelp}>🐾 Aide de Totopo (−1 🦴)</button>
                )}
              >
                {talk.quiz.fb && <button class="btn" ref={autoF} onClick={afterQuiz}>Continuer</button>}
              </QuizView>
            </>
          )}
          {!talk.quiz && (
            <div class="fila">
              {beat.t === 'line' && frBtn}
              {!choosing && (
                <button class="btn" key={`${talk.i}-${talk.picked}`} ref={el => { nextRef.current = el; autoF(el); }} onClick={next}>
                  {talk.i + 1 >= talk.beats.length ? 'Au revoir' : 'Siguiente ▶'}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {panel === 'misiones' && (
        <div class="panel" role="dialog" aria-modal="true" aria-labelledby="mis-t" onKeyDown={e => e.key === 'Escape' && setPanel(null)}>
          <h2 id="mis-t">Misiones</h2>
          {!misiones.length && <p class="muted">Aucune mission pour l'instant. Parle aux habitants : ils ont besoin d'aide.</p>}
          <ul class="misiones">
            {misiones.map(({ m, paso }) => (
              <li key={m.id} class={paso ? '' : 'hecha'}>
                <b>{m.titulo}</b>
                {!paso && <span> ✔ terminée</span>}
                {paso?.tipo === 'buscar' && (
                  <>
                    <p lang="es">{paso.pista.es}</p>
                    {fr && <p class="traduccion">{paso.pista.fr}</p>}
                  </>
                )}
                {paso?.tipo === 'volver' && <p>Rapporte-le à {quartier.npcs[paso.npc].nombre}.</p>}
              </li>
            ))}
          </ul>
          {flair && <p class="pista" role="status">🐾 {flair}</p>}
          <div class="fila">
            {prog.buscado() && <button class="btn sec" disabled={prog.s.huesos <= 0} onClick={sniff}>🐾 Totopo flaire la piste (−1 🦴)</button>}
            {misiones.some(x => x.paso?.tipo === 'buscar') && frBtn}
            <button class="btn" ref={el => { nextRef.current = el; autoF(el); }} onClick={() => setPanel(null)}>Fermer</button>
          </div>
        </div>
      )}

      {panel === 'opciones' && (
        <div class="panel" role="dialog" aria-modal="true" aria-labelledby="opt-t" onKeyDown={e => e.key === 'Escape' && setPanel(null)}>
          <h2 id="opt-t">Options</h2>
          <label class="check">
            <input type="checkbox" checked={opts.dys} onChange={e => setOpts({ ...opts, dys: (e.target as HTMLInputElement).checked })} /> Police adaptée à la dyslexie
          </label>
          <label class="check">
            <input type="checkbox" checked={opts.reduit} onChange={e => setOpts({ ...opts, reduit: (e.target as HTMLInputElement).checked })} /> Réduire les animations
          </label>
          <p class="muted">Profil : <b>{perfil.nombre}</b>. Ta progression est enregistrée sur cet appareil à chaque pas.</p>
          <div class="fila">
            <button class="btn sec" onClick={onSalir}>Changer de profil</button>
            <button class="btn" ref={autoF} onClick={() => setPanel(null)}>Fermer</button>
          </div>
        </div>
      )}
    </main>
  );
}

/** Croix de déplacement pour le toucher (le clavier marche aussi). */
function Pad({ world, disabled }: { world: { current: WorldApi | null }; disabled: boolean }) {
  const hold = (d: Dir | null) => {
    const c: Controls | undefined = world.current?.controls;
    if (!c) return;
    c.held = d;
    if (d) c.tap = d;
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
      <button class="btn hablar" disabled={disabled} onClick={() => world.current?.controls.talk()}>
        💬 Parler
      </button>
    </div>
  );
}
