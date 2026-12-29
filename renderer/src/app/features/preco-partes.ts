// Partes pequenas das telas de preço: a liga, a cotação do Divine e como um valor é escrito.
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { cotacaoVelha, naMoeda, tabelaDivine } from '../../../../shared/anuncios';
import type { MoedaRef } from '../../../../shared/tipos';
import { QuandoPipe } from '../core/formato';
import { Loja } from '../core/loja';
import { Arte, Moeda } from '../shared/arte';

/** Valor pequeno precisa de mais casas para não virar zero. */
export const fino = (v: number): string => (Number.isFinite(v) ? new Intl.NumberFormat('pt-BR', v >= 100 ? { maximumFractionDigits: 0 } : { maximumSignificantDigits: 3 }).format(v) : 'sem dado');
export const vale = (d: number, ex?: number): { v: string; n: string } => { const x = naMoeda(d, 'auto', ex ? { exalted: ex } : {}); return { v: fino(x.v), n: x.n }; };
export const MOEDAS_REF: [MoedaRef, string][] = [['auto', 'A que couber melhor'], ['divine', 'Divine Orb'], ['exalted', 'Exalted Orb'], ['chaos', 'Chaos Orb']];
let quantas = 0;

/** A liga em que se procura e quanto vale um Divine nela. A tabela é a conta que se faz na hora de pagar 0,3 Divine em moeda menor. */
@Component({
  selector: 'f-cabeca-liga', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, Moeda, QuandoPipe],
  template: `@let m = loja.e().mercado;
    <select aria-label="Liga" [title]="loja.aj().liga ? 'Liga escolhida por você' : 'Automática: a liga atual do jogo'" (change)="loja.tenta('ajustes.muda', { liga: $any($event.target).value })">
      <option value="" [selected]="!loja.aj().liga">Automática{{ m && !loja.aj().liga ? ': ' + m.liga : '' }}</option>
      @for (l of ligas(); track l) { <option [value]="l" [selected]="l === loja.aj().liga">{{ l }}</option> }</select>
    @if (m && menor(); as x) { <button type="button" class="chip num" [class.alerta]="velha()" [attr.popovertarget]="id" [title]="velha() ? 'Cotação com mais de um dia' : 'Quanto vale um Divine Orb. Clique para ver as frações.'"><f-arte [peca]="{ nome: 'Divine Orb' }" [t]="18" />1 = <f-moeda [n]="x.n" [v]="fino(x.v)" [so]="true" [t]="18" /></button>
      <div popover class="solto surge" [id]="id"><strong>Frações do Divine Orb</strong>
        <table class="num"><tbody>@for (t of tabela(); track t[0]) { <tr><td>{{ fino(t[0]) }} <span class="fraco">Divine</span></td><td class="n"><f-moeda [n]="x.n" [v]="t[1]" [so]="true" [t]="18" /></td></tr> }</tbody></table>
        <p class="aux num">poe.ninja, {{ m.liga }}, {{ m.quando | quando }}</p>@if (velha()) { <button class="bt" [disabled]="!!loja.ocupado()" (click)="loja.tenta('mercado.atualiza', null, 'Buscando as cotações')">Atualizar a cotação</button> }</div> }`,
  styles: `:host { display: flex; align-items: center; justify-content: flex-end; gap: 6px; min-width: 0; } select { max-width: 210px; min-height: 28px; font-size: 13px; } .chip { min-height: 28px; color: var(--texto); cursor: pointer; &:hover { border-color: var(--ouro); } &.alerta { color: var(--alerta); border-color: var(--alerta-l); } }
    [popover] { margin: 4px 0; padding: 12px; color: var(--texto); position-area: bottom span-left; position-try-fallbacks: flip-block, flip-inline; width: 230px; } [popover]:popover-open { display: grid; gap: 8px; } td { padding: 3px 4px; }`,
})
export class CabecaLiga {
  protected readonly loja = inject(Loja);
  protected readonly id = `cota-${++quantas}`;
  protected readonly fino = fino;
  protected readonly ligas = computed(() => { const m = this.loja.e().mercado, e = this.loja.aj().liga, l = m?.ligas ?? []; return e && !l.includes(e) ? [e, ...l] : l; });
  /** A moeda menor é o Exalted; com o Chaos escolhido como referência, é ele. */
  protected readonly menor = computed(() => { const t = this.loja.e().mercado?.porDivine, n = this.loja.aj().moedaRef === 'chaos' ? 'chaos' : 'exalted', v = t?.[n]; return v ? { n, v } : null; });
  protected readonly tabela = computed(() => tabelaDivine(this.menor()?.v ?? 0));
  protected readonly velha = computed(() => cotacaoVelha(this.loja.e().mercado));
}
