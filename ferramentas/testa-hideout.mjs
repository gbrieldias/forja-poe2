// A tecla do hideout num jogo de mentira com bate-papo: uma tecla, um comando, e a cópia da pessoa de volta. Usa o teclado: só com o PC parado.
// Uso: node ferramentas/testa-hideout.mjs <pasta com usuario/> <chat falso .exe> [exe da Forja]
import koffi from 'koffi';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { abre, espera } from './dirige.mjs';
const [pasta, falso, exe] = process.argv.slice(2), arq = path.resolve(pasta, 'chat.txt'), u = koffi.load('user32.dll'), f = (s) => u.func(s);
koffi.struct('LI', { s: 'uint32_t', t: 'uint32_t' });
const Ache = f('intptr_t __stdcall FindWindowW(str16 c, str16 t)'), Frente = f('intptr_t __stdcall GetForegroundWindow()'), Poe = f('bool __stdcall SetForegroundWindow(intptr_t h)'), Mostra = f('bool __stdcall ShowWindow(intptr_t h, int c)'), K = f('void __stdcall keybd_event(uint8_t k, uint8_t s, uint32_t f, uintptr_t e)'), Vez = f('uint32_t __stdcall GetClipboardSequenceNumber()');
const Ult = f('bool __stdcall GetLastInputInfo(_Inout_ LI* l)'), Tique = koffi.load('kernel32.dll').func('uint32_t __stdcall GetTickCount()');
const li = { s: 8, t: 0 }; Ult(li); const parado = (Tique() - li.t) / 1000;
if (parado < 45) { console.log(`alguém está usando o PC (parado há ${parado.toFixed(0)} s)`); process.exit(2); }
const Dono = f('uint32_t __stdcall GetWindowThreadProcessId(intptr_t h, _Out_ uint32_t* p)'), dono = () => { const h = Frente(), p = [0]; Dono(h, p); return p[0]; };
const tecla = async (k) => { K(k, 0, 0, 0); await espera(30); K(k, 0, 2, 0); };
let ruim = 0; const ve = (n, ok, x = '') => { if (!ok) ruim++; console.log(ok ? 'ok  ' : 'RUIM', n, x); };
rmSync(arq, { force: true });
const app = await abre({ usuario: pasta + '/usuario', jogo: true, porta: 9558, ...(exe ? { exe, args: [] } : {}) }), jogo = spawn(path.resolve(falso), [arq]);
try {
  const j = await app.liga('index.html'); await espera(1500);
  let h = 0; for (let i = 0; i < 80 && !(h = Number(Ache(null, 'Tela falsa'))); i++) await espera(100);
  for (let i = 0; i < 8 && Number(Frente()) !== h; i++) { Mostra(h, 6); Mostra(h, 3); await tecla(0x12); Poe(h); await espera(300); }
  if (Number(Frente()) !== h) throw new Error('não consegui pôr o jogo falso na frente');
  ve('a tecla de fábrica é F5', (await j.pede('estado')).ajustes.teclas.hideout === 'F5');
  await espera(900); const antes = dono(); await tecla(0x74); const quem = []; for (let i = 0; i < 16; i++) { await espera(100); quem.push(dono()); }
  const l = existsSync(arq) ? readFileSync(arq, 'utf8').trim().split(/\r?\n/) : [];
  ve('uma tecla, um comando', l.length === 2 && l[0] === 'abriu' && l[1] === 'enviou /hideout', l.map((x) => (/^(abriu|enviou \/hideout|F5)/.test(x) ? x : '(outro texto)')).join(' > ')); ve('o F5 não chega ao jogo', !l.some((x) => x.startsWith('F5')));
  const v = Vez(); await espera(800); ve('a área de transferência fica quieta depois', Vez() === v); const nome = (p) => (p === jogo.pid ? 'jogo' : p === app.pid ? 'Forja' : `outro (${p})`); ve('o jogo continua na frente', quem.every((p) => p === jogo.pid) && dono() === jogo.pid, [antes, ...quem, dono()].map(nome).filter((x, i, a) => x !== a[i - 1]).join(' > '));
} catch (e) { ruim++; console.log('parou:', e.message); } finally { if (jogo.exitCode == null) jogo.kill(); await app.fecha(); }
console.log(ruim ? `${ruim} com problema` : 'tudo certo'); process.exit(ruim ? 1 : 0);
