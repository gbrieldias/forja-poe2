// O painel no jogo com o mouse e o teclado de verdade: digita num campo, escolhe numa lista, troca de aba e arrasta. Usa o mouse: só com o PC parado, e para sozinho se alguém mexer.
// Uso: node ferramentas/testa-campo.mjs <pasta com usuario/ e uma build> <jogo-falso.exe> [exe da Forja]
import koffi from 'koffi';
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { abre, espera } from './dirige.mjs';
const [pasta, falso, exe] = process.argv.slice(2), ctl = path.resolve(pasta, 'tela.txt'), u = koffi.load('user32.dll');
koffi.struct('RC', { l: 'int32_t', t: 'int32_t', r: 'int32_t', b: 'int32_t' }); koffi.struct('PT', { x: 'int32_t', y: 'int32_t' }); koffi.struct('LI', { s: 'uint32_t', t: 'uint32_t' });
const f = (s) => u.func(s), Ache = f('intptr_t __stdcall FindWindowW(str16 c, str16 t)'), Frente = f('intptr_t __stdcall GetForegroundWindow()'), Poe = f('bool __stdcall SetForegroundWindow(intptr_t h)'), Mostra = f('bool __stdcall ShowWindow(intptr_t h, int c)');
const Lugar = f('bool __stdcall GetWindowRect(intptr_t h, _Out_ RC* r)'), Vai = f('bool __stdcall SetCursorPos(int x, int y)'), Onde = f('bool __stdcall GetCursorPos(_Out_ PT* p)'), M = f('void __stdcall mouse_event(uint32_t f, uint32_t x, uint32_t y, uint32_t d, uintptr_t e)'), K = f('void __stdcall keybd_event(uint8_t k, uint8_t s, uint32_t f, uintptr_t e)');
const Ult = f('bool __stdcall GetLastInputInfo(_Inout_ LI* l)'), Tique = koffi.load('kernel32.dll').func('uint32_t __stdcall GetTickCount()');
f('bool __stdcall SetProcessDPIAware()')();
const li = { s: 8, t: 0 }; Ult(li); const parado = (Tique() - li.t) / 1000;
if (parado < 45 && !process.env.SEGUE) { console.log(`alguém está usando o PC (parado há ${parado.toFixed(0)} s)`); process.exit(2); }
let pos = null, ruim = 0;
const ve = (n, ok, x = '') => { if (!ok) ruim++; console.log(ok ? 'ok  ' : 'RUIM', n, x); };
const vai = (x, y) => { const p = {}; Onde(p); if (pos && Math.hypot(p.x - pos.x, p.y - pos.y) > 3) throw new Error('alguém mexeu no mouse: parei'); Vai(x, y); Onde(p); pos = { ...p }; };
const clica = async (x, y) => { vai(x, y); await espera(60); M(2, 0, 0, 0, 0); await espera(40); M(4, 0, 0, 0, 0); };
const tecla = async (k) => { K(k, 0, 0, 0); await espera(20); K(k, 0, 2, 0); await espera(60); };
writeFileSync(ctl, path.resolve('ajudante/testes/telas/espada-en-1440.png'));
const app = await abre({ usuario: pasta + '/usuario', jogo: true, porta: 9557, ...(exe ? { exe, args: [] } : {}) }), jogo = spawn(path.resolve(falso), [ctl]);
try {
  const j = await app.liga('index.html');
  await j.ate('forja.pede("estado", null).then((e) => !e.calculando && !!e.resumo)', 40000);
  await j.pede('ajustes.muda', { preso: false, modoPainel: 'completo' });
  let h = 0; for (let i = 0; i < 80 && !(h = Number(Ache(null, 'Tela falsa'))); i++) await espera(100);
  for (let i = 0; i < 8 && Number(Frente()) !== h; i++) { Mostra(h, 6); Mostra(h, 3); /* o Windows só deixa trocar a janela da frente depois de uma tecla */ await tecla(0x12); Poe(h); await espera(300); }
  if (Number(Frente()) !== h) throw new Error('não consegui pôr o jogo falso na frente');
  await espera(700); await j.pede('painel.mostra', { acao: 'build' }); await espera(1500);
  const p = await app.liga('#/painel'), w = Number(Ache(null, 'Forja PoE2, painel')), quadro = () => { const r = {}; Lugar(w, r); return r; };
  const meio = async (s, n = 0) => { const r = await p.js(`(() => { const e = document.querySelectorAll(${JSON.stringify(s)})[${n}]; if (!e) return null; const r = e.getBoundingClientRect(), z = devicePixelRatio; return [(r.x + r.width / 2) * z, (r.y + r.height / 2) * z]; })()`), q = quadro(); if (!r) throw new Error('não achei ' + s); return [Math.round(q.l + r[0]), Math.round(q.t + r[1])]; };
  const foco = () => p.js(`document.hasFocus() + ' ' + document.activeElement.tagName + ' ' + document.activeElement.value`);
  const noJogo = () => Number(Frente()) === h, est = () => j.pede('estado');
  ve('abre sem tirar a pessoa do jogo', noJogo());
  // aba: clique comum
  await clica(...await meio('nav.abas button', 4)); await espera(400);
  ve('aba troca com um clique', await p.js(`document.querySelectorAll('nav.abas button')[4].getAttribute('aria-selected') === 'true'`)); ve('e o jogo continua com o teclado', noJogo());
  await clica(...await meio('nav.abas button', 0)); await espera(400);
  // campo de número
  const campo = 'main input[type=number]', antes = await p.js(`document.querySelector('${campo}').value`), novo = antes === '12' ? '13' : '12';
  await clica(...await meio(campo)); await espera(500);
  ve('clicar no campo traz o teclado', !noJogo() && await p.js('document.hasFocus()'));
  for (const c of novo) await tecla(c.charCodeAt(0));
  await tecla(13); await espera(900);
  ve('o número digitado vale', Object.values((await est()).perfil.combate ?? {}).includes(Number(novo)), JSON.stringify((await est()).perfil.combate)); ve('Enter devolve o teclado ao jogo', noJogo());
  await j.ate('forja.pede("estado", null).then((e) => !e.calculando && !!e.resumo)', 40000);
  // muitas vezes seguidas: o Windows às vezes nega a troca de janela
  let foi = 0; const VEZES = 8, falhas = []; for (let i = 0; i < VEZES; i++) { await clica(...await meio(campo)); await espera(350); const t = !noJogo() && await p.js('document.hasFocus() && document.activeElement.tagName === "INPUT"'); if (t) foi++; else falhas.push(i + ': ' + noJogo() + ' ' + await foco()); await tecla(27); await espera(250); if (!noJogo()) falhas.push(i + ' não voltou'); }
  ve('oito cliques seguidos no campo', foi === VEZES && !falhas.length, falhas.join('; '));
  // o mesmo campo, saindo com um clique no jogo
  await clica(...await meio(campo)); await espera(500); ve('na segunda vez também', !noJogo() && await p.js('document.hasFocus()'), await foco()); for (const c of '7') await tecla(c.charCodeAt(0));
  let q = quadro(); await clica(q.l > 300 ? q.l - 150 : q.r + 150, q.b - 200); await espera(900);
  ve('sair clicando no jogo também vale', Object.values((await est()).perfil.combate ?? {}).includes(7)); ve('e o painel continua aberto', noJogo() && await j.js('forja.pede("painel.cena", null).then((c) => c?.tipo === "build")') && quadro().r > 0);
  await j.ate('forja.pede("estado", null).then((e) => !e.calculando && !!e.resumo)', 40000);
  // lista
  const era = (await est()).perfil.cenario, n = await p.js('document.querySelectorAll("main select").length');
  await clica(...await meio('main select', n - 1)); await espera(700); ve('clicar na lista traz o teclado', !noJogo(), await foco());
  await tecla(era === 'pinaculo' ? 0x26 : 0x28); await tecla(13); await espera(900);
  ve('a lista abre e escolhe', (await est()).perfil.cenario !== era, `${era} para ${(await est()).perfil.cenario}`); ve('e devolve o teclado ao jogo', noJogo());
  await j.ate('forja.pede("estado", null).then((e) => !e.calculando && !!e.resumo)', 40000);
  // arrastar pelo alto
  q = quadro(); const [x, y] = await meio('.alca'); vai(x, y); await espera(60); M(2, 0, 0, 0, 0); for (let i = 1; i <= 12; i++) { vai(x - i * 12, y + i * 5); await espera(16); } M(4, 0, 0, 0, 0); await espera(500);
  const d = quadro(); ve('arrasta pelo alto', /* os primeiros pontos são do Windows decidindo que é arrasto */ Math.abs(d.l - q.l + 144) <= 36 && Math.abs(d.t - q.t - 60) <= 15, `${d.l - q.l}, ${d.t - q.t}`); ve('e o jogo continua com o teclado', noJogo());
  ve('nenhum erro nas telas', !j.erros.length && !p.erros.length, [...j.erros, ...p.erros].join(' '));
} catch (e) { ruim++; console.log('parou:', e.message); } finally { writeFileSync(ctl, 'fim'); await espera(300); if (jogo.exitCode == null) jogo.kill(); await app.fecha(); }
console.log(ruim ? `${ruim} com problema` : 'tudo certo'); process.exit(ruim ? 1 : 0);
