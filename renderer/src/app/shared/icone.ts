import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Ícone de função, de traço, do Lucide (arte/linha): pega a cor do texto em volta. Item, gema e moeda não têm ícone: têm imagem, em arte.ts. */
@Component({
  selector: 'f-icone', changeDetection: ChangeDetectionStrategy.OnPush, template: '',
  host: { 'aria-hidden': 'true', '[style.width.px]': 't()', '[style.height.px]': 't()', '[style.mask-image]': 'img()' },
  styles: ':host { display: inline-block; flex: none; background: currentColor; mask: center / contain no-repeat; }',
})
export class Icone {
  readonly n = input.required<string>();
  readonly t = input(16);
  protected readonly img = computed(() => `url('/arte/linha/${this.n()}.svg')`);
}
