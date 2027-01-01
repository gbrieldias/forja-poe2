import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { DIFICULDADE, FASES, IR, type FaseGuia, type PassoGuia } from '../../../../shared/jornada';
import type { Identidade } from '../../../../shared/identidade';
import { LojaFarming } from '../core/farming';
import { Loja } from '../core/loja';
import { Arte } from './arte';

/** A estratégia em andamento: o passo de agora inteiro, e a lista de todos ao lado. */
@Component({
  selector: 'f-jornada', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte],
  template: `@if (fa.aqui(); as x) {
    <div class="duas"><section class="quadro passo">
      <header><h2>{{ x.nome }}</h2><span class="marca">{{ fases[x.p.fase].nome }}, passo {{ x.a.n }} de {{ x.a.de }}</span>@if (x.j.estado === 'pausada') { <span class="marca">Pausada</span> }<span class="puxa"></span>
        <button class="bt" [attr.aria-pressed]="!!fa.e()?.fixa" title="Mostra o passo de agora no quadro por cima do jogo" (click)="fa.faz({ fixa: !fa.e()?.fixa })">{{ fa.e()?.fixa ? 'No jogo' : 'Mostrar no jogo' }}</button></header>
      <progress [value]="x.a.feitos" [max]="x.a.de" [attr.aria-label]="'Passos feitos nesta parte: ' + x.a.feitos + ' de ' + x.a.de"></progress>
      <div class="cab">@if (arte(); as p) { <f-arte class="caixinha" [peca]="p" [t]="56" [title]="p.nome" /> }<div><h1>{{ x.p.t }}</h1><p class="obj">{{ x.p.obj }}</p></div></div>
      <ol>@for (f of x.p.faca; track f) { <li><b class="num">{{ $index + 1 }}</b><span>{{ f }}</span></li> }</ol>
      @for (a of x.p.alertas ?? []; track a) { <p class="faixa">{{ a }}</p> }
      <p class="prosa"><b>Por quê: </b>{{ x.p.porque }}</p>
      <p class="prosa"><b>Pronto quando: </b>{{ x.p.pronto }}</p>
      <div class="bts">@if (x.j.estado === 'pausada') { <button class="bt prim" (click)="fa.anda('retoma')">Continuar</button> } @else { <button class="bt prim" (click)="fa.anda('proximo')">{{ fimDoMapa() ? 'Mapa feito, ir para o próximo' : 'Feito, próximo passo' }}</button> }
        <button class="bt" [disabled]="!x.i" (click)="fa.anda('anterior')">Passo anterior</button>@if (x.j.feitos.includes(x.p.id)) { <button class="bt" (click)="fa.anda('desfaz')">Repetir este passo</button> }
        @if (x.p.ir; as ir) { <button class="bt" (click)="loja.tenta('janela.abre', { rota: ir === 'navegar' ? 'navegar' : ir })">{{ irNome[ir] }}</button> }</div>
      <footer><span class="aux num">{{ x.j.mapas }} {{ x.j.mapas === 1 ? 'mapa marcado' : 'mapas marcados' }} por você</span><span class="puxa"></span>@if (x.j.estado === 'indo') { <button class="leve" (click)="fa.anda('pausa')">Pausar</button> }<button class="leve" (click)="fa.anda('recomeca')">Começar de novo</button><button class="leve" (click)="fa.anda('para')">Encerrar</button></footer>
    </section>
    <section class="quadro lista"><header><h2>Todos os passos</h2></header>
      @for (g of grupos(); track g.fase) { <h3>{{ fases[g.fase].nome }} <span class="aux">{{ fases[g.fase].diz.toLowerCase() }}</span></h3>
        <ul>@for (p of g.l; track p.id) { <li [class.aqui]="p.id === x.p.id"><input type="checkbox" [checked]="x.j.feitos.includes(p.id)" [attr.aria-label]="'Feito: ' + p.t" (change)="marca(p.id, $any($event.target).checked)"><button class="leve" (click)="fa.anda('vai', p.id)">{{ p.t }}</button></li> }</ul> }
      <dl><dt>Dificuldade</dt><dd>{{ dif[x.g.dificuldade] }}. {{ x.g.porque_dificuldade }}</dd><dt>Velocidade</dt><dd>{{ x.g.velocidade }}</dd><dt>Consistência</dt><dd>{{ x.g.consistencia }}</dd><dt>Depende da sorte</dt><dd>{{ x.g.sorte }}</dd></dl></section></div>
    <div class="tres"><section class="quadro"><header><h2>Deixe para trás</h2></header><ul>@for (t of x.g.ignora; track t) { <li>{{ t }}</li> }</ul></section><section class="quadro"><header><h2>Para render mais</h2></header><ul>@for (t of x.g.otimiza; track t) { <li>{{ t }}</li> }</ul></section>
      <section class="quadro"><header><h2>Quando mudar</h2></header><ul>@for (p of x.g.proximos; track p.id) { <li><b>{{ nomeDe(p.id) }}. </b>{{ p.porque }}</li> }</ul></section></div>
  }`,
  styles: `:host { display: grid; gap: 12px; } .duas, .tres { display: grid; gap: 12px; align-items: start; grid-template-columns: minmax(0, 1fr); } @container (min-width: 900px) { .duas { grid-template-columns: minmax(0, 1fr) 340px; } .tres { grid-template-columns: repeat(3, minmax(0, 1fr)); align-items: stretch; } }
    .passo { display: grid; gap: 11px; > header { margin-bottom: 0; } } .cab { display: flex; gap: 14px; align-items: center; } .obj { color: var(--texto-2); font-size: 15px; } ol { display: grid; gap: 7px; li { display: flex; gap: 11px; font-size: 15px; line-height: 1.45; } b { color: var(--ouro); min-width: 14px; } span { max-width: 74ch; } }
    .bts { display: flex; flex-wrap: wrap; gap: 8px; } footer { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; border-top: 1px solid var(--linha); padding-top: 6px; margin-bottom: -4px; } .puxa { flex: 1; }
    .lista { h3 { margin: 10px 0 2px; &:first-of-type { margin-top: 0; } } li { display: flex; align-items: center; gap: 8px; border-radius: 6px; padding-left: 6px; button { flex: 1; text-align: left; } &.aqui { background: var(--marcado); button { color: var(--ouro-claro); } } } } dl { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 4px 12px; margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--linha); font-size: 13px; dt { color: var(--fraco); } } .tres li { padding: 4px 0; line-height: 1.45; }`,
})
export class JornadaTela {
  protected readonly fa = inject(LojaFarming); protected readonly loja = inject(Loja);
  protected readonly fases = FASES; protected readonly irNome = IR; protected readonly dif = DIFICULDADE;
  protected readonly grupos = computed(() => { const g = this.fa.aqui()?.g; return g ? (['antes', 'mapa', 'sessao'] as FaseGuia[]).map((fase) => ({ fase, l: g.passos.filter((p) => p.fase === fase) })) : []; });
  protected readonly fimDoMapa = computed(() => { const x = this.fa.aqui(); return !!x && x.p.fase === 'mapa' && x.g.passos[x.i + 1]?.fase !== 'mapa'; });
  /** Unique pede a base e a raridade, para a imagem certa: elas estão nos Tablets do guia */
  protected readonly arte = computed((): Identidade | null => { const n = this.fa.aqui()?.p.item; if (!n) return null; const u = this.fa.farms()?.farms.flatMap((f) => f.niveis).flatMap((v) => v.tablets).find((t) => t.nome === n); return u ? { nome: n, base: u.base, rar: 'UNIQUE' } : { nome: n }; });
  protected nomeDe(id: string): string { return this.fa.farms()?.farms.find((f) => f.id === id)?.nome ?? id; }
  protected marca(id: PassoGuia['id'], sim: boolean): void { this.fa.anda(sim ? 'proximo' : 'desfaz', id); }
}
