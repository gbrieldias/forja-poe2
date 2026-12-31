// O alto do Conselheiro: até três trocas, com o que cada uma dá, quanto custa e por quê. As contas vêm prontas de fora.
import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { rotulo } from '../../../../shared/constantes';
import type { Indicacao } from '../../../../shared/recomenda';
import { Conselheiro } from '../core/conselheiro';
import { Melhoria } from '../core/melhoria';
import { Arte } from '../shared/arte';
import { Preco } from '../shared/cotacao';

@Component({
  selector: 'f-indicacoes', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, Preco],
  template: `@for (x of l(); track x.slot + x.id) { @let k = x.id ? c.cand(x.id) : null; @let p = k?.k?.c?.item ?? m.peca(x.slot);
      <article class="quadro"><div class="alto"><f-arte class="caixinha" [class.vaga]="!k" [peca]="p" [t]="68" /><div class="nome"><span class="aux">{{ rotulo(x.slot) }}</span>@if (k) { <b [class]="k.k.c.item.rar">{{ k.k.c.item.nomePt || k.k.c.item.basePt }}</b><small>{{ k.k.c.item.basePt }}</small> } @else { <b class="RARE">Uma rara melhor</b><small>no lugar de {{ p?.nomePt || 'nada equipado' }}</small> }</div></div>
        <p class="bem"><strong class="ganho num">{{ x.bem }}</strong>@if (x.mais) { <span class="aux num">{{ x.mais }}</span> }</p>
        <p class="porque">{{ x.porque }}</p>
        @if (x.aviso) { <p class="aviso">{{ x.aviso }}</p> }
        <div class="pe">@if (k) { <f-preco class="esq" [p]="k.k.c.preco" /> } @else { <span class="aux" title="O preço de uma rara só existe nos anúncios: ele aparece depois da busca">Preço só com a busca</span> }<button class="bt" [class.prim]="$first" (click)="abre.emit(x)">Ver melhorias</button></div></article>
    } @empty { @if (esperando()) { @for (n of [1, 2, 3]; track n) { <article class="quadro" aria-hidden="true"><div class="alto"><i class="vulto" style="width: 68px; height: 68px"></i><div class="nome"><i class="vulto" style="width: 60px; height: 11px"></i><i class="vulto" style="width: 130px; height: 15px"></i></div></div><i class="vulto" style="width: 55%; height: 22px"></i><i class="vulto" style="width: 90%; height: 12px"></i><div class="pe"><i class="vulto" style="width: 70px; height: 18px"></i><i class="vulto" style="width: 110px; height: 32px"></i></div></article> } } }`,
  styles: `:host { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); } @container (min-width: 760px) { :host { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
    article { display: flex; flex-direction: column; gap: 10px; } .alto { display: flex; align-items: center; gap: 13px; min-width: 0; } .vaga { opacity: .55; } .nome { display: grid; gap: 2px; min-width: 0; line-height: 1.3; b { font-size: 16px; font-weight: 600; } small { color: var(--fraco); font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } }
    .bem { display: grid; gap: 1px; strong { font-size: 20px; font-weight: 700; line-height: 1.2; } } .porque { color: var(--texto-2); font-size: 13px; } .aviso { color: var(--alerta); font-size: 13px; padding-left: 10px; border-left: 2px solid currentColor; } .pe { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: auto; padding-top: 10px; border-top: 1px solid var(--linha); }`,
})
export class Indicacoes {
  protected readonly c = inject(Conselheiro); protected readonly m = inject(Melhoria); protected readonly rotulo = rotulo;
  readonly l = input.required<Indicacao[]>(); /** ainda há peça para analisar: o lugar delas fica guardado */ readonly esperando = input(false);
  readonly abre = output<Indicacao>();
}
