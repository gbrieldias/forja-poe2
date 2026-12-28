// Fotografa o quadro do que fazer agora sobre fundos claro, escuro e cheio, sem precisar do jogo. Uso: node ferramentas/fotos-agora.mjs <pasta com usuario/>
import { abre, espera } from './dirige.mjs';
const [pasta] = process.argv.slice(2);
const app = await abre({ usuario: pasta + '/usuario', porta: +(process.env.PORTA || 9447) });
try {
  const j = await app.liga('index.html');
  await j.ate('forja.pede("estado", null).then((e) => !e.calculando)');
  await j.js('location.hash = "#/agora-jogo"');
  await j.ate('!!document.querySelector("f-agora-jogo section")');
  const agora = { abre: true, mini: false, x: 0.012, y: 0.2 };
  await j.pede('ajustes.muda', { agora });
  const foto = async (nome, fundo) => { await j.js(`document.documentElement.style.background = ${JSON.stringify(fundo)}`); await espera(350); await j.foto(`${pasta}/${nome}.png`); };
  const alto = () => j.js('Math.ceil(document.querySelector("f-agora-jogo section").getBoundingClientRect().height)');
  for (const [nome, l] of [['1080', 300], ['1440', 400]]) {
    await j.tamanho(l, 700); await espera(500);
    for (const [i, aba] of ['agora', 'avisos'].entries()) { await j.js(`document.querySelectorAll("[role=tab]")[${i}].click()`); await foto(`${aba}-${nome}-escuro`, '#1d1a17'); if (l === 300) await foto(`${aba}-${nome}-claro`, 'repeating-linear-gradient(45deg, #c9b18a 0 12px, #8f7a58 12px 24px)'); console.log(aba, nome, await alto()); }
  }
  await j.pede('ajustes.muda', { agora: { ...agora, mini: true } }); await j.tamanho(300, 60); await foto('mini', '#1d1a17');
  await j.pede('ajustes.muda', { agora }); await j.js('location.hash = "#/overlay"'); await j.tamanho(1440, 940); await foto('ajustes', '');
  console.log(await j.js('document.body.innerText.length'), 'erros', j.erros);
} finally { await app.fecha(); if (app.log()) console.log(app.log().slice(0, 600)); } process.exit(0);
