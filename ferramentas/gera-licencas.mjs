// Junta em licencas/rust.txt o texto das licenças das bibliotecas Rust que entram no ajudante. Uso: npm run licencas, depois de mudar uma dependência.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const cargo = (...a) => execFileSync('cargo', a, { cwd: 'ajudante', encoding: 'utf8', maxBuffer: 1e8, env: { ...process.env, NoDefaultCurrentDirectoryInExePath: undefined } });
const alvo = 'x86_64-pc-windows-msvc', nossos = new Set(['motor', 'nucleo', 'forja-ajudante', 'visao']);
const usados = new Set(cargo('tree', '-p', 'forja-ajudante', '-e', 'normal', '--target', alvo, '--prefix', 'none', '-f', '{p}').split('\n').map((l) => l.split(' ').slice(0, 2).join(' ').replace(' v', ' ')).filter((l) => l.trim()));
// o código do Lua é compilado por uma biblioteca de construção, mas vai dentro do programa
const l = JSON.parse(cargo('metadata', '--format-version', '1', '--filter-platform', alvo)).packages.filter((p) => !nossos.has(p.name) && (usados.has(`${p.name} ${p.version}`) || /^luajit-src$/.test(p.name))).sort((a, b) => a.name.localeCompare(b.name));
const textos = new Map(), sem = [];
for (const p of l) {
  const pasta = path.dirname(p.manifest_path), pega = (d) => readdirSync(d).filter((f) => /^(licen[cs]e|copying|copyright|notice|unlicense)/i.test(f) && !/\.(rs|toml)$/.test(f)).map((f) => path.join(d, f));
  let arq = pega(pasta); if (p.name === 'luajit-src') arq = [...arq, ...pega(path.join(pasta, 'luajit2'))];
  // com escolha entre MIT e Apache, vale a MIT
  const mit = arq.filter((f) => /mit/i.test(path.basename(f))); if (mit.length) arq = [...mit, ...arq.filter((f) => /notice|copyright/i.test(path.basename(f)))];
  if (!arq.length) sem.push(`${p.name} ${p.version}: ${p.license}, ${p.repository ?? ''}`);
  for (const f of arq) { const t = readFileSync(f, 'utf8').replace(/\r\n/g, '\n').trim(); textos.set(t, [...(textos.get(t) ?? []), `${p.name} ${p.version} (${p.license})`]); }
}
const risco = '='.repeat(80);
writeFileSync('licencas/rust.txt', `Bibliotecas Rust dentro de forja-ajudante.exe: ${l.length}.\nGerado por ferramentas/gera-licencas.mjs.\n\n${sem.length ? `Sem arquivo de licença no pacote publicado; vale a licença declarada:\n${sem.map((x) => '  ' + x).join('\n')}\n\n` : ''}${[...textos].map(([t, n]) => `${risco}\n${n.join('\n')}\n${risco}\n\n${t}\n`).join('\n')}`);
console.log(l.length, 'bibliotecas,', textos.size, 'textos,', sem.length, 'sem arquivo'); for (const x of sem) console.log('  sem arquivo:', x);
