// Fotografa o painel do jogo com o vidro de verdade, por cima de fundos de teste, sem precisar do jogo. A janela aparece por alguns segundos na tela.
// Só o vidro do Windows entra na foto da tela, por isso aqui não serve a foto da página. Uso: node ferramentas/fotos-vidro.mjs <pasta com usuario/> <item.txt> [fundo.png] [nivel,nivel]
import { readFileSync, writeFileSync } from 'node:fs';
import { abre, espera } from './dirige.mjs';
const [pasta, arq, fundo = '', niveis = 'economico,equilibrado,premium'] = process.argv.slice(2), porta = +(process.env.PORTA || 9445);
const NIVEL = { economico: [{ janela: 0, painel: 0, vidro: false, efeitos: 0, sombras: false }, false], equilibrado: [{ janela: 0, painel: 32, vidro: true, efeitos: 60, sombras: true }, true], premium: [{ janela: 14, painel: 44, vidro: true, efeitos: 100, sombras: true }, true] };
const FUNDOS = { claro: 'linear-gradient(120deg,#fff,#e9e4d8 60%,#fff)', escuro: 'linear-gradient(120deg,#07080b,#15181f)', cheio: 'repeating-linear-gradient(45deg,#d8c28a 0 14px,#5a2a1c 14px 30px,#101a2c 30px 44px,#6f8f5a 44px 60px)', ...(fundo ? { cena: `center/cover url(data:image/${fundo.split('.').pop()};base64,${readFileSync(fundo).toString('base64')})` } : {}) };
const app = await abre({ usuario: pasta + '/usuario', porta, args: [`--inspect=${porta + 100}`, '.'] });
let ws;
try {
  const j = await app.liga('index.html');
  await j.ate('forja.pede("estado", null).then((e) => !e.calculando && !!e.resumo)');
  const comp = await j.pede('item.compara', { texto: readFileSync(arq, 'utf8') });
  const antes = (await j.pede('estado')).ajustes;
  await j.pede('ajustes.muda', { modoPainel: 'completo' });
  await j.pede('painel.mostra', { acao: 'build' });
  const p = await app.liga('#/painel');
  await p.ate('!!document.querySelector("f-vista-geral")', 10000);
  // o processo principal, para pôr o fundo atrás e fotografar o que o Windows compôs
  const [alvo] = await fetch(`http://127.0.0.1:${porta + 100}/json`).then((r) => r.json());
  ws = new WebSocket(alvo.webSocketDebuggerUrl); await new Promise((ok) => (ws.onopen = ok));
  let n = 0; const esp = new Map(); ws.onmessage = (m) => { const r = JSON.parse(m.data); esp.get(r.id)?.(r); };
  const main = (expression) => new Promise((ok, ruim) => { const id = ++n; esp.set(id, (r) => (r.result?.exceptionDetails ? ruim(new Error(r.result.exceptionDetails.exception?.description)) : ok(r.result?.result?.value))); ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: `(async()=>{const {BrowserWindow:B,desktopCapturer:D,screen:T}=process.mainModule.require('electron');const w=B.getAllWindows().find((x)=>x.getTitle().includes('painel'));${expression}})()`, awaitPromise: true, returnByValue: true } })); });
  await main(`const a=T.getPrimaryDisplay().bounds;const f=globalThis.fundo=new B({...a,frame:false,focusable:false,skipTaskbar:true,alwaysOnTop:true,show:false});f.setAlwaysOnTop(true,'screen-saver');await f.loadURL('data:text/html,<body style=margin:0>');f.showInactive();w.moveTop()`);
  const foto = async (nome, folga = 60) => { const b64 = await main(`w.moveTop();const d=T.getPrimaryDisplay(),s=d.scaleFactor,b=w.getBounds();const c=await D.getSources({types:['screen'],thumbnailSize:{width:Math.round(d.size.width*s),height:Math.round(d.size.height*s)}});const x=Math.max(0,b.x-${folga}),y=Math.max(0,b.y-${folga});return c[0].thumbnail.crop({x:Math.round(x*s),y:Math.round(y*s),width:Math.round(Math.min(d.size.width-x,b.width+2*${folga})*s),height:Math.round(Math.min(d.size.height-y,b.height+2*${folga})*s)}).toPNG().toString('base64')`); writeFileSync(`${pasta}/${nome}.png`, Buffer.from(b64, 'base64')); };
  const pinta = (f) => main(`await globalThis.fundo.webContents.executeJavaScript(${JSON.stringify(`document.body.style.cssText=${JSON.stringify('margin:0;height:100vh;background:' + f)};0`)})`);
  const poe = (a) => main(`w.setBounds({x:900,y:80,width:460,height:${a}})`);
  for (const nv of niveis.split(',')) {
    await j.pede('ajustes.muda', { aparencia: NIVEL[nv][0], animar: NIVEL[nv][1] });
    await main(`w.webContents.send('evento','cena',${JSON.stringify({ tipo: 'comparar', comp, origem: { de: 'copia', duvidas: [] }, ms: 40 })})`);
    // o tamanho que a comparação tem no jogo
    await poe(200); await espera(300); await poe(await p.js('document.querySelector("header").offsetHeight + document.querySelector("main").scrollHeight + 2'));
    for (const [nome, f] of Object.entries(FUNDOS)) { await pinta(f); await espera(450); await foto(`vidro-${nv}-${nome}`); }
  }
  await main(`w.webContents.send('evento','cena',{tipo:'build',aba:'geral'})`); await espera(500); await j.pede('painel.mostra', { acao: 'build' }); await espera(500); await foto('vidro-build', 30); await poe(860); await espera(400); await foto('vidro-build-estreito', 30);
  await p.js('document.querySelector("main").scrollTop'); await j.pede('ajustes.muda', { aparencia: antes.aparencia, animar: antes.animar });
  console.log('erros', j.erros, p.erros);
} finally { ws?.close(); await app.fecha(); if (app.log()) console.log(app.log().split('\n').filter((x) => !/listening|inspector/i.test(x)).join('\n').slice(0, 800)); } process.exit(0);
