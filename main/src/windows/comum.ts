// Regras que valem para todas as janelas: só as telas do próprio programa, sem Node, sem navegar para fora.
import { app, net, protocol, session, shell, type BrowserWindow, type WebPreferences } from 'electron';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { siteLiberado } from '../../../shared/constantes';

export const BASE = 'forja://app/';
const CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'self'; form-action 'none'; frame-ancestors 'none'";

export function registraEsquema(): void {
  protocol.registerSchemesAsPrivileged([{ scheme: 'forja', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
}
/** `arte`: responde as imagens do jogo. Elas passam pelo programa para as telas continuarem sem internet. */
export function serveTelas(pasta: string, arte: (u: URL) => Promise<Response>): void {
  protocol.handle('forja', async (r) => {
    const u = new URL(r.url);
    if (u.hostname === 'app' && /^\/arte-(jogo|arvore)\//.test(u.pathname)) return arte(u).catch(() => new Response('', { status: 404 }));
    const alvo = path.resolve(pasta, '.' + decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (u.hostname !== 'app' || !alvo.startsWith(pasta + path.sep)) return new Response('', { status: 404 });
    const b = await net.fetch(pathToFileURL(alvo).toString()).catch(() => null);
    if (!b?.ok) return new Response('', { status: 404 });
    const h = new Headers(b.headers);
    h.set('content-security-policy', CSP);
    h.set('x-content-type-options', 'nosniff');
    return new Response(b.body, { headers: h });
  });
  session.defaultSession.setPermissionRequestHandler((_, __, cb) => cb(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  // as telas não têm por que falar com a internet: quem consulta sites é o programa
  session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (_, cb) => cb({ cancel: true }));
}
export const pref = (): WebPreferences => ({ preload: path.join(app.getAppPath(), 'dist', 'preload', 'ponte.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true, spellcheck: false, devTools: !app.isPackaged });
export function tranca(w: BrowserWindow): void {
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  w.webContents.on('will-navigate', (e) => e.preventDefault());
  // o nome da janela é o que a janela diz, não o da página
  w.on('page-title-updated', (e) => e.preventDefault());
  w.webContents.on('will-attach-webview', (e) => e.preventDefault());
}
export async function abreSite(url: string): Promise<void> {
  if (!siteLiberado(url)) throw new Error('Esse endereço não está na lista de sites que a Forja abre.');
  await shell.openExternal(url);
}
export function manda(w: BrowserWindow | null, evento: string, v: unknown): void {
  if (w && !w.isDestroyed()) w.webContents.send('evento', evento, v);
}
/** Tela que travou ou caiu é jogada fora, e a próxima abertura cria outra. Fechar de propósito também passa por aqui, por isso espera. */
export function caiu(w: BrowserWindow): void {
  w.webContents.on('render-process-gone', (_e, d) => { if (d.reason !== 'clean-exit') setTimeout(() => { if (!w.isDestroyed()) w.destroy(); }, 50); });
}
