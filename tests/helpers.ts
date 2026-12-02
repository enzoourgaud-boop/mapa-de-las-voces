import { readQuartier } from '../scripts/valider';

/** Le quartier de test, lu sur le disque. */
export function sevilla() {
  const r = readQuartier('4e', 'sevilla');
  if (!r.data) throw new Error(r.errors.join('\n'));
  return r.data;
}
