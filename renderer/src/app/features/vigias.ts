import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import type { Vigia } from '../../../../shared/tipos';
import { QuandoPipe } from '../core/formato';
import { Loja } from '../core/loja';
import { Moeda } from '../shared/arte';
import { Icone } from '../shared/icone';
import { fino, vale } from './preco-partes';

/** As pesquisas que a pessoa quer repetir. A Forja não olha o site sozinha: ela abre a pesquisa, e diz o que é novo quando os anúncios são trazidos. */
@Component({
  selector: 'f-vigias', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Moeda, Icone, QuandoPipe],
  template: `@if (loja.e().vigias.length) { <section class="quadro"><header><h2>Pesquisas acompanhadas</h2></header>
    <div class="linhas">@for (v of loja.e().vigias; track v.id) { <div><div class="cresce"><b class="corta">{{ v.nome }}</b><span class="aux num">{{ v.liga }}@if (v.limite) {, até <f-moeda [n]="v.limite[1]" [v]="fino(v.limite[0])" [t]="16" />}
        @if (v.ultima; as u) {<br>Vista em {{ u.quando | quando }}, {{ u.quantos === 1 ? '1 anúncio' : u.quantos + ' anúncios' }}@if (u.menor != null) { @let k = val(u.menor);. O mais barato, <f-moeda [n]="k.n" [v]="k.v" [t]="16" />}}</span></div>
      @if (v.ultima?.novos; as n) { <span class="marca ganho">{{ n === 1 ? '1 novo' : n + ' novos' }}{{ v.limite ? ' no limite' : '' }}</span> }
      <button class="bt" [disabled]="!!loja.ocupado()" (click)="abre(v)"><f-icone n="lupa" [t]="13" />Pesquisar de novo</button><button class="leve so" title="Tirar da lista" [attr.aria-label]="'Tirar ' + v.nome" (click)="loja.tenta('preco.larga', { id: v.id })"><f-icone n="fecha" [t]="14" /></button></div> }</div>
    <p class="aux">A Forja não consulta o site por conta própria. Pesquise de novo e traga os anúncios: ela diz quais você ainda não tinha visto.</p></section> }`,
  styles: 'section { display: grid; gap: 8px; header { margin-bottom: 0; } } .cresce { display: grid; }',
})
export class Vigias {
  protected readonly loja = inject(Loja);
  protected readonly fino = fino;
  protected val(d: number): { v: string; n: string } { return vale(d, this.loja.e().mercado?.porDivine['exalted']); }
  protected abre(v: Vigia): void { void this.loja.tenta('mercado.abre', { url: v.link, para: 'preco' }); }
}
