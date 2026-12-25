// A árvore da referência desenhada por cima da árvore do jogo. A janela é transparente e deixa o clique passar;
// só os botões dela recebem o mouse. O programa lê onde está o cursor e se há botão apertado, e só com a árvore aberta.
// Forma de acompanhar o arrasto adaptada de tree-window.cjs e tree-pan.cjs do Guia do Exilado (MIT, ver THIRD_PARTY_NOTICES.md).
import { BrowserWindow, screen } from 'electron';
import type { Ajustes } from '../../../shared/tipos';
import { apertada, jogo } from '../game/janela-jogo';
import { devolve, larga } from './foco';
import { BASE, caiu, manda, pref, tranca } from '../windows/comum';

const ZONA_MORTA = 4, OLHA_MS = 8, FOLGA = 12;
/** Onde apertar não arrasta a árvore: os painéis do jogo nos cantos. Medidas numa tela de 1440 de altura. */
export function noPainelDoJogo(x: number, y: number, l: number, a: number): boolean {
  const k = a / 1440;
  return (x > l - 330 * k && y < 575 * k) || (y > 1230 * k && (x < 660 * k || x > l - 660 * k));
}
export interface Arrasto { aperto: boolean; anda: boolean; ultimo: { x: number; y: number } | null; mexeu: boolean }
export const PARADO: Arrasto = { aperto: false, anda: false, ultimo: null, mexeu: false };
/** Clique simples treme o cursor e o jogo não arrasta por isso: só passa da zona morta quem arrasta de verdade. */
export function passo(s: Arrasto, e: { aperto: boolean; x: number; y: number; pode: boolean }): { s: Arrasto; dx: number; dy: number; fim: boolean } {
  if (!e.aperto) return { s: PARADO, dx: 0, dy: 0, fim: s.anda && s.mexeu };
  if (!s.aperto) return { s: { aperto: true, anda: e.pode, ultimo: e.pode ? { x: e.x, y: e.y } : null, mexeu: false }, dx: 0, dy: 0, fim: false };
  if (!s.anda || !s.ultimo) return { s, dx: 0, dy: 0, fim: false };
  const dx = e.x - s.ultimo.x, dy = e.y - s.ultimo.y;
  if (!s.mexeu && Math.hypot(dx, dy) < ZONA_MORTA) return { s, dx: 0, dy: 0, fim: false };
  return { s: { aperto: true, anda: true, ultimo: { x: e.x, y: e.y }, mexeu: s.mexeu || dx !== 0 || dy !== 0 }, dx, dy, fim: false };
}

export class ArvoreNoJogo {
  private w: BrowserWindow | null = null;
  private pronta: Promise<void> | null = null;
  private t: NodeJS.Timeout | null = null;
  private areas: { x: number; y: number; l: number; a: number }[] = [];
  private emCima = false;
  private arrasto = PARADO;
  private guardada = false;
  aberta = false;
  constructor(private aj: () => Ajustes) {}
  get janela(): BrowserWindow | null { return this.w; }

  private prepara(): Promise<void> {
    if (this.pronta) return this.pronta;
    const w = (this.w = new BrowserWindow({
      width: 800, height: 600, show: false, frame: false, transparent: true, backgroundColor: '#00000000', resizable: false, focusable: false, skipTaskbar: true, hasShadow: false,
      alwaysOnTop: true, fullscreenable: false, title: 'Forja PoE2, árvore', webPreferences: pref(),
    }));
    tranca(w);
    w.setAlwaysOnTop(true, 'screen-saver');
    w.setIgnoreMouseEvents(true);
    w.on('blur', () => larga(w));
    caiu(w);
    w.on('closed', () => { this.w = null; this.pronta = null; this.aberta = false; this.para(); });
    this.pronta = new Promise((ok) => w.webContents.once('did-finish-load', () => { w.setBackgroundColor('#00000000'); ok(); }));
    void w.loadURL(BASE + 'index.html#/arvore-jogo');
    return this.pronta;
  }
  async alterna(): Promise<void> { if (this.aberta) this.fecha(); else await this.abre(); }
  async abre(): Promise<void> {
    await this.prepara();
    if (!this.w || !jogo.naFrente || !this.poe()) return;
    this.w.showInactive();
    this.aberta = true;
    this.guardada = false;
    // botão que já estava apertado ao abrir não arrasta o desenho
    this.arrasto = { ...PARADO, aperto: apertada(1) };
    jogo.segue(true);
    this.gira();
  }
  /** Fechada, a janela some da memória: a árvore é a tela mais pesada do programa. */
  fecha(): void {
    if (this.aberta) devolve();
    this.aberta = false; this.guardada = false; this.para();
    const w = this.w;
    if (!w || w.isDestroyed()) return;
    w.hide();
    // o último ajuste é gravado 400 ms depois de feito: a janela espera por ele antes de sair
    setTimeout(() => { if (!w.isDestroyed() && !this.aberta && !this.guardada) w.destroy(); }, 1500);
  }
  frente(sim: boolean): void {
    if (!sim && this.aberta) { this.aberta = false; this.guardada = true; this.para(); this.w?.hide(); }
    else if (sim && this.guardada) void this.abre();
  }
  acompanha(): void { if (this.aberta) this.poe(); }
  marcaAreas(a: { x: number; y: number; l: number; a: number }[]): void { this.areas = a; }

  private poe(): boolean {
    const q = jogo.area();
    if (!q || !this.w) return false;
    const r = screen.screenToDipRect(null, { x: q.x, y: q.y, width: q.l, height: q.a });
    this.w.setBounds(r);
    manda(this.w, 'arvore', { mostra: { altura: r.height, largura: r.width } });
    return true;
  }
  private para(): void { if (this.t) clearTimeout(this.t); this.t = null; this.emCima = false; this.arrasto = PARADO; if (this.w && !this.w.isDestroyed()) this.w.setIgnoreMouseEvents(true); }
  private gira(): void {
    if (!this.aberta || !this.w) return;
    // só o botão esquerdo arrasta a árvore no jogo. Olha sempre no mesmo ritmo: demorar para notar o aperto deixava o desenho para trás
    const p = screen.getCursorScreenPoint(), b = this.w.getBounds(), x = p.x - b.x, y = p.y - b.y;
    const em = this.areas.some((r) => x >= r.x - FOLGA && y >= r.y - FOLGA && x < r.x + r.l + FOLGA && y < r.y + r.a + FOLGA);
    if (em !== this.emCima) { this.emCima = em; this.w.setIgnoreMouseEvents(!em); }
    const esq = apertada(1), dentro = x >= 0 && y >= 0 && x < b.width && y < b.height;
    const r = passo(this.arrasto, { aperto: esq, x: p.x, y: p.y, pode: dentro && !em && !noPainelDoJogo(x, y, b.width, b.height) && this.aj().arvore.acompanha });
    this.arrasto = r.s;
    if (r.dx || r.dy || r.fim) manda(this.w, 'arvore', { anda: { dx: r.dx, dy: r.dy, fim: r.fim } });
    this.t = setTimeout(() => this.gira(), OLHA_MS);
  }
}
