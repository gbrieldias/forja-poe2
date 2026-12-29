import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, signal, untracked, viewChild } from '@angular/core';
import type { AjustesArvore, DadosArvore, FiltroArvore } from '../../../../shared/tipos';
import { aparencia } from '../core/aparencia';
import { Loja } from '../core/loja';
import { CORES, ESPECIAL, monta, pinta, visivel } from '../shared/desenho-arvore';
import { Logo } from '../shared/logo';
import { Icone } from '../shared/icone';
import { Regua } from '../shared/regua';
import { SeletorFase } from '../shared/pecas';
import { campos } from './campo';

/** Só o desenho e uma barra; o resto da janela deixa o clique ir para o jogo. */
@Component({
  selector: 'f-arvore-jogo', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Logo, Icone, Regua, SeletorFase],
  template: `
    <canvas #cv></canvas>
    @if (loja.pronto()) {
      <div class="barra" #barra>
        <div class="fila"><span class="logo"><f-logo [a]="26" /></span><strong>Árvore passiva</strong><f-fase /><span class="puxa"></span><button class="bt" [attr.aria-pressed]="asc()" (click)="asc.set(!asc())">Ascendência</button><button class="bt" (click)="loja.tenta('arvore.fecha', null)">Fechar</button></div>
        <div class="fila">
          <button class="bt so" title="Menor" aria-label="Menor" (click)="muda({ escala: escala(1 / 1.04) })"><f-icone n="minimiza" [t]="13" /></button><span class="num">{{ (v().escala * 100).toFixed(0) }}%</span><button class="bt so" title="Maior" aria-label="Maior" (click)="muda({ escala: escala(1.04) })"><f-icone n="mais" [t]="13" /></button>
          @for (s of setas; track s[0]) { <button class="bt so" [attr.aria-label]="'Mover para ' + s[1]" (click)="muda({ x: v().x + s[2], y: v().y + s[3] })"><f-icone [n]="s[0]" [t]="13" /></button> }
          <button class="bt prim" [disabled]="encaixe() === 'procura'" (click)="loja.tenta('arvore.encaixa', null)">Encaixar</button><button class="bt" (click)="muda({ x: 0, y: 0, escala: 1 })">Recomeçar</button>
          <span class="lin">Opacidade<f-regua nome="Opacidade do desenho" [de]="20" [ate]="100" [passo]="5" [seco]="true" [v]="v().opacidade * 100" (anda)="muda({ opacidade: $event / 100 })" /></span>
          <label class="lin"><input type="checkbox" [checked]="v().acompanha" (change)="muda({ acompanha: !v().acompanha })">Acompanhar quando eu arrasto</label></div>
        <div class="mostra" role="group" aria-label="O que aparece na árvore"><span class="fraco">Mostrar</span>@for (f of filtros(); track f.id) { <button class="bt" [attr.aria-pressed]="!oculta().has(f.id)" (click)="alterna(f.id)"><i [style.border-color]="f.cor" [style.background]="oculta().has(f.id) ? 'transparent' : f.cor"></i>{{ f.nome }}@if (f.n) { <span class="num fraco">{{ f.n }}</span> }</button> }</div>
        <p class="aux">{{ nota() }}</p>
      </div>
    }`,
  styles: `
    :host { position: fixed; inset: 0; pointer-events: none; } canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
    .barra { pointer-events: auto; position: absolute; left: 50%; top: 14px; transform: translateX(-50%); width: max-content; max-width: 94vw; display: grid; gap: 7px; padding: 8px 12px; background: linear-gradient(145deg, rgb(40 43 51 / .95), rgb(22 24 29 / .94) 55%, rgb(15 16 20 / .96)); border: 1px solid rgb(245 213 144 / .32); border-radius: 12px; box-shadow: var(--reflexo), var(--sombra-alta); strong { color: var(--titulo); } } .puxa { margin-left: auto; } f-regua { width: 90px; } .lin { display: flex; align-items: center; gap: 8px; } .logo { margin-right: 6px; } strong { font-size: 15px; } .mostra { display: flex; flex-wrap: wrap; gap: 4px 6px; align-items: center; > span { margin-right: 4px; } i { width: 10px; height: 10px; border-radius: 50%; border: 2px solid; } button { gap: 6px; } button[aria-pressed='false'] { background: none; border-color: transparent; color: var(--fraco); } }`,
})
export class ArvoreJogo {
  protected readonly loja = inject(Loja);
  protected readonly asc = signal(false);
  protected readonly setas: [string, string, number, number][] = [['oeste', 'a esquerda', -4, 0], ['leste', 'a direita', 4, 0], ['vai', 'cima', 0, -4], ['volta', 'baixo', 0, 4]];
  protected readonly v = signal<AjustesArvore>({ x: 0, y: 0, escala: 1, opacidade: 0.85, acompanha: true });
  private readonly tam = signal({ altura: innerHeight, largura: innerWidth });
  private readonly dados = signal<DadosArvore | null>(null);
  private readonly cv = viewChild.required<ElementRef<HTMLCanvasElement>>('cv');
  private readonly barra = viewChild<ElementRef<HTMLElement>>('barra');
  private readonly temMinha = computed(() => this.loja.pronto() && !!this.loja.e().minha?.passivas);
  private readonly fase = computed(() => (this.loja.pronto() && this.loja.fase()?.passivas ? this.loja.fase() : null));
  private readonly partes = computed(() => { const l = (this.loja.pronto() && this.loja.e().referencia?.fases) || [], i = l.indexOf(this.fase()!), tem = (f: (typeof l)[number]) => f !== this.fase() && !!f.passivas; return { antes: l.slice(0, Math.max(0, i)).filter(tem), depois: l.slice(i + 1).filter(tem) }; });
  protected readonly oculta = computed(() => new Set(this.v().oculta ?? []));
  /** A legenda é também o filtro: cada cor se liga e desliga, e a escolha fica gravada. */
  protected readonly filtros = computed((): { id: FiltroArvore; nome: string; cor: string; n: number }[] => {
    const c = this.cena(); if (!c) return [];
    const q: Partial<Record<string, number>> = {}, ref = !!this.fase(); let especiais = 0;
    for (const [i, e] of c.est) { const n = c.por.get(i); if (!n || !visivel(c, n) || n.t === 'inicio') continue; q[e] = (q[e] ?? 0) + 1; if (n.t === 'chave' || n.t === 'joia' || (n.a && n.t === 'notavel')) especiais++; }
    const l: { id: FiltroArvore; nome: string; cor: string; n: number }[] = (['falta', 'igual', 'sobra', 'futura', 'outra'] as const).map((id) => ({ id, cor: CORES[id], n: q[id] ?? 0, nome: { falta: this.temMinha() ? 'Build seguida, falta pegar' : 'Build seguida', igual: ref ? 'Já tem' : 'Sua build', sobra: 'Só na sua', futura: 'Futuros (próximas fases)', outra: 'Fases anteriores' }[id] }));
    return [...l, { id: 'especial' as const, nome: 'Destacar chaves e joias', cor: ESPECIAL, n: especiais }].filter((x) => x.n > 0);
  });
  protected alterna(id: FiltroArvore): void { const s = new Set(this.oculta()); if (!s.delete(id)) s.add(id); this.muda({ oculta: [...s] }); }
  private readonly cena = computed(() => { const d = this.dados(); return d && this.loja.pronto() ? monta(d, this.loja.e().minha, this.fase(), this.partes().antes, this.asc(), this.partes().depois) : null; });
  protected readonly nota = computed(() => (!this.temMinha() ? 'Sua árvore atual não foi registrada. Aparece só a da referência. ' : '') + ({ procura: 'Procurando a árvore na tela.', ok: this.v().acompanha ? 'Encaixada, e acompanha quando você arrasta. Mudou o zoom? Aperte Encaixar.' : 'Encaixada. Arrastou a árvore ou mudou o zoom? Aperte Encaixar.', nada: 'A árvore do jogo não foi encontrada na tela. Abra a árvore e aperte Encaixar, ou ajuste à mão com as setas, − e +.', '': 'Abra a árvore do jogo e aperte Encaixar.' })[this.encaixe()]);
  protected readonly encaixe = signal<'' | 'procura' | 'ok' | 'nada'>('');
  private antes: AjustesArvore | null = null;
  private quadro = 0;
  private grava = 0;
  private primeira = true;
  constructor() {
    document.documentElement.classList.add('vidro');
    aparencia('');
    campos(this.loja, 'arvore');
    void this.loja.arvore().then((d) => this.dados.set(d), () => this.encaixe.set('nada'));
    window.forja.ouve('arvore', (e) => {
      if (e.mostra) this.tam.set(e.mostra);
      if (e.encaixe === 'procura') { this.antes = this.v(); this.encaixe.set('procura'); }
      else if (e.encaixe === 'nada') this.encaixe.set('nada');
      else if (e.encaixe) {
        // o que a pessoa arrastou enquanto a foto era lida soma no lugar achado
        const t = this.tam(), v = this.v(), a = this.antes ?? v, u = (t.altura / 10_000) * e.encaixe.escala, o = this.cena()?.origem ?? { x: 0, y: 0 };
        this.encaixe.set('ok');
        this.muda({ escala: Math.round(e.encaixe.escala * 1000) / 1000, x: e.encaixe.x + o.x * u - t.largura / 2 + v.x - a.x, y: e.encaixe.y + o.y * u - t.altura / 2 + v.y - a.y });
      }
      if (e.anda) { const a = this.v(); if (e.anda.dx || e.anda.dy) this.v.set({ ...a, x: a.x + e.anda.dx, y: a.y + e.anda.dy }); if (e.anda.fim) this.guarda(); }
    });
    window.addEventListener('resize', () => this.tam.set({ altura: innerHeight, largura: innerWidth }));
    effect(() => { if (this.loja.pronto() && this.primeira) { this.primeira = false; const a = this.loja.aj().arvore; if (this.antes) this.antes = a; untracked(() => this.v.set({ ...a, oculta: a.oculta ?? [] })); } });
    effect((fim) => { const b = this.barra()?.nativeElement; if (!b) return; const diz = () => { const r = b.getBoundingClientRect(); void this.loja.pede('arvore.areas', { areas: [{ x: r.x, y: r.y, l: r.width, a: r.height }] }); }; this.tam(); this.dados(); diz(); const o = new ResizeObserver(diz); o.observe(b); fim(() => o.disconnect()); });
    effect(() => { const c = this.cena(), v = this.v(), t = this.tam(); if (!c) return; cancelAnimationFrame(this.quadro); this.quadro = requestAnimationFrame(() => {
      const k = this.cv().nativeElement, dpr = devicePixelRatio || 1, l = Math.round(t.largura * dpr), a = Math.round(t.altura * dpr);
      if (k.width !== l || k.height !== a) { k.width = l; k.height = a; }
      // com o zoom do jogo todo afastado cabem 10 mil unidades na altura da janela
      const u = (t.altura / 10_000) * v.escala, o = c.origem ?? { x: 0, y: 0 };
      pinta(k.getContext('2d')!, c, { u, x: t.largura / 2 + v.x - o.x * u, y: t.altura / 2 + v.y - o.y * u, l: t.largura, a: t.altura, dpr }, { fundo: false, alfa: v.opacidade, oculta: this.oculta() });
    }); });
  }
  protected escala(f: number): number { return Math.round(Math.min(6, Math.max(0.3, this.v().escala * f)) * 1000) / 1000; }
  protected muda(a: Partial<AjustesArvore>): void { this.v.update((v) => ({ ...v, ...a })); this.guarda(); }
  private guarda(): void { clearTimeout(this.grava); this.grava = window.setTimeout(() => void this.loja.pede('ajustes.muda', { arvore: this.v() }), 400); }
}
