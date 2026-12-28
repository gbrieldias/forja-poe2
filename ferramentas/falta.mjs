// O que ninguém calcula: linhas da árvore, dos únicos, dos atributos e das gemas que o motor não lê, e quantas builds públicas têm cada uma.
// Uso: node ferramentas/falta.mjs <saída.json>. Precisa de npm run build:ajudante.
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { resolve } from 'node:path';
const builds = JSON.parse(readFileSync('dados/builds.json', 'utf8')), ids = Object.keys(builds), uso = {}, N = 4;
let tudo;
function motor() {
  const p = spawn('ajudante/target/release/forja-ajudante.exe', ['--motor', resolve('dados')], { stdio: ['pipe', 'pipe', 'ignore'] }), espera = new Map();
  let n = 0;
  createInterface({ input: p.stdout }).on('line', (l) => { try { const r = JSON.parse(l); espera.get(r.n)?.(r); espera.delete(r.n); } catch {} });
  p.on('close', () => { if (espera.size) { console.error('o motor fechou no meio'); process.exit(1); } });
  return { pede: (op, a) => new Promise((ok) => { espera.set(++n, ok); p.stdin.write(JSON.stringify({ op, a, n }) + '\n'); }), fecha: () => p.kill() };
}
await Promise.all(Array.from({ length: N }, async (_, k) => {
  const m = motor();
  for (const id of ids.filter((_, i) => i % N === k)) {
    const r = await m.pede('abrir', { codigo: builds[id] }), v = r.ok ?? r.r ?? r;
    for (const f of v.fora ?? []) ((uso[`${f.tipo}: ${f.t.replace(/\d+(\.\d+)?/g, '#')}`] ??= new Set()).add(id));
  }
  if (!k) { const r = await m.pede('falta', {}); tudo = r.ok ?? r.r ?? r; }
  m.fecha();
}));
writeFileSync(process.argv[2], JSON.stringify({ tudo, uso: Object.fromEntries(Object.entries(uso).map(([t, s]) => [t, [...s]]).sort((a, b) => b[1].length - a[1].length)) }, null, 1));
for (const [k, v] of Object.entries(tudo)) console.log(k, Object.keys(v).length);
console.log('linhas nas builds públicas', Object.keys(uso).length);
