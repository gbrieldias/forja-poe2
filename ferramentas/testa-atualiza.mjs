// A atualização inteira, da versão velha à nova, contra um GitHub de mentira neste PC. Não usa a internet nem mexe na pasta de entrega.
// Uso: node ferramentas/testa-atualiza.mjs <pasta de trabalho vazia> <pasta usuario com uma build>   Com --pronto, usa os pacotes já montados ali.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync, createReadStream } from 'node:fs';
import { createServer } from 'node:http';
import path from 'node:path';
import { abre, espera } from './dirige.mjs';
/** da 0.0.8, inventada, para a versão do projeto: assim as notas são as de verdade */
const NOVA = JSON.parse(readFileSync('package.json', 'utf8')).version;
const [pasta, usuario, pronto] = process.argv.slice(2), P = path.resolve(pasta), PORTA = 9731, GIT = `http://127.0.0.1:${PORTA}`, tar = process.env.SystemRoot + '\\System32\\tar.exe';
if (!usuario || !existsSync(usuario)) throw new Error('faltam as pastas');
const roda = (args, env) => new Promise((ok, ruim) => { const p = spawn(process.execPath, args, { stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, ...env } }); p.on('exit', (c) => (c ? ruim(new Error(args.join(' ') + ': ' + c)) : ok())); });
if (!pronto) {
  mkdirSync(P, { recursive: true });
  if (readdirSync(P).length) throw new Error('a pasta de trabalho não está vazia');
  try {
    await roda(['ferramentas/monta-main.mjs'], { FORJA_GITHUB_TESTE: GIT });
    await Promise.all([['a', '0.0.8'], ['b', NOVA]].map(([d, v]) => roda(['node_modules/electron-builder/cli.js', '--win', '--dir', `-c.directories.output=${P}/${d}`, `-c.extraMetadata.version=${v}`, '-c.extraMetadata.repository.url=https://github.com/teste/teste'])));
  } finally { await roda(['ferramentas/monta-main.mjs']); }
  cpSync(`${P}/b/win-unpacked`, `${P}/zip/ForjaPoE2-${NOVA}`, { recursive: true }); writeFileSync(`${P}/zip/ForjaPoE2-${NOVA}/portatil.txt`, 'x');
  if (spawnSync(tar, ['-a', '-c', '-f', `${P}/novo.zip`, '-C', `${P}/zip`, `ForjaPoE2-${NOVA}`]).status) throw new Error('não compactei');
}
const casa = `${P}/casa`; rmSync(casa, { recursive: true, force: true }); cpSync(`${P}/a/win-unpacked`, casa, { recursive: true }); writeFileSync(casa + '/portatil.txt', 'x'); cpSync(usuario, casa + '/usuario', { recursive: true });
writeFileSync(casa + '/usuario/forja.json', JSON.stringify({ ...JSON.parse(readFileSync(casa + '/usuario/forja.json', 'utf8')), novidades: '0.0.8' }));
const zip = `${P}/novo.zip`, sha = createHash('sha256').update(readFileSync(zip)).digest('hex'); let digest = 'sha256:' + '0'.repeat(64), pedidos = 0;
const s = createServer((q, r) => { pedidos++; if (q.url.endsWith('/releases/latest')) return r.setHeader('content-type', 'application/json').end(JSON.stringify({ tag_name: 'v' + NOVA, html_url: 'https://github.com/teste/teste', body: readFileSync(`docs/lancamentos/${NOVA}.md`, 'utf8'), assets: [{ name: `ForjaPoE2-${NOVA}-portatil.zip`, size: statSync(zip).size, digest, browser_download_url: GIT + '/novo.zip' }] })); if (q.url === '/novo.zip') return createReadStream(zip).pipe(r); r.statusCode = 404; r.end(); }).listen(PORTA, '127.0.0.1');
let ruim = 0; const ve = (n, ok, x = '') => { if (!ok) ruim++; console.log(ok ? 'ok  ' : 'RUIM', n, x); };
const guarda = () => { const f = JSON.parse(readFileSync(casa + '/usuario/forja.json', 'utf8')); return JSON.stringify([f.perfis?.map((p) => [p.id, p.nome]), f.historico?.length]); };
const app = await abre({ usuario: casa + '/usuario', exe: casa + '/Forja PoE2.exe', args: [], porta: 9559 }); let outra = null;
// só os programas desta pasta de teste
const fechaCasa = () => spawnSync('powershell', ['-NoProfile', '-Command', `Get-Process 'Forja PoE2','forja-ajudante' -ErrorAction SilentlyContinue | Where-Object { $_.Path -like '${path.win32.normalize(casa)}\\*' } | Stop-Process -Force`]);
try {
  const j = await app.liga('index.html', 30000);
  const e1 = await j.pede('versao.procura'); ve('acha a versão nova', e1.etapa === 'tem' && e1.nova === NOVA && e1.tipo === 'portatil', JSON.stringify([e1.atual, e1.nova, e1.tipo]));
  await j.rota('ajustes'); await j.js(`document.querySelector('.mudou summary')?.click()`); await espera(300); await j.foto(`${P}/ajustes.png`); ve('Ajustes mostra as novidades da versão que saiu, por seção', await j.js(`document.querySelectorAll('.mudou f-notas h3').length > 0`)); ve('a versão velha não abre novidades', !(await j.js(`!!document.querySelector('dialog[open]')`))); ve('o pé do menu avisa, com a seta', await j.js(`document.querySelector('.versao')?.innerText.includes('Atualizar para ${NOVA}') && !!document.querySelector('.versao.tem f-icone')`));
  await j.pede('versao.instala'); const e2 = await j.pede('versao.estado');
  ve('arquivo que não confere é recusado, e o programa segue', e2.etapa === 'erro' && /não confere/.test(e2.texto) && !existsSync(casa + '/atualizacao'), e2.texto);
  digest = 'sha256:' + sha; await j.ate('forja.pede("estado", null).then((e) => !e.calculando)', 40000); const antes = guarda(); await j.pede('versao.procura');
  const antesLog = readFileSync(casa + '/usuario/forja.log', 'utf8').trimEnd().split('\n').length, t0 = Date.now(); await j.js(`document.querySelector('.versao').click()`).catch(() => 0);
  await new Promise((ok, no) => { if (app.p.exitCode != null) return ok(); app.p.on('exit', ok); setTimeout(() => no(new Error('a Forja não fechou')), 30000); });
  ve('baixa, confere e fecha', true, ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  const diario = () => readFileSync(casa + '/usuario/forja.log', 'utf8').trimEnd().split('\n').slice(antesLog); for (let i = 0; i < 150 && !diario().some((l) => l.includes('abriu, versão ' + NOVA)); i++) await espera(200);
  ve('abre de novo sozinha, na versão nova', diario().some((l) => l.includes('abriu, versão ' + NOVA)), ((Date.now() - t0) / 1000).toFixed(1) + ' s');
  await espera(9000); ve('nada sobra na pasta', !existsSync(casa + '/atualizacao'), readdirSync(casa).filter((x) => /atualiza/.test(x)).join());
  // a porta de depuração fica presa à versão que fechou: fecha a nova e abre em outra para olhar por dentro
  fechaCasa(); await espera(1500); outra = await abre({ usuario: casa + '/usuario', exe: casa + '/Forja PoE2.exe', args: [], porta: 9561 }); const nova = await outra.liga('index.html', 30000);
  const e3 = await nova.pede('versao.estado'); ve('sem aviso de erro', e3.atual === NOVA && e3.etapa !== 'erro', JSON.stringify([e3.atual, e3.etapa, e3.texto]));
  ve('as builds continuam', guarda() === antes && antes.length > 20, antes.slice(0, 90)); ve('continua portátil', existsSync(casa + '/portatil.txt') && e3.tipo === 'portatil');
  await nova.ate(`!!document.querySelector('dialog[open]')`, 8000); ve('as novidades abrem sozinhas depois de atualizar', (await nova.js(`document.querySelector('dialog h1').textContent`)).includes(NOVA)); await nova.foto(`${P}/novidades.png`);
  const e4 = await nova.pede('versao.procura'); ve('e agora está em dia', e4.etapa === 'emdia');
} catch (e) { ruim++; console.log('parou:', e.message, readdirSync(casa).join(' ')); } finally { if (outra) await outra.fecha(); fechaCasa(); s.close(); s.closeAllConnections(); }
console.log(ruim ? `${ruim} com problema` : 'tudo certo', `(${pedidos} pedidos)`); process.exit(ruim ? 1 : 0);
