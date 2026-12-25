// Quem abre a Forja pela primeira vez: acha o personagem num registro inventado, cola as peças, escolhe suportes, mexe na árvore e chega no resumo.
// Uso: node ferramentas/assistente.mjs <pasta limpa> [build de dados/builds.json] [largura altura]. As fotos ficam em <pasta>/fotos.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { abre, espera } from './dirige.mjs';
const [pasta, id = 'b16', l = 1100, a = 640] = process.argv.slice(2), P = path.resolve(pasta), logs = path.join(P, 'logs'), F = (n) => path.join(P, 'fotos', `${n}.png`);
mkdirSync(logs, { recursive: true }); mkdirSync(path.join(P, 'pob'), { recursive: true }); rmSync(path.join(P, 'usuario'), { recursive: true, force: true });
await build({ entryPoints: ['tests/faz-log.ts'], bundle: true, platform: 'node', format: 'cjs', outfile: path.join(P, 'faz-log.cjs'), logLevel: 'warning' });
execFileSync(process.execPath, [path.join(P, 'faz-log.cjs'), logs, id, 'b23'], { stdio: 'inherit' });
const quer = JSON.parse(readFileSync(path.join(logs, 'pecas.json'), 'utf8'));
let ruim = 0; const ok = (c, t) => { console.log(c ? 'ok   ' : 'FALHA', t); if (!c) ruim++; };
// o arquivo se escolhe numa janela do Windows; aqui ele já entra escolhido, e o registro de verdade deste PC nunca é aberto
mkdirSync(path.join(P, 'usuario'), { recursive: true }); writeFileSync(path.join(P, 'usuario', 'forja.json'), JSON.stringify({ formato: 1, revisao: 3, ajustes: { registroArquivo: path.join(logs, 'Client.txt') } }));
const app = await abre({ usuario: path.join(P, 'usuario'), porta: 9700 + (+l % 90), env: { FORJA_POB: path.join(P, 'pob') } });
try {
  const j = await app.liga('index.html'); await j.tamanho(+l, +a);
  const clica = (sel, texto = '') => j.js(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => x.textContent.includes(${JSON.stringify(texto)}) && !x.disabled); e?.click(); return !!e; })()`);
  const tem = (t) => j.js(`document.querySelector('main').innerText.includes(${JSON.stringify(t)})`), cola = (t) => j.js(`(() => { const d = new DataTransfer(); d.setData('text/plain', ${JSON.stringify(t)}); document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); })()`);
  const calmo = () => j.ate(`forja.pede('estado', null).then((e) => !e.calculando && !!e.resumo)`, 60000), est = () => j.pede('estado');
  await j.ate(`!!document.querySelector('main h1')`); await espera(500);
  ok(await tem('Bem-vindo ao Forja') && await tem('Usar os meus itens, um a um') && await tem('Importar uma build pronta'), 'primeira tela, com os dois caminhos'); await j.foto(F('1-boas-vindas'));
  await j.rota('importar'); ok(await clica('[aria-label="De onde vem a build"] button', 'Path of Building') && (await espera(150), await tem('Pelo Path of Building, passo a passo')), 'passo a passo do Path of Building'); for (let i = 0; i < 3; i++) await clica('.faz .brasa', 'Próximo'); await clica('.faz .leve', 'Preciso'); await espera(200); await j.foto(F('2-passo-a-passo'));
  if ((await j.pede('jogo.acha')).arquivo !== path.join(logs, 'Client.txt')) throw new Error('a Forja não usou o registro inventado: parei antes de abrir o de verdade na tela');
  await j.rota('montar'); await j.ate(`document.querySelectorAll('f-montar-quem li b').length > 1`); await espera(500); await j.foto(F('4-personagens'));
  ok(await tem('Heroi_Inventado') && await tem('Outra_Inventada') && !(await tem('AmigaInventada')) && !(await tem('ZeInventado')) && await tem('Prefiro importar uma build pronta'), 'os dois personagens do PC, e ninguém do grupo ou do bate-papo');
  ok(await clica('f-montar-quem .brasa', 'É este'), 'escolhe um'); await calmo(); let e = await est(); const nome = e.perfil.jogo.nome; ok(e.perfil.origem.tipo === 'jogo', `montou ${nome}, ${e.resumo.asc}, nível ${e.perfil.jogo.nivel}`);
  if (nome !== 'Heroi_Inventado') { await j.pede('jogo.cria', { nome: 'Heroi_Inventado' }); await calmo(); e = await est(); }
  const falta = quer.nos.filter((n) => !e.perfil.jogo.nos.includes(n)), sobra = e.perfil.jogo.nos.filter((n) => !quer.nos.includes(n)); ok(!falta.length && !sobra.length, `passivas do registro: ${e.perfil.jogo.nos.length}, faltam ${falta.length}, sobram ${sobra.length}`);
  ok(e.perfis.length === (nome === 'Heroi_Inventado' ? 1 : 2), 'um perfil por personagem');
  await j.rota('montar?passo=pecas'); await j.foto(F('5-pecas-vazias'));
  const t0 = Date.now(), peso = (x) => (/Jewel (62152|26178|46882)|Jewel Socket/.test(x) ? 3 : /Jewel/.test(x) ? 2 : /Weapon 2|Swap|Set 3/.test(x) ? 1 : 0), ordem = Object.keys(quer.pecas).sort((x, y) => peso(x) - peso(y)); let pergunta = 0;
  for (const s of ordem) {
    await cola(quer.pecas[s].raw); await j.ate(`!document.querySelector('f-registro textarea').placeholder.startsWith('Lendo')`, 20000);
    if (await j.js(`!!document.querySelector('f-registro .qual')`)) { if (!pergunta++) { await espera(150); await j.foto(F('6-onde-ela-esta')); } const i = await j.js(`(() => { const l = [...document.querySelectorAll('f-registro .qual .bt')]; const e = l.find((x) => x.dataset.slot === ${JSON.stringify(s)}) ?? l.find((x) => !x.querySelector('small')) ?? l[0]; e.click(); return l.length; })()`); await espera(50); await j.ate(`!document.querySelector('f-registro textarea').placeholder.startsWith('Lendo')`, 20000); if (!i) ok(false, 'pergunta sem lugar'); }
  }
  await calmo(); e = await est(); await espera(700); ok(Object.keys(e.perfil.jogo.pecas).length === ordem.length, `${Object.keys(e.perfil.jogo.pecas).length} de ${ordem.length} peças coladas em ${Date.now() - t0} ms, ${pergunta} pediram o lugar${ordem.filter((s) => !e.perfil.jogo.pecas[s]).map((s) => ', falta ' + s).join('')}`); await j.foto(F('7-pecas'));
  const antes = JSON.stringify(e.perfil.jogo.pecas), um = quer.pecas['Helmet']?.raw ?? Object.values(quer.pecas)[0].raw; await j.pede('item.compara', { texto: um }).catch(() => 0); ok(JSON.stringify((await est()).perfil.jogo.pecas) === antes, 'analisar um item não muda o personagem');
  await cola('um texto qualquer que não é item\nsegunda linha'); await espera(1200); ok(await j.js(`!!document.querySelector('f-registro li.perda')`), 'texto que não é item é recusado');
  await j.rota('montar?passo=skills'); await j.foto(F('8-habilidades-vazias'));
  const s0 = quer.skills.find((s) => !s.dada && s.suportes.length > 1);
  await j.js(`(() => { const i = document.querySelector('input.busca'); i.value = ${JSON.stringify(s0.en)}; i.dispatchEvent(new Event('input')); })()`); await espera(300); await clica('.ach .bt', 'Adicionar'); await calmo(); await j.ate(`!!document.querySelector('.grade button')`); await espera(1200); await j.foto(F('9-suportes'));
  for (const x of s0.suportes.slice(0, 2)) { const pt = (await j.pede('gemas.lista')).find((g) => g.en === x)?.pt; await j.js(`(() => { const i = document.querySelector('.proc input'); i.value = ${JSON.stringify(pt)}; i.dispatchEvent(new Event('input')); })()`); await espera(200); await clica('.grade button', pt); await calmo(); await espera(300); }
  e = await est(); ok(e.perfil.jogo.skills[0]?.suportes.length === 2, `habilidade com ${e.perfil.jogo.skills[0]?.suportes.length} suportes escolhidos pela imagem`);
  await j.pede('jogo.skills', { skills: quer.skills }); await calmo(); await espera(800); await j.foto(F('10-habilidades')); 
  await j.rota('montar?passo=passivas'); await espera(300); await j.foto(F('11-passivas')); await j.rota('montar?passo=bonus'); await espera(300); await j.foto(F('12-bonus')); await clica('.brasa', 'Está certo'); await espera(300); ok((await est()).perfil.jogo.bonusOk, 'bônus conferidos');
  await j.rota('montar?passo=pronto'); await espera(500); await j.foto(F('13-pronto'));
  await j.rota('arvore?edita=1'); await espera(900); await j.foto(F('14-arvore')); const q = e.perfil.jogo.nos.length, ponta = quer.nos.at(-1); await j.pede('jogo.ponto', { no: ponta, conjunto: 0 }); await calmo(); ok((await est()).perfil.jogo.nos.length < q, 'desmarca na árvore'); await j.pede('build.desfaz'); await calmo(); ok((await est()).perfil.jogo.nos.length === q, 'desfazer devolve');
  await j.rota('gemas'); await clica('.topo .bt', 'Editar'); await espera(400); await j.foto(F('15-gemas-editar')); await j.rota('resumo'); await espera(500); await j.foto(F('16-resumo')); await j.rota('ajustes'); await j.foto(F('17-ajustes'));
  e = await est(); console.log('números', JSON.stringify({ dps: Math.round(e.resumo.conta?.dps ?? 0), vida: e.resumo.conta?.ficha.Life, ehp: Math.round(e.resumo.conta?.ficha.TotalEHP ?? 0) }), 'falta', e.falta.map((f) => f.nome + ': ' + f.estado).join(', '));
  const semArte = j.erros.filter((x) => x.includes('/arte-jogo/')), outros = j.erros.filter((x) => !x.includes('/arte-jogo/')); if (semArte.length) console.log('sem imagem no catálogo:', [...new Set(semArte.map((x) => x.split('n=')[1]))].join(', '));
  ok(!outros.length, 'sem erro na tela ' + outros.join(' | ').slice(0, 400));
} catch (e) { console.log('FALHA', e.stack, app.log().slice(-1500)); ruim++; } finally { await app.fecha(); }
console.log(ruim ? `${ruim} falhas` : 'tudo certo'); process.exit(ruim ? 1 : 0);
