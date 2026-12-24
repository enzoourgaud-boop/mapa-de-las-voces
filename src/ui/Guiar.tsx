/** Indiquer le chemin : l'élève construit les consignes, l'habitant les suit sur la carte (étape de mission « ruta »). */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Quartier, TiledMap } from '../engine/quartier';
import { COMPLEMENTOS, FALLOS, ORDENES, type Orden, recorre, type Ruta, VERBOS } from '../engine/ruta';
import { archivoDicho } from '../engine/voces';
import { type Dir, Grid, STEP } from '../world/grid';
import { Oir } from './Boards';
import { Sprite } from './Combate';
import { efecto } from './sonido';

const HACIA: Record<Dir, string> = { arriba: 'le haut', abajo: 'le bas', izquierda: 'la gauche', derecha: 'la droite' };
const MAX = 12;

export function Guiar({ quartier, map, paso, fr, frBtn, onDone, onClose }: {
  quartier: Quartier; map: TiledMap; paso: Ruta; fr: boolean; frBtn: preact.ComponentChildren; onDone: () => void; onClose: () => void;
}) {
  const grid = useMemo(() => {
    const g = new Grid(map);
    for (const id of [...g.npcs.keys(), ...g.objetos.keys()]) g.gone.add(id); // il est seul sur ce plan
    return g;
  }, [map]);
  const cruce = (id: string) => paso.cruces.find(c => c.id === id)!;
  const salida = (n: number) => ({ x: cruce(paso.rondas[n].desde).x, y: cruce(paso.rondas[n].desde).y, dir: paso.rondas[n].mira as Dir });
  const [ronda, setRonda] = useState(0);
  const [ordenes, setOrdenes] = useState<Orden[]>([]);
  const [verbo, setVerbo] = useState<string | null>(null);
  const [en, setEn] = useState(salida(0));
  /** Consigne en train d'être suivie ; null : il ne marche pas. */
  const [anda, setAnda] = useState<number | null>(null);
  const [aviso, setAviso] = useState<{ frase?: { es: string; fr: string }; ayuda?: string } | null>(null);
  const [fallos, setFallos] = useState(0);
  const [hecha, setHecha] = useState(false);
  const reloj = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(reloj.current), []);

  // sur téléphone la liste défile sur le côté : la consigne suivie, ou la dernière, reste visible
  const lista = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const l = lista.current, li = l?.children[anda ?? l.children.length - 1] as HTMLElement | undefined;
    if (l && li) l.scrollLeft = li.offsetLeft - l.clientWidth / 2;
  }, [anda, ordenes]);

  const r = paso.rondas[ronda];
  const { nombre, sprite, voz } = quartier.npcs[paso.npc];
  const quien = nombre.split(',')[0];
  const quieto = anda !== null || hecha;

  const cambia = (o: Orden[]) => {
    setOrdenes(o);
    setAviso(null);
    setEn(salida(ronda));
  };
  const di = (o: Orden) => {
    if (VERBOS[verbo!].includes(o)) cambia([...ordenes, o]);
    else {
      efecto('mal');
      const bien = VERBOS[verbo!].map(x => `« ${COMPLEMENTOS[x]} »`).join(' ou ');
      setAviso({ ayuda: `« ${verbo} ${COMPLEMENTOS[o]} » : ${quien} ne comprend pas. « ${verbo} » va avec ${bien}.` });
    }
    setVerbo(null);
  };
  const vamos = () => {
    const { pasos, fallo } = recorre(paso, ronda, ordenes);
    const reducido = document.documentElement.classList.contains('reduit');
    // toutes les positions d'avance : une par case, ou une par consigne si les animations sont réduites
    let p = salida(ronda), desde = r.desde;
    const cuadros = [{ ...p, n: 0 }];
    pasos.forEach((s, n) => {
      const ruta = s.en === desde ? [] : grid.routeTo(p, cruce(s.en)) ?? [];
      if (!reducido) for (const d of ruta.slice(0, -1)) cuadros.push({ ...(p = { x: p.x + STEP[d][0], y: p.y + STEP[d][1], dir: d }), n });
      cuadros.push({ ...(p = { x: cruce(s.en).x, y: cruce(s.en).y, dir: s.dir }), n });
      desde = s.en;
    });
    setAviso(null);
    const sigue = (i: number) => {
      if (i < cuadros.length) {
        const { n, ...donde } = cuadros[i];
        setEn(donde);
        setAnda(n);
        // un temps d'arrêt à chaque carrefour, pour relire la consigne
        reloj.current = setTimeout(() => sigue(i + 1), cuadros[i + 1]?.n === n && !reducido ? 110 : 450);
        return;
      }
      setAnda(null);
      if (!fallo) {
        efecto('bien');
        setHecha(true);
        return setAviso({ frase: r.llegada });
      }
      efecto('mal');
      setFallos(fallos + 1);
      setAviso({
        frase: FALLOS[fallo],
        ayuda: `${fallo === 'perdido' ? `${quien} n’est pas arrivé.` : `Il s’est arrêté à la consigne ${pasos.length + 1}.`} ${fallos ? `Mets-toi à sa place : au départ il regarde vers ${HACIA[r.mira]}, sa gauche et sa droite changent quand il tourne.` : 'Corrige et recommence.'}`,
      });
    };
    sigue(0);
  };
  const siguiente = () => {
    if (ronda + 1 >= paso.rondas.length) return onDone();
    setRonda(ronda + 1);
    setOrdenes([]);
    setAviso(null);
    setFallos(0);
    setHecha(false);
    setEn(salida(ronda + 1));
  };
  const lugar = (x: number, y: number) => ({ left: `${((x + 0.5) / grid.w) * 100}%`, top: `${((y + 0.5) / grid.h) * 100}%` });
  const dicho = aviso?.frase ?? r;

  return (
    <div class="guiar">
      <div class="guiar-plano" role="img" aria-label={`Plan. ${quien} regarde vers ${HACIA[en.dir]}. Il veut aller à : ${cruce(r.hasta).nombre}.`} data-en={`${en.x},${en.y},${en.dir}`} style={{ aspectRatio: `${grid.w} / ${grid.h}` }}>
        <img src={`graficos/mapas/${paso.mapa}-suelo.png`} alt="" />
        <img src={`graficos/mapas/${paso.mapa}-techo.png`} alt="" />
        {paso.cruces.map(c => (
          <span key={c.id} class={`guiar-punto${c.id === r.hasta ? ' meta' : ''}`} style={lugar(c.x, c.y)}>
            {c.nombre && <b lang="es" class={`${c.y < grid.h / 2 ? 'encima' : ''}${c.x > grid.w * 0.85 ? ' borde' : ''}`}>{c.id === r.hasta && '🏁 '}{c.nombre}</b>}
          </span>
        ))}
        <span class={`guiar-quien${anda !== null ? ' anda' : ''}`} style={lugar(en.x, en.y)}>
          <Sprite who={sprite} dir={en.dir} cls="" />
          <i class={en.dir}>▲</i>
        </span>
      </div>
      <div class="guiar-lado">
        <div class="guiar-dicho">
          <p class="replica" lang="es">{dicho.es}</p>
          {voz && <Oir key={dicho.es} fichero={archivoDicho(voz, dicho.es)} />}
        </div>
        {fr && <p class="traduccion">{dicho.fr}</p>}
        <p class={aviso?.ayuda ? 'pista' : 'muted'} role="status">
          {hecha ? '✔ ¡Muy bien!' : aviso?.ayuda ? `🐾 ${aviso.ayuda}` : anda !== null ? `${quien} suit tes consignes…` : `Trajet ${ronda + 1} sur ${paso.rondas.length}. ${quien} regarde vers ${HACIA[r.mira]}. « Sigue » le fait avancer jusqu’au prochain point.`}
        </p>
      </div>
      <ol class="guiar-lista" ref={lista} aria-label="Tes consignes">
        {ordenes.map((o, i) => (
          <li key={i} class={anda === i ? 'ahora' : ''}>
            <span><span lang="es">{ORDENES[o].es}</span>{fr && <small>{ORDENES[o].fr}</small>}</span>
            {!quieto && <button aria-label={`Enlever : ${ORDENES[o].es}`} onClick={() => cambia(ordenes.filter((_, k) => k !== i))}>✕</button>}
          </li>
        ))}
        {!quieto && ordenes.length < MAX && <li class="nueva"><span lang="es">{verbo ? `${verbo} …` : '…'}</span></li>}
      </ol>
      <div class="guiar-lado guiar-frases">
        {!hecha && (
          <>
            <div class="guiar-palabras" role="group" aria-label="Le verbe" lang="es">
              {Object.keys(VERBOS).map(v => <button key={v} class={`btn sec${verbo === v ? ' on' : ''}`} aria-pressed={verbo === v} disabled={quieto || ordenes.length >= MAX} onClick={() => setVerbo(v)}>{v}</button>)}
            </div>
            <div class="guiar-palabras" role="group" aria-label="La suite" lang="es">
              {(Object.keys(COMPLEMENTOS) as Orden[]).map(o => <button key={o} class="btn sec" disabled={quieto || !verbo} onClick={() => di(o)}>{COMPLEMENTOS[o]}</button>)}
            </div>
          </>
        )}
        <div class="fila">
          {hecha
            ? <button class="btn" key={ronda} ref={el => el?.focus({ preventScroll: true })} onClick={siguiente}>Siguiente ▶</button>
            : <><button class="btn" disabled={quieto || !ordenes.length} onClick={vamos}>🚶 ¡Vamos!</button><button class="btn sec" onClick={onClose}>Plus tard</button></>}
          {frBtn}
        </div>
      </div>
    </div>
  );
}
