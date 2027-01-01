// Abre todas as telas em vários monitores e escalas do Windows e procura coisa cortada ou vazando. Uso: node ferramentas/tamanhos.mjs <pasta com usuario/> [parte/de quantas, como 1/3: cada parte com a sua pasta] [só estas telas, com vírgula]
import { abre, espera } from './dirige.mjs';
const [pasta, parte = '1/1', so = ''] = process.argv.slice(2), [qual, quantas] = parte.split('/').map(Number);
const TELAS = [[1366, 768], [1920, 1080], [2560, 1440], [3440, 1440], [3840, 2160]], ESCALAS = [1, 1.25, 1.5, 1.75, 2];
const ROTAS = ['agora', 'resumo', 'montar?passo=quem', 'montar?passo=pecas', 'montar?passo=skills', 'montar?passo=passivas', 'montar?passo=bonus', 'montar?passo=pronto', 'importar', 'equipamento', 'gemas', 'gemas?testar=principal', 'arvore', 'numeros', 'builds', 'referencia', 'diferencas', 'progressao', 'comparar', 'melhorar', 'runas', 'precos', 'historico', 'craft', 'currency', 'tempos', 'atlas', 'rota', 'farm', 'passos', 'navegar', 'templo', 'overlay', 'ajustes', 'sobre'].filter((r) => !so || so.split(',').includes(r));
const FOTO = new Set(['agora', 'farm', 'passos', 'navegar', 'craft', 'runas', 'currency', 'tempos', 'atlas', 'rota', 'templo', 'resumo', 'melhorar', 'equipamento', 'gemas']);
// vazou: passa da largura da tela sem ser dentro de uma área que rola. cortado: texto maior que a caixa sem reticências.
const MEDE = `(() => { const l = innerWidth, z = +document.documentElement.style.zoom || 1, ruim = []; const m = document.querySelector('main');
  if (m.scrollWidth > m.clientWidth + 1) ruim.push('a tela rola para o lado: ' + (m.scrollWidth - m.clientWidth));
  for (const e of document.querySelectorAll('body *')) { const r = e.getBoundingClientRect(); if (!r.width || !r.height || e.closest('.rolagem, canvas, option')) continue; if (r.right > l + 2) ruim.push('vazou ' + e.tagName + '.' + e.className + ' ' + Math.round(r.right - l)); const c = getComputedStyle(e); if (e.children.length === 0 && e.textContent.trim() && c.overflowX !== 'visible' && c.textOverflow !== 'ellipsis' && !['TEXTAREA', 'SELECT', 'INPUT'].includes(e.tagName) && e.scrollWidth > e.clientWidth + 2) ruim.push('cortado ' + e.tagName + ' ' + e.textContent.slice(0, 30)); if (['BUTTON', 'TH'].includes(e.tagName) && e.scrollWidth > e.clientWidth + 2) ruim.push('apertado ' + e.textContent.trim().slice(0, 30)); }
  return [...new Set(ruim)].slice(0, 6); })()`;
const app = await abre({ usuario: pasta + '/usuario', porta: 9665 + qual }); let n = 0, achou = 0;
try {
  const j = await app.liga('index.html'); await j.ate('forja.pede("estado", null).then((e) => !e.calculando && !!e.resumo)', 40000);
  const vistos = new Set();
  for (const [l, a] of [...TELAS.flatMap(([l, a]) => ESCALAS.map((e) => [l / e, a / e, e])), [1100, 640, 1]].map(([l, a, e]) => [Math.round(l), Math.round(a), e ?? 1])) {
    if (vistos.has(l + 'x' + a)) continue; vistos.add(l + 'x' + a); if (vistos.size % quantas !== qual - 1) continue;
    await j.tamanho(l, a, 1);
    await j.js(`location.hash = '#/ajustes'`); await espera(90); await j.js(`document.querySelector('dialog[open]') || [...document.querySelectorAll('main .bt')].find((b) => b.textContent.includes('O que há de novo')).click()`); await espera(150);
    const nov = await j.js(`(() => { const d = document.querySelector('dialog[open]'), r = d.getBoundingClientRect(); return r.top < 0 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight ? ['a janela sai da tela'] : ${MEDE}; })()`); if (nov.length) { achou++; console.log(l + 'x' + a, 'novidades', nov.join('; ')); } await j.js(`document.querySelector('dialog').close()`);
    for (const r of ROTAS) { await j.js(`location.hash = '#/${r}'`); await espera(90); const x = await j.js(MEDE); n++; if (x.length) { achou++; console.log(l + 'x' + a, r, x.join('; ')); } if (FOTO.has(r) && [683, 1093, 1366, 1920, 3440, 3840].includes(l)) await j.foto(`${pasta}/${r}-${l}.png`); }
  }
  console.log(`${n / ROTAS.length} de ${vistos.size} tamanhos, ${n} telas medidas, ${achou} com defeito`, 'erros', j.erros);
} finally { await app.fecha(); } process.exit(achou ? 1 : 0);
