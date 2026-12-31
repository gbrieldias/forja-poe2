// O mínimo de cada resistência que uma troca não pode derrubar. É um só por build: vale em todas as abas de Melhorar equipamento.
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { entre } from '../core/formato';
import { Melhoria } from '../core/melhoria';

@Component({
  selector: 'f-resist', changeDetection: ChangeDetectionStrategy.OnPush, host: { class: 'resist', role: 'group', 'aria-label': 'Resistências que a troca não pode derrubar' },
  template: `@if (titulo()) { <b>{{ titulo() }}</b> }
    @for (r of m.linhasResist(); track r.id) { <span class="fila"><label class="lin"><input type="checkbox" [disabled]="preso()" [checked]="r.min != null" (change)="m.mudaResist(r.id, r.min == null ? r.sugere : null)">{{ r.nome }}</label><input type="number" min="-60" max="90" [attr.aria-label]="'Mínimo de resistência a ' + r.nome.toLowerCase()" [disabled]="preso() || r.min == null" [value]="r.min ?? r.sugere" (change)="m.mudaResist(r.id, entre($any($event.target).value, -60, 90, r.min ?? r.sugere)); $any($event.target).value = r.min ?? r.sugere"><span class="aux num" [class.alerta]="r.min != null && r.tem < r.min">%, hoje {{ r.tem }}%</span></span> }`,
  styles: `:host { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 18px; } b { font-weight: 500; color: var(--texto-2); } .fila { gap: 6px; flex-wrap: nowrap; } input[type='number'] { width: 58px; min-height: 28px; }`,
})
export class Resist {
  protected readonly m = inject(Melhoria); protected readonly entre = entre;
  readonly titulo = input('Não diminuir as resistências abaixo de'); readonly preso = input(false);
}
