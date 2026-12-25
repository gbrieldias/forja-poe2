import { BrowserWindow, screen } from 'electron';
import { BASE, manda, pref, tranca } from './comum';

export function criaPrincipal(oculta: boolean): BrowserWindow {
  const t = screen.getPrimaryDisplay().workAreaSize;
  const w = new BrowserWindow({
    width: Math.min(1440, Math.round(t.width * 0.86)), height: Math.min(940, Math.round(t.height * 0.88)), minWidth: Math.min(980, t.width), minHeight: Math.min(620, t.height),
    show: false, frame: false, backgroundColor: '#181613', title: 'Forja PoE2', webPreferences: pref(),
  });
  tranca(w);
  w.setMenu(null);
  w.once('ready-to-show', () => { if (oculta) { w.setPosition(-6000, 0); w.setSkipTaskbar(true); w.showInactive(); } else w.show(); });
  w.on('maximize', () => manda(w, 'maximizada', true));
  w.on('unmaximize', () => manda(w, 'maximizada', false));
  void w.loadURL(BASE + 'index.html');
  return w;
}
