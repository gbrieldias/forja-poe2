import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { porcento } from '../../../../shared/andamento';

/**
 * Andamento de um trabalho. A barra enche só com o que já terminou: `de` é a parte pronta, e o brilho diz que o resto continua.
 * A porcentagem só aparece com `feito`, que é uma contagem de verdade (12 de 40). Sem contagem não há número: nenhum é estimado.
 */
@Component({
  selector: 'f-barra', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (visivel()) { <div class="diz"><span role="status">{{ dito() }}<ng-content /></span>@if (feito() != null) { <b class="num" aria-hidden="true">{{ pc() }}%</b> }</div>
    <div class="trilho" role="progressbar" aria-label="Andamento" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="feito() != null ? pc() : null"><i [class.curto]="v() < .02" [style.width.%]="v() < .02 ? 28 : v() * 100"></i></div> }`,
  styles: `:host { display: block; flex: 1; min-width: 220px; } :host(:empty) { display: none; }
    .diz { display: flex; justify-content: space-between; align-items: baseline; gap: 14px; margin-bottom: 6px; font-size: 13px; color: var(--texto-2); b { color: var(--ouro); font-size: 14px; } }
    .trilho { height: 8px; border-radius: 4px; background: var(--campo); box-shadow: inset 0 0 0 1px var(--linha-2); overflow: hidden; }
    i { position: relative; display: block; height: 100%; min-width: 8px; border-radius: 4px; overflow: hidden; background: linear-gradient(90deg, var(--ouro-escuro), var(--ouro)); transition: width .3s ease-out; &::after { content: ''; position: absolute; inset: 0; background: linear-gradient(90deg, transparent, rgb(255 255 255 / .38), transparent); animation: brilho 1.6s linear infinite; } }
    i.curto { opacity: .75; animation: corre 1.5s ease-in-out infinite; } @keyframes corre { from { transform: translateX(-100%); } to { transform: translateX(360%); } }
    @keyframes brilho { from { transform: translateX(-100%); } to { transform: translateX(100%); } }
    @media (prefers-reduced-motion: reduce) { i::after { display: none; } i.curto { animation: none; } }`,
})
export class Barra {
  readonly ativo = input.required<boolean>();
  readonly texto = input('');
  readonly de = input(0);
  readonly ate = input(1);
  /** quanto já foi feito, de 0 a 1, quando dá para contar */
  readonly feito = input<number | null>(null);
  /** outro trabalho, outra barra: começa do zero */
  readonly chave = input('');
  /** parou sem terminar: some sem dizer 100% */
  readonly parou = input(false);
  protected readonly v = signal(0);
  protected readonly visivel = signal(false);
  protected readonly dito = signal('');
  protected pc(): number { return porcento(this.v()); }
  private era = ''; private some = 0;
  constructor() {
    effect(() => { const a = this.ativo(), c = this.chave(), de = this.feito() ?? this.de(), t = this.texto(); untracked(() => (a ? this.segue(c, de, t) : this.acaba())); });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.some));
  }
  private segue(chave: string, de: number, texto: string): void {
    if (!this.visivel() || this.v() >= 1 || chave !== this.era) this.v.set(0);
    clearTimeout(this.some); this.some = 0; this.era = chave; this.visivel.set(true); this.dito.set(texto);
    this.v.update((v) => Math.min(0.995, Math.max(v, de)));
  }
  private acaba(): void {
    if (!this.visivel() || this.some) return;
    // parada no meio, espera um instante: entre uma conta e a seguinte há uma pausa curta
    const parou = this.parou(); if (!parou) { this.v.set(1); this.dito.set('Pronto.'); }
    this.some = window.setTimeout(() => { this.some = 0; this.visivel.set(false); }, parou ? 500 : 900);
  }
}
