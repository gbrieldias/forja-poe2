// Nome de cada mapa, do Path of Building.
import { readFileSync, writeFileSync } from 'node:fs';
const t = readFileSync('dados/pob/src/Data/WorldAreas.lua', 'utf8'), r = {};
for (const m of t.matchAll(/^worldAreas\["(Map[^"]+)"\] = \{\s+name = "([^"]*)",\s+(?:baseName = "([^"]*)",)?/gm)) r[m[1]] = m[3] || m[2];
writeFileSync('dados/mapas/nomes.json', JSON.stringify(r));
console.log(Object.keys(r).length, 'mapas');
