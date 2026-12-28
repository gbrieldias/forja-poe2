import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { daCarta } from '../../../../shared/templo';
import { Arte } from './arte';

/** Do centro da casa até o meio de cada lado em que o Path tem saída. `m`: a distância até o lado. Sem formato conhecido, abre para todos. */
export function tracoPath(p: number | undefined, m: number): string {
  return [[1, -1], [1, 1], [-1, 1], [-1, -1]].flatMap(([x, y], i) => ((p ?? 15) & (1 << i) ? [`M0 0L${x * m} ${y * m}`] : [])).join('');
}
/** Uma carta do Vaal Temple: a imagem da sala, ou o formato do Path. */
@Component({
  selector: 'f-carta-templo', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte],
  template: `@if (traco(); as d) { <svg viewBox="-40 -40 80 80" [attr.width]="t()" [attr.height]="t()" aria-hidden="true"><path d="M0 -37 37 0 0 37 -37 0Z" /><path class="t" [attr.d]="d" /></svg> } @else { <f-arte [sala]="id()" [t]="t()" /> }`,
  styles: ':host { flex: none; display: inline-grid; } svg { display: block; } f-arte { mix-blend-mode: screen; } path { fill: var(--campo); stroke: var(--ouro-apagado); stroke-width: 3; } .t { fill: none; stroke: var(--ouro); stroke-width: 9; stroke-linecap: round; }',
})
export class CartaTemplo {
  /** como em `EstadoTemplo.cartas`: `garrison` ou `path6` */
  readonly id = input.required<string>();
  readonly t = input(30);
  protected readonly traco = computed(() => { const c = daCarta(this.id()); return c.s === 'path' ? tracoPath(c.p, 18) : ''; });
}
