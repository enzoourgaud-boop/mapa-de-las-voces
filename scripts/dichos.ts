/** Liste des répliques des habitants à enregistrer (lue par scripts/voces.py) : [{ mp3, voz, es }]. */
import { readdirSync } from 'node:fs';
import { archivoDicho, dichos } from '../src/engine/voces';
import { readQuartier } from './valider';

console.log(JSON.stringify(readdirSync('content').flatMap(n => readdirSync(`content/${n}`).flatMap(id =>
  dichos(readQuartier(n, id).data!.quartier).map(d => ({ mp3: archivoDicho(d.voz, d.es), ...d }))))));
