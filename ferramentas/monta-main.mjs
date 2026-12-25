import { build } from 'esbuild';
const comum = { bundle: true, platform: 'node', target: 'node24', format: 'cjs', external: ['electron', 'koffi'], minify: true, keepNames: true, legalComments: 'none', logLevel: 'info', define: { __GITHUB_TESTE__: JSON.stringify(process.env.FORJA_GITHUB_TESTE ?? '') } };
await build({ ...comum, entryPoints: ['main/src/app/main.ts'], outfile: 'dist/main/main.cjs' });
await build({ ...comum, entryPoints: ['preload/src/ponte.ts'], outfile: 'dist/preload/ponte.cjs' });
