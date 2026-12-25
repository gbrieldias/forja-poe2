// Quem escolhe "Importar uma build pronta" na primeira tela: passa por cada lugar, cola o link de um guia (Maxroll ou Mobalytics), escolhe a fase e chega no resumo.
// Uso: node ferramentas/importar.mjs <pasta limpa> <link público do guia> [largura altura]. Baixa o guia uma vez só. As fotos ficam em <pasta>/fotos.
import { mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { abre, espera } from './dirige.mjs';
const [pasta, link, l = 1100, a = 640] = process.argv.slice(2), P = path.resolve(pasta), F = (n) => path.join(P, 'fotos', `${n}.png`);
if (!/^https:\/\/(maxroll\.gg\/poe2|mobalytics\.gg\/poe-2)\//.test(link ?? '')) throw new Error('Falta o link do guia.');
mkdirSync(path.join(P, 'pob'), { recursive: true }); rmSync(path.join(P, 'usuario'), { recursive: true, force: true });
let ruim = 0; const ok = (c, t) => { console.log(c ? 'ok   ' : 'FALHA', t); if (!c) ruim++; };
const app = await abre({ usuario: path.join(P, 'usuario'), porta: 9800 + (+l % 90), env: { FORJA_POB: path.join(P, 'pob') } });
try {
  const j = await app.liga('index.html'); await j.tamanho(+l, +a);
  const clica = (sel, texto = '') => j.js(`(() => { const e = [...document.querySelectorAll(${JSON.stringify(sel)})].find((x) => x.textContent.includes(${JSON.stringify(texto)}) && !x.disabled); e?.click(); return !!e; })()`);
  const tem = (t) => j.js(`document.querySelector('main').innerText.includes(${JSON.stringify(t)})`), est = () => j.pede('estado');
  const cola = async (t) => { await j.js(`(() => { document.querySelector('f-trazer textarea').value = ${JSON.stringify(t)}; })()`); await clica('f-trazer button', 'Carregar build'); };
  await j.ate(`!!document.querySelector('main .gr')`); await espera(500); await j.foto(F('1-comeco'));
  ok(await clica('.gr', 'Importar uma build pronta'), 'segundo caminho'); await j.ate(`!!document.querySelector('f-importar')`);
  for (const d of ['poe.ninja', 'Path of Building', 'Maxroll', 'Mobalytics', 'Outros']) { ok(await clica('[aria-label="De onde vem a build"] button', d), d); await espera(200); await j.foto(F(`2-${d.replace(/\W/g, '')}`)); }
  await cola('https://exemplo.com/abc'); await espera(700); ok(!(await est()).perfil, 'link desconhecido é recusado'); await j.foto(F('3-recusado'));
  await clica('[aria-label="De onde vem a build"] button', link.includes('mobalytics') ? 'Mobalytics' : 'Maxroll'); await cola(link);
  await j.ate(`!!document.querySelector('.fases li') || !!document.querySelector('.topo .quem')`, 90000); await espera(300); await j.foto(F('4-fases'));
  const n = await j.js(`document.querySelectorAll('.fases li').length`); if (n) { ok(!(await est()).perfil, `${n} fases, e nada entra antes da escolha`); await j.js(`[...document.querySelectorAll('.fases li button')].at(-1).click()`); }
  await j.ate(`forja.pede('estado', null).then((e) => !e.calculando && !!e.resumo)`, 60000); await espera(900); const e = await est(); await j.foto(F('5-resumo'));
  ok(e.perfil.origem.tipo === 'guia' && Object.keys(e.resumo.pecas).length > 0 && await tem(e.perfil.nome), `${e.perfil.nome}: ${e.resumo.asc}, ${Object.keys(e.resumo.pecas).length} peças, ${Math.round(e.resumo.conta?.dps ?? 0)} DPS, avisos ${e.perfil.avisos.length}`);
  await j.js(`document.querySelector('details.faixa')?.setAttribute('open', '')`); await espera(200); await j.foto(F('6-avisos')); await j.rota('builds'); await espera(400); await j.foto(F('7-builds')); await j.rota('arvore'); await espera(900); await j.foto(F('8-arvore'));
  const outros = j.erros.filter((x) => !x.includes('/arte-jogo/')); ok(!outros.length, 'sem erro na tela ' + outros.join(' | ').slice(0, 400));
} catch (e) { console.log('FALHA', e.stack, app.log().slice(-1500)); ruim++; } finally { await app.fecha(); }
console.log(ruim ? `${ruim} falhas` : 'tudo certo'); process.exit(ruim ? 1 : 0);
