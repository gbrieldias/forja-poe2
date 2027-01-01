import { build } from 'esbuild';
import { mkdirSync, writeFileSync } from 'node:fs';
import { junta } from './notas.mjs';
// sem as notas da versão não há pacote
const notas = junta();
const comum = { bundle: true, platform: 'node', target: 'node24', format: 'cjs', external: ['electron', 'koffi'], minify: true, keepNames: true, legalComments: 'none', logLevel: 'info', define: { __GITHUB_TESTE__: JSON.stringify(process.env.FORJA_GITHUB_TESTE ?? '') } };
await build({ ...comum, entryPoints: ['main/src/app/main.ts'], outfile: 'dist/main/main.cjs' });
await build({ ...comum, entryPoints: ['main/src/game/atlas-obreiro.ts'], outfile: 'dist/main/atlas-obreiro.cjs' });
await build({ ...comum, entryPoints: ['preload/src/ponte.ts'], outfile: 'dist/preload/ponte.cjs' });
mkdirSync('dist/main', { recursive: true });
writeFileSync('dist/main/novidades.json', JSON.stringify(notas));
