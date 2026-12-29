import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { PctPipe, QuandoPipe, tom } from '../core/formato';
import { Loja } from '../core/loja';

/** Os itens que a pessoa copiou no jogo, com a resposta de cada um. Abrir de novo refaz a conta com a build de agora. */
@Component({
  selector: 'f-copiados', changeDetection: ChangeDetectionStrategy.OnPush, imports: [PctPipe, QuandoPipe],
  template: `<ul>@for (i of loja.vistos(); track i.id) { <li><button (click)="escolhe.emit(i.texto)"><span class="n"><b [class]="i.rar">{{ i.nome }}</b><small>{{ i.lugar }}{{ i.lugar ? ', ' : '' }}{{ i.quando | quando }}</small></span><span class="v"><b [class]="i.tom">{{ i.titulo }}</b>@if (i.pontos !== null) { <small class="num" [class]="tom(i.pontos)">{{ i.pontos | pct }}</small> }</span></button></li> }</ul>
    <div class="pe"><span class="aux">A resposta é a da hora da cópia. Clique para refazer com a build de agora.</span><button class="leve" (click)="loja.tenta('item.limpaCopiados', null)">Limpar</button></div>`,
  styles: `:host { display: grid; gap: 8px; min-width: 0; } ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; max-height: 420px; overflow: auto; } li button { width: 100%; display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; padding: 7px 10px; text-align: left; border: 1px solid var(--linha); border-radius: var(--raio); background: var(--painel); &:hover { background: var(--passa); } }
    .n, .v { display: grid; min-width: 0; line-height: 1.3; b { font-size: 14px; font-weight: 600; } small { font-size: 12px; color: var(--fraco); &.ganho { color: var(--ganho); } &.perda { color: var(--perda); } } } .v { text-align: right; } .pe { display: flex; align-items: center; justify-content: space-between; gap: 10px; }`,
})
export class Copiados {
  protected readonly loja = inject(Loja);
  protected readonly tom = tom;
  readonly escolhe = output<string>();
}
