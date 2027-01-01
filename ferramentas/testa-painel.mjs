// Aperta as teclas de verdade com um jogo de mentira na frente e fotografa a tela. Usa a tela e o teclado: só com o PC parado.
// Uso: node ferramentas/testa-painel.mjs <pasta> <jogo-falso.exe> <python com Pillow> [exe da Forja] [passos,separados]
import koffi from 'koffi';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { abre, espera } from './dirige.mjs';
const [pasta, falso, py, exe, so] = process.argv.slice(2), telas = path.resolve('ajudante/testes/telas'), ctl = path.resolve(pasta, 'tela.txt');
mkdirSync(pasta, { recursive: true });
const u = koffi.load('user32.dll');
koffi.struct('RR', { l: 'int32_t', t: 'int32_t', r: 'int32_t', b: 'int32_t' });
const Ache = u.func('intptr_t __stdcall FindWindowW(str16 c, str16 t)'), Frente = u.func('intptr_t __stdcall GetForegroundWindow()'), Poe = u.func('bool __stdcall SetForegroundWindow(intptr_t h)'), Mostra = u.func('bool __stdcall ShowWindow(intptr_t h, int c)');
const Visivel = u.func('bool __stdcall IsWindowVisible(intptr_t h)'), Cursor = u.func('bool __stdcall SetCursorPos(int x, int y)'), K = u.func('void __stdcall keybd_event(uint8_t k, uint8_t s, uint32_t f, uintptr_t e)'), M = u.func('void __stdcall mouse_event(uint32_t f, uint32_t x, uint32_t y, uint32_t d, uintptr_t e)'), Lugar = u.func('bool __stdcall GetWindowRect(intptr_t h, _Out_ RR* r)');
u.func('bool __stdcall SetProcessDPIAware()')();
writeFileSync(ctl, path.join(telas, 'espada-en-1440.png'));
const app = await abre({ usuario: pasta + '/usuario', jogo: true, ...(exe && exe !== '-' ? { exe, args: [] } : {}) });
let jogo = spawn(path.resolve(falso), [ctl]);
const foto = (n) => spawnSync(py, ['-I', '-c', "import sys;from PIL import ImageGrab;ImageGrab.grab().save(sys.argv[1])", path.resolve(pasta, n + '.png')]);
app.p.on('exit', (c, s) => console.log('  [programa saiu]', c, s, app.log().slice(-900)));
let h = 0;
const naFrente = async () => { for (let i = 0; i < 6 && Number(Frente()) !== h; i++) { Mostra(h, 6); Mostra(h, 3); Poe(h); await espera(350); } return Number(Frente()) === h; };
const aperta = (...v) => { if (Number(Frente()) !== h) throw new Error('o jogo falso não está na frente'); v.forEach((k) => K(k, 0, 0, 0)); [...v].reverse().forEach((k) => K(k, 0, 2, 0)); };
try {
  let j = await app.liga('index.html'); console.log('programa aberto');
  await j.ate('forja.pede("estado", null).then((e) => !e.calculando && (!!e.resumo || !!e.erro || !e.perfis.length))', 25000);
  console.log('build pronta'); for (let i = 0; i < 80 && !(h = Number(Ache(null, 'Tela falsa'))); i++) await espera(100); console.log('jogo falso', h);
  if (!(await naFrente())) throw new Error('não consegui pôr o jogo falso na frente');
  await espera(1200);
  console.log('teclas recusadas', (await j.pede('estado')).teclasRuins, (await j.pede('estado')).jogo);
  const T = { build: ['espada-en-1440', 900, 700, [0x12, 0x42], 1.2], gemas: ['espada-en-1440', 900, 700, [0x12, 0x47], 0.8], pecas: ['espada-en-1440', 900, 700, [0x12, 0x45], 0.8], numeros: ['espada-en-1440', 900, 700, [0x12, 0x53], 0.8], fecha: ['espada-en-1440', 900, 700, [0x7a], 0.5], comparar: ['espada-en-1440', 1450, 600, [0x11, 0x10, 0x43], 5], preco: ['luva-pt-fraco', 1400, 480, [0x11, 0x44], 3], melhorar: ['arco-pt-1440', 1500, 450, [0x12, 0x55], 5], skills: ['skills-pt-1440', 2000, 1000, [0x77], 3], ficha: ['personagem-en-1440', 1900, 1100, [0x77], 3], arvore: ['espada-en-1440', 900, 900, [0x12, 0x54], 2] };
  for (const n of so ? so.split(',') : Object.keys(T)) {
    if (n === 'vida') { aperta(0x12, 0x42); await espera(1200); continue; }
    const [img, x, y, k, s] = T[n];
    writeFileSync(ctl, path.join(telas, img + '.png')); await espera(400);
    if (!(await naFrente())) { console.log(n, 'sem frente'); continue; }
    Cursor(x, y); await espera(60);
    const alvo = n === 'arvore' ? 'Forja PoE2, árvore' : 'Forja PoE2, painel', antes = !!Visivel(Ache(null, alvo)), t = performance.now();
    aperta(...k);
    let ms = null; if (!antes) while (performance.now() - t < 4000) { if (Visivel(Ache(null, alvo))) { ms = performance.now() - t; break; } await espera(1); }
    await espera(s * 1000);
    const r = {}; Lugar(Ache(null, alvo), r);
    if (n === 'comparar') console.log('  cena', JSON.stringify(await j.pede('painel.cena')).slice(0, 160));
    console.log(n, 'abriu em', ms && ms.toFixed(0) + ' ms', 'visível', !!Visivel(Ache(null, alvo)), `${r.r - r.l}x${r.b - r.t}`, 'jogo segue na frente', Number(Frente()) === h);
    foto(n);
    if (n === 'arvore') {
      Cursor(1200, 1000); await espera(100); M(2, 0, 0, 0, 0); for (let i = 1; i <= 10; i++) { Cursor(1200 + i * 20, 1000 - i * 10); await espera(20); } M(4, 0, 0, 0, 0); await espera(700); foto('arvore-arrastada');
      console.log('lugar da árvore depois do arrasto', (await j.pede('estado')).ajustes.arvore); aperta(0x12, 0x54); await espera(400); console.log('árvore fechou', !Visivel(Ache(null, alvo)));
    }
  }
  Mostra(h, 6); await espera(700);
  console.log('minimizou o jogo: painel visível', !!Visivel(Ache(null, 'Forja PoE2, painel')), 'erros', j.erros);
  if (so === 'vida') {
    const ve = (n) => !!Visivel(Ache(null, 'Forja PoE2, ' + n)), existe = (n) => Number(Ache(null, 'Forja PoE2, ' + n)) !== 0;
    await naFrente(); await espera(600); console.log('jogo voltou para a frente: painel visível', ve('painel'));
    aperta(0x12, 0x54); await espera(1200); console.log('árvore aberta', ve('árvore'));
    writeFileSync(ctl, 'fim'); await espera(300); if (jogo.exitCode == null) jogo.kill(); await espera(7500);
    console.log('jogo fechou: painel existe', existe('painel'), 'árvore existe', existe('árvore'));
    console.log('programa saiu sozinho?', app.p.exitCode, app.p.signalCode, app.log().slice(-400));
    // fechar outra janela trava só a conexão de depuração, não a tela: liga de novo
    j = await app.liga('#/resumo'); console.log('sabe que o jogo fechou', !(await j.pede('estado')).jogo.aberto);
    await j.pede('painel.mostra', { acao: 'build' }); await espera(1200); console.log('aberto para ver, sem o jogo: visível', ve('painel'));
    writeFileSync(ctl, path.join(telas, 'espada-en-1440.png')); jogo = spawn(path.resolve(falso), [ctl]); h = 0; await espera(800);
    for (let i = 0; i < 80 && !(h = Number(Ache(null, 'Tela falsa'))); i++) await espera(100);
    console.log('jogo abriu de novo, na frente', await naFrente()); await espera(1500); Mostra(h, 6); await espera(800); console.log('minimizou: painel visível', ve('painel'));
    await naFrente(); await espera(800); console.log('voltou: painel visível', ve('painel')); aperta(0x7a); await espera(500); console.log('tecla fecha o painel: visível', ve('painel')); aperta(0x12, 0x42); await espera(1000); console.log('tecla abre depois de reabrir o jogo', ve('painel'), 'erros', j.erros);
  }
} finally { writeFileSync(ctl, 'fim'); await espera(300); if (jogo.exitCode == null) jogo.kill(); await app.fecha(); }
process.exit(0);
