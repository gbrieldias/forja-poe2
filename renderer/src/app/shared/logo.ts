import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** O logo inteiro, bigorna e nome. Onde só cabe o símbolo, use f-icone com a bigorna. */
@Component({
  selector: 'f-logo', changeDetection: ChangeDetectionStrategy.OnPush, template: '<img src="/arte/marca/logo.svg" alt="Forja" draggable="false" [height]="a()" [width]="largura()">',
  styles: ':host { display: inline-block; flex: none; line-height: 0; }',
})
export class Logo {
  /** Altura, em px. */
  readonly a = input(26);
  protected largura(): number { return Math.round(this.a() * 1732 / 310); }
}
