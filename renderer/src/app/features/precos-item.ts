import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import type { OrigemItem, Preco, PrecosTela } from '../../../../shared/tipos';
import { PctPipe } from '../core/formato';
import { Loja } from '../core/loja';
import { Arte, Moeda } from '../shared/arte';
import { tipoPeca } from '../shared/pecas';
import { Anuncios } from './anuncios';
import { Filtros } from './filtros';
import { CabecaLiga, fino, vale } from './preco-partes';

/** Quanto pedem por um item e onde ver parecidos. O preço nunca é inventado: ou está escrito no item, ou vem de um site que publica a média. A build aberta não muda nada aqui. */
@Component({
  selector: 'f-vista-preco', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, Moeda, PctPipe, Filtros, Anuncios, CabecaLiga],
  template: `
    @let p = preco();
    <section class="quadro">
      <header><div class="cab"><f-arte class="caixinha" [peca]="p.item ?? { nome: p.moeda?.nome ?? p.nome }" [l]="50" [a]="60" /><div><h2 [class]="p.item?.rar ?? ''">{{ p.nome }}</h2>@if (p.item && p.item.basePt !== p.nome) { <span class="fraco">{{ p.item.basePt }}</span> }<span class="aux num">{{ sobre() }}</span></div></div>
<f-cabeca-liga /></header>
      @if (origem()?.duvidas?.length) { <p class="alerta">Lido da tela com dúvida em: {{ duvida() }}.@if (noJogo()) { Para vir tudo exato, aperte Ctrl+C em cima do item e depois {{ loja.aj().teclas.preco || 'a tecla de preço' }}. }</p> }
      @if (p.moeda; as m) { @if (m.divine) { @let k = vale(m.divine); <p class="valor num">1 vale <f-moeda [n]="k.n" [v]="k.v" [t]="24" /></p><p class="fraco num">1 Divine Orb compra {{ fino(1 / m.divine) }}. Cotação do poe.ninja.</p> } @else { <p class="fraco">Sem cotação no poe.ninja agora.</p> } }
      @if (p.pedido; as v) { <p class="valor num">Pedem <f-moeda [n]="v[2]" [v]="fino(v[0])" [t]="24" /></p>@if (p.pedidoDivine && v[1] !== 'divine') { <p class="fraco num">cerca de <f-moeda n="divine" [v]="fino(p.pedidoDivine)" /></p> } }
      @if (p.media; as d) {
        @let k = vale(d.divine); <p class="valor num"><f-moeda [n]="k.n" [v]="k.v" [t]="24" /></p>
        <p class="fraco num">Preço médio no poe.ninja@if (d.anuncios) {, com {{ d.anuncios }} à venda}@if (d.semana != null) {. Na semana, {{ d.semana | pct }}}</p>
        @if (!d.exata) { <p class="alerta aux">O poe.ninja não tem esta base. O valor é da {{ d.base }}.</p> }
        @if (d.outras.length) { <table class="num"><tbody>@for (o of d.outras; track $index) { @let y = vale(o.divine); <tr><td><span class="ob"><f-arte class="caixinha" [peca]="{ nome: p.item?.nome ?? o.base, base: o.base, rar: p.item?.rar }" [t]="30" />{{ o.base }}{{ o.corrompido ? ', corrompida' : '' }}</span></td><td class="n"><f-moeda [n]="y.n" [v]="y.v" [so]="true" /></td></tr> }</tbody></table> }
      } @else if (p.mediaErro) { <p class="perda">{{ p.mediaErro }}</p> }
      @else if (p.item?.rar === 'UNIQUE' && p.identificado) { <p class="fraco">O poe.ninja ainda não tem preço para este único.</p> }
      @if (p.item && !p.moeda) {
        <f-filtros #f [preco]="p" />
        <f-anuncios [busca]="f" [preco]="p" [noJogo]="noJogo()" />
@if (noJogo()) { <p class="aux">Para ver a média sem sair do jogo, abra o mercado dele com <strong>Shift+Alt+clique</strong> no item e aperte {{ loja.aj().teclas.preco || 'a tecla de preço' }} de novo.</p> }
      }
    </section>`,
  styles: `section { display: grid; gap: 8px; justify-items: stretch; header { margin-bottom: 0; } } header { flex-wrap: wrap; } .valor { font-size: 20px; font-weight: 600; line-height: 1.2; color: var(--ouro-claro); } .cab { display: flex; align-items: center; gap: 12px; min-width: 0; padding-block: 4px; > div { display: grid; min-width: 0; line-height: 1.3; } } .ob { display: flex; align-items: center; gap: 9px; }`,
})
export class VistaPreco {
  protected readonly loja = inject(Loja);
  readonly preco = input.required<Preco>();
  readonly origem = input<OrigemItem | null>(null);
  readonly noJogo = input(false);
  protected readonly fino = fino;
  protected vale(d: number): { v: string; n: string } { return vale(d, this.loja.e().mercado?.porDivine['exalted']); }
  protected readonly sobre = computed(() => { const p = this.preco(), i = p.item; return [p.classe || (i ? tipoPeca(i) : ''), i?.ilvl ? `nível do item ${i.ilvl}` : '', i?.q ? `qualidade ${i.q}%` : '', i?.corrompido ? 'corrompido' : '', p.espelhado ? 'espelhado' : '', p.identificado ? '' : 'não identificado'].filter(Boolean).join(', '); });
  protected readonly duvida = computed(() => this.origem()?.duvidas.map((d) => d.texto).join('; '));
}
/** A conta dos preços que estavam na tela do mercado. */
@Component({
  selector: 'f-vista-mercado', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Moeda],
  template: `<section class="quadro"><header><h2>Preços na tela</h2></header>
    @let k = vale(precos().mediana); @let md = vale(precos().media);
    <p class="valor num"><f-moeda [n]="k.n" [v]="k.v" [t]="24" /></p>
    <p class="fraco num">Valor do meio entre {{ precos().vistos.length }} preços lidos. A média simples dá <f-moeda [n]="md.n" [v]="md.v" />.</p>
    <table class="num"><tbody>@for (v of precos().vistos.slice(0, 12); track $index) { @let y = vale(v.divine); <tr><td><f-moeda [n]="v.moeda" [v]="fino(v.valor)" /></td><td class="n"><f-moeda [n]="y.n" [v]="y.v" [so]="true" /></td></tr> }</tbody></table>
    <p class="aux">Conta só o que apareceu na foto. Preço muito abaixo dos outros costuma ser isca.</p></section>`,
  styles: `section { display: grid; gap: 8px; header { margin-bottom: 0; } } .valor { font-size: 20px; font-weight: 600; line-height: 1.2; color: var(--ouro-claro); }`,
})
export class VistaMercado {
  private readonly loja = inject(Loja);
  readonly precos = input.required<PrecosTela>();
  protected readonly fino = fino;
  protected vale(d: number): { v: string; n: string } { return vale(d, this.loja.e().mercado?.porDivine['exalted']); }
}
