/** L'album : les mots et les phrases de chaque quartier, notion par notion, à écouter et à réviser. */
import { useState } from 'preact/hooks';
import type { Loaded } from '../engine/quartier';
import { archivoDicho, VOZ_ALBUM } from '../engine/voces';
import { Oir } from './Boards';

export function Album({ lista, inicio, falladas, onClose, children }: {
  lista: Loaded[]; inicio: string;
  /** Questions ratées, pas encore rattrapées, dans un quartier. */
  falladas: (quartier: string) => string[];
  onClose: () => void; children: preact.ComponentChildren;
}) {
  const [cual, setCual] = useState(inicio);
  const [abierta, setAbierta] = useState<string | null>(null);
  /** Pour s'interroger : le français est caché, ligne par ligne. */
  const [tapado, setTapado] = useState(false);
  const [vistas, setVistas] = useState<string[]>([]);
  const { quartier, questions } = lista.find(d => d.quartier.id === cual)!;
  const mal = falladas(cual);
  const repasar = new Set(questions.filter(q => mal.includes(q.id)).flatMap(q => q.notions));
  const abre = (id: string | null) => {
    setAbierta(id);
    setVistas([]);
  };
  return (
    <div class="panel album" role="dialog" aria-modal="true" aria-labelledby="alb-t" onKeyDown={e => e.key === 'Escape' && onClose()}>
      <h2 id="alb-t">📖 Álbum</h2>
      <div class="fila" role="group" aria-label="Quartier">
        {lista.map(d => (
          <button key={d.quartier.id} class={`btn sec${d.quartier.id === cual ? ' on' : ''}`} aria-pressed={d.quartier.id === cual} onClick={() => { setCual(d.quartier.id); abre(null); }}>
            {d.quartier.nivel} · {d.quartier.nombre}
          </button>
        ))}
      </div>
      <label class="check">
        <input type="checkbox" checked={tapado} onChange={e => { setTapado((e.target as HTMLInputElement).checked); setVistas([]); }} /> Cacher le français pour m’interroger
      </label>
      {quartier.notions.filter(n => n.album).map(n => (
        <section key={n.id}>
          <h3>
            <button class="album-tema" aria-expanded={abierta === n.id} onClick={() => abre(abierta === n.id ? null : n.id)}>
              <span aria-hidden="true">{abierta === n.id ? '▾' : '▸'}</span> {n.label}
              {repasar.has(n.id) && <small>👻 à revoir</small>}
            </button>
          </h3>
          {abierta === n.id && (
            <ul>
              {n.album!.map(l => (
                <li key={l.es}>
                  <div>
                    <b lang="es">{l.es}</b>
                    {tapado && !vistas.includes(l.es)
                      ? <button class="album-ver" aria-label={`Voir le français de : ${l.es}`} onClick={() => setVistas([...vistas, l.es])}>👁 Voir</button>
                      : <span>{l.fr}</span>}
                  </div>
                  <Oir fichero={archivoDicho(VOZ_ALBUM, l.es)} />
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
      <div class="fila album-pie">{children}</div>
    </div>
  );
}
