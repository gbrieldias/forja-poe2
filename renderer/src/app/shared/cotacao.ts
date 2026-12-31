// A cotação das moedas como a tela mostra: de quando é, de onde veio, e o preço com o quanto ele vale em outra moeda.
import { ChangeDetectionStrategy, Component, computed, inject, input, signal, type OnDestroy } from '@angular/core';
import { cotacaoVelha } from '../../../../shared/anuncios';
import { equivale } from '../../../../shared/economia';
import { fino, hora, quando } from '../core/formato';
import { Loja } from '../core/loja';
import { Moeda } from './arte';

/** De que hora é a cotação em uso. A dica traz a liga, a fonte e os horários; o clique procura uma mais nova. */
@Component({
  selector: 'f-cotacao', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<button type="button" class="chip num" [class.alerta]="estado() !== 'boa'" [disabled]="indo()" [title]="dica()" (click)="atualiza()">
    @if (indo()) { <i class="gira"></i>Consultando o mercado } @else { <i class="ponto"></i>{{ texto() }} }</button>`,
  styles: `:host { display: inline-flex; } .chip { min-height: 28px; gap: 7px; color: var(--texto-2); cursor: pointer; &:hover:not(:disabled) { border-color: var(--borda-ouro); color: var(--texto); } &.alerta { color: var(--alerta); border-color: var(--alerta-l); } } .ponto { width: 7px; height: 7px; border-radius: 50%; background: var(--ganho); .alerta > & { background: currentColor; } } .gira { width: 11px; height: 11px; }`,
})
export class CotacaoTela implements OnDestroy {
  private readonly loja = inject(Loja);
  protected readonly indo = signal(false);
  /** o tempo passa com a tela parada, e a cotação envelhece com ele */
  private readonly agora = signal(Date.now());
  private readonly relogio = setInterval(() => this.agora.set(Date.now()), 60_000);
  private readonly m = computed(() => { const m = this.loja.e().mercado; return m?.quando ? m : null; });
  protected readonly estado = computed(() => { const m = this.m(); return !m ? 'falta' : cotacaoVelha(m, this.agora()) ? 'velha' : 'boa'; });
  protected readonly texto = computed(() => { const m = this.m(), hoje = m && new Date(m.quando).toDateString() === new Date(this.agora()).toDateString(); return !m ? 'Sem cotação' : `${this.estado() === 'velha' ? 'Cotação antiga, das' : 'Cotação das'} ${hoje ? hora(m.quando) : quando(m.quando)}`; });
  protected readonly dica = computed(() => {
    const m = this.m(), erro = this.loja.e().mercadoErro; if (!m) return `${erro || 'Ainda não há cotação desta liga.'}\nClique para tentar agora.`;
    const ex = m.porDivine['exalted'], ch = m.porDivine['chaos'];
    return [`Liga: ${m.liga}`, m.oficial ? 'Fonte: trocas de moedas do jogo, publicadas pela GGG a cada hora' : 'Fonte: média do poe.ninja. As trocas oficiais não responderam', `${m.oficial ? 'Trocas até' : 'Média de'}: ${quando(m.quando)}`, m.consulta ? `Consultada em: ${quando(m.consulta)}` : '', ex ? `1 Divine Orb = ${fino(ex)} Exalted Orb${ch ? ` = ${fino(ch)} Chaos Orb` : ''}` : '', this.estado() === 'velha' ? 'A conversão entre moedas pode estar longe do preço de agora.' : '', erro, 'Clique para procurar uma mais nova.'].filter(Boolean).join('\n');
  });
  ngOnDestroy(): void { clearInterval(this.relogio); }
  protected async atualiza(): Promise<void> { this.indo.set(true); const era = this.m()?.quando; if (await this.loja.tenta('mercado.atualiza', null)) this.loja.diz(era === this.m()?.quando ? 'Esta já é a cotação mais nova.' : 'Cotação atualizada.', 'ganho'); this.indo.set(false); }
}

/** Um preço: a moeda em que ele foi cobrado em destaque e, menor, quanto dá em outra. A conversão é sempre aproximada, e sem cotação ela não aparece. */
@Component({
  selector: 'f-preco', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Moeda],
  template: `@if (p(); as x) { <b><f-moeda [n]="x[2]" [v]="fino(x[0])" [so]="true" [t]="t()" /></b>@if (outra(); as y) { <small title="Valor aproximado, pela cotação em uso">≈ <f-moeda [n]="y.n" [v]="fino(y.v)" [so]="true" [t]="14" /></small> } } @else { <span class="fraco">sem preço</span> }`,
  styles: `:host { display: inline-grid; justify-items: end; line-height: 1.3; } b { font-weight: 600; color: var(--titulo); } small { color: var(--fraco); font-size: 12px; white-space: nowrap; } :host(.esq) { justify-items: start; }`,
})
export class Preco {
  private readonly loja = inject(Loja); protected readonly fino = fino;
  /** quantia, código e nome da moeda, como veio do anúncio */
  readonly p = input.required<[number, string, string] | null>(); readonly t = input(20);
  protected readonly outra = computed(() => { const p = this.p(); return p ? equivale(p[0], p[1], this.loja.e().mercado?.porDivine ?? {}) : null; });
}
