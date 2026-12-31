// O painel por cima do jogo. Abre sem pegar o foco: o jogo continua recebendo as teclas. Só um campo ou uma lista pede o teclado (ver foco.ts).
import { BrowserWindow, screen } from 'electron';
import type { Ajustes, Cena } from '../../../shared/tipos';
import { jogo, type Quadro } from '../game/janela-jogo';
import { devolve, larga } from './foco';
import { BASE, caiu, manda, pref, tranca } from '../windows/comum';
import { poeVidro, SOLIDO } from '../windows/vidro';

const COMPACTO = 380;
/** A avaliação de um item é comprida. O painel para nesta parte da altura do jogo, e o resto aparece rolando. */
const PARTE_ITEM = 0.7;
/** Cenas pequenas ficam do tamanho do que mostram; a build usa o tamanho que a pessoa escolheu. O tabuleiro do templo não cabe no compacto. */
const grande = (c: Cena, a: Ajustes) => c.tipo === 'build' && (a.modoPainel === 'completo' || c.aba === 'templo');

export class Painel {
  private w: BrowserWindow | null = null;
  private pronta: Promise<void> | null = null;
  private altura = 240;
  private movendo = false;
  private rato: { x: number; y: number } | null = null;
  cena: Cena | null = null;
  /** a que a tela do painel tem de verdade: a resposta pode ter chegado com o jogo fora da frente */
  private enviada: Cena | null = null;
  aberto = false;
  /** sumiu porque o jogo saiu da frente; volta junto com ele */
  private guardado = false;
  /** aberto sem o jogo, para ver como fica */
  teste = false;
  constructor(private aj: () => Ajustes, private grava: (l: Ajustes['lugar']) => void) {}
  get janela(): BrowserWindow | null { return this.w; }

  prepara(): Promise<void> {
    if (this.pronta) return this.pronta;
    const w = (this.w = new BrowserWindow({
      width: 760, height: 600, show: false, frame: false, resizable: true, minWidth: 320, minHeight: 120, maximizable: false, minimizable: false, fullscreenable: false,
      focusable: false, skipTaskbar: true, alwaysOnTop: true, backgroundColor: SOLIDO, title: 'Forja PoE2, painel', webPreferences: pref(),
    }));
    tranca(w);
    w.setAlwaysOnTop(true, 'screen-saver');
    w.on('moved', () => this.lembra());
    w.on('resized', () => this.lembra());
    w.on('blur', () => larga(w));
    caiu(w);
    w.on('closed', () => { this.w = null; this.pronta = null; this.aberto = false; this.enviada = null; });
    this.pronta = new Promise((ok) => w.webContents.once('did-finish-load', () => ok()));
    void w.loadURL(BASE + 'index.html#/painel');
    return this.pronta;
  }
  async mostra(c: Cena, volta = false): Promise<void> {
    // o painel do item não cobre o próprio item: se o mouse está no lugar dele, vai para o outro lado
    if (volta) { /* volta para onde estava */ } else if (c.tipo !== 'build' && this.cena?.tipo !== 'espera') this.rato = screen.getCursorScreenPoint(); else if (c.tipo === 'build') this.rato = null;
    this.cena = c;
    await this.prepara();
    if (!this.w || this.cena !== c) return;
    if (!jogo.naFrente && !this.teste) return;
    this.poe();
    // voltando do site, a tela é a mesma: mandar de novo apagaria os filtros que a pessoa marcou
    if (!volta || this.enviada !== c) { manda(this.w, 'cena', c); this.enviada = c; }
    poeVidro(this.w, this.aj().aparencia, 'painel');
    this.w.setMovable(!this.aj().preso);
    this.w.setResizable(!this.aj().preso);
    this.w.showInactive();
    this.w.moveTop();
    this.aberto = true;
    this.guardado = false;
    jogo.segue(true);
  }
  comMouse(): boolean { if (!this.w || !this.aberto) return false; const m = screen.getCursorScreenPoint(), b = this.w.getBounds(); return m.x >= b.x && m.x < b.x + b.width && m.y >= b.y && m.y < b.y + b.height; }
  esconde(): void { devolve(); this.aberto = false; this.guardado = false; this.teste = false; this.w?.hide(); }
  destroi(): void { this.esconde(); this.w?.destroy(); }
  frente(sim: boolean): void {
    // aberto só para ver, e agora o jogo está na frente: passa a valer como painel do jogo
    if (sim && this.teste) { this.teste = false; if (this.aberto) this.poe(); }
    if (!sim && this.aberto && !this.teste) { this.aberto = false; this.guardado = true; this.w?.hide(); }
    else if (sim && this.guardado && this.cena) void this.mostra(this.cena, true);
  }
  acompanha(): void { if (this.aberto && !this.teste) this.poe(); }
  ajustaAltura(a: number): void {
    this.altura = Math.round(a);
    if (this.w && this.cena && !grande(this.cena, this.aj())) this.poe();
  }
  reve(): void { if (this.w && this.aberto) { this.w.setMovable(!this.aj().preso); this.w.setResizable(!this.aj().preso); poeVidro(this.w, this.aj().aparencia, 'painel'); this.poe(); } }

  private area(): Quadro {
    const q = this.teste ? null : jogo.area();
    if (q) { const r = screen.screenToDipRect(null, { x: q.x, y: q.y, width: q.l, height: q.a }); return { x: r.x, y: r.y, l: r.width, a: r.height }; }
    const d = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea;
    return { x: d.x, y: d.y, l: d.width, a: d.height };
  }
  private poe(): void {
    if (!this.w || !this.cena) return;
    const { lugar: g, modoPainel } = this.aj(), t = this.area(), cheio = grande(this.cena, this.aj());
    const l = Math.round(Math.min(cheio ? g.l : modoPainel === 'compacto' && this.cena.tipo === 'build' ? COMPACTO : this.cena.tipo === 'preco' ? 520 : 460, t.l - 16));
    const a = Math.round(Math.min(cheio ? g.a : Math.max(80, this.altura), ['preco', 'comparar'].includes(this.cena.tipo) ? Math.max(420, t.a * PARTE_ITEM) : t.a, t.a - 16));
    let x = Math.round(Math.min(t.x + t.l - l - 8, Math.max(t.x + 8, t.x + g.x * t.l)));
    // preso, o painel abre sempre no mesmo lugar
    const m = this.aj().preso ? null : this.rato, folga = 0.22 * t.l;
    if (m && m.x > x - folga && m.x < x + l + folga) x = Math.round(m.x - t.x > t.l / 2 ? Math.max(t.x + 8, Math.min(t.x + t.l * 0.04, m.x - folga - l)) : t.x + t.l - l - 8);
    const y = Math.round(Math.min(t.y + t.a - a - 8, Math.max(t.y + 8, t.y + g.y * t.a)));
    const b = this.w.getBounds();
    if (b.x === x && b.y === y && b.width === l && b.height === a) return;
    this.movendo = true;
    this.w.setBounds({ x, y, width: l, height: a });
    this.movendo = false;
  }
  private lembra(): void {
    if (!this.w || this.movendo || !this.cena) return;
    this.rato = null;
    const b = this.w.getBounds(), t = this.area(), g = this.aj().lugar, cheio = grande(this.cena, this.aj());
    this.grava({ x: (b.x - t.x) / t.l, y: (b.y - t.y) / t.a, l: cheio ? b.width : g.l, a: cheio ? b.height : g.a });
  }
}
