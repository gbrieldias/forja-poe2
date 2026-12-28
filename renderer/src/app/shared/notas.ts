import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { Notas } from '../../../../shared/novidades';

/** As notas de uma versão, por seção. Usada em "O que há de novo?" e no aviso de versão nova, em Ajustes. */
@Component({
  selector: 'f-notas', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<p class="resumo">{{ n().resumo }}</p>
    @for (s of n().secoes; track s.nome) { <section><h3 [class]="s.nome">{{ s.nome }}</h3><dl>@for (i of s.itens; track $index) { <div><dt>{{ i.titulo }}</dt><dd>{{ i.texto }}@if (i.passos?.length) { <div class="guia"><b>Como usar</b><ol>@for (p of i.passos; track $index) { <li>{{ p }}</li> }</ol></div> }</dd></div> }</dl></section> }
    @if (n().falta.length) { <details (toggle)="mostra($event)"><summary>Ainda não conferido ({{ n().falta.length }})</summary><ul>@for (t of n().falta; track $index) { <li>{{ t }}</li> }</ul></details> }`,
  styles: `:host { display: grid; gap: 20px; user-select: text; } .resumo { color: var(--texto-2); font-size: 15px; line-height: 1.5; max-width: 68ch; text-wrap: pretty; }
    h3 { font-size: 15px; padding-bottom: 6px; border-bottom: 1px solid var(--linha-2); &.Novo { color: var(--ouro); } &.Melhorado { color: var(--info); } &.Corrigido { color: var(--ganho); } }
    dl > div { padding: 9px 0; & + div { border-top: 1px solid var(--linha); } } dt { font-weight: 600; color: var(--titulo); } dd { color: var(--texto-2); line-height: 1.5; max-width: 68ch; text-wrap: pretty; }
    .guia { margin-top: 8px; padding: 8px 12px 9px; border: 1px solid var(--linha); border-left: 2px solid var(--ouro); border-radius: var(--raio); background: rgb(255 255 255 / .025); b { font-size: 13px; color: var(--ouro); } } ol { display: grid; gap: 4px; margin: 4px 0 0 20px; padding: 0; list-style: decimal; line-height: 1.45; li::marker { color: var(--fraco); } }
    details { color: var(--fraco); font-size: 13px; } summary { cursor: pointer; } ul { display: grid; gap: 5px; margin: 8px 0 0 18px; list-style: disc; line-height: 1.45; max-width: 72ch; }`,
})
export class NotasVersao {
  readonly n = input.required<Notas>();
  /** A lista abre no fim da rolagem: sem isto, ela ficaria escondida embaixo. */
  protected mostra(e: Event): void { const d = e.target as HTMLDetailsElement; if (d.open) d.scrollIntoView({ block: 'nearest' }); }
}
