import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** O que aparece enquanto os dados de uma tela não chegam. Se não chegarem, diz por quê e deixa tentar de novo. */
@Component({
  selector: 'f-abrindo', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (erro()) { <p class="alerta" role="alert">{{ erro() }}</p><button class="bt" (click)="denovo.emit()">Tentar de novo</button> } @else { <p class="fraco espera" role="status"><ng-content /></p><i class="correndo espera" aria-hidden="true"></i> }`,
  styles: ':host { display: grid; justify-items: center; align-content: center; gap: 10px; padding: 16px; text-align: center; } .correndo { width: 180px; }',
})
export class Abrindo { readonly erro = input(''); readonly denovo = output(); }
