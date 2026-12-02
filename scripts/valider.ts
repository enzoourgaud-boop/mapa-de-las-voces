/** Vérifie chaque quartier (npm run valider) : schéma, références, habitants sur la carte, tous atteignables. */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parseQuartier } from '../src/engine/quartier';
import { Grid } from '../src/world/grid';

const ROOT = join(import.meta.dirname, '..', 'content');
let bad = 0;
for (const nivel of readdirSync(ROOT)) {
  for (const id of readdirSync(join(ROOT, nivel))) {
    const dir = join(ROOT, nivel, id);
    const read = (f: string) => (existsSync(join(dir, f)) ? JSON.parse(readFileSync(join(dir, f), 'utf8')) : null);
    const { data, errors } = parseQuartier({ quartier: read('quartier.json'), questions: read('questions.json'), map: read('mapa.tmj') });
    if (data) {
      const g = new Grid(data.map);
      for (const [npc, c] of g.npcs) if (!g.pathTo(g.start, c)) errors.push(`habitant ${npc} : impossible à atteindre depuis le départ`);
    }
    if (errors.length) {
      bad++;
      console.log(`❌ ${nivel}/${id}`);
      for (const e of errors) console.log(`   ${e}`);
    } else console.log(`✅ ${nivel}/${id} : ${data!.questions.length} questions, ${Object.keys(data!.quartier.npcs).length} habitants`);
  }
}
process.exit(bad ? 1 : 0);
