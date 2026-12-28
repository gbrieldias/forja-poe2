import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { impacto } from '../../../../shared/impacto';
import type { Conta } from '../../../../shared/tipos';
import { minimosResist } from '../../../../shared/veredito';
import { Loja } from '../core/loja';

/** As resistências com a peça nova e o que muda de importante, sempre à vista, em toda comparação de item. */
@Component({
  selector: 'f-impacto', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@let i = im();
    @if (i.aviso) { <p class="grita perda">{{ i.aviso }}</p> } @if (i.bom) { <p class="grita ganho">{{ i.bom }}</p> }
    <div class="res" role="group" aria-label="Resistências com esta peça">@for (r of i.resist; track r.id) { <div [class]="'c ' + (r.tom || 'neutro')"><small>{{ r.nome }}</small><b class="num">{{ r.valor }}%</b><span class="num">{{ r.antes !== r.valor ? 'era ' + r.antes + '%' : r.dif ? (r.dif > 0 ? '+' : '−') + abs(r.dif) + ' no total' : 'igual' }}</span>@if (r.diz) { <span class="num">{{ r.diz }}</span> }</div> }</div>
    @if (!so()) { <dl class="num">@for (m of i.numeros; track m.id) { <div><dt>{{ m.nome }}</dt><dd>{{ m.valor }} <b [class]="m.tom || 'fraco'">{{ m.dif }}</b></dd></div> }</dl> }`,
  styles: `:host { display: grid; gap: 8px; min-width: 0; container-type: inline-size; } p, dl, dd { margin: 0; }
    .grita { padding: 7px 10px; border-radius: var(--raio); border: 1px solid; font-size: 14px; font-weight: 600; line-height: 1.35; &.perda { background: var(--perda-f); border-color: var(--perda-l); } &.ganho { background: var(--ganho-f); border-color: var(--ganho-l); } }
    .res { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; } .c { display: grid; justify-items: center; align-content: start; padding: 5px 3px; border: 1px solid var(--linha); border-radius: var(--raio); text-align: center; line-height: 1.25; color: inherit; small { color: var(--texto-2); font-size: 12px; } b { font-size: 18px; } span { font-size: 11.5px; color: var(--fraco); }
      &.perda { background: var(--perda-f); border-color: var(--perda-l); b { color: var(--perda); } } &.alerta { background: var(--alerta-f); border-color: var(--alerta-l); b { color: var(--alerta); } } &.ganho { background: var(--ganho-f); border-color: var(--ganho-l); b { color: var(--ganho); } } }
    dl { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 16px; font-size: 13.5px; > div { display: flex; justify-content: space-between; gap: 8px; padding: 3px 0; border-top: 1px solid var(--linha); } dt { color: var(--texto-2); } dd { text-align: right; } } @container (max-width: 330px) { dl { grid-template-columns: minmax(0, 1fr); } }`,
})
export class Impacto {
  private readonly loja = inject(Loja);
  readonly antes = input.required<Conta>(); readonly depois = input.required<Conta>();
  /** só as resistências, onde os outros números já estão na lista ao lado */
  readonly so = input(false);
  protected readonly abs = Math.abs;
  protected readonly im = computed(() => impacto(this.antes(), this.depois(), minimosResist(this.loja.aj().regua, this.loja.e().perfil?.filtros?.resist)));
}
