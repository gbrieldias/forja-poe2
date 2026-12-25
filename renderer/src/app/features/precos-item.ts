import { ChangeDetectionStrategy, Component, computed, forwardRef, inject, input, signal } from '@angular/core';
import type { OrigemItem, Preco, PrecosTela } from '../../../../shared/tipos';
import { PctPipe } from '../core/formato';
import { Loja } from '../core/loja';
import { Arte, Moeda } from '../shared/arte';
import { tipoPeca } from '../shared/pecas';
import { Filtros } from './filtros';

/** Quanto pedem por um item e onde ver parecidos. O preço nunca é inventado: ou está escrito no item, ou vem de um site que publica a média. A build aberta não muda nada aqui. */
@Component({
  selector: 'f-vista-preco', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, Moeda, PctPipe, Filtros, forwardRef(() => Copiados)],
  template: `
    @let p = preco();
    <section class="quadro">
      <header><div class="cab"><f-arte class="caixinha" [peca]="p.item ?? { nome: p.moeda?.nome ?? p.nome }" [l]="50" [a]="60" /><div><h2 [class]="p.item?.rar ?? ''">{{ p.nome }}</h2>@if (p.item && p.item.basePt !== p.nome) { <span class="fraco">{{ p.item.basePt }}</span> }<span class="aux num">{{ sobre() }}</span></div></div>
        @if (noJogo() && loja.e().mercado; as m) { <select aria-label="Liga" (change)="loja.tenta('ajustes.muda', { liga: $any($event.target).value })">@for (l of $any(m).ligas; track l) { <option [value]="l" [selected]="l === $any(m).liga">{{ l }}</option> }</select>@if ($any(m).porDivine['exalted']; as x) { <span class="chip num" title="Cotação do poe.ninja"><f-moeda n="divine" [v]="1" [so]="true" /> = <f-moeda n="exalted" [v]="fino(x)" [so]="true" /></span> } }</header>
      @if (origem()?.duvidas?.length) { <p class="alerta">Lido da tela com dúvida em: {{ duvida() }}</p> }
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
        <f-filtros [preco]="p" />
        <f-copiados />
        <p class="aux">{{ loja.aj().mercadoEm === 'janela' ? 'A busca abre o site oficial numa janela da Forja' : 'A busca abre no navegador' }}, na liga {{ loja.e().mercado?.liga ?? (loja.aj().liga || 'Standard') }}. Para ver a média sem sair do jogo, abra o mercado com <strong>Shift+Alt+clique</strong> no item e aperte {{ loja.aj().teclas.preco || 'a tecla de preço' }} de novo.</p>
      }
    </section>`,
  styles: `section { display: grid; gap: 8px; justify-items: stretch; header { margin-bottom: 0; } } header select { max-width: 200px; min-height: 26px; font-size: 13px; } .valor { font-size: 20px; font-weight: 600; line-height: 1.2; color: var(--cobre-claro); } .cab { display: flex; align-items: center; gap: 12px; min-width: 0; padding-block: 4px; > div { display: grid; min-width: 0; line-height: 1.3; } } .ob { display: flex; align-items: center; gap: 9px; }`,
})
export class VistaPreco {
  protected readonly loja = inject(Loja);
  readonly preco = input.required<Preco>();
  readonly origem = input<OrigemItem | null>(null);
  readonly noJogo = input(false);
  protected readonly fino = fino;
  protected vale(d: number): { v: string; n: string } { return vale(d, this.loja.e().mercado?.porDivine['exalted']); }
  protected readonly sobre = computed(() => { const p = this.preco(), i = p.item; return [p.classe || (i ? tipoPeca(i) : ''), i?.ilvl ? `item nível ${i.ilvl}` : '', i?.q ? `qualidade ${i.q}%` : '', i?.corrompido ? 'corrompido' : '', p.espelhado ? 'espelhado' : '', p.identificado ? '' : 'não identificado'].filter(Boolean).join(', '); });
  protected readonly duvida = computed(() => this.origem()?.duvidas.map((d) => d.texto).join('; '));
}
/** Os anúncios que a pessoa copiou do site depois de pesquisar. Copiar é o único jeito permitido: a GGG não oferece consulta de anúncios do PoE2. */
@Component({
  selector: 'f-copiados', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, Moeda],
  template: `
    @if (loja.copiados(); as c) {
      <div class="cab"><h3>Anúncios copiados</h3><button class="leve" (click)="loja.copiados.set(null)">Limpar</button></div>
      @if (c.mediana != null && c.menor != null) { @let a = vale(c.menor); @let b = vale(c.mediana);
        <dl class="dois num"><div><dt>Mais barato</dt><dd><f-moeda [n]="a.n" [v]="a.v" [t]="22" /></dd></div><div><dt>Valor do meio</dt><dd><f-moeda [n]="b.n" [v]="b.v" [t]="22" /></dd></div></dl> }
      @if (c.itens.length) { <table class="num zebra"><tbody>@for (x of c.itens.slice(0, tudo() ? 100 : 8); track $index) { @let y = x.divine == null ? null : vale(x.divine); <tr><td><span class="ob"><f-arte class="caixinha" [peca]="x" [t]="28" /><span [class]="x.rar">{{ x.nome || x.base }}</span></span></td><td class="n"><f-moeda [n]="x.preco[1]" [v]="fino(x.preco[0])" [so]="true" /></td><td class="n fraco">@if (y && x.preco[1] !== y.n) { <f-moeda [n]="y.n" [v]="y.v" [so]="true" /> }</td></tr> }</tbody></table>
        @if (c.itens.length > 8) { <button class="leve" (click)="tudo.set(!tudo())">{{ tudo() ? 'Mostrar menos' : 'Mostrar os ' + c.itens.length }}</button> } }
      @else { <p class="fraco">Nenhum dos anúncios copiados tinha preço.</p> }
      <p class="aux">{{ c.semPreco ? (c.semPreco === 1 ? 'Um anúncio estava sem preço. ' : c.semPreco + ' anúncios estavam sem preço. ') : '' }}Preço muito abaixo dos outros costuma ser isca.</p>
    } @else { <div class="cab"><p class="aux">Para ver os preços aqui, @if (loja.aj().mercadoEm === 'janela') { clique em "Trazer para a Forja" na janela do mercado. } @else { aperte Ctrl+A e Ctrl+C na lista de anúncios do site. }</p><button class="leve" [disabled]="!!loja.ocupado()" (click)="pega()">Já copiei</button></div> }`,
  styles: `:host { display: grid; gap: 8px; border-top: 1px solid var(--linha); padding-top: 9px; } .cab { display: flex; align-items: center; justify-content: space-between; gap: 10px; button { flex: none; } } .dois { display: flex; gap: 28px; dt { color: var(--fraco); font-size: 13px; } dd { font-size: 17px; font-weight: 600; color: var(--cobre-claro); text-align: left; } } .ob { display: flex; align-items: center; gap: 9px; }`,
})
export class Copiados {
  protected readonly loja = inject(Loja);
  protected readonly tudo = signal(false);
  protected readonly fino = fino;
  protected vale(d: number): { v: string; n: string } { return vale(d, this.loja.e().mercado?.porDivine['exalted']); }
  protected async pega(): Promise<void> {
    const t = await this.loja.tenta('item.copiado', null, 'Lendo o que você copiou');
    if (typeof t !== 'string' || !t) return this.loja.diz('A última coisa copiada não é uma lista de anúncios.', 'perda');
    const r = await this.loja.tenta('preco.anuncios', { texto: t }, 'Lendo os anúncios');
    if (r) this.loja.copiados.set(r);
  }
}
/** Valor pequeno precisa de mais casas para não virar zero. */
export const fino = (v: number): string => (Number.isFinite(v) ? new Intl.NumberFormat('pt-BR', v >= 100 ? { maximumFractionDigits: 0 } : { maximumSignificantDigits: 3 }).format(v) : 'sem dado');
const vale = (d: number, ex?: number): { v: string; n: string } => (d >= 1 || !ex ? { v: fino(d), n: 'divine' } : { v: fino(d * ex), n: 'exalted' });
/** A conta dos preços que estavam na tela do mercado. */
@Component({
  selector: 'f-vista-mercado', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Moeda],
  template: `<section class="quadro"><header><h2>Preços na tela</h2></header>
    @let k = vale(precos().mediana); @let md = vale(precos().media);
    <p class="valor num"><f-moeda [n]="k.n" [v]="k.v" [t]="24" /></p>
    <p class="fraco num">Valor do meio entre {{ precos().vistos.length }} preços lidos. A média simples dá <f-moeda [n]="md.n" [v]="md.v" />.</p>
    <table class="num"><tbody>@for (v of precos().vistos.slice(0, 12); track $index) { @let y = vale(v.divine); <tr><td><f-moeda [n]="v.moeda" [v]="fino(v.valor)" /></td><td class="n"><f-moeda [n]="y.n" [v]="y.v" [so]="true" /></td></tr> }</tbody></table>
    <p class="aux">Conta só o que apareceu na foto. Preço muito abaixo dos outros costuma ser isca.</p></section>`,
  styles: `section { display: grid; gap: 8px; header { margin-bottom: 0; } } .valor { font-size: 20px; font-weight: 600; line-height: 1.2; color: var(--cobre-claro); }`,
})
export class VistaMercado {
  private readonly loja = inject(Loja);
  readonly precos = input.required<PrecosTela>();
  protected readonly fino = fino;
  protected vale(d: number): { v: string; n: string } { return vale(d, this.loja.e().mercado?.porDivine['exalted']); }
}
