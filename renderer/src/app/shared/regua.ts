import { ChangeDetectionStrategy, Component, computed, input, linkedSignal, output } from '@angular/core';

/** Régua com a parte andada em ouro e o valor ao lado. `anda` sai enquanto arrasta; `muda`, quando solta. */
@Component({
  selector: 'f-regua', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<input type="range" [min]="de()" [max]="ate()" [step]="passo()" [value]="x()" [disabled]="parada()" [attr.aria-label]="nome()" [style.--p]="p()" (input)="x.set(+$any($event.target).value); anda.emit(x())" (change)="muda.emit(x())">@if (!seco()) { <span class="num" [class.parada]="parada()">{{ zero() && x() === 0 ? zero() : x() + '%' }}</span> }`,
  styles: ':host { display: inline-flex; align-items: center; gap: 10px; min-width: 0; } input { flex: 1; min-width: 60px; } span { min-width: 44px; color: var(--texto-2); } .parada { color: var(--desligado); }',
})
export class Regua {
  readonly v = input.required<number>(); readonly nome = input.required<string>();
  readonly de = input(0); readonly ate = input(100); readonly passo = input(1);
  /** o que escrever no lugar de 0% */
  readonly zero = input(''); readonly seco = input(false); readonly parada = input(false);
  readonly anda = output<number>(); readonly muda = output<number>();
  protected readonly x = linkedSignal(() => this.v());
  protected readonly p = computed(() => `${((this.x() - this.de()) / (this.ate() - this.de())) * 100}%`);
}
