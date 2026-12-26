import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { reserva, rotulo } from '../../../../shared/constantes';
import { nomeObjetivo } from '../../../../shared/objetivos';
import type { Comparacao, OrigemItem } from '../../../../shared/tipos';
import { PctPipe, tom } from '../core/formato';
import { Loja } from '../core/loja';
import { Arte } from './arte';
import { Icone } from './icone';
import { Item, LadoALado, Mudancas, SeloTela } from './pecas';

/** Resultado de uma comparação, igual na página e no painel do jogo. O resultado vale para o objetivo desta build, não para o mercado. */
@Component({
  selector: 'f-resultado', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, Icone, Item, LadoALado, Mudancas, SeloTela, PctPipe], host: { '[class.mini]': 'mini()' },
  template: `
    @if (origem()?.duvidas?.length) { <div class="faixa"><div><strong>Lido da tela, com dúvida.</strong> Confira antes de confiar: @for (d of origem()!.duvidas; track $index) { <div>{{ d.texto }}</div> } Com Ctrl+C no item a leitura é exata.</div></div> }
    @if (mini()) {
      @for (o of vistos(); track o.slot) {
        @let v = o.veredito;
        <section class="quadro">
          <header><div class="par2"><f-arte class="caixinha" [peca]="o.atual" [t]="38" /><f-icone n="direita" [t]="14" class="fraco" /><f-arte class="caixinha" [peca]="comp().item" [t]="38" /><div><f-selo [selo]="v.selo" [nome]="v.nome" /><b class="onde">{{ rotulo(o.slot) }}</b><div class="aux">no lugar de <span [class]="o.atual?.rar ?? ''">{{ o.atual?.nomePt ?? 'nada' }}</span></div></div></div>
            <div class="pct"><strong class="num" [class]="tom(v.pontos)">{{ v.pontos | pct }}</strong><span class="aux">{{ objetivo() }}</span></div></header>
          @for (q of v.quebra; track q) { <p class="perda">{{ q }}</p> } @for (q of v.alertas; track q) { <p class="alerta">{{ q }}</p> }
          <f-mudancas [antes]="comp().antes" [depois]="o.novo" [max]="10" />
          @if (o.perde.length) { <p class="aux">Perde: {{ o.perde.join(', ') }}</p> }
          <button class="bt fim" (click)="usar.emit(o.slot)">Já estou usando, colocar na build</button>
        </section>
      }
      <section class="quadro"><f-item [peca]="comp().item" [contra]="contra()" [arte]="72" />@if (fora().length) { <p class="alerta aux">Fora da conta: {{ fora().join('; ') }}</p> }@if (alto()) { <p class="perda">{{ alto() }}</p> }</section>
    } @else {
      @if (comp().op.length > 1) { <div class="lugares" role="radiogroup" aria-label="Lugar da peça">@for (o of comp().op; track o.slot) { <button role="radio" [attr.aria-checked]="o.slot === qual()?.slot" (click)="lugar.set(o.slot)"><f-arte class="caixinha" [peca]="o.atual" [t]="36" /><span><small>{{ rotulo(o.slot) }}</small><b class="num" [class]="tom(o.veredito.pontos)">{{ o.veredito.pontos | pct }}</b></span></button> }</div> }
      @if (qual(); as o) {
        @let v = o.veredito;
        <section class="quadro larga"><header><h2>{{ rotulo(o.slot) }}</h2><button class="bt" (click)="guardar.emit(o.slot)">Guardar no histórico</button><button class="bt brasa" (click)="usar.emit(o.slot)">Usar na build</button></header>
          <f-lado-a-lado [atual]="o.atual" [nova]="comp().item" [antes]="comp().antes" [depois]="o.novo">
            <div alto class="res"><f-selo [selo]="v.selo" [nome]="v.nome" /><div class="pct"><strong class="num" [class]="tom(v.pontos)">{{ v.pontos | pct }}</strong><span class="aux">{{ objetivo() }}</span></div></div>
            @for (q of v.quebra; track q) { <p class="perda">{{ q }}</p> } @for (q of v.alertas; track q) { <p class="alerta">{{ q }}</p> }
            @if (o.perde.length) { <p class="aux">Perde: {{ o.perde.join(', ') }}</p> }
            @if (fora().length) { <p class="alerta aux">Fora da conta: {{ fora().join('; ') }}</p> }@if (alto()) { <p class="perda">{{ alto() }}</p> }
          </f-lado-a-lado></section>
      }
    }`,
  styles: `:host { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); align-items: start; container-type: inline-size; } .pct { text-align: right; padding-right: 6px; strong { font-size: 20px; line-height: 1.1; display: block; } } :host(.mini) header { flex-wrap: nowrap; padding-block: 7px; } .onde { margin-left: 8px; } .fim { margin-top: 10px; } :host(.mini) { gap: 8px; }
    .par2 { display: flex; align-items: center; gap: 6px; min-width: 0; > div { margin-left: 5px; min-width: 0; } } .res { display: flex; align-items: center; justify-content: space-between; }
    .lugares { display: flex; flex-wrap: wrap; gap: 6px; button { display: flex; align-items: center; gap: 9px; padding: 5px 14px 5px 5px; border: 1px solid var(--linha); border-radius: var(--raio); background: var(--painel); text-align: left; &:hover { background: var(--passa); } &[aria-checked='true'] { background: var(--marcado); border-color: var(--cobre); } span { display: grid; line-height: 1.25; } small { font-size: 12px; color: var(--fraco); } } }`,
})
export class Resultado {
  readonly comp = input.required<Comparacao>();
  readonly origem = input<OrigemItem | null>(null);
  readonly mini = input(false);
  readonly usar = output<string>();
  readonly guardar = output<string>();
  private readonly loja = inject(Loja);
  protected readonly rotulo = rotulo;
  protected readonly tom = tom;
  protected readonly objetivo = computed(() => nomeObjetivo(this.loja.objetivo()));
  /** O que o quadro do item já não avisou. */
  protected readonly fora = computed(() => this.comp().naoCalculado.filter((x) => !this.comp().item.naoLidas.includes(x)));
  protected readonly alto = computed(() => { const c = this.comp(); return c.item.nivelReq > c.nivelPersonagem ? `Precisa do nível ${c.item.nivelReq}; o personagem está no ${c.nivelPersonagem}.` : ''; });
  protected readonly lugar = linkedSignal(() => this.comp().op[0]?.slot ?? '');
  protected readonly qual = computed(() => this.comp().op.find((o) => o.slot === this.lugar()) ?? this.comp().op[0] ?? null);
  /** No painel os atributos são marcados contra a peça do primeiro lugar mostrado. */
  protected readonly contra = computed(() => { const a = this.vistos()[0]?.atual; return a ? { outra: a, lado: 'nova' as const } : null; });
  /** No jogo só aparece onde a peça muda alguma coisa; se em nenhum muda, o melhor lugar. */
  protected readonly vistos = computed(() => { const l = this.comp().op, m = l.filter((o) => Object.keys(o.veredito.medidas).length || o.veredito.quebra.length || !reserva(o.slot, this.comp().antes.conjunto)); return (m.length ? m : l).slice(0, 4); });
}
