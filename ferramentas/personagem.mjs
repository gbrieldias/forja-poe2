// Refaz as builds de dados/builds.json no modelo da Forja, sem o código do Path of Building, e confere se a conta é a mesma.
// Uso: node ferramentas/personagem.mjs [processos, 4 de fábrica] [só estas, como b03,b12]
import { build } from 'esbuild';
import { spawn } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
const N = Number(process.argv[2] ?? 4), so = process.argv[3]?.split(','), ids = Object.keys(JSON.parse(readFileSync('dados/builds.json', 'utf8'))).filter((x) => !so || so.includes(x)), t0 = Date.now();
await build({ entryPoints: ['tests/personagem.ts'], outfile: 'out-tests/personagem.cjs', bundle: true, platform: 'node', target: 'node24', format: 'cjs', external: ['koffi', 'electron'], logLevel: 'warning' });
const l = (await Promise.all(Array.from({ length: N }, (_, k) => new Promise((ok) => {
  const p = spawn(process.execPath, ['out-tests/personagem.cjs', ...ids.filter((_, i) => i % N === k)], { stdio: ['ignore', 'pipe', 'inherit'] });
  let s = ''; p.stdout.on('data', (d) => (s += d)); p.on('close', () => ok(s.split('\n').filter((x) => x.startsWith('{')).map((x) => JSON.parse(x))));
})))).flat().sort((a, b) => a.id.localeCompare(b.id));
const pct = (x) => (x.dps[0] ? ((x.dps[1] / x.dps[0] - 1) * 100) : 0), ruim = (x) => x.erro || x.dif.length || Math.abs(pct(x)) > 0.1;
for (const x of l) console.log(x.id, ruim(x) ? 'DIFERE' : 'igual ', x.quem.padEnd(22), x.skill.padEnd(26), `${Math.round(x.dps[0])} -> ${Math.round(x.dps[1])} (${pct(x).toFixed(1)}%)`, x.solta ? `${x.solta} soltos` : '', x.erro, x.dif.join('; '));
console.log(`${l.filter((x) => !ruim(x)).length} de ${ids.length} iguais, ${Math.round((Date.now() - t0) / 1000)} s`);
rmSync('out-tests/personagem.cjs', { force: true });
process.exit(l.length === ids.length && !l.some(ruim) ? 0 : 1);
