// Abre o programa com uma pasta de usuário de teste e fala com as telas pelo protocolo de depuração do Chromium.
// Uso: import { abre } from './dirige.mjs'. Só para desenvolvimento.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
export const espera = (ms) => new Promise((r) => setTimeout(r, ms));
/** O jogo de quem está no computador pode estar aberto: a cópia de teste não se liga a ele, não põe nada em cima e não prende teclas. Só os testes com o jogo falso pedem `jogo: true`. */
function longeDoJogo(usuario) {
  const arq = path.join(usuario, 'forja.json'), d = existsSync(arq) ? JSON.parse(readFileSync(arq, 'utf8')) : { formato: 1, revisao: 5, novidades: JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version };
  writeFileSync(arq, JSON.stringify({ ...d, ajustes: { ...d.ajustes, painel: false } }));
}
const DO_JOGO = /#\/(painel|mercado|[a-z]+-jogo)/;
export async function abre({ usuario, exe = 'node_modules/electron/dist/electron.exe', args = ['.'], porta = 9333, oculta = true, jogo = false, env = {} }) {
  mkdirSync(usuario, { recursive: true });
  if (!jogo) longeDoJogo(usuario);
  const p = spawn(path.resolve(exe), [...args, `--remote-debugging-port=${porta}`, ...(oculta ? ['--oculta'] : [])], { env: { ...process.env, FORJA_USUARIO: path.resolve(usuario), ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
  let log = '';
  p.stdout.on('data', (d) => (log += d)); p.stderr.on('data', (d) => (log += d));
  const alvos = async () => (await fetch(`http://127.0.0.1:${porta}/json`, { signal: AbortSignal.timeout(3000) }).then((r) => r.json()).catch(() => [])).filter((a) => a.type === 'page');
  const liga = async (trecho, max = 15000) => {
    const t0 = Date.now(); let a;
    while (!(a = (await alvos()).find((x) => x.url.includes(trecho) && (trecho !== 'index.html' || !DO_JOGO.test(x.url))))) { if (Date.now() - t0 > max) throw new Error('não abriu ' + trecho + '\n' + log); await espera(100); }
    const ws = new WebSocket(a.webSocketDebuggerUrl); await new Promise((ok, ruim) => { ws.onopen = ok; ws.onerror = ruim; });
    let n = 0; const esp = new Map(), erros = [];
    ws.onmessage = (m) => { const r = JSON.parse(m.data); if (r.id) { esp.get(r.id)?.(r); esp.delete(r.id); } else if (r.method === 'Runtime.exceptionThrown') erros.push(r.params.exceptionDetails.exception?.description ?? r.params.exceptionDetails.text); else if (r.method === 'Runtime.consoleAPICalled' && r.params.type === 'error') erros.push(r.params.args.map((x) => x.value ?? x.description).join(' ')); else if (r.method === 'Log.entryAdded' && r.params.entry.level === 'error') erros.push(r.params.entry.text + ' ' + decodeURIComponent(r.params.entry.url ?? '')); };
    ws.onclose = () => esp.forEach((f) => f({ error: { message: 'fechou' } }));
    const cmd = (method, params = {}) => new Promise((ok, ruim) => { const id = ++n; esp.set(id, (r) => (r.error ? ruim(new Error(method + ': ' + r.error.message)) : ok(r.result))); ws.send(JSON.stringify({ id, method, params })); });
    await cmd('Runtime.enable'); await cmd('Log.enable');
    const js = async (expression) => { const r = await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
    return {
      cmd, js, erros, pede: (nome, a = null) => js(`forja.pede(${JSON.stringify(nome)}, ${JSON.stringify(a)})`),
      async ate(cond, max = 30000) { const t = Date.now(); while (!(await js(cond).catch(() => false))) { if (Date.now() - t > max) throw new Error('não aconteceu: ' + cond); await espera(100); } },
      async tamanho(l, a, dpr = 1) { await cmd('Emulation.setDeviceMetricsOverride', { width: l, height: a, deviceScaleFactor: dpr, mobile: false }); },
      async foto(arq) { mkdirSync(path.dirname(arq), { recursive: true }); const r = await cmd('Page.captureScreenshot', { format: 'png' }); writeFileSync(arq, Buffer.from(r.data, 'base64')); },
      async rota(r) { await js(`location.hash = '#/${r}'`); await espera(450); },
    };
  };
  return { p, liga, alvos, log: () => log, async fecha() { try { const j = await liga('index.html', 2000); await j.pede('janela.faz', { o: 'fecha' }).catch(() => 0); } catch { /* já saiu */ } await espera(800); if (p.exitCode == null) p.kill(); } };
}
