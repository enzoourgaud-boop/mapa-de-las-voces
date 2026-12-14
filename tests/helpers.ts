import { readQuartier } from '../scripts/valider';

/** Le quartier de test, lu sur le disque. */
export function sevilla() {
  const r = readQuartier('4e', 'sevilla');
  if (!r.data) throw new Error(r.errors.join('\n'));
  return r.data;
}

/** 5e La familia, lu sur le disque. */
export function familia() {
  const r = readQuartier('5e', 'familia');
  if (!r.data) throw new Error(r.errors.join('\n'));
  return r.data;
}

/** 5e Presentarse, lu sur le disque. */
export function presentarse() {
  const r = readQuartier('5e', 'presentarse');
  if (!r.data) throw new Error(r.errors.join('\n'));
  return r.data;
}
