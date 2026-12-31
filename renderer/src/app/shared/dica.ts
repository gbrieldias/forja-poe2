// A descrição que aparece ao passar o mouse em cima de uma peça ou gema. Uma só para o programa todo, sempre inteira dentro da janela.
import { ChangeDetectionStrategy, Component, computed, Directive, effect, ElementRef, inject, Injectable, input, signal, viewChild, type OnDestroy } from '@angular/core';
import { rotulo } from '../../../../shared/constantes';
import type { Gema, Peca, PecaRef, TextoGema } from '../../../../shared/tipos';
import { Loja } from '../core/loja';
import { Arte } from './arte';
import { Item } from './pecas';

export interface GemaDica { gema: Gema; efetivo?: number; nota?: string; conjunto?: string }
export type Conteudo = { peca: Peca | PecaRef; slot?: string } | GemaDica | { diz: string };
/** Quanto o mouse precisa ficar parado: a dica de texto espera mais, porque quem já conhece a tela só passa por ela. */
const ESPERA = { figura: 140, texto: 380, outra: 40 };
@Injectable({ providedIn: 'root' })
export class Dica {
  readonly o = signal<{ que: Conteudo; em: DOMRect } | null>(null);
  private t = 0;
  /** Espera um instante, para não piscar quando o mouse só passa. */
  abre(que: Conteudo, em: HTMLElement): void { clearTimeout(this.t); this.t = window.setTimeout(() => { if (em.isConnected) this.o.set({ que, em: em.getBoundingClientRect() }); }, this.o() ? ESPERA.outra : 'diz' in que ? ESPERA.texto : ESPERA.figura); }
  fecha(): void { clearTimeout(this.t); this.o.set(null); }
}
@Directive({ selector: '[fDica]', host: { '(mouseenter)': 'abre()', '(mouseleave)': 'd.fecha()', '(focus)': 'foco()', '(blur)': 'd.fecha()', '(pointerdown)': 'd.fecha()' } })
export class ComDica implements OnDestroy {
  protected readonly d = inject(Dica);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  readonly fDica = input<Conteudo | null>(null);
  protected abre(): void { const q = this.fDica(); if (q) this.d.abre(q, this.el.nativeElement); }
  protected foco(): void { if (this.el.nativeElement.matches(':focus-visible')) this.abre(); }
  ngOnDestroy(): void { this.d.fecha(); }
}
const PEDE = ['Força', 'Destreza', 'Inteligência'];
@Component({
  selector: 'f-dica', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, Item],
  template: `
    @if (d.o(); as o) {
      <div #caixa popover="manual" id="dica-da-tela" class="caixa solto" [class.curta]="!!diz()" role="tooltip" [style.left.px]="lugar().x" [style.top.px]="lugar().y" [style.visibility]="lugar().ok ? 'visible' : 'hidden'">
        @if (diz(); as t) { <p class="texto">{{ t }}</p> }
        @if (peca(); as p) {
          <header><f-arte [peca]="p" [l]="56" [a]="72" /><div><strong [class]="p.rar">{{ inteira()?.nomePt || p.nome || p.basePt }}</strong>@if (p.basePt && p.basePt !== (inteira()?.nomePt || p.nome)) { <span class="fraco">{{ p.basePt }}</span> }@if (slot(); as s) { <span class="aux">{{ rotulo(s) }}</span> }</div></header>
          @if (inteira(); as i) { <f-item [peca]="i" [semNome]="true" /> } @else { <ul>@for (l of linhas(); track $index) { <li>{{ l }}</li> }</ul> }
        }
        @if (gema(); as g) {
          <header><f-arte [gema]="g.gema" [t]="48" /><div><strong [class]="'gem c-' + g.gema.cor">{{ g.gema.pt }}</strong><span class="aux">{{ texto()?.marcas }}</span></div></header>
          <p class="num nums">@if (g.gema.nivel != null) { <span>Nível <b>{{ g.gema.nivel }}</b></span> }@if (g.efetivo && g.efetivo !== g.gema.nivel) { <span>Nível efetivo <b>{{ g.efetivo }}</b></span> }@if (g.gema.qualidade) { <span>Qualidade <b>{{ g.gema.qualidade }}%</b></span> }@if (g.conjunto) { <span>{{ g.conjunto }}</span> }</p>
          @if (texto()?.texto; as t) { <p class="fala">{{ t }}</p> }
          @if (pede(); as x) { <p class="aux">Pede {{ x }}</p> }@if (!loja.simples() && texto()?.armas) { <p class="aux">Armas: {{ texto()!.armas }}</p> }
          @if (g.nota) { <p class="alerta">{{ g.nota }}</p> }
        }
      </div>
    }`,
  styles: `:host { position: fixed; inset: 0; pointer-events: none; z-index: 20; } .caixa { position: fixed; inset: auto; margin: 0; overflow: visible; color: var(--texto); &.curta { max-width: min(320px, calc(100% - 12px)); padding: 7px 11px; border-color: var(--linha-3); } .texto { font-size: 13px; line-height: 1.45; white-space: pre-line; text-wrap: pretty; } } .caixa { width: max-content; max-width: min(380px, calc(100% - 12px)); display: grid; gap: 8px; padding: 10px 12px; }
    header { display: flex; gap: 12px; align-items: center; div { display: grid; min-width: 0; } strong { font-size: 15px; line-height: 1.25; } } li { color: var(--explicito); padding: 1px 0; } .nums { display: flex; flex-wrap: wrap; gap: 0 14px; color: var(--fraco); b { color: var(--titulo); } } .fala { color: var(--texto-2); }`,
})
export class DicaTela {
  protected readonly d = inject(Dica);
  protected readonly loja = inject(Loja);
  protected readonly rotulo = rotulo;
  private readonly caixa = viewChild<ElementRef<HTMLElement>>('caixa');
  private readonly eu = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly lugar = signal({ x: 0, y: 0, ok: false });
  protected readonly diz = computed(() => { const q = this.d.o()?.que; return q && 'diz' in q ? q.diz : ''; });
  protected readonly peca = computed(() => { const q = this.d.o()?.que; return q && 'peca' in q ? q.peca : null; });
  protected readonly slot = computed(() => { const q = this.d.o()?.que; return q && 'peca' in q ? q.slot : ''; });
  /** Peça com a conta do Path of Building; a da referência só tem as linhas. */
  protected readonly inteira = computed(() => { const p = this.peca(); return p && 'nomePt' in p ? p : null; });
  protected readonly linhas = computed(() => { const p = this.peca(); return p && 'pt' in p ? p.pt : []; });
  protected readonly gema = computed(() => { const q = this.d.o()?.que; return q && 'gema' in q ? q : null; });
  protected readonly texto = signal<TextoGema | null>(null);
  protected readonly pede = computed(() => { const p = this.texto()?.pede; return p ? PEDE.filter((_, i) => p[i] > 0).join(' e ') : ''; });
  constructor() {
    effect(() => { const n = this.gema()?.gema.nome; this.texto.set(null); if (n) void this.loja.pede('gema.texto', { nome: n }).then((t) => { if (this.gema()?.gema.nome === n) this.texto.set(t); }, () => undefined); });
    // ao lado do que está embaixo do mouse; sem espaço, do outro lado; nunca para fora da janela
    effect(() => {
      const o = this.d.o(), c = this.caixa()?.nativeElement; this.texto();
      if (!o || !c) { this.lugar.set({ x: 0, y: 0, ok: false }); return; }
      // na camada de cima, a dica aparece também sobre as janelinhas e as listas abertas
      if (!c.matches(':popover-open')) c.showPopover();
      requestAnimationFrame(() => {
        if (!c.isConnected) return;
        const t = this.eu.getBoundingClientRect(), k = t.width / (this.eu.offsetWidth || 1), L = this.eu.offsetWidth, A = this.eu.offsetHeight, l = c.offsetWidth, a = c.offsetHeight, e = { x: o.em.left / k, y: o.em.top / k, l: o.em.width / k, a: o.em.height / k };
        if ('diz' in o.que) { const baixo = e.y + e.a + 7; this.lugar.set({ x: Math.max(6, Math.min(e.x + e.l / 2 - l / 2, L - l - 6)), y: Math.max(6, baixo + a <= A - 6 ? baixo : e.y - a - 7), ok: true }); return; }
        const dir = e.x + e.l + 10, esq = e.x - l - 10;
        this.lugar.set({ x: Math.max(6, dir + l <= L - 6 ? dir : esq >= 6 ? esq : L - l - 6), y: Math.max(6, Math.min(e.y, A - a - 6)), ok: true });
      });
    });
    const sai = () => this.d.fecha();
    // Todo `title` da tela vira a dica do programa, no lugar da caixa branca do Windows. O texto continua valendo para leitor de tela.
    let em: HTMLElement | null = null;
    const entra = (alvo: EventTarget | null, ja = false): void => {
      const el = alvo instanceof Element ? alvo.closest<HTMLElement>('[title], [data-dica]') : null;
      if (el === em) return;
      if (em && !el) this.d.fecha();
      em = el; if (!el) return;
      const t = el.getAttribute('title');
      if (t !== null) { el.removeAttribute('title'); if (t) { el.dataset['dica'] = t; if (el.getAttribute('aria-label') !== t) el.setAttribute('aria-description', t); } else { delete el.dataset['dica']; el.removeAttribute('aria-description'); } }
      const d = el.dataset['dica'];
      if (d) { this.d.abre({ diz: d }, el); if (ja) return; } else this.d.fecha();
    };
    document.addEventListener('pointerover', (x) => entra(x.target)); document.addEventListener('pointerleave', () => entra(null));
    document.addEventListener('pointerdown', () => this.d.fecha());
    document.addEventListener('focusin', (x) => { if (x.target instanceof Element && x.target.matches(':focus-visible')) entra(x.target, true); }); document.addEventListener('focusout', () => entra(null));
    addEventListener('wheel', sai, { passive: true }); addEventListener('blur', sai); addEventListener('hashchange', sai); addEventListener('keydown', (x) => { if (x.key === 'Escape') sai(); });
  }
}
