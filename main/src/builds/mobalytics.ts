// O Mobalytics só responde a um navegador. A página abre numa janela à vista, como num navegador comum; quando termina de carregar,
// a build é lida dela uma vez e a janela fecha. Verificação do site, se aparecer, é a pessoa quem faz.
import { app, BrowserWindow, session } from 'electron';

const DELE = (h: string) => h === 'mobalytics.gg' || h.endsWith('.mobalytics.gg') || /(?:^|\.)challenges\.cloudflare\.com$/.test(h);
const PRAZO = 180_000;
let pronta = false;

function sessao() {
  const s = session.fromPartition('mobalytics');
  if (!pronta) {
    pronta = true;
    s.webRequest.onBeforeRequest((d, cb) => {
      let h = '';
      try { h = new URL(d.url).hostname; } catch { return cb({ cancel: true }); }
      cb({ cancel: !/^(data|blob):/.test(d.url) && !(d.url.startsWith('https:') && DELE(h)) });
    });
    s.setPermissionRequestHandler((_, __, cb) => cb(false));
    s.setPermissionCheckHandler(() => false);
    s.on('will-download', (e) => e.preventDefault());
  }
  return s;
}
export async function pagina(url: string, dona: BrowserWindow | null): Promise<string> {
  const w = new BrowserWindow({
    width: 1100, height: 760, title: 'Abrindo o guia do Mobalytics', autoHideMenuBar: true, backgroundColor: '#101113', ...(dona ? { parent: dona, x: dona.getPosition()[0] + 40, y: dona.getPosition()[1] + 40 } : {}),
    webPreferences: { session: sessao(), sandbox: true, contextIsolation: true, nodeIntegration: false, devTools: !app.isPackaged },
  });
  w.webContents.setAudioMuted(true);
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  w.webContents.on('will-navigate', (e, u) => { try { if (!DELE(new URL(u).hostname)) e.preventDefault(); } catch { e.preventDefault(); } });
  try {
    return await new Promise<string>((ok, ruim) => {
      const fim = setTimeout(() => ruim(new Error('O Mobalytics demorou demais para abrir. Tente de novo, ou copie o código da página e cole aqui.')), PRAZO);
      w.on('closed', () => { clearTimeout(fim); ruim(new Error('A janela do guia foi fechada antes de terminar.')); });
      w.webContents.on('did-fail-load', (_, cod, __, ___, principal) => { if (principal && cod !== -3) ruim(new Error('O Mobalytics não abriu. Confira a internet e tente de novo.')); });
      w.webContents.on('did-finish-load', () => {
        w.webContents.executeJavaScript(`[...document.scripts].map((s) => s.textContent).find((t) => t.includes('__PRELOADED_STATE__')) || ''`)
          .then((t: string) => { if (t) { clearTimeout(fim); ok('<!-- mobalytics --><script>' + t + '</script>'); } }).catch(() => undefined);
      });
      void w.loadURL(url).catch(() => undefined);
    });
  } finally { if (!w.isDestroyed()) { w.removeAllListeners('closed'); w.destroy(); } }
}
