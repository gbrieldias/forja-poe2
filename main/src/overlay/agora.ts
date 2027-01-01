// O quadro pequeno com o que fazer agora e os avisos, no canto do jogo. Abre sozinho com ele e deixa o clique passar:
// só o cabeçalho e os botões recebem o mouse. Enquanto está na tela, o programa olha onde está o cursor, e mais nada.
import { BrowserWindow, screen } from 'electron';
import type { Ajustes, AjustesAgora } from '../../../shared/tipos';
import { jogo, type Quadro } from '../game/janela-jogo';
import { BASE, caiu, pref, tranca } from '../windows/comum';

const OLHA_MS = 50, LARGO = 300, BORDA = 6;
/** O Windows não faz janela mais baixa que 39. O que sobra é transparente e deixa o clique passar. */
const MENOR = 40;
type Area = { x: number; y: number; l: number; a: number };
/** Onde o quadro fica: a posição é uma parte da tela do jogo, e ele nunca passa da borda. A letra acompanha a altura do jogo. */
export function lugarAgora(t: Quadro, g: AjustesAgora, altura: number, zoom: number): Quadro {
  const l = Math.round(Math.min(LARGO * Math.min(1.5, Math.max(0.85, t.a / 1080)) * (zoom || 1), t.l - 2 * BORDA)), a = Math.round(Math.min(Math.max(MENOR, altura), t.a - 2 * BORDA));
  const cabe = (v: number, de: number, ate: number): number => Math.round(Math.max(de, Math.min(ate, v)));
  return { x: cabe(t.x + g.x * t.l, t.x + BORDA, t.x + t.l - l - BORDA), y: cabe(t.y + g.y * t.a, t.y + BORDA, t.y + t.a - a - BORDA), l, a };
}

export class AgoraNoJogo {
  private w: BrowserWindow | null = null;
  private pronta: Promise<void> | null = null;
  private t: NodeJS.Timeout | null = null;
  private areas: Area[] = [];
  private altura = 0;
  private emCima = false;
  private movendo = false;
  private arrastando = false;
  /** a pessoa tirou no X: só volta quando o jogo abrir de novo, ou pela tecla */
  private tirado = false;
  /** a pessoa chamou pela tecla: vale mesmo com o "abrir sozinho" desligado */
  private chamado = false;
  /** `tapa`: há outro desenho em cima do jogo inteiro, como a árvore */
  constructor(private aj: () => Ajustes, private grava: (a: AjustesAgora) => void, private tapa: () => boolean) {}
  get janela(): BrowserWindow | null { return this.w; }
  private get quer(): boolean { return this.aj().painel && !this.tirado && (this.chamado || this.aj().agora.abre); }

  private prepara(): Promise<void> {
    if (this.pronta) return this.pronta;
    const w = (this.w = new BrowserWindow({
      width: LARGO, height: 160, show: false, frame: false, transparent: true, backgroundColor: '#00000000', resizable: false, focusable: false, skipTaskbar: true, hasShadow: false,
      alwaysOnTop: true, fullscreenable: false, maximizable: false, minimizable: false, title: 'Forja PoE2, agora', webPreferences: pref(),
    }));
    tranca(w);
    w.setAlwaysOnTop(true, 'screen-saver');
    w.setIgnoreMouseEvents(true);
    w.on('will-move', () => { this.arrastando = true; });
    w.on('moved', () => this.lembra());
    caiu(w);
    w.on('closed', () => { this.para(); this.w = null; this.pronta = null; this.altura = 0; this.areas = []; });
    this.pronta = new Promise((ok) => w.webContents.once('did-finish-load', () => { w.setBackgroundColor('#00000000'); ok(); }));
    void w.loadURL(BASE + 'index.html#/agora-jogo');
    return this.pronta;
  }
  /** Põe ou tira da tela, conforme o jogo, os ajustes e o que a pessoa pediu. */
  async confere(): Promise<void> {
    if (!jogo.naFrente || !this.quer) { this.para(); if (this.w && !this.w.isDestroyed()) this.w.hide(); return; }
    await this.prepara();
    if (!this.w || !jogo.naFrente || !this.quer || !this.poe()) return;
    jogo.segue(true);
    if (!this.t) this.t = setInterval(() => this.olha(), OLHA_MS);
  }
  alterna(): void { const na = this.quer; this.tirado = na; this.chamado = !na; void this.confere(); }
  /** A pessoa fixou o guia: o quadro aparece mesmo que ela o tivesse tirado. */
  chama(): void { this.tirado = false; this.chamado = true; void this.confere(); }
  tira(): void { this.tirado = true; this.chamado = false; void this.confere(); }
  /** O jogo fechou: a janela sai da memória, e o X deixa de valer. */
  fechouJogo(): void { this.tirado = false; this.chamado = false; this.para(); if (this.w && !this.w.isDestroyed()) this.w.destroy(); }
  acompanha(): void { if (this.t) this.poe(); }
  /** A tela diz a altura do que mostra e onde estão os botões. */
  mede(altura: number, areas: Area[]): void { this.altura = altura; this.areas = areas; if (this.t || this.quer) this.poe(); }

  private area(): Quadro | null {
    const q = jogo.area();
    if (!q) return null;
    const r = screen.screenToDipRect(null, { x: q.x, y: q.y, width: q.l, height: q.a });
    return { x: r.x, y: r.y, l: r.width, a: r.height };
  }
  private poe(): boolean {
    const t = this.area();
    if (!t || !this.w || this.w.isDestroyed()) return false;
    const r = lugarAgora(t, this.aj().agora, this.altura || 160, this.aj().zoom), b = this.w.getBounds();
    // no meio de um arrasto a posição é a da mão
    if (this.arrastando) return true;
    if (b.x !== r.x || b.y !== r.y || b.width !== r.l || b.height !== r.a) { this.movendo = true; this.w.setBounds({ x: r.x, y: r.y, width: r.l, height: r.a }); this.movendo = false; }
    return true;
  }
  private lembra(): void {
    this.arrastando = false;
    const t = this.area();
    if (!this.w || this.movendo || !t) return;
    const b = this.w.getBounds(), p = (v: number): number => Math.round(Math.min(1, Math.max(0, v)) * 1e4) / 1e4;
    this.grava({ ...this.aj().agora, x: p((b.x - t.x) / t.l), y: p((b.y - t.y) / t.a) });
    this.poe();
  }
  private para(): void { if (this.t) clearInterval(this.t); this.t = null; this.emCima = false; this.arrastando = false; if (this.w && !this.w.isDestroyed()) this.w.setIgnoreMouseEvents(true); }
  private olha(): void {
    const w = this.w;
    if (!w || w.isDestroyed()) return this.para();
    // só aparece depois de saber a altura: antes disso seria um quadro vazio
    const mostra = !this.tapa() && this.altura > 0;
    if (mostra !== w.isVisible()) { if (mostra) w.showInactive(); else w.hide(); }
    if (!mostra) return;
    const p = screen.getCursorScreenPoint(), b = w.getBounds(), x = p.x - b.x, y = p.y - b.y;
    const em = this.areas.some((r) => x >= r.x && y >= r.y && x < r.x + r.l && y < r.y + r.a);
    if (em !== this.emCima) { this.emCima = em; w.setIgnoreMouseEvents(!em); }
  }
}
