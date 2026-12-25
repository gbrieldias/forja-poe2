// Passa todas as builds de dados/builds.json (todas as classes, vários estilos), e três delas sem nenhuma gema, por tudo que a Forja calcula, e confere que nada depende do tipo de build.
// Uso: node ferramentas/matriz.mjs [processos, 4 de fábrica] [só estas, como b03,b12]. Escreve matriz.json com o resumo de cada build.
import { build } from 'esbuild';
import { spawn } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
const N = Number(process.argv[2] ?? 4), t0 = Date.now(), so = process.argv[3]?.split(','), ids = [...Object.keys(JSON.parse(readFileSync('dados/builds.json', 'utf8'))), 'b03-sem', 'b09-sem', 'b33-sem'].filter((x) => !so || so.includes(x));
await build({ entryPoints: ['tests/matriz.ts'], outfile: 'out-tests/matriz.cjs', bundle: true, platform: 'node', target: 'node24', format: 'cjs', external: ['koffi', 'electron'], logLevel: 'warning' });
const l = (await Promise.all(Array.from({ length: N }, (_, k) => new Promise((ok) => {
  const p = spawn(process.execPath, ['out-tests/matriz.cjs', ...ids.filter((_, i) => i % N === k)], { stdio: ['ignore', 'pipe', 'inherit'] });
  let s = ''; p.stdout.on('data', (d) => (s += d)); p.on('close', () => ok(s.split('\n').filter((x) => x.startsWith('{')).map((x) => JSON.parse(x))));
})))).flat().sort((a, b) => a.id.localeCompare(b.id));
writeFileSync('matriz.json', JSON.stringify(l, null, 1));
for (const x of l) console.log(x.id, x.erros.length ? 'FALHOU' : 'ok', x.quem.padEnd(24), x.skill.padEnd(26), `${x.estilo.join(', ')}`.padEnd(60), `${x.pecas} peças, ${x.atributos} atributos, ${x.raras} raras, ${x.unicos} únicos, ${x.resist} resistências seguras${x.semResist ? ` (${x.semResist} sem saída)` : ''}${x.rage ? `, Rage ${x.rage}${x.salta ? ' (com salto)' : ''}` : ''}`);
for (const x of l) for (const e of x.erros) console.log(x.id, e);
const ruins = l.filter((x) => x.erros.length).length + (ids.length - l.length);
console.log(`${l.length} de ${ids.length} builds, ${ruins} com falha, ${Math.round((Date.now() - t0) / 1000)} s`);
rmSync('out-tests/matriz.cjs', { force: true });
process.exit(ruins ? 1 : 0);
