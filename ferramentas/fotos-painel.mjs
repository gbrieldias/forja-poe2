// Fotografa os painéis que aparecem por cima do jogo, sem precisar do jogo. Uso: node ferramentas/fotos-painel.mjs <pasta com usuario/> [largura altura]
import { abre, espera } from './dirige.mjs';
const [pasta, l = '760', a = '860'] = process.argv.slice(2);
const app = await abre({ usuario: pasta + '/usuario', porta: +(process.env.PORTA || 9444) });
try {
  const j = await app.liga('index.html');
  await j.ate('forja.pede("estado", null).then((e) => !e.calculando && (!!e.resumo || !!e.erro))');
  await j.pede('ajustes.muda', { modoPainel: 'completo' });
  await j.pede('painel.mostra', { acao: 'build' });
  const p = await app.liga('#/painel');
  await p.ate('!!document.querySelector("main *")');
  await p.tamanho(+l, +a);
  const abas = await p.js('[...document.querySelectorAll("[role=tab]")].length');
  for (let i = 0; i < abas; i++) { await p.js(`document.querySelectorAll("[role=tab]")[${i}]?.click()`); await espera(500); await p.foto(`${pasta}/painel-${i}.png`); }
  await j.pede('ajustes.muda', { modoPainel: 'compacto' }); await espera(500); await p.tamanho(380, 420); await p.foto(`${pasta}/painel-compacto.png`);
  await j.pede('ajustes.muda', { modoPainel: 'completo' });
  await j.pede('painel.fecha');
  await j.js('location.hash = "#/arvore-jogo"'); await j.tamanho(1920, 1080); await espera(1500); await j.js('document.body.style.background = "#3a3a3a"'); await j.foto(`${pasta}/arvore-jogo.png`);
  console.log('erros', j.erros, p.erros);
} finally { await app.fecha(); if (app.log()) console.log(app.log().slice(0, 800)); } process.exit(0);
