/**
 * L'interface au-dessus du monde : profils, conversations, questions, missions, voyages, aide de Totopo, code de sauvegarde.
 * Tout ce qui se lit est du texte HTML (police dyslexie, lecteur d'écran, zoom) ; Phaser ne dessine que le monde.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { autoHint, type Verdict } from '../engine/answer';
import { type Asked, Bank } from '../engine/bank';
import { decodeCodigo, encodeCodigo, saveFromBilan } from '../engine/codigo';
import { type Avance, esTaller, Progress, readSave, type Taller } from '../engine/progress';
import { isChoice } from '../engine/questions';
import { type Linea, type Loaded, objetoIds, parseQuartier, type Voz } from '../engine/quartier';
import { Rng } from '../engine/rng';
import { archivoDicho, NO_ENTIENDO, REPASO, REPASO_ESCRITO, VUELVE, VUELVE_SILENCIO, vozDeMision } from '../engine/voces';
import { Grid, type Dir } from '../world/grid';
import type { Controls, WorldApi } from '../world/World';
import { QuizView } from './Answer';
import { Oir } from './Boards';
import { Album } from './Album';
import { Clase } from './Clase';
import { Escena, type Lucha, palabra } from './Combate';
import { Foto } from './Foto';
import { Guiar } from './Guiar';
import { Profesor } from './Profesor';
import { efecto, musica, setSonido } from './sonido';

// chaque dossier content/<niveau>/<séquence>/ est un quartier : il apparaît tout seul dans le jeu
const quartiers = import.meta.glob('../../content/*/*/quartier.json', { import: 'default', eager: true }) as Record<string, unknown>;
const preguntas = import.meta.glob('../../content/*/*/questions.json', { import: 'default', eager: true }) as Record<string, unknown>;
const mapFiles = import.meta.glob('../../content/*/*/mapas/*.tmj', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const NIVELES = ['5e', '4e', '3e', '2de', '1re', 'Tle'];
/** Place d'une séquence dans la scolarité : niveau, puis rang dans l'année. */
const rango = (q?: { nivel: string; orden?: number }) => NIVELES.indexOf(q?.nivel ?? '') * 100 + (q?.orden ?? 99);
function cargar() {
  const out = Object.keys(quartiers).map(f => {
    const dir = f.slice(0, -'quartier.json'.length);
    const maps = Object.fromEntries(Object.entries(mapFiles).filter(([m]) => m.startsWith(`${dir}mapas/`)).map(([m, raw]) => [m.split('/').pop()!.slice(0, -4), JSON.parse(raw)]));
    return { dir, ...parseQuartier({ quartier: quartiers[f], questions: preguntas[`${dir}questions.json`], maps }) };
  });
  return out.sort((a, b) => rango(a.data?.quartier) - rango(b.data?.quartier));
}
const NO_SCENES = { decors: [], objects: [] };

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
  const all = useMemo(cargar, []);
  const [hash, setHash] = useState(() => location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    addEventListener('hashchange', on);
    on(); // l'adresse a pu changer entre l'affichage et cet abonnement
    return () => removeEventListener('hashchange', on);
  }, []);
  const [perfil, setPerfil] = useState<Perfil | null>(() => {
    const id = store.get<string | null>('perfil', null);
    return store.get<Perfil[]>('perfiles', []).find(p => p.id === id) ?? null;
  });
  // chaque profil reprend là où il s'était arrêté
  const [sec, setSec] = useState(() => (perfil ? store.get<string | null>(`secuencia:${perfil.id}`, null) : null));
  const bad = all.filter(x => !x.data);
  if (bad.length) {
    return (
      <main id="app">
        <h1>Contenu invalide</h1>
        {bad.map(b => (
          <section key={b.dir}>
            <h2>{b.dir.replace('../../', '')}</h2>
            <ul>{b.errors.slice(0, 30).map((e, k) => <li key={k}>{e}</li>)}</ul>
          </section>
        ))}
      </main>
    );
  }
  const lista = all.map(x => x.data!);
  if (hash === '#prof') return <Profesor lista={lista} />;
  if (!perfil) return <Perfiles onPick={p => { store.set('perfil', p.id); setPerfil(p); setSec(store.get(`secuencia:${p.id}`, null)); }} />;
  const elegir = (id: string | null) => { store.set(`secuencia:${perfil.id}`, id); setSec(id); };
  const data = lista.find(d => d.quartier.id === sec);
  if (!data) return <Cursos lista={lista} perfil={perfil} onPick={elegir} />;
  // un chemin au bord de la carte mène à un autre quartier : on y arrive par l'entrée qui vient d'ici
  const ir = (destino: string) => {
    const d = lista.find(x => x.quartier.id === destino);
    const llegada = d && d.quartier.mapas.map(m => ({ mapa: m.id, c: new Grid(d.maps[m.id]).entradas.get(data.quartier.id) })).find(e => e.c);
    if (!llegada) return;
    store.set('llegada', { q: destino, mapa: llegada.mapa, x: llegada.c!.x, y: llegada.c!.y });
    elegir(destino);
  };
  const adelante = (destino: string) => rango(lista.find(x => x.quartier.id === destino)?.quartier) > rango(data.quartier);
  return (
    <Mundo key={`${perfil.id}-${data.quartier.id}`} data={data} lista={lista} perfil={perfil} onIr={ir} adelante={adelante}
      onCambiar={() => elegir(null)} onSalir={() => { store.set('perfil', null); setPerfil(null); setSec(null); }} />
  );
}

/** Au premier lancement : choisir sa classe. On commence au premier lieu de l'année ; les suivants s'ouvrent en jouant. */
function Cursos({ lista, perfil, onPick }: { lista: Loaded[]; perfil: Perfil; onPick: (id: string) => void }) {
  const niveles = NIVELES.filter(n => lista.some(d => d.quartier.nivel === n));
  return (
    <main id="app" class="perfiles">
      <h1>El Mapa de las Voces</h1>
      <h2>¿En qué curso estás, {perfil.nombre}?</h2>
      <div class="secuencias">
        {niveles.map((n, k) => {
          const lugares = lista.filter(d => d.quartier.nivel === n);
          return (
            <button key={n} class="btn secuencia" ref={k === 0 ? autoF : undefined} onClick={() => onPick(lugares[0].quartier.id)}>
              <small>{n}</small> {lugares[0].quartier.nombre}
              <span>{lugares.map(d => d.quartier.secuencia).join(' → ')}</span>
            </button>
          );
        })}
      </div>
      <p class="muted">Choisis ta classe. Tu commences au premier lieu de l'année ; un chemin mène au suivant quand tu as tout terminé.</p>
    </main>
  );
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
      <p class="muted">
        <a href="#prof">Espace professeur</a>
      </p>
    </main>
  );
}

/** Un moment de conversation : une réplique, un mot de Totopo, ou une question. */
type Beat =
  /** voz : quand ce n'est pas l'habitant à qui on parle ; null : personne ne le dit à voix haute. */
  | ({ t: 'line'; voz?: Voz | null } & Linea)
  | { t: 'totopo'; text: string }
  | { t: 'combate'; text: string }
  | { t: Taller['tipo']; mision: string }
  | { t: 'quiz'; notions: string[]; review?: boolean; id?: string };

/** Ce que la conversation fait avancer : rendre une voix, résoudre une étape « responder », gagner une épreuve. */
type Goal = ({ k: 'voz' } & Pv) | { k: 'responder'; mision: string } | ({ k: 'prueba'; mision: string } & Pv) | null;
/** Un combat : il faut `need` bonnes réponses (les PV du Silencio) avant `vidas` erreurs (les tiens). */
type Pv = { aciertos: number; need: number; fallos: number; vidas: number };
/** Une voix se gagne en combat : 3 PV de chaque côté, donc 5 questions au plus. */
const VOZ: Pv = { aciertos: 0, need: 3, fallos: 0, vidas: 3 };
const lucha = (need: number, vidas: number): Beat[] => [
  { t: 'combate', text: `Combat ! Chaque bonne réponse fait perdre 1 PV au Silencio (il en a ${need}). Chaque erreur t'en fait perdre 1 (tu en as ${vidas}).` },
  ...Array.from({ length: need + vidas - 1 }, () => ({ t: 'quiz' as const, notions: [] as string[] })),
];

interface Talk {
  title: string;
  /** Habitant concerné (null : Totopo, un objet, un lieu). */
  npc: string | null;
  beats: Beat[];
  i: number;
  /** Réponse choisie dans une réplique à choix. */
  picked: number | null;
  goal: Goal;
  quiz: { asked: Asked; fb: { verdict: Verdict; given: string } | null; hidden: string[]; help: string | null } | null;
}

function Mundo({ data, lista, perfil, onSalir, onCambiar, onIr, adelante }: {
  data: Loaded; lista: Loaded[]; perfil: Perfil; onSalir: () => void; onCambiar: () => void; onIr: (destino: string) => void; adelante: (destino: string) => boolean;
}) {
  const { quartier } = data;
  const key = `save:${perfil.id}:${quartier.id}`;
  const [prog, nuevo] = useMemo(() => {
    const p = new Progress(quartier, readSave(store.get(key, null)));
    const nuevo = !p.s.pos && !Object.keys(p.s.misiones).length;
    // on arrive d'un autre quartier : à l'entrée qui vient de là-bas
    const l = store.get<{ q: string; mapa: string; x: number; y: number } | null>('llegada', null);
    if (l?.q === quartier.id && data.maps[l.mapa]) {
      p.s.mapa = l.mapa;
      p.s.pos = { x: l.x, y: l.y };
      store.set(key, p.s);
    }
    store.set('llegada', null);
    return [p, nuevo] as const;
  }, []);
  const bank = useMemo(() => new Bank(quartier, data.questions, new Rng(`${Date.now()}`), prog.s), []);
  const objetos = useMemo(() => objetoIds(data), []);
  const [mapa, setMapa] = useState(prog.s.mapa!);
  const grid = useMemo(() => new Grid(data.maps[mapa]), [mapa]);
  const [, rerender] = useState(0);
  const save = () => {
    prog.s.done = [...bank.done];
    prog.s.missed = [...bank.missed];
    prog.s.escritas = [...bank.escritas];
    store.set(key, prog.s);
    rerender(x => x + 1);
  };
  const [intro, setIntro] = useState(nuevo);
  const [talk, setTalk] = useState<Talk | null>(null);
  const [fr, setFr] = useState(false);
  const [panel, setPanel] = useState<'misiones' | 'album' | 'opciones' | 'viaje' | null>(null);
  const [flair, setFlair] = useState<string | null>(null);
  const [opts, setOpts] = useState(() => ({ dys: false, reduit: false, musica: true, efectos: true, ...store.get('opciones', {}) }));
  const [pos, setPos] = useState('');
  const [zona, setZona] = useState<string | null>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const world = useRef<WorldApi | null>(null);
  const nextRef = useRef<HTMLButtonElement | null>(null);
  const busy = useRef(true);
  busy.current = intro || !!talk || !!panel;
  const onTalk = useRef<(w: { kind: 'npc' | 'objeto' | 'estacion'; id: string }) => void>(() => {});
  const onStep = useRef<(x: number, y: number) => void>(() => {});
  const ultimo = useRef(prog.s.pos ? `${prog.s.pos.x},${prog.s.pos.y}` : '');

  // une carte = un monde Phaser ; changer de ville relance le monde sur la nouvelle carte
  useEffect(() => {
    // Phaser (le gros du jeu) n'arrive qu'ici : l'accueil et le choix du profil s'affichent sans l'attendre
    let w: WorldApi | null = null, fini = false;
    setPos(''); // la position de l'ancienne carte ne vaut plus rien tant que le nouveau monde n'est pas prêt
    void import('../world/World').then(({ startWorld }) => {
      if (fini) return;
      w = startWorld({
        parent: worldRef.current!,
        quartier,
        map: data.maps[mapa],
        id: mapa,
        start: prog.s.pos,
        gone: prog.s.cogidos,
        paused: () => busy.current,
        onTalk: what => onTalk.current(what),
        onBump: () => efecto('choque'),
        onMove: (x, y, d) => {
          setPos(`${x},${y},${d}`);
          prog.s.pos = { x, y };
          store.set(key, prog.s);
          onStep.current(x, y);
        },
      });
      world.current = w;
    });
    musica(mapa);
    return () => {
      fini = true;
      w?.destroy();
      world.current = null;
    };
  }, [mapa]);
  useEffect(() => {
    document.documentElement.classList.toggle('dys', opts.dys);
    document.documentElement.classList.toggle('reduit', opts.reduit);
    setSonido(opts);
    store.set('opciones', opts);
  }, [opts]);
  useEffect(() => () => musica(null), []);
  // la musique de combat pendant tout le combat, celle de la ville ensuite
  const enCombate = !!talk?.goal && (talk.goal.k === 'voz' || talk.goal.k === 'prueba') && talk.beats.slice(talk.i).some(b => b.t === 'quiz');
  useEffect(() => { if (!intro) musica(enCombate ? 'combate' : mapa); }, [enCombate]);
  // après chaque changement : « ! » sur les habitants qui attendent, couleurs selon les voix rendues
  useEffect(() => {
    const w = world.current;
    if (!w) return;
    const attend = Object.keys(quartier.npcs).filter(id => {
      if (prog.s.cogidos.includes(id) || prog.oculto(id)) return false;
      if (prog.pendiente(id)) return true;
      if (quartier.npcs[id].pregunta && !prog.s.voces.includes(id)) return true;
      return prog.misiones().some(x => x.paso?.tipo === 'volver' && x.paso.npc === id);
    });
    w.marks(attend);
    w.color(prog.s.voces.length / Math.max(1, Object.values(quartier.npcs).filter(n => n.pregunta).length));
  });

  /** Entrer dans un moment de la conversation : une question se tire à ce moment-là. */
  const enter = (t: Talk): Talk => {
    const b = t.beats[t.i];
    if (b?.t === 'combate') efecto('combate');
    if (b?.t !== 'quiz') return { ...t, quiz: null };
    const remate = !!t.goal && 'need' in t.goal && t.goal.aciertos === t.goal.need - 1;
    const asked = (b.id ? bank.pickId(b.id) : null)
      ?? (b.review ? bank.pickMissed(b.notions) : null)
      // le coup de grâce se donne à l'écrit, avec une question déjà réussie en QCM
      ?? (b.review || remate ? bank.pickEscrita(b.notions) : null)
      ?? bank.pick(b.notions);
    return { ...t, quiz: { asked, fb: null, hidden: [], help: null } };
  };
  /** Ce qui doit être dit avant la prochaine conversation (« ¡Sí, soy yo! » quand on trouve la bonne personne). */
  const pre = useRef<Beat[]>([]);
  const open = (t: Pick<Talk, 'title' | 'npc' | 'beats'> & { goal?: Goal }) => {
    efecto('hablar');
    setFr(false);
    setFlair(null);
    const beats = [...pre.current, ...t.beats];
    pre.current = [];
    setTalk(enter({ goal: null, ...t, beats, i: 0, picked: null, quiz: null }));
  };
  const nombre = (npc: string) => quartier.npcs[npc].nombre;
  /** Ce qu'une étape franchie fait dire : la suite de l'itinéraire, la récompense, les villes qui s'ouvrent. */
  const said = (av: Avance, npc: string | null): Beat[] => {
    const out: Beat[] = [];
    if (av.pista && (!av.quien || av.quien === npc)) out.push({ t: 'line', voz: npc ? undefined : vozDeMision(quartier, av.mision), ...av.pista });
    else if (av.quien && av.quien !== npc) out.push({ t: 'totopo', text: `Va parler à ${nombre(av.quien)}.` });
    if (av.fin) out.push({ t: 'totopo', text: `Mission accomplie : ${av.mision.titulo} !${av.huesos ? ` +${av.huesos} 🦴` : ''}` });
    // tout est fini ici : le chemin vers la séquence suivante s'ouvre
    const nuevos = av.fin && !av.mision.extra && prog.completo() ? [...grid.salidas.entries()].filter(([id]) => adelante(id)) : [];
    for (const [, c] of nuevos) out.push({ t: 'totopo', text: `Ouaf ! Tout est fini ici. Un nouveau chemin s'ouvre : « ${grid.zonaAt(c.x, c.y) ?? 'au bord de la carte'} ». Suis la flèche jaune au bord de la carte !` });
    if (av.abre.length) out.push({ t: 'totopo', text: `Nouveau : le train t'emmène à ${av.abre.map(a => quartier.mapas.find(m => m.id === a)!.nombre).join(' et à ')}. Va à la gare !` });
    return out;
  };

  onStep.current = (x, y) => {
    setZona(grid.zonaAt(x, y));
    // se tourner sur place ne compte pas : seul un pas sur le chemin fait changer de quartier
    const aqui = `${x},${y}`, paso = aqui !== ultimo.current;
    ultimo.current = aqui;
    const salida = paso && grid.salidaAt(x, y);
    if (salida) {
      // en avant (la séquence suivante), seulement une fois toutes les missions d'ici terminées ; en arrière, ou vers un lieu déjà visité, toujours
      const visitado = !!store.get<{ pos?: unknown } | null>(`save:${perfil.id}:${salida}`, null)?.pos;
      if (!adelante(salida) || visitado || prog.completo()) return onIr(salida);
      return open({ title: 'Totopo', npc: null, beats: [{ t: 'totopo', text: "Grrr… Le Silencio bloque encore la route. Termine d'abord toutes les missions d'ici (📜 Misiones), et le chemin s'ouvrira." }] });
    }
    const lugar = grid.lugarAt(x, y);
    const r = lugar && prog.llegar(lugar);
    if (!r) return;
    save();
    open({ title: r.avance.mision.titulo, npc: null, beats: [{ t: 'line', voz: vozDeMision(quartier, r.avance.mision), ...r.llegada }, ...said(r.avance, null)] });
  };

  onTalk.current = what => {
    if (what.kind === 'estacion') {
      if (prog.s.abiertos.length > 1) return setPanel('viaje');
      return open({ title: 'Totopo', npc: null, beats: [{ t: 'totopo', text: 'La gare est fermée. Il te faut un billet : parle à Carmen, la taquillera.' }] });
    }
    if (what.kind === 'objeto') {
      const thing = grid.objetos.get(what.id)!;
      const name = thing.tesela === 'cesta' ? 'un panier de fleurs' : thing.tesela === 'plano' ? 'un plan de la ville' : thing.tesela.startsWith('retrato') ? 'un portrait de famille' : 'un objet';
      const r = prog.objeto(what.id);
      if (r.ok) {
        world.current?.remove(what.id);
        efecto('hallazgo');
        save();
        const owner = r.mision!.pasos.find(p => p.tipo === 'volver');
        return open({ title: 'Totopo', npc: null, beats: [{ t: 'totopo', text: `Ouaf ! C'est bien ça : tu as trouvé ${name}.${owner?.tipo === 'volver' ? ` Rapporte-le à ${nombre(owner.npc)}.` : ''}` }] });
      }
      const pista = r.mision && prog.paso(r.mision);
      return open({
        title: 'Totopo',
        npc: null,
        beats: [{ t: 'totopo', text: pista?.tipo === 'buscar' ? `C'est ${name}… mais pas celui qu'on cherche. Relis bien l'indice : « ${pista.pista.es} »` : `C'est ${name}. Personne ne le cherche pour l'instant.` }],
      });
    }
    const id = what.id, npc = quartier.npcs[id];
    const buscando = prog.buscando();
    const noEs: Beat[] = buscando && buscando.npc !== id ? [{ t: 'totopo', text: `Ce n'est pas la personne décrite. Relis l'indice : « ${buscando.pista.es} »` }] : [];
    // la personne décrite : on l'a reconnue, elle se présente, puis le combat pour sa voix commence
    const found = prog.encontrar(id);
    if (found) {
      efecto('hallazgo');
      save();
      pre.current = [{ t: 'line', ...found.texto }];
    } else if (prog.oculto(id)) {
      return open({
        title: npc.desconocido ?? '¿…?',
        npc: id,
        beats: [{ t: 'line', voz: null, es: 'Mmm… mmm…', fr: '(Le Silencio lui a pris sa voix : on ne sait pas qui c’est.)' }, ...(noEs.length ? noEs : [{ t: 'totopo' as const, text: 'Le Silencio lui a pris sa voix. On ne sait pas encore qui c’est.' }])],
      });
    }
    const back = prog.volver(id);
    if (back) {
      save();
      return open({ title: npc.nombre, npc: id, beats: [{ t: 'line', ...back.texto }, ...said(back.avance, id)] });
    }
    const pend = prog.pendiente(id);
    if (pend?.paso.tipo === 'responder') {
      return open({ title: npc.nombre, npc: id, goal: { k: 'responder', mision: pend.m.id }, beats: [{ t: 'line', ...pend.paso.texto }, { t: 'quiz', notions: [], id: pend.paso.pregunta }] });
    }
    if (pend && esTaller(pend.paso)) return open({ title: npc.nombre, npc: id, beats: [{ t: 'line', ...pend.paso.texto }, { t: pend.paso.tipo, mision: pend.m.id }] });
    if (pend?.paso.tipo === 'prueba') {
      const p = pend.paso;
      return open({
        title: npc.nombre,
        npc: id,
        goal: { k: 'prueba', mision: pend.m.id, aciertos: 0, need: p.aciertos, fallos: 0, vidas: p.preguntas - p.aciertos + 1 },
        beats: [{ t: 'line', ...p.texto }, ...lucha(p.aciertos, p.preguntas - p.aciertos + 1).map(b => (b.t === 'quiz' ? { ...b, notions: p.notions } : b))],
      });
    }
    if (npc.pregunta && !prog.s.voces.includes(id)) {
      return open({ title: npc.nombre, npc: id, goal: { k: 'voz', ...VOZ }, beats: [...npc.dialogo.map(l => ({ t: 'line' as const, ...l })), ...lucha(VOZ.need, VOZ.vidas).map(b => (b.t === 'quiz' ? { ...b, notions: npc.pregunta!.notions } : b))] });
    }
    // voix déjà rendue (ou pas de voix à rendre) : révision des almas pendientes, sinon rappel de ce qu'il attend
    if (npc.pregunta && bank.missedFor(npc.pregunta.notions).length) {
      return open({ title: npc.nombre, npc: id, beats: [{ t: 'line', ...REPASO }, { t: 'quiz', notions: npc.pregunta.notions, review: true }] });
    }
    // les habitants qui ont retrouvé leur voix rappellent l'indice en cours (la famille aide à chercher)
    const waiting = prog.misiones().find(x => (x.paso?.tipo === 'buscar' || x.paso?.tipo === 'ir' || x.paso?.tipo === 'encontrar') && (x.paso.tipo === 'encontrar' ? !!npc.pregunta : x.m.pasos.some(p => 'npc' in p && p.npc === id)));
    if (waiting?.paso?.tipo === 'buscar' || waiting?.paso?.tipo === 'ir' || waiting?.paso?.tipo === 'encontrar') return open({ title: npc.nombre, npc: id, beats: [{ t: 'line', ...waiting.paso.pista }] });
    if (npc.pregunta && bank.quedaEscribir(npc.pregunta.notions)) {
      return open({ title: npc.nombre, npc: id, beats: [{ t: 'line', ...REPASO_ESCRITO }, { t: 'quiz', notions: npc.pregunta.notions, review: true }] });
    }
    if (!npc.pregunta) return open({ title: npc.nombre, npc: id, beats: [...npc.dialogo.map(l => ({ t: 'line' as const, ...l })), ...noEs] });
    open({ title: npc.nombre, npc: id, beats: [{ t: 'line', ...(npc.gracias ?? npc.dialogo[npc.dialogo.length - 1]) }] });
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
    const pelea = talk.goal && 'need' in talk.goal ? talk.goal : null;
    if (!pelea) efecto(verdict === 'ko' ? 'mal' : 'bien');
    else if (verdict === 'ko') efecto('ataque');
    else {
      efecto(talk.quiz.asked.mode === 'write' ? 'golpazo' : 'golpe');
      if (pelea.aciertos + 1 >= pelea.need) efecto('cae');
    }
    setTalk({ ...talk, quiz: { ...talk.quiz, fb: { verdict, given: v } } });
    save();
  };
  /** Après la correction : la suite dépend de la réponse et de ce que vise la conversation. */
  const afterQuiz = () => {
    if (!talk?.quiz?.fb) return;
    const ok = talk.quiz.fb.verdict !== 'ko';
    const npc = talk.npc ? quartier.npcs[talk.npc] : null;
    let goal = talk.goal;
    let rest = talk.beats.slice(talk.i + 1);
    const more: Beat[] = [];
    if (ok && talk.quiz.asked.again) more.push({ t: 'totopo', text: '👻 Alma liberada : tu avais raté cette question, tu l’as réussie !' });
    if ((goal?.k === 'voz' || goal?.k === 'prueba') && talk.npc && npc) {
      goal = { ...goal, aciertos: goal.aciertos + (ok ? 1 : 0), fallos: goal.fallos + (ok ? 0 : 1) };
      if (goal.aciertos >= goal.need) {
        // le Silencio n'a plus de PV : les questions restantes ne sont plus posées
        rest = [];
        if (goal.k === 'voz') {
          const avances = prog.voz(talk.npc);
          world.current?.celebrate(talk.npc);
          efecto('voz');
          if (npc.gracias) more.push({ t: 'line', ...npc.gracias });
          for (const a of avances) more.push(...said(a, talk.npc));
          more.push({ t: 'totopo', text: `Le Silencio est vaincu : ${npc.nombre.split(',')[0]} a retrouvé sa voix ! +1 🦴` });
        } else {
          const p = prog.pendiente(talk.npc)?.paso;
          const m = quartier.misiones.find(x => x.id === (goal as { mision: string }).mision)!;
          const victoria = p?.tipo === 'prueba' ? p.victoria : null;
          const av = prog.resuelto(m);
          world.current?.remove(talk.npc);
          efecto('victoria');
          if (victoria) more.push({ t: 'line', ...victoria });
          more.push({ t: 'totopo', text: 'Le Silencio s’est dissipé !' }, ...said(av, null));
        }
      } else if (goal.fallos >= goal.vidas) {
        rest = [];
        more.push(
          { t: 'line', ...(goal.k === 'voz' ? VUELVE : VUELVE_SILENCIO) },
          { t: 'totopo', text: 'Plus de PV : on bat en retraite. Révise un peu et reviens, les questions ratées reviendront.' },
        );
      }
    } else if (goal?.k === 'responder' && talk.npc) {
      const p = prog.pendiente(talk.npc)?.paso;
      const mision = goal.mision;
      if (ok && p?.tipo === 'responder') {
        const m = quartier.misiones.find(x => x.id === mision)!;
        more.push({ t: 'line', ...p.gracias }, ...said(prog.resuelto(m), talk.npc));
      } else more.push({ t: 'line', ...NO_ENTIENDO });
    } else if (!ok) more.push({ t: 'totopo', text: 'Pas grave : cette question reviendra plus tard.' });
    save();
    const beats = [...talk.beats.slice(0, talk.i + 1), ...more, ...rest];
    if (talk.i + 1 >= beats.length) return close();
    setTalk(enter({ ...talk, goal, beats, i: talk.i + 1, picked: null }));
  };
  /** Totopo aide pendant une question, contre un os : deux mauvaises réponses en moins, ou un indice. */
  const totopoHelp = () => {
    if (!talk?.quiz || talk.quiz.fb || talk.quiz.help !== null || !prog.gastarHueso()) return;
    const q = bank.question(talk.quiz.asked)!;
    let hidden: string[] = [];
    let help: string;
    if (talk.quiz.asked.mode === 'qcm' && isChoice(q)) {
      hidden = talk.quiz.asked.options.filter(o => o !== q.answer).slice(0, 2);
      help = 'Totopo a flairé deux mauvaises réponses : elles ont disparu.';
    } else help = talk.quiz.asked.mode === 'write' && isChoice(q) ? autoHint(q.answer) : q.translation ? `En français : ${q.translation}` : isChoice(q) ? autoHint(q.answer) : q.explanation;
    setTalk({ ...talk, quiz: { ...talk.quiz, hidden, help } });
    save();
  };
  /** Totopo flaire l'objet ou le lieu recherché et montre la direction. */
  const sniff = () => {
    const b = prog.buscado();
    const c = b && (b.tipo === 'objeto' ? grid.objetos.get(b.id) : b.tipo === 'npc' ? grid.npcs.get(b.id) : grid.lugares.get(b.id));
    if (!c) return setFlair('Totopo renifle… Ce n’est pas dans cette ville !');
    if (!prog.gastarHueso()) return;
    const [x, y] = pos.split(',').map(Number);
    const h = c.x > x ? 'la droite' : c.x < x ? 'la gauche' : '';
    const v = c.y > y ? 'le bas' : c.y < y ? 'le haut' : '';
    setFlair(`Totopo tire vers ${[h, v].filter(Boolean).join(' et vers ') || 'toi : c’est juste ici'} (sur l'écran) !`);
    save();
  };
  const viajar = (id: string) => {
    if (!prog.viajar(id)) return;
    efecto('viaje');
    save();
    setPanel(null);
    setZona(null);
    setMapa(id);
  };

  const beat = talk?.beats[talk.i];
  const mTaller = beat && 'mision' in beat && (beat.t === 'foto' || beat.t === 'ordenes' || beat.t === 'ruta') ? quartier.misiones.find(m => m.id === beat.mision)! : null;
  const taller = mTaller && prog.paso(mTaller);
  const tallerHecho = () => {
    if (!talk || !mTaller || !esTaller(taller)) return;
    const av = prog.resuelto(mTaller);
    efecto('victoria');
    save();
    setTalk(enter({ ...talk, beats: [...talk.beats, { t: 'line', ...taller.hecha }, ...said(av, talk.npc)], i: talk.i + 1 }));
  };
  // qui parle : l'habitant, sauf si la réplique dit autre chose
  const voz = beat?.t === 'line' ? (beat.voz === undefined && talk!.npc ? quartier.npcs[talk!.npc].voz : beat.voz) : null;
  const q = talk?.quiz ? bank.question(talk.quiz.asked) : null;
  const total = Object.values(quartier.npcs).filter(n => n.pregunta).length;
  const almas = bank.missed.length;
  const misiones = prog.misiones();
  const choosing = beat?.t === 'line' && !!beat.opciones && talk!.picked === null;
  const ciudad = quartier.mapas.find(m => m.id === mapa)!.nombre;
  const frBtn = (
    <button class="btn sec" onClick={() => { setFr(!fr); nextRef.current?.focus(); }} aria-pressed={fr} title="Totopo flaire les mots : traduction en français">
      🐾 {fr ? 'Cacher la traduction' : 'Traduire'}
    </button>
  );
  const g = talk?.goal?.k === 'voz' || talk?.goal?.k === 'prueba' ? talk.goal : null;
  const golpe = talk?.quiz?.fb ? (talk.quiz.fb.verdict === 'ko' ? 'yo' : 'ene') : null;
  const combate: Lucha | null =
    talk?.npc && g && (beat?.t === 'combate' || beat?.t === 'quiz')
      ? {
          npc: talk.npc,
          nombre: talk.title,
          sprite: quartier.npcs[talk.npc].sprite,
          mapa,
          ene: g.need - g.aciertos - (golpe === 'ene' ? 1 : 0),
          eneMax: g.need,
          pv: g.vidas - g.fallos - (golpe === 'yo' ? 1 : 0),
          pvMax: g.vidas,
          golpe,
          palabra: q ? palabra(q) : '♪',
          fuerte: talk.quiz?.asked.mode === 'write',
          intro: beat.t === 'combate',
        }
      : null;

  return (
    <main id="app" class="mundo">
      <header class="barra">
        <span class="lugar">
          {ciudad} <small>· {quartier.nivel}</small>
        </span>
        <span class="chip voces" aria-label={`Voix retrouvées : ${prog.s.voces.length} sur ${total}`} title="Voix retrouvées">🗣️ {prog.s.voces.length}/{total}</span>
        <span class="chip huesos" aria-label={`${prog.s.huesos} os pour Totopo`} title="Os : Totopo t'aide contre un os">🦴 {prog.s.huesos}</span>
        {almas > 0 && <span class="chip almas" aria-label={`${almas} almas pendientes`} title="Almas pendientes : des questions ratées qui reviendront">👻 {almas}</span>}
        <button class="btn sec diario" onClick={() => setPanel('misiones')}>📜 Misiones</button>
        <button class="btn sec diario" disabled={!!talk} title={talk ? 'Pas pendant une conversation' : undefined} onClick={() => setPanel('album')}>📖 Álbum</button>
        <button class="btn-opciones" onClick={() => setPanel('opciones')} aria-label="Options et code de sauvegarde">⚙️</button>
      </header>

      <div class="lienzo" ref={worldRef} data-pos={pos} data-mapa={mapa} aria-label="Le monde : déplace-toi avec les flèches, parle avec Espace" role="application" />
      <p class="zona" aria-live="polite">{zona ? `📍 ${zona}` : ' '}</p>

      <Pad world={world} disabled={busy.current} />

      {intro && (
        <div class="panel" role="dialog" aria-modal="true" aria-labelledby="intro-t">
          <h2 id="intro-t">Totopo</h2>
          <p>{quartier.intro}</p>
          <p class="muted">Flèches (ou Z Q S D) pour marcher · Espace ou Entrée pour parler à quelqu'un, ou examiner un objet, en face de toi.</p>
          <button class="btn" ref={autoF} onClick={() => { setIntro(false); musica(mapa); }}>¡Vamos!</button>
        </div>
      )}

      {talk && beat && (
        <div class={`panel dialogo-mundo${combate ? ' combate' : ''}`} role="dialog" aria-modal="true" aria-labelledby="npc-t">
          <h2 id="npc-t">{beat.t === 'totopo' ? 'Totopo' : combate ? `⚔️ ${talk.title}` : talk.title}</h2>
          {combate && <Escena {...combate} />}
          {(beat.t === 'totopo' || beat.t === 'combate') && <p class="totopo" role="status">🐾 {beat.text}</p>}
          {beat.t === 'line' && (
            <>
              <p class="replica" lang="es" aria-live="polite">{beat.es}</p>
              {voz && talk.picked === null && <Oir fichero={archivoDicho(voz, beat.es)} />}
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
                  {voz && <Oir fichero={archivoDicho(voz, beat.opciones[talk.picked].respuesta.es)} />}
                  {fr && <p class="traduccion">{beat.opciones[talk.picked].respuesta.fr}</p>}
                </>
              )}
            </>
          )}
          {talk.quiz && q && (
            <>
              {talk.quiz.asked.again && <p class="alma-chip">👻 Alma pendiente : tu avais raté cette question</p>}
              {talk.quiz.asked.escrita && <p class="alma-chip escrita-chip">✍️ Tu la connais : écris-la !</p>}
              <QuizView
                q={q}
                asked={talk.quiz.asked}
                fb={talk.quiz.fb}
                onAnswer={answer}
                scenes={NO_SCENES}
                hidden={talk.quiz.hidden}
                help={talk.quiz.help ? <p class="pista">🐾 {talk.quiz.help}</p> : !talk.quiz.fb && (
                  <button class="btn sec ayuda" disabled={prog.s.huesos <= 0} onClick={totopoHelp}>🐾 Aide de Totopo (−1 🦴)</button>
                )}
              >
                {talk.quiz.fb && <button class="btn" ref={autoF} onClick={afterQuiz}>Continuer</button>}
              </QuizView>
            </>
          )}
          {taller?.tipo === 'foto' && <Foto quartier={quartier} paso={taller} fr={fr} frBtn={frBtn} onDone={tallerHecho} onClose={close} />}
          {taller?.tipo === 'ordenes' && <Clase quartier={quartier} paso={taller} fr={fr} frBtn={frBtn} onDone={tallerHecho} onClose={close} />}
          {taller?.tipo === 'ruta' && <Guiar quartier={quartier} map={data.maps[taller.mapa]} paso={taller} fr={fr} frBtn={frBtn} onDone={tallerHecho} onClose={close} />}
          {!talk.quiz && !taller && (
            <div class="fila">
              {beat.t === 'line' && frBtn}
              {!choosing && (
                <button class="btn" key={`${talk.i}-${talk.picked}`} ref={el => { nextRef.current = el; autoF(el); }} onClick={next}>
                  {talk.i + 1 >= talk.beats.length ? 'Au revoir' : beat.t === 'combate' ? '¡A luchar! ▶' : 'Siguiente ▶'}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {panel === 'misiones' && (
        <div class="panel" role="dialog" aria-modal="true" aria-labelledby="mis-t" onKeyDown={e => e.key === 'Escape' && setPanel(null)}>
          <h2 id="mis-t">Misiones</h2>
          <ul class="misiones">
            {misiones.map(({ m, paso }) => (
              <li key={m.id} class={paso ? '' : 'hecha'}>
                <b>{m.titulo}</b>
                {m.extra && paso && <span> ⭐ en plus</span>}
                {!paso && <span> ✔ terminée</span>}
                {(paso?.tipo === 'buscar' || paso?.tipo === 'ir' || paso?.tipo === 'encontrar') && (
                  <>
                    <p lang="es">{paso.pista.es}</p>
                    {fr && <p class="traduccion">{paso.pista.fr}</p>}
                  </>
                )}
                {paso?.tipo === 'volver' && <p>Rapporte-le à {nombre(paso.npc)}.</p>}
                {paso?.tipo === 'hablar' && <p>Rends sa voix à {nombre(paso.npc)} ({quartier.mapas.find(x => x.id === (quartier.npcs[paso.npc].mapa ?? quartier.mapas[0].id))!.nombre}).</p>}
                {(paso?.tipo === 'responder' || paso?.tipo === 'prueba' || esTaller(paso)) && <p>Parle à {nombre(paso.npc)}.</p>}
              </li>
            ))}
          </ul>
          {flair && <p class="pista" role="status">🐾 {flair}</p>}
          <div class="fila">
            {prog.buscado() && <button class="btn sec" disabled={prog.s.huesos <= 0} onClick={sniff}>🐾 Totopo flaire la piste (−1 🦴)</button>}
            {misiones.some(x => x.paso?.tipo === 'buscar' || x.paso?.tipo === 'ir' || x.paso?.tipo === 'encontrar') && frBtn}
            <button class="btn" ref={el => { nextRef.current = el; autoF(el); }} onClick={() => setPanel(null)}>Fermer</button>
          </div>
        </div>
      )}

      {panel === 'album' && (
        <Album lista={lista} inicio={quartier.id} falladas={id => readSave(store.get(`save:${perfil.id}:${id}`, null)).missed} onClose={() => setPanel(null)}>
          <button class="btn" ref={autoF} onClick={() => setPanel(null)}>Fermer</button>
        </Album>
      )}

      {panel === 'viaje' && (
        <div class="panel" role="dialog" aria-modal="true" aria-labelledby="via-t" onKeyDown={e => e.key === 'Escape' && setPanel(null)}>
          <h2 id="via-t">🚆 Estación de {ciudad}</h2>
          <p lang="es" class="replica">¿Adónde quieres ir?</p>
          <div class="fila">
            {prog.s.abiertos.filter(id => id !== mapa).map((id, k) => (
              <button key={id} class="btn" ref={k === 0 ? autoF : undefined} onClick={() => viajar(id)}>
                {quartier.mapas.find(m => m.id === id)!.nombre}
              </button>
            ))}
            <button class="btn sec" onClick={() => setPanel(null)}>Rester ici</button>
          </div>
        </div>
      )}

      {panel === 'opciones' && (
        <Opciones
          opts={opts}
          setOpts={setOpts}
          perfil={perfil}
          code={encodeCodigo(quartier, objetos, prog.s, data.questions)}
          onRestore={code => {
            const r = decodeCodigo(quartier, objetos, code);
            if (!r.ok) return r.error;
            store.set(key, saveFromBilan(quartier, r.bilan));
            location.reload();
            return null;
          }}
          onSalir={onSalir}
          onCambiar={onCambiar}
          onClose={() => setPanel(null)}
        />
      )}
    </main>
  );
}

type Opts = { dys: boolean; reduit: boolean; musica: boolean; efectos: boolean };
function Opciones({ opts, setOpts, perfil, code, onRestore, onSalir, onCambiar, onClose }: {
  opts: Opts; setOpts: (o: Opts) => void; perfil: Perfil; code: string;
  onRestore: (code: string) => string | null; onSalir: () => void; onCambiar: () => void; onClose: () => void;
}) {
  const [input, setInput] = useState('');
  const [err, setErr] = useState<string | null>(null);
  return (
    <div class="panel" role="dialog" aria-modal="true" aria-labelledby="opt-t" onKeyDown={e => e.key === 'Escape' && onClose()}>
      <h2 id="opt-t">Options</h2>
      <label class="check">
        <input type="checkbox" checked={opts.dys} onChange={e => setOpts({ ...opts, dys: (e.target as HTMLInputElement).checked })} /> Police adaptée à la dyslexie
      </label>
      <label class="check">
        <input type="checkbox" checked={opts.reduit} onChange={e => setOpts({ ...opts, reduit: (e.target as HTMLInputElement).checked })} /> Réduire les animations
      </label>
      <label class="check">
        <input type="checkbox" checked={opts.musica} onChange={e => setOpts({ ...opts, musica: (e.target as HTMLInputElement).checked })} /> Musique
      </label>
      <label class="check">
        <input type="checkbox" checked={opts.efectos} onChange={e => setOpts({ ...opts, efectos: (e.target as HTMLInputElement).checked })} /> Bruitages
      </label>
      <h3>Mon code de sauvegarde</h3>
      <p class="codigo" aria-label={`Code : ${code.split('').join(' ')}`}>{code}</p>
      <p class="muted">Recopie-le (ou prends-le en photo) : il permet de continuer sur un autre appareil, et ton professeur y lit ta progression.</p>
      <form
        class="fila"
        onSubmit={e => {
          e.preventDefault();
          if (input.trim() && confirm('Remplacer ta progression sur cet appareil par celle de ce code ?')) setErr(onRestore(input));
        }}
      >
        <label for="codigo-in">Reprendre avec un code</label>
        <input id="codigo-in" class="campo" value={input} placeholder="XXXXX-XXXXX-…" autocomplete="off" onInput={e => setInput((e.target as HTMLInputElement).value)} />
        <button class="btn sec" type="submit" disabled={!input.trim()}>Reprendre</button>
        {err && <span class="error" role="alert">{err}</span>}
      </form>
      <p class="muted">Profil : <b>{perfil.nombre}</b>. Ta progression est enregistrée sur cet appareil à chaque pas.</p>
      <div class="fila">
        <button class="btn sec" onClick={onSalir}>Changer de profil</button>
        <button class="btn sec" onClick={onCambiar}>Changer de classe</button>
        <button class="btn" ref={autoF} onClick={onClose}>Fermer</button>
      </div>
    </div>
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
