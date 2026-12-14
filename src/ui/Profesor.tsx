/**
 * Espace professeur : coller les codes des élèves pour voir leur progression et les notions à retravailler.
 * Rien n'est envoyé ni gardé : tout se calcule dans le navigateur, à partir des codes collés.
 */
import { useMemo, useState } from 'preact/hooks';
import { decodeCodigo } from '../engine/codigo';
import { type Loaded, objetoIds } from '../engine/quartier';

/** Le professeur choisit la séquence : chaque code appartient à une séquence. */
export function Profesor({ lista }: { lista: Loaded[] }) {
  const [id, setId] = useState(lista[0].quartier.id);
  const data = lista.find(d => d.quartier.id === id)!;
  const choix = (
    <p class="fila">
      <label for="sec-prof">Séquence</label>
      <select id="sec-prof" class="campo" value={id} onChange={e => setId((e.target as HTMLSelectElement).value)}>
        {lista.map(d => <option key={d.quartier.id} value={d.quartier.id}>{d.quartier.nivel} · {d.quartier.secuencia}</option>)}
      </select>
    </p>
  );
  return <Tabla key={id} data={data} choix={choix} />;
}

function Tabla({ data, choix }: { data: Loaded; choix: preact.ComponentChildren }) {
  const { quartier } = data;
  const objetos = useMemo(() => objetoIds(data), []);
  const [text, setText] = useState('');
  const voces = Object.keys(quartier.npcs).filter(n => quartier.npcs[n].pregunta).length;
  const label = (id: string) => quartier.notions.find(n => n.id === id)?.label ?? id;
  const rows = text
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean)
    .map(l => {
      // « Prénom CODE » ou « CODE » : le code est la fin de la ligne (22 caractères, tirets compris ou non)
      const m = l.match(/^(.*?)\s*([0-9A-Za-z]{5}(?:-?[0-9A-Za-z]{5}){3}-?[0-9A-Za-z]{2})$/);
      const r = m ? decodeCodigo(quartier, objetos, m[2]) : { ok: false as const, error: 'Je ne trouve pas de code sur cette ligne.' };
      return { nom: m?.[1] || '—', r };
    });
  const ok = rows.flatMap(x => (x.r.ok ? [x.r.bilan] : []));
  const count = new Map<string, number>();
  for (const b of ok) for (const n of b.notions) count.set(n, (count.get(n) ?? 0) + 1);
  const top = [...count].sort((a, b) => b[1] - a[1]);
  return (
    <main id="app" class="profesor">
      <h1>Espace professeur</h1>
      {choix}
      <p>
        {quartier.nivel} · {quartier.secuencia}. Colle les codes de tes élèves, un par ligne, avec un prénom devant si tu veux (le code se trouve dans ⚙️ chez l'élève).
        Rien n'est envoyé ni enregistré.
      </p>
      <label for="codes">Codes des élèves</label>
      <textarea id="codes" rows={8} value={text} placeholder={'Lucía 3K9QH-…\nHugo 7TB2M-…'} onInput={e => setText((e.target as HTMLTextAreaElement).value)} />
      {rows.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Élève</th>
              <th>Date</th>
              <th>Voix rendues</th>
              <th>Missions</th>
              <th>Réussies</th>
              <th>À revoir</th>
              <th>Notions à retravailler</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ nom, r }, k) =>
              r.ok ? (
                <tr key={k}>
                  <td>{nom}</td>
                  <td>{r.bilan.date.toLocaleDateString('fr-FR')}</td>
                  <td>{r.bilan.voces.length}/{voces}</td>
                  <td>{quartier.misiones.filter(m => (r.bilan.misiones[m.id] ?? 0) >= m.pasos.length).length}/{quartier.misiones.length}</td>
                  <td>{r.bilan.done}</td>
                  <td>{r.bilan.missed}</td>
                  <td>{r.bilan.notions.map(label).join(', ') || '—'}</td>
                </tr>
              ) : (
                <tr key={k} class="error">
                  <td>{nom}</td>
                  <td colSpan={6}>{r.error}</td>
                </tr>
              ),
            )}
          </tbody>
        </table>
      )}
      {top.length > 0 && (
        <>
          <h2>Notions les plus ratées</h2>
          <ol>
            {top.map(([n, k]) => (
              <li key={n}>
                {label(n)} : {k} élève{k > 1 ? 's' : ''} sur {ok.length}
              </li>
            ))}
          </ol>
        </>
      )}
      <p>
        <a href="#">Retour au jeu</a>
      </p>
    </main>
  );
}
