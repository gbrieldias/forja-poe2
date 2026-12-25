// Cabeçalho de tabela que ordena ao clicar.
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { Icone } from './icone';

type Valor = number | string | null | undefined;
export class Ordem<T> {
  readonly col = signal(''); readonly desce = signal(true);
  constructor(private readonly campos: Record<string, (x: T) => Valor>, col: string, desce = true) { this.col.set(col); this.desce.set(desce); }
  clica(c: string, numero: boolean): void { if (this.col() === c) this.desce.update((v) => !v); else { this.col.set(c); this.desce.set(numero); } }
  /** Linha sem valor fica sempre no fim, em qualquer sentido. */
  poe(l: readonly T[]): T[] {
    const f = this.campos[this.col()], s = this.desce() ? -1 : 1, vago = (v: Valor) => v == null || v === '' || (typeof v === 'number' && Number.isNaN(v));
    if (!f) return [...l];
    return [...l].sort((a, b) => { const x = f(a), y = f(b); if (vago(x) || vago(y)) return Number(vago(x)) - Number(vago(y)); return s * (typeof x === 'string' ? x.localeCompare(String(y), 'pt-BR') : (x as number) - (y as number)); });
  }
}
@Component({
  selector: 'th[fOrd]', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Icone],
  template: `<button type="button" (click)="ordem().clica(fOrd(), numero())"><ng-content />@if (aqui()) { <f-icone [n]="ordem().desce() ? 'baixo' : 'cima'" [t]="12" /> }</button>`,
  host: { '[attr.aria-sort]': 'aqui() ? (ordem().desce() ? "descending" : "ascending") : null', '[class.n]': 'numero()' },
})
export class ColOrdem {
  readonly fOrd = input.required<string>(); readonly ordem = input.required<Ordem<never> | Ordem<any>>(); readonly numero = input(false);
  protected readonly aqui = computed(() => this.ordem().col() === this.fOrd());
}
