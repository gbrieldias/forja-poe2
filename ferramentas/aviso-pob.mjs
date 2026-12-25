// A build muda no Path of Building: a Forja avisa, atualiza com um clique, e respeita quem disse que não. Uso: node ferramentas/aviso-pob.mjs <pasta limpa>
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { abre, espera } from './dirige.mjs';
const P = path.resolve(process.argv[2]), pob = path.join(P, 'pob'); rmSync(pob, { recursive: true, force: true }); rmSync(path.join(P, 'usuario'), { recursive: true, force: true }); mkdirSync(pob, { recursive: true });
await build({ entryPoints: ['tests/pob-falso.ts'], bundle: true, platform: 'node', format: 'cjs', outfile: path.join(P, 'pob-falso.cjs'), logLevel: 'warning' });
const grava = (...l) => execFileSync(process.execPath, [path.join(P, 'pob-falso.cjs'), pob, ...l]);
let ruim = 0; const ok = (c, t) => { console.log(c ? 'ok   ' : 'FALHA', t); if (!c) ruim++; };
const env = { FORJA_POB: pob }; let app = await abre({ usuario: path.join(P, 'usuario'), porta: 9871, env }), j = await app.liga('index.html');
const calmo = () => j.ate(`forja.pede('estado', null).then((e) => !e.calculando && !!e.resumo)`, 60000), faixa = () => j.js(`document.querySelector('.muda')?.innerText ?? ''`), clica = (t) => j.js(`[...document.querySelectorAll('.muda button')].find((x) => x.textContent.includes(${JSON.stringify(t)})).click()`);
try {
  await j.tamanho(1100, 640); await j.ate(`!!document.querySelector('main h1')`); grava('Minha=b16=90');
  const l = await j.pede('build.arquivos'); ok(l.length === 1 && l[0].asc === 'Knight' && l[0].nivel === 90, 'lista com ascendência e nível: ' + JSON.stringify({ ...l[0], caminho: '' }));
  await j.pede('ajustes.muda', { atualiza: false }); await j.pede('build.arquivo', { caminho: l[0].caminho }); await calmo(); ok(!(await faixa()), 'sem aviso quando está em dia');
  grava('Minha=b16=91'); await j.ate(`!!document.querySelector('.muda')`, 8000); ok((await faixa()).includes('Uma atualização da sua build está disponível'), 'avisa quando o arquivo muda'); await j.rota('resumo'); await j.foto(path.join(P, 'fotos', 'aviso.png'));
  await clica('Atualizar agora'); await espera(500); await calmo(); let e = await j.pede('estado'); ok(e.resumo.nivel === 91 && !(await faixa()), 'um clique atualiza e o aviso some');
  grava('Minha=b16=92'); await j.ate(`!!document.querySelector('.muda')`, 8000); await clica('Ignorar'); await espera(400); ok(!(await faixa()) && (await j.pede('estado')).resumo.nivel === 91, 'ignorar tira o aviso e não muda nada');
  await app.fecha(); grava('Minha=b16=93'); app = await abre({ usuario: path.join(P, 'usuario'), porta: 9872, env }); j = await app.liga('index.html'); await j.ate(`!!document.querySelector('.muda')`, 20000); ok(true, 'percebe o que mudou com a Forja fechada');
  await j.pede('ajustes.muda', { atualiza: true }); grava('Minha=b16=94'); await j.ate(`forja.pede('estado', null).then((e) => e.resumo?.nivel === 94)`, 30000); ok(!(await faixa()), 'com a atualização automática ligada, entra sozinha');
  await j.pede('build.importa', { texto: readFileSync(path.join(pob, 'codigo.txt'), 'utf8') }); await calmo(); await espera(1200); grava('Outra=b16=95'); await j.ate(`!!document.querySelector('.muda')`, 10000); ok((await faixa()).includes('É a mesma build?'), 'código colado: só pergunta'); await clica('É ela'); await espera(500); await calmo(); e = await j.pede('estado'); ok(e.resumo.nivel === 95 && e.perfil.origem.tipo === 'arquivo', 'ligada ao arquivo, passa a acompanhar');
  ok(!j.erros.length, 'sem erro na tela ' + j.erros.join('|').slice(0, 300));
} catch (e) { console.log('FALHA', e.stack, app.log().slice(-800)); ruim++; } finally { await app.fecha(); }
console.log(ruim ? `${ruim} falhas` : 'tudo certo'); process.exit(ruim ? 1 : 0);
