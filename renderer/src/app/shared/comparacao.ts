import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { reserva, nomeLugar } from '../../../../shared/constantes';
import { nomeObjetivo } from '../../../../shared/objetivos';
import type { Comparacao, OrigemItem } from '../../../../shared/tipos';
import { PctPipe, tom } from '../core/formato';
import { Loja } from '../core/loja';
import { jaDitoNoImpacto } from '../../../../shared/impacto';
import { decide, decideEm } from '../../../../shared/decisao';
import { impacto, type Tom } from '../../../../shared/impacto';
import { minimosResist } from '../../../../shared/veredito';
import { Arte } from './arte';
import { Impacto } from './impacto';
import { Item, LadoALado, Mudancas, SeloTela } from './pecas';
import { Troca } from './troca';

/** Resultado de uma comparação, igual na página e no painel do jogo. O resultado vale para o objetivo desta build, não para o mercado. */
@Component({
  selector: 'f-resultado', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, Impacto, Item, LadoALado, Mudancas, SeloTela, PctPipe, Troca], host: { '[class.mini]': 'mini()' },
  template: `
    @if (origem()?.duvidas?.length) { <div class="faixa"><div><strong>Lido da tela, com dúvida.</strong> Confira antes de confiar: @for (d of origem()!.duvidas; track $index) { <div>{{ d.texto }}</div> } Com Ctrl+C no item a leitura é exata.</div></div> }
    @if (decisao(); as d) { <div class="dec" [class]="d.tom" role="status">@if (mini()) { <b [class]="comp().item.rar">{{ comp().item.nomePt }}</b> }<strong>{{ d.titulo }}</strong><span>{{ d.porque }}</span></div> }
    @if (mini()) {
      @if (vistos().length > 1) { <div class="lugares" role="radiogroup" aria-label="Lugar da peça">@for (o of vistos(); track o.slot) { <button role="radio" [attr.aria-checked]="o.slot === emUso()?.slot" (click)="lugar.set(o.slot)"><f-arte class="caixinha" [peca]="o.atual" [t]="32" /><span><small>{{ nomeLugar(o) }}</small><b class="num" [class]="tom(o.veredito.pontos)">{{ o.veredito.pontos | pct }}</b></span></button> }</div> }
      @if (quadro(); as q) { <table class="cada num"><thead><tr><th></th>@for (c of q.colunas; track c.slot) { <th scope="col" [class.este]="c.slot === emUso()?.slot">{{ c.nome }}<small [class]="c.tom">{{ c.diz }}</small></th> }</tr></thead>
        <tbody>@for (l of q.linhas; track l.nome) { <tr><th scope="row">{{ l.nome }}</th>@for (x of l.v; track $index) { <td [class]="x.tom">{{ x.t }}</td> }</tr> }</tbody></table> }
      @if (emUso(); as o) {
        @if (!quadro() || detalhe()) { <f-troca [comp]="comp()" [op]="o" [preco]="preco()">
          <ng-container aviso>@if (fora().length) { <p class="aviso alerta">Fora da conta: {{ fora().join('; ') }}</p> }@if (alto()) { <p class="aviso perda">{{ alto() }}</p> }</ng-container>
        </f-troca> } @else { @if (alto()) { <p class="aviso perda">{{ alto() }}</p> } }
        <button class="bt prim largo" [attr.aria-expanded]="detalhe()" (click)="detalhe.set(!detalhe())">{{ detalhe() ? 'Esconder detalhes' : 'Ver detalhes' }}</button>
        <button class="bt" (click)="usar.emit(o.slot)">Já estou usando{{ quadro() ? ' em ' + nomeLugar(o) : '' }}, colocar na build</button>
        @if (detalhe()) { <div class="tudo surge"><hr><f-mudancas [antes]="comp().antes" [depois]="o.novo" [max]="14" />@if (o.perde.length) { <p class="aux">Perde: {{ o.perde.join(', ') }}</p> }<hr><f-item [peca]="comp().item" [contra]="{ outra: o.atual, lado: 'nova' }" [arte]="64" /></div> }
      }
    } @else {
      @if (comp().op.length > 1) { <div class="lugares" role="radiogroup" aria-label="Lugar da peça">@for (o of comp().op; track o.slot) { <button role="radio" [attr.aria-checked]="o.slot === qual()?.slot" (click)="lugar.set(o.slot)"><f-arte class="caixinha" [peca]="o.atual" [t]="36" /><span><small>{{ nomeLugar(o) }}</small><b class="num" [class]="tom(o.veredito.pontos)">{{ o.veredito.pontos | pct }}</b></span></button> }</div> }
      @if (qual(); as o) {
        @let v = o.veredito;
        <section class="quadro larga"><header><h2>{{ nomeLugar(o) }}</h2><button class="bt" (click)="guardar.emit(o.slot)">Guardar no histórico</button><button class="bt prim" (click)="usar.emit(o.slot)">Usar na build</button></header>
          <f-lado-a-lado [atual]="o.atual" [nova]="comp().item" [antes]="comp().antes" [depois]="o.novo" [saldo]="saldo()">
            <div alto class="res"><f-selo [selo]="v.selo" [nome]="v.nome" /><div class="pct"><strong class="num" [class]="tom(v.pontos)">{{ v.pontos | pct }}</strong><span class="aux">{{ objetivo() }}</span></div></div>
            <div alto><f-impacto [antes]="comp().antes" [depois]="o.novo" [so]="true" /></div>
            @for (q of novos(v.quebra); track q) { <p class="perda">{{ q }}</p> } @for (q of novos(v.alertas); track q) { <p class="alerta">{{ q }}</p> }
            @if (o.perde.length) { <p class="aux">Perde: {{ o.perde.join(', ') }}</p> }
            @if (fora().length) { <p class="alerta aux">Fora da conta: {{ fora().join('; ') }}</p> }@if (alto()) { <p class="perda">{{ alto() }}</p> }
          </f-lado-a-lado></section>
      }
    }`,
  styles: `.dec { display: grid; gap: 2px; padding: 9px 12px; border: 1px solid var(--linha); border-left-width: 4px; border-radius: var(--raio); background: var(--painel); b { font-size: 14px; } strong { font-size: 17px; line-height: 1.25; } span { font-size: 13.5px; color: var(--texto-2); } &.ganho { background: var(--ganho-f); border-color: var(--ganho-l); strong { color: var(--ganho); } } &.perda { background: var(--perda-f); border-color: var(--perda-l); strong { color: var(--perda); } } &.alerta { background: var(--alerta-f); border-color: var(--alerta-l); strong { color: var(--alerta); } } }
    .cada { width: 100%; font-size: 13.5px; border-collapse: collapse; th, td { padding: 3px 6px; text-align: right; font-weight: 400; } tbody tr { border-top: 1px solid var(--linha); } tbody th, thead th:first-child { text-align: left; color: var(--texto-2); padding-left: 0; } thead th { font-weight: 600; vertical-align: top; small { display: block; font-weight: 400; } &.este { box-shadow: inset 0 -2px 0 var(--ouro); } } }
    :host { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); align-items: start; container-type: inline-size; } .pct { text-align: right; padding-right: 6px; strong { font-size: 20px; line-height: 1.1; display: block; } } :host(.mini) { gap: 10px; } .largo { min-height: 38px; font-size: 15px; margin-top: 2px; } .tudo { display: grid; gap: 8px; hr { margin: 2px 0; width: 100%; } } .aviso { font-size: 13px; padding-left: 10px; border-left: 2px solid currentColor; } .res { display: flex; align-items: center; justify-content: space-between; }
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
  protected readonly nomeLugar = nomeLugar;
  protected readonly tom = tom;
  protected novos(l: string[]): string[] { return l.filter((q) => !jaDitoNoImpacto(q)); }
  protected readonly objetivo = computed(() => nomeObjetivo(this.loja.objetivo()));
  /** O que o quadro do item já não avisou. */
  protected readonly fora = computed(() => this.comp().naoCalculado.filter((x) => !this.comp().item.naoLidas.includes(x)));
  protected readonly alto = computed(() => { const c = this.comp(); return c.item.nivelReq > c.nivelPersonagem ? `Precisa do nível ${c.item.nivelReq}; o personagem está no ${c.nivelPersonagem}.` : ''; });
  protected readonly lugar = linkedSignal(() => this.comp().op[0]?.slot ?? '');
  protected readonly qual = computed(() => this.comp().op.find((o) => o.slot === this.lugar()) ?? this.comp().op[0] ?? null);
  protected readonly decisao = computed(() => { const c = this.comp(), o = this.mini() ? null : this.qual(); return o ? decideEm(c, o) : decide(c); });
  /** Com dois anéis, as diferenças contra cada um, lado a lado: escolher qual sai é parte da resposta. */
  protected readonly quadro = computed(() => {
    const c = this.comp(), l = this.vistos(); if (l.length < 2) return null;
    const m = minimosResist(this.loja.aj().regua, this.loja.e().perfil?.filtros?.resist), nada = { t: 'igual', tom: 'fraco' as Tom | 'fraco' };
    const por = l.map((o) => { const i = impacto(c.antes, o.novo, m), v = new Map<string, typeof nada>(); for (const x of i.numeros) if (x.tom) v.set(x.nome, { t: x.dif, tom: x.tom }); for (const r of i.resist) if (r.dif) v.set(r.nome, { t: `${r.dif > 0 ? '+' : '−'}${Math.abs(r.dif)}%${r.falta ? `, fica ${r.valor}%` : ''}`, tom: r.tom || 'fraco' }); return v; });
    const nomes = [...new Set(por.flatMap((v) => [...v.keys()]))];
    return { colunas: l.map((o) => { const d = decideEm(c, o); return { slot: o.slot, nome: nomeLugar(o), diz: d.titulo.replace(/ no .+$/, ''), tom: d.tom || 'fraco' }; }), linhas: nomes.map((nome) => ({ nome, v: por.map((v) => v.get(nome) ?? nada) })) };
  });
  protected readonly detalhe = signal(false);
  protected readonly preco = computed(() => { const p = this.comp().preco; return p ? { n: p[2], v: p[0] } : null; });
  /** No jogo só aparece onde a peça muda alguma coisa; se em nenhum muda, o melhor lugar. */
  protected readonly vistos = computed(() => { const l = this.comp().op, m = l.filter((o) => Object.keys(o.veredito.medidas).length || o.veredito.quebra.length || !reserva(o.slot, this.comp().antes.conjunto)); return (m.length ? m : l).slice(0, 4); });
  protected readonly emUso = computed(() => this.vistos().find((o) => o.slot === this.lugar()) ?? this.vistos()[0] ?? null);
}
