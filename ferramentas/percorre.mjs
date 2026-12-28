// Usa o programa como uma pessoa: clica, cola, digita coisa errada, troca rápido, e confere o que apareceu. Uso: node ferramentas/percorre.mjs <pasta com usuario/> <build.xml> <item.txt>
import { readFileSync } from 'node:fs';
import { abre, espera } from './dirige.mjs';
const [pasta, xml, arqItem] = process.argv.slice(2), item = readFileSync(arqItem, 'utf8').trim();
const app = await abre({ usuario: pasta + '/usuario', porta: 9555, ...(process.env.FORJA_EXE ? { exe: process.env.FORJA_EXE, args: [] } : {}) });
// textos escritos aqui, no formato em que o jogo copia
const WAYSTONE = 'Item Class: Waystones\nRarity: Rare\nTeste Um\nWaystone (Tier 15)\n--------\nWaystone Tier: 15\nItem Rarity: +20% (augmented)\nPack Size: +12% (augmented)\n--------\nItem Level: 80\n--------\n{ Prefix Modifier "X" (Tier: 1) }\n20% increased Pack Size\n--------\nCan be used in a Map Device, allowing you to enter a Map. Waystones can only be used once.';
const ANEL = 'Item Class: Rings\nRarity: Rare\nTeste Dois\nSapphire Ring\n--------\nRequires: Level 60\n--------\nItem Level: 78\n--------\n{ Implicit Modifier }\n+25(20-30)% to Cold Resistance (implicit)\n--------\n{ Prefix Modifier "Rotund" (Tier: 4) }\n+72(70-84) to maximum Life\n{ Suffix Modifier "of the Kiln" (Tier: 4) }\n+27(26-30)% to Fire Resistance\n{ Suffix Modifier "of the Prodigy" (Tier: 6) }\n+11(9-12) to Intelligence';
let ruim = 0; const ve = (nome, ok, x = '') => { if (!ok) ruim++; console.log(ok ? 'ok  ' : 'RUIM', nome, x); };
try {
  const j = await app.liga('index.html'); await j.tamanho(1920, 1080);
  const calmo = () => j.ate('forja.pede("estado", null).then((e) => !e.calculando && (!!e.resumo || !!e.erro))', 40000);
  const est = () => j.pede('estado'), texto = (s) => j.js(`document.querySelector(${JSON.stringify(s)})?.innerText ?? ''`);
  const clica = (s, t) => j.js(`(() => { const x = [...document.querySelectorAll(${JSON.stringify(s)})].find((e) => ${t ? `e.innerText.trim().startsWith(${JSON.stringify(t)})` : 'true'}); if (!x) return false; x.click(); return true; })()`);
  const poe = (s, v, ev = 'change') => j.js(`(() => { const x = document.querySelector(${JSON.stringify(s)}); if (!x) return 'sem campo'; x.value = ${JSON.stringify(v)}; x.dispatchEvent(new Event('${ev}', { bubbles: true })); return x.value; })()`);
  if ((await est()).perfis.length) await calmo();
  // build com dois conjuntos de cada: o segundo de peças não tem a arma, o segundo de gemas só tem a primeira skill
  let x = readFileSync(xml, 'utf8');
  const is = /<ItemSet\b[\s\S]*?<\/ItemSet>/.exec(x)[0], ss = /<SkillSet\b[\s\S]*?<\/SkillSet>/.exec(x)[0];
  x = x.replace(is, is + is.replace(/\bid="[^"]*"/, 'id="77"').replace(/title="[^"]*"/, '').replace('<ItemSet', '<ItemSet title="Sem arma"').replace(/<Slot\b[^>]*name="Weapon 1"[^>]*\/>/g, ''));
  x = x.replace(ss, ss + ss.replace(/\bid="[^"]*"/, 'id="55"').replace('<SkillSet', '<SkillSet title="Outro"'));
  await j.pede('build.importa', { texto: x }); await calmo();
  let e = await est(); const base = e.resumo.conta?.dps;
  ve('conjuntos aparecem', e.conjuntos.pecas.length === 2 && e.conjuntos.gemas.length === 2, JSON.stringify(e.conjuntos));
  await j.rota('resumo'); const n = await j.js(`document.querySelectorAll('f-conjuntos select').length`); ve('seletor de conjuntos na tela', n === 3, n);
  await j.js(`(() => { const s = document.querySelectorAll('f-conjuntos select')[1]; s.value = '1'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`); await espera(400); await calmo(); e = await est();
  ve('trocar peças muda a conta', !e.resumo.pecas['Weapon 1'] && e.resumo.conta?.dps !== base, `${base} para ${e.resumo.conta?.dps}`);
  await j.pede('build.desfaz'); await calmo(); e = await est(); ve('desfazer volta igual', e.resumo.conta?.dps === base && e.conjuntos.pecas[0].ativo, e.resumo.conta?.dps);
  // troca rápida de cenário: vale a última
  await Promise.all(['boss', 'mapa', 'raro', 'pinaculo', 'boss'].map((cenario) => j.pede('build.ajusta', { cenario }))); await calmo(); const boss = (await est()).resumo.conta.dps;
  await j.pede('build.ajusta', { cenario: 'mapa' }); await calmo(); await j.pede('build.ajusta', { cenario: 'boss' }); await calmo(); e = await est(); ve('troca rápida termina no último', e.resumo.conta.dps === boss && !e.calculando, boss);
  // modo simples primeiro: é o de fábrica
  ve('começa no modo simples', e.ajustes.modo === 'simples');
  // três itens que não são de build nenhuma: só valor de mercado, com os filtros deles
  const cola2 = async (t) => { await j.rota('precos'); await j.js(`document.querySelector('.ent textarea').value = ${JSON.stringify(t)}`); await clica('.ent button'); await j.ate(`document.querySelector('f-filtros') && !document.querySelector('.recado .gira')`, 15000); await espera(250); };
  await cola2(WAYSTONE); ve('waystone: só valor, com o tier marcado', (await j.js(`document.querySelectorAll('f-avaliacao [role=tab]').length`)) === 0 && (await texto('.caixa.ligada')).includes('Tier') && (await j.js(`document.querySelector('.caixa.ligada input.num').value`)) === '15', await texto('.caixa.ligada')); await j.foto(`${pasta}/preco-waystone.png`);
  await cola2(ANEL); ve('anel: três abas', (await j.js(`document.querySelectorAll('f-avaliacao [role=tab]').length`)) === 3); ve('simples mostra só o que está marcado', await j.js(`[...document.querySelectorAll('.linha')].every((x) => x.classList.contains('ligada'))`) && (await texto('.dobra')).includes('escolhidos'), (await texto('.dobra')).replace(/\n/g, ' '));
  const antes = await j.js(`document.querySelectorAll('.linha').length`); await clica('.dobra'); await espera(150); ve('a seta mostra o resto', (await j.js(`document.querySelectorAll('.linha').length`)) > antes); await j.foto(`${pasta}/preco-anel.png`);
  await clica('f-avaliacao [role=tab]', 'Potencial'); await j.ate(`document.querySelector('f-craft .acoes')`, 8000); ve('crafting: espaço livre e moedas em inglês', (await texto('f-craft')).includes('livre') && (await texto('f-craft')).includes('Exalted Orb'), (await texto('f-craft header')).replace(/\n/g, ' ')); await j.foto(`${pasta}/craft-anel.png`);
  await clica('f-avaliacao [role=tab]', 'Na sua build'); await j.ate(`document.querySelector('f-resultado f-mudancas')`, 20000); await j.foto(`${pasta}/build-anel.png`);
  const pts = () => j.js(`document.querySelector('f-resultado .pct strong')?.innerText`), g1 = await pts();
  await j.pede('build.ajusta', { objetivo: { id: 'vida', pesos: { vida: 1 }, minimos: {} } }); await espera(1500); const g2 = await pts(); ve('outro objetivo, outra nota', g1 !== g2 && (await texto('f-resultado .pct')).includes('vida'), g1 + ' e ' + g2);
  await j.pede('build.ajusta', { objetivo: { id: 'vida', pesos: { vida: 1 }, minimos: { movimento: 500 } } }); await espera(800);
  await j.pede('build.ajusta', { objetivo: { id: 'dano', pesos: { dps: 1 }, minimos: {} } });
  // o resto do roteiro usa tudo que existe
  await j.pede('ajustes.muda', { modo: 'avancado' }); await espera(200);
  // melhorar
  await j.rota('melhorar'); ve('melhorar começa em todas as peças', (await texto('.espacos [aria-pressed=true]')).includes('Todas as peças')); await clica('.espacos button', 'Arma'); ve('os filtros começam recolhidos, com o resumo à vista', (await texto('.filtros summary')).includes('75%') && !(await j.js(`document.querySelector('.filtros').open`))); await clica('.filtros summary'); await espera(150); const cola = async (t) => { await j.js(`(() => { const t = document.querySelector('.cola textarea'); t.value = ${JSON.stringify(t)}; t.dispatchEvent(new Event('paste')); })()`); await espera(300); await j.ate(`forja.pede('melhora.estado', null).then((e) => e.etapa === 'pronto')`, 40000); await espera(250); };
  const com = (n, p) => item.replace(/^(.*\n.*\n)([^\n]+)/, `$1Peça ${n}`) + `\n--------\nNote: ~price ${p}`;
  await cola([com('A', '2 divine'), com('B', '30 exalted'), com('C', '5 chaos')].join('\n\n')); await cola(item.replace(/\d+% increased Physical Damage/, '20% increased Physical Damage'));
  const linhas = () => j.js(`[...document.querySelectorAll('f-resultados [role=option]')].map((r) => r.querySelector('.nome b').innerText + ' | ' + r.querySelector('.ganhou').innerText + ' | ' + (r.querySelector('f-moeda')?.ariaLabel ?? r.querySelector('.preco').innerText))`);
  const anuncios = async () => (await j.pede('melhora.estado')).itens.length;
  await poe('select[aria-label="De onde"]', 'anuncios'); await espera(150); let l = await linhas(); ve('anúncios na lista', l.length === 4 && (await anuncios()) === 4, '\n     ' + l.join('\n     '));
  await cola(com('A', '1 divine')); ve('a mesma peça não repete, só muda o preço', (await anuncios()) === 4 && (await linhas()).some((x) => x.includes('Peça A') && x.includes('1 Divine')), (await linhas()).find((x) => x.includes('Peça A')));
  await poe('select[aria-label="Ordenar por"]', 'barato'); await espera(200); l = await linhas(); ve('menor preço primeiro, sem preço no fim', l[3].includes('sem preço') && !l[0].includes('Divine'), l.join(' / '));
  await poe('select[aria-label="Ordenar por"]', 'build'); await espera(150); await clica('f-resultados [role=option]'); await espera(200); ve('peça escolhida mostra a troca', /Seu item[\s\S]*Novo item[\s\S]*DPS/i.test(await texto('.impacto'))); await clica('.impacto button', 'Ver detalhes'); await espera(400); ve('Ver detalhes abre a comparação completa', /Em uso[\s\S]*DPS da arma[\s\S]*Nova/.test(await texto('.peca'))); await j.foto(`${pasta}/upgrader-aberto.png`);
  ve('ganho mínimo impossível esconde', (await poe('f-resultados input.min', '9999', 'input'), await espera(150), (await linhas()).length === 0)); await poe('f-resultados input.min', '', 'input'); await espera(150); ve('campo vazio mostra de novo', (await linhas()).length === 4);
  for (const v of ['', '-5', '99999999999', 'abc']) { const r = await poe('input[aria-label="Preço máximo"]', v); ve(`preço máximo com "${v}" vira valor válido`, Number.isFinite(+r) && +r >= 0 && +r <= 1e6, r || 'sem limite'); }
  await poe('input[aria-label="Preço máximo"]', '7'); await espera(500); ve('filtro fica gravado na build', (await est()).perfil.filtros?.teto === 7, JSON.stringify((await est()).perfil.filtros)); await clica('.compra button', 'Filtros recomendados'); await espera(500); ve('filtros recomendados voltam', !(await est()).perfil.filtros?.teto);
  await j.pede('build.ajusta', { cenario: 'mapa' }); await espera(300); await calmo(); await j.ate(`forja.pede('melhora.estado', null).then((e) => e.etapa === 'pronto' && !e.velhos && e.itens.length === 4)`, 40000); ve('mudou a build, os anúncios são refeitos sozinhos', true);
  await j.ate(`!/^Calculando/.test(document.querySelector('.compra [role=status]').innerText)`, 60000); ve('únicos calculados com preço', /\d+ (trocas por )?únicos calculad/.test(await texto('.compra [role=status]')), await texto('.compra [role=status]')); await poe('select[aria-label="De onde"]', '');
  await j.ate(`document.querySelectorAll('select.papel').length > 5`, 40000); const at = await j.js(`document.querySelectorAll('select.papel').length`); ve('atributos calculados sozinhos', at > 5, at);
  await poe('select.papel', 'exige'); await espera(300); ve('atributo obrigatório aparece no resumo', (await texto('.acha')).includes('Atributos obrigatórios: 1')); await poe('select.papel', 'conta');

  // objetivo e mínimo pela tela
  const titulos = () => j.js(`document.querySelector('.acha thead').innerText`), t1 = await titulos(); await poe('select[aria-label="Objetivo"]', 'sobrevivencia'); await espera(500); await j.ate(`!document.querySelector('.recado .gira')`, 40000); await espera(300); const t2 = await titulos(); ve('objetivo muda as colunas', t1 !== t2, t2.replace(/\s+/g, ' '));
  await clica('f-objetivo button', 'Pesos'); await espera(150); await poe('select[aria-label="Exigir um mínimo"]', 'movimento'); await espera(400); await poe('f-objetivo input[aria-label^="Mínimo de"]', '900'); await espera(600); await j.ate(`!document.querySelector('.recado .gira')`, 40000); e = await est(); ve('mínimo fica gravado na build', e.perfil.objetivo.minimos.movimento === 900 && e.perfil.objetivo.id === 'sobrevivencia', JSON.stringify(e.perfil.objetivo.minimos)); await j.foto(`${pasta}/objetivo-aberto.png`);
  await clica('button[aria-label^="Tirar"][aria-label*="ovimento"]'); await espera(300); await poe('select[aria-label="Objetivo"]', 'dano'); await espera(500); await j.ate(`!document.querySelector('.recado .gira')`, 40000);
  await clica('.espacos button', 'Capacete'); await j.ate(`document.querySelector('.acha tbody tr')`, 40000); ve('trocar de peça refaz a conta', (await texto('.uso')).length > 20 ); await j.foto(`${pasta}/upgrader-atributos.png`);
  // ajustes com valor ruim
  await j.rota('ajustes'); for (const v of ['', '-3', '9999']) { await poe('.regua input', v); await espera(120); } e = await est(); ve('régua aceita só o que vale', Number.isFinite(e.ajustes.regua.excelente) && e.ajustes.regua.excelente <= 1000, e.ajustes.regua.excelente); ve('sem aviso de pedido inválido', !(await texto('.recado')).includes('inválido'), await texto('.recado'));
  await j.pede('ajustes.muda', { regua: { ...e.ajustes.regua, excelente: 25 } });
  // comparar: lixo, vazio e item de verdade
  await j.rota('comparar'); const comp = async (t) => { await j.js(`document.querySelector('textarea').value = ${JSON.stringify(t)}`); await clica('button', 'Comparar'); await espera(400); await j.ate(`!/Fazendo a conta|Lendo o item/.test(document.querySelector('f-avaliacao')?.innerText ?? '')`, 20000); await espera(150); };
  for (const t of ['', 'isto não é um item', 'x'.repeat(5000)]) { await comp(t); const r = t ? await texto('f-avaliacao') : await texto('.recado'); ve(`comparar "${t.slice(0, 12)}" avisa`, r.length > 5 && !/undefined/.test(r), r.replace(/\n/g, ' ')); }
  await comp(item); ve('compara', (await texto('f-resultado')).includes('DPS')); await j.foto(`${pasta}/comparar-item.png`);
  // preço
  await j.rota('precos'); await espera(300); await j.js(`document.querySelector('.ent textarea').value = ${JSON.stringify(item)}`); await clica('.ent button'); await espera(1200); ve('preço do raro mostra os filtros', (await texto('f-vista-preco')).includes('Filtros do item'));
  const conta = async () => parseInt(await texto('.dobra .aux')), c0 = await conta(), min = () => j.js(`document.querySelector('.linha input[aria-label^="Mínimo"]').value`), m0 = await min();
  await clica('.linha:not(.ligada) input[type=checkbox]'); await espera(100); ve('marcar um filtro conta', (await conta()) === c0 + 1);
  await clica('.grupo button', 'Ampla'); await espera(100); const m1 = +(await min()); ve('ampla baixa o mínimo em 10%', Math.abs(m1 - m0 * 0.9) < 0.11, m0 + ' para ' + m1); await clica('.grupo button', 'Exata'); await espera(100); ve('exata volta', (await min()) === m0);
  await poe('.linha input[aria-label^="Mínimo"]', 'abc', 'input'); await espera(100); ve('texto no lugar de número não estraga', !(await texto('f-filtros')).includes('NaN'));
  await poe('.q', '40'); await espera(400); await j.ate(`!document.querySelector('.q').disabled`); ve('qualidade refaz o DPS', +(await min()) > +m0, m0 + ' para ' + (await min()));
  await clica('.estado', 'Corrompido'); await espera(100); ve('corrompido troca de não para sim', (await texto('.estado')).includes('sim'));
  // idioma dos itens
  await j.pede('ajustes.muda', { itensEm: 'pt' }); await espera(300); await calmo(); const pt = (await est()).resumo.pecas.Helmet.linhas.map((x) => x.pt).join(); await j.pede('ajustes.muda', { itensEm: 'en' }); await espera(300); await calmo(); const en = (await est()).resumo.pecas.Helmet.linhas.map((x) => x.pt).join(); ve('idioma dos itens troca', pt !== en, en.slice(0, 60)); await j.foto(`${pasta}/preco-item.png`);
  // imagens: chegam em todas as telas, a moeda se escolhe pela lista, e desligar tira tudo sem deixar imagem quebrada
  const figs = () => j.js(`(() => { const f = [...document.querySelectorAll('main f-arte')].filter((x) => x.getBoundingClientRect().top < innerHeight && x.offsetParent); return { n: f.length, falta: f.filter((x) => x.classList.contains('falta')).length, quebrada: f.filter((x) => { const i = x.querySelector('img'); return i && i.offsetParent && i.complete && !i.naturalWidth && !x.classList.contains('falta'); }).length, indo: f.filter((x) => { const i = x.querySelector('img'); return i && !i.complete; }).length }; })()`);
  for (const r of ['resumo', 'equipamento', 'gemas', 'melhorar', 'precos']) { await j.rota(r); await espera(300); for (let i = 0; i < 40 && (await figs()).indo; i++) await espera(250); const f = await figs(); ve(`imagens em ${r}`, f.n > 3 && !f.falta && !f.quebrada && !f.indo, JSON.stringify(f)); }
  // resistências protegidas e versão
  await j.rota('melhorar'); await espera(300); const res = async () => (await j.pede('estado')).perfil.filtros?.resist ?? null, caixa = (n) => j.js(`[...document.querySelectorAll('.resist input[type=checkbox]')][${n}].click()`);
  ve('fogo, frio e raio vêm marcados em 75, caos não', await j.js(`JSON.stringify([...document.querySelectorAll('.resist .fila')].map((x) => [x.querySelector('[type=checkbox]').checked, x.querySelector('[type=number]').value]).slice(0, 3)) === '[[true,"75"],[true,"75"],[true,"75"]]' && !document.querySelectorAll('.resist [type=checkbox]')[3].checked`));
  await caixa(3); await espera(500); const caos = await res(); ve('marcar o caos protege o que a build tem', caos?.chaos != null && caos.fire === 75, JSON.stringify(caos)); await caixa(3); await espera(400); ve('e desmarcar solta', (await res())?.chaos === null);
  ve('a versão aparece no pé do menu', (await texto('.versao')).includes((await j.pede('versao.estado')).atual)); await j.rota('ajustes'); const pub = (await j.pede('versao.estado')).publicada; ve(pub ? 'projeto publicado: a tela oferece procurar versão nova' : 'sem projeto publicado, a tela diz e não oferece botão', (await texto('main')).includes('ainda não foi publicada') === !pub && (await texto('main')).includes('Procurar agora') === pub);
  ve('quem acabou de instalar não vê as novidades sozinhas', !(await j.js(`!!document.querySelector('dialog[open]')`))); await clica('main .bt', 'O que há de novo?'); await espera(300); ve('e elas abrem pelos Ajustes, na versão em uso', (await texto('dialog[open] h1')).includes((await j.pede('versao.estado')).atual)); await clica('dialog nav button:last-child'); await espera(200); ve('dá para ler uma versão antiga', (await texto('dialog h1')).includes('0.1.0')); await clica('dialog footer .bt', 'Entendi'); await espera(200); ve('e fechar', !(await j.js(`!!document.querySelector('dialog[open]')`)));
  await j.rota('melhorar'); await espera(300); await clica('f-escolhe-moeda [role=option]', 'Exalted'); await espera(200); ve('escolhe a moeda pela lista', (await texto('f-escolhe-moeda .abre')).includes('Exalted Orb')); await clica('f-escolhe-moeda [role=option]', 'Divine');
  await j.pede('ajustes.muda', { imagens: false }); await j.rota('equipamento'); await espera(400); ve('desligar tira as imagens e mantém os espaços', (await j.js(`document.querySelectorAll('main f-arte img').length`)) === 0 && (await figs()).n > 3); await j.foto(`${pasta}/sem-imagens.png`); await j.pede('ajustes.muda', { imagens: true });
  // trocar de tela começa do alto, e o item ativo do menu fica à vista mesmo em janela baixa
  await j.tamanho(1100, 640); await j.rota('diferencas'); await espera(300); await j.js(`document.querySelector('main').scrollTop = 400`); await j.rota('sobre'); await espera(300);
  ve('tela nova começa do alto, com o menu à vista', await j.js(`document.querySelector('main').scrollTop === 0 && document.querySelector('nav a.aqui').getBoundingClientRect().bottom <= document.querySelector('nav .rola').getBoundingClientRect().bottom + 1`)); await j.tamanho(1920, 1080);
  // menu, histórico e todas as telas sem "NaN", "undefined" ou "Infinity"
  await clica('.encolhe'); await espera(200); ve('menu encolhe e guarda', (await est()).ajustes.menuCurto); await j.foto(`${pasta}/menu-curto.png`); await clica('.encolhe'); await espera(200);
  for (const r of ['resumo', 'equipamento', 'gemas', 'arvore', 'numeros', 'builds', 'referencia', 'diferencas', 'progressao', 'comparar', 'melhorar', 'precos', 'historico', 'overlay', 'ajustes', 'sobre']) { await j.rota(r); const t = await texto('main'); if (/NaN|undefined|Infinity|\[object|null/.test(t) || !t.trim()) ve('texto de ' + r, false, t.match(/.{0,30}(NaN|undefined|Infinity|\[object|null).{0,20}/)?.[0]); }
  ve('nenhum erro nas telas', !j.erros.length, j.erros.join('\n').slice(0, 800));
} catch (e) { ve('roteiro', false, e.message.slice(0, 600)); } finally { await app.fecha(); }
console.log(ruim ? ruim + ' problema(s)' : 'tudo certo'); process.exit(ruim ? 1 : 0);
