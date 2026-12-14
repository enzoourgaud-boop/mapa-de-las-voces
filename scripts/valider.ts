/** Vérifie chaque quartier (npm run valider) : schéma, références, habitants et lieux sur les cartes, tous atteignables. */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { npcMap, parseQuartier } from '../src/engine/quartier';
import { Grid } from '../src/world/grid';

const ROOT = join(import.meta.dirname, '..', 'content');
const json = (f: string) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null);
/** Lit un quartier depuis le disque (scripts et tests). */
export function readQuartier(nivel: string, id: string) {
  const dir = join(ROOT, nivel, id);
  const maps = Object.fromEntries(readdirSync(join(dir, 'mapas')).filter(f => f.endsWith('.tmj')).map(f => [f.slice(0, -4), json(join(dir, 'mapas', f))]));
  return parseQuartier({ quartier: json(join(dir, 'quartier.json')), questions: json(join(dir, 'questions.json')), maps });
}

if (process.argv[1]?.endsWith('valider.ts')) {
  let bad = 0;
  for (const nivel of readdirSync(ROOT)) {
    for (const id of readdirSync(join(ROOT, nivel))) {
      const { data, errors } = readQuartier(nivel, id);
      if (data) {
        for (const m of data.quartier.mapas) {
          const g = new Grid(data.maps[m.id]);
          // un habitant vaincu dans une épreuve (le Silencio) laisse le passage : ce qu'il garde doit être atteignable ensuite
          const partis = data.quartier.misiones.flatMap(x => x.pasos).filter(p => p.tipo === 'prueba').map(p => (p as { npc: string }).npc);
                    for (const [n, c] of g.npcs) if (partis.includes(n) && !g.pathTo(g.start, c)) errors.push(`${m.id} : « ${n} » impossible à atteindre depuis le départ`);
          for (const n of partis) g.gone.add(n);
          const targets = [...[...g.npcs].filter(([n]) => npcMap(data.quartier, n) === m.id && !partis.includes(n)), ...g.objetos, ...g.estaciones].map(([n, c]) => [n, c] as const);
          for (const [n, c] of targets) if (!g.pathTo(g.start, c)) errors.push(`${m.id} : « ${n} » impossible à atteindre depuis le départ`);
          for (const [n, c] of g.lugares) if (!g.pathTo(g.start, c) && !g.free(c.x, c.y)) errors.push(`${m.id} : lieu « ${n} » impossible à atteindre`);
          for (const [n, c] of g.salidas) if (!g.routeTo(g.start, c)) errors.push(`${m.id} : le chemin vers « ${n} » est impossible à atteindre`);
        }
      }
      if (errors.length) {
        bad++;
        console.log(`❌ ${nivel}/${id}`);
        for (const e of errors) console.log(`   ${e}`);
      } else console.log(`✅ ${nivel}/${id} : ${data!.questions.length} questions, ${Object.keys(data!.quartier.npcs).length} habitants, ${data!.quartier.mapas.length} cartes, ${data!.quartier.misiones.length} missions`);
    }
  }
  process.exit(bad ? 1 : 0);
}
