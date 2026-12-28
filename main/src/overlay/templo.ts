// Os números por cima do console do Vaal Temple. A janela é transparente e todo clique passa por ela: quem põe a carta é a pessoa.
// Fica até a tecla ser apertada de novo, o jogo sair da frente ou passar o tempo de colocar as cartas.
import { BrowserWindow, screen } from 'electron';
import type { MarcasTemplo } from '../../../shared/tipos';
import { apertada, jogo, mouse } from '../game/janela-jogo';
import { BASE, caiu, manda, pref, tranca } from '../windows/comum';

const DURA = 5 * 60_000, OLHA_MS = 40;
/** Onde termina a coluna das cartas, numa tela de 1080 de altura. */
const COLUNA = 420;

export class TemploNoJogo {
  private w: BrowserWindow | null = null;
  private pronta: Promise<void> | null = null;
  private t: NodeJS.Timeout | null = null;
  private r: NodeJS.Timeout | null = null;
  marcas: MarcasTemplo | null = null;
  aberta = false;
  get janela(): BrowserWindow | null { return this.w; }

  private prepara(): Promise<void> {
    if (this.pronta) return this.pronta;
    const w = (this.w = new BrowserWindow({
      width: 800, height: 600, show: false, frame: false, transparent: true, backgroundColor: '#00000000', resizable: false, focusable: false, skipTaskbar: true, hasShadow: false,
      alwaysOnTop: true, fullscreenable: false, title: 'Forja PoE2, templo', webPreferences: pref(),
    }));
    tranca(w);
    w.setAlwaysOnTop(true, 'screen-saver');
    w.setIgnoreMouseEvents(true);
    caiu(w);
    w.on('closed', () => { this.w = null; this.pronta = null; this.aberta = false; });
    this.pronta = new Promise((ok) => w.webContents.once('did-finish-load', () => { w.setBackgroundColor('#00000000'); ok(); }));
    void w.loadURL(BASE + 'index.html#/templo-jogo');
    return this.pronta;
  }
  async abre(m: MarcasTemplo): Promise<void> {
    this.marcas = m;
    await this.prepara();
    if (!this.w || !jogo.naFrente || !this.poe()) return;
    manda(this.w, 'marcas', m);
    this.w.showInactive();
    this.aberta = true;
    jogo.segue(true);
    if (this.t) clearTimeout(this.t);
    this.t = setTimeout(() => this.fecha(), DURA);
    if (this.r) clearInterval(this.r);
    this.r = setInterval(() => this.olha(), OLHA_MS);
  }
  /** Carta colocada some da coluna, e as outras andam: no primeiro clique no tabuleiro, os números ao lado delas saem. Os das casas ficam. */
  private olha(): void {
    if (!this.marcas || !apertada(1)) return;
    const q = jogo.area(), p = mouse();
    if (!q || p.x - q.x < (COLUNA * q.a) / 1080) return;
    clearInterval(this.r!); this.r = null;
    this.marcas = { ...this.marcas, mexeu: true };
    manda(this.w, 'marcas', this.marcas);
  }
  /** Fechada, a janela some da memória. */
  fecha(): void {
    if (this.t) clearTimeout(this.t);
    if (this.r) clearInterval(this.r);
    this.t = null; this.r = null; this.marcas = null; this.aberta = false;
    if (this.w && !this.w.isDestroyed()) this.w.destroy();
  }
  acompanha(): void { if (this.aberta) this.poe(); }
  private poe(): boolean {
    const q = jogo.area();
    if (!q || !this.w) return false;
    this.w.setBounds(screen.screenToDipRect(null, { x: q.x, y: q.y, width: q.l, height: q.a }));
    return true;
  }
}
