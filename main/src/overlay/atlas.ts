// A rota por cima do Atlas do jogo. A janela é transparente e o clique passa por ela, menos no quadro da rota: a Forja não move nem clica em nada no jogo.
// O desenho vale para uma foto só. Basta a pessoa clicar, arrastar ou andar pelo Atlas, e ele sai da tela.
import { BrowserWindow, screen } from 'electron';
import { apertada, jogo, type Quadro } from '../game/janela-jogo';
import { BASE, caiu, pref, tranca } from '../windows/comum';

const DURA = 90_000, OLHA_MS = 40;
/** Botões do mouse, Esc, setas, W, A, S e D: tudo o que move ou fecha o Atlas. A roda do mouse não aparece aqui. */
const MOVE = [1, 2, 4, 0x1b, 0x25, 0x26, 0x27, 0x28, 0x57, 0x41, 0x53, 0x44];
type Area = { x: number; y: number; l: number; a: number };
export class AtlasNoJogo {
  /** onde está o quadro com os botões, que é o único lugar que recebe o mouse */
  private areas: Area[] = [];
  private emCima = false;
  private w: BrowserWindow | null = null;
  private t: NodeJS.Timeout | null = null;
  private r: NodeJS.Timeout | null = null;
  private lugar: Quadro | null = null;
  aberta = false;
  /** quando saiu porque a pessoa mexeu: a tecla que fecha também pode ser uma das que movem o Atlas, e não deve ler de novo */
  private mexeu = 0;
  get fechouAgora(): boolean { return Date.now() - this.mexeu < 500; }
  get janela(): BrowserWindow | null { return this.w; }
  /** `lugar`: onde o jogo estava na hora da foto. Se ele já mudou, não há o que mostrar. */
  async abre(lugar: Quadro): Promise<boolean> {
    this.fecha();
    if (!jogo.naFrente || !this.mesmo(lugar)) return false;
    this.areas = []; this.emCima = false;
    const w = (this.w = new BrowserWindow({
      width: 800, height: 600, show: false, frame: false, transparent: true, backgroundColor: '#00000000', resizable: false, focusable: false, skipTaskbar: true, hasShadow: false,
      alwaysOnTop: true, fullscreenable: false, title: 'Forja PoE2, rota do Atlas', webPreferences: pref(),
    }));
    tranca(w);
    w.setAlwaysOnTop(true, 'screen-saver');
    w.setIgnoreMouseEvents(true);
    caiu(w);
    w.on('closed', () => { if (this.w === w) { this.w = null; this.aberta = false; } });
    const pronta = new Promise<void>((ok) => { w.webContents.once('did-finish-load', () => { w.setBackgroundColor('#00000000'); ok(); }); w.once('closed', () => ok()); });
    void w.loadURL(BASE + 'index.html#/atlas-jogo');
    await pronta;
    if (this.w !== w || w.isDestroyed()) return false;
    if (!jogo.naFrente || !this.mesmo(lugar)) { this.fecha(); return false; }
    w.setBounds(screen.screenToDipRect(null, { x: lugar.x, y: lugar.y, width: lugar.l, height: lugar.a }));
    this.lugar = lugar;
    w.showInactive();
    this.aberta = true;
    jogo.segue(true);
    this.conta();
    // o que já estava apertado quando a rota apareceu ainda é a tecla que a chamou
    const presas = new Set(MOVE.filter(apertada));
    this.r = setInterval(() => {
      this.olha();
      for (const k of MOVE) {
        // clique no quadro é para a Forja, não para o Atlas
        if (k === 1 && this.emCima) { if (apertada(k)) { presas.add(k); this.conta(); } else presas.delete(k); continue; }
        if (!apertada(k)) presas.delete(k); else if (!presas.has(k)) { this.mexeu = Date.now(); return this.fecha(); } }
    }, OLHA_MS);
    return true;
  }
  private conta(): void { if (this.t) clearTimeout(this.t); this.t = setTimeout(() => this.fecha(), DURA); }
  mede(areas: Area[]): void { this.areas = areas; }
  private olha(): void {
    const w = this.w;
    if (!w || w.isDestroyed()) return;
    const p = screen.getCursorScreenPoint(), b = w.getBounds(), x = p.x - b.x, y = p.y - b.y, em = this.areas.some((r) => x >= r.x && y >= r.y && x < r.x + r.l && y < r.y + r.a);
    if (em !== this.emCima) { this.emCima = em; w.setIgnoreMouseEvents(!em); }
  }
  private mesmo(q: Quadro): boolean { const a = jogo.area(); return !!a && a.x === q.x && a.y === q.y && a.l === q.l && a.a === q.a; }
  /** O jogo mudou de lugar ou de tamanho: a rota não vale mais. */
  acompanha(): void { if (this.aberta && this.lugar && !this.mesmo(this.lugar)) this.fecha(); }
  fecha(): void {
    if (this.t) clearTimeout(this.t);
    if (this.r) clearInterval(this.r);
    this.t = null; this.r = null; this.lugar = null; this.aberta = false;
    const w = this.w; this.w = null;
    if (w && !w.isDestroyed()) w.destroy();
  }
}
