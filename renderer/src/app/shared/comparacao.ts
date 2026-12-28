import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { reserva, rotulo } from '../../../../shared/constantes';
import { nomeObjetivo } from '../../../../shared/objetivos';
import type { Comparacao, OrigemItem } from '../../../../shared/tipos';
import { PctPipe, tom } from '../core/formato';
import { Loja } from '../core/loja';
import { jaDitoNoImpacto } from '../../../../shared/impacto';
import { Arte } from './arte';
import { Impacto } from './impacto';
import { Item, LadoALado, Mudancas, SeloTela } from './pecas';
import { Troca } from './troca';

/** Resultado de uma comparação, igual na página e no painel do jogo. O resultado vale para o objetivo desta build, não para o mercado. */
@Component({
  selector: 'f-resultado', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, Impacto, Item, LadoALado, Mudancas, SeloTela, PctPipe, Troca], host: { '[class.mini]': 'mini()' },
  template: `
    @if (origem()?.duvidas?.length) { <div class="faixa"><div><strong>Lido da tela, com dúvida.</strong> Confira antes de confiar: @for (d of origem()!.duvidas; track $index) { <div>{{ d.texto }}</div> } Com Ctrl+C no item a leitura é exata.</div></div> }
    @if (mini()) {
      @if (vistos().length > 1) { <div class="lugares" role="radiogroup" aria-label="Lugar da peça">@for (o of vistos(); track o.slot) { <button role="radio" [attr.aria-checked]="o.slot === emUso()?.slot" (click)="lugar.set(o.slot)"><f-arte class="caixinha" [peca]="o.atual" [t]="32" /><span><small>{{ rotulo(o.slot) }}</small><b class="num" [class]="tom(o.veredito.pontos)">{{ o.veredito.pontos | pct }}</b></span></button> }</div> }
      @if (emUso(); as o) {
        <f-troca [comp]="comp()" [op]="o" [preco]="preco()">
          <ng-container aviso>@if (fora().length) { <p class="aviso alerta">Fora da conta: {{ fora().join('; ') }}</p> }@if (alto()) { <p class="aviso perda">{{ alto() }}</p> }</ng-container>
          <button class="bt prim largo" [attr.aria-expanded]="detalhe()" (click)="detalhe.set(!detalhe())">{{ detalhe() ? 'Esconder detalhes' : 'Ver detalhes' }}</button>
          <button class="bt" (click)="usar.emit(o.slot)">Já estou usando, colocar na build</button>
        </f-troca>
        @if (detalhe()) { <div class="tudo surge"><hr><f-mudancas [antes]="comp().antes" [depois]="o.novo" [max]="14" />@if (o.perde.length) { <p class="aux">Perde: {{ o.perde.join(', ') }}</p> }<hr><f-item [peca]="comp().item" [contra]="{ outra: o.atual, lado: 'nova' }" [arte]="64" /></div> }
      }
    } @else {
      @if (comp().op.length > 1) { <div class="lugares" role="radiogroup" aria-label="Lugar da peça">@for (o of comp().op; track o.slot) { <button role="radio" [attr.aria-checked]="o.slot === qual()?.slot" (click)="lugar.set(o.slot)"><f-arte class="caixinha" [peca]="o.atual" [t]="36" /><span><small>{{ rotulo(o.slot) }}</small><b class="num" [class]="tom(o.veredito.pontos)">{{ o.veredito.pontos | pct }}</b></span></button> }</div> }
      @if (qual(); as o) {
        @let v = o.veredito;
        <section class="quadro larga"><header><h2>{{ rotulo(o.slot) }}</h2><button class="bt" (click)="guardar.emit(o.slot)">Guardar no histórico</button><button class="bt prim" (click)="usar.emit(o.slot)">Usar na build</button></header>
          <f-lado-a-lado [atual]="o.atual" [nova]="comp().item" [antes]="comp().antes" [depois]="o.novo" [saldo]="saldo()">
            <div alto class="res"><f-selo [selo]="v.selo" [nome]="v.nome" /><div class="pct"><strong class="num" [class]="tom(v.pontos)">{{ v.pontos | pct }}</strong><span class="aux">{{ objetivo() }}</span></div></div>
            <div alto><f-impacto [antes]="comp().antes" [depois]="o.novo" [so]="true" /></div>
            @for (q of novos(v.quebra); track q) { <p class="perda">{{ q }}</p> } @for (q of novos(v.alertas); track q) { <p class="alerta">{{ q }}</p> }
            @if (o.perde.length) { <p class="aux">Perde: {{ o.perde.join(', ') }}</p> }
            @if (fora().length) { <p class="alerta aux">Fora da conta: {{ fora().join('; ') }}</p> }@if (alto()) { <p class="perda">{{ alto() }}</p> }
          </f-lado-a-lado></section>
      }
    }`,
  styles: `:host { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); align-items: start; container-type: inline-size; } .pct { text-align: right; padding-right: 6px; strong { font-size: 20px; line-height: 1.1; display: block; } } :host(.mini) { gap: 10px; } .largo { min-height: 38px; font-size: 15px; margin-top: 2px; } .tudo { display: grid; gap: 8px; hr { margin: 2px 0; width: 100%; } } .aviso { font-size: 13px; padding-left: 10px; border-left: 2px solid currentColor; } .res { display: flex; align-items: center; justify-content: space-between; }
    .lugares { display: flex; flex-wrap: wrap; gap: 6px; button { display: flex; align-items: center; gap: 9px; padding: 5px 14px 5px 5px; border: 1px solid var(--linha); border-radius: var(--raio); background: var(--painel); text-align: left; &:hover { background: var(--passa); } &[aria-checked='true'] { background: var(--marcado); border-color: var(--borda-ouro); } span { display: grid; line-height: 1.25; } small { font-size: 12px; color: var(--fraco); } } }`,
})
export class Resultado {
  readonly comp = input.required<Comparacao>();
  readonly origem = input<OrigemItem | null>(null);
  readonly mini = input(false);
  /** ganhos e perdas em duas listas, com o que fica igual */
  readonly saldo = input(false);
  readonly usar = output<string>();
  readonly guardar = output<string>();
  private readonly loja = inject(Loja);
  protected readonly rotulo = rotulo;
  protected readonly tom = tom;
  protected novos(l: string[]): string[] { return l.filter((q) => !jaDitoNoImpacto(q)); }
  protected readonly objetivo = computed(() => nomeObjetivo(this.loja.objetivo()));
  /** O que o quadro do item já não avisou. */
  protected readonly fora = computed(() => this.comp().naoCalculado.filter((x) => !this.comp().item.naoLidas.includes(x)));
  protected readonly alto = computed(() => { const c = this.comp(); return c.item.nivelReq > c.nivelPersonagem ? `Precisa do nível ${c.item.nivelReq}; o personagem está no ${c.nivelPersonagem}.` : ''; });
  protected readonly lugar = linkedSignal(() => this.comp().op[0]?.slot ?? '');
  protected readonly qual = computed(() => this.comp().op.find((o) => o.slot === this.lugar()) ?? this.comp().op[0] ?? null);
  protected readonly detalhe = signal(false);
  protected readonly preco = computed(() => { const p = this.comp().preco; return p ? { n: p[2], v: p[0] } : null; });
  /** No jogo só aparece onde a peça muda alguma coisa; se em nenhum muda, o melhor lugar. */
  protected readonly vistos = computed(() => { const l = this.comp().op, m = l.filter((o) => Object.keys(o.veredito.medidas).length || o.veredito.quebra.length || !reserva(o.slot, this.comp().antes.conjunto)); return (m.length ? m : l).slice(0, 4); });
  protected readonly emUso = computed(() => this.vistos().find((o) => o.slot === this.lugar()) ?? this.vistos()[0] ?? null);
}
