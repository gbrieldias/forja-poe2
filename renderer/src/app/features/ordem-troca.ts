import { ChangeDetectionStrategy, Component, computed, inject, output } from '@angular/core';
import { medida, nomeObjetivo } from '../../../../shared/objetivos';
import { sinal } from '../../../../shared/ordem';
import type { Medida, Medidas, Objetivo, PecaOrdem, RunaOrdem } from '../../../../shared/tipos';
import { num, PctPipe } from '../core/formato';
import { Loja } from '../core/loja';
import { CURTO } from '../core/melhoria';
import { LojaOrdem } from '../core/ordem';
import { Arte } from '../shared/arte';

/** O que trocar primeiro, pelo momento da pessoa: runas antes, por serem baratas, e depois as peças em ordem. */
@Component({
  selector: 'f-ordem-troca', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, PctPipe],
  template: `<section class="quadro"><header><h2>O que trocar primeiro</h2>@if (l.fazendo()) { <span class="aux" role="status">{{ o() ? 'Atualizando' : 'Testando cada espaço na sua build' }}</span> }
      <span class="quem" role="group" aria-label="O que decide a ordem"><button class="bt" [attr.aria-pressed]="!l.fixo()" (click)="l.fixo.set(false)">Meu momento</button><button class="bt" [attr.aria-pressed]="l.fixo()" [title]="objetivo()" (click)="l.fixo.set(true)">Só o objetivo da build</button></span></header>
    @if (o(); as o) {
      <div class="momento"><b>{{ o.momento.nome }}</b><ul>@for (m of o.momento.motivos; track m) { <li>{{ m }}</li> }</ul></div>
      @if (o.runas.length) { <h3>Comece pelas runas: é o mais barato</h3>
        <ul class="runas">@for (r of o.runas; track $index) { <li><span><b>{{ r.lugar }}</b> {{ r.sai ? (r.pt || r.nome) + ' no lugar de ' + (r.saiPt || r.sai) : 'encaixe vazio: ponha ' + (r.pt || r.nome) }}<small>{{ muda(r.medidas) }}</small></span><span class="n num"><b class="ganho">{{ r.ganho | pct }}</b><small>{{ preco(r) }}</small></span></li> }</ul> }
      <h3>Depois, as peças nesta ordem</h3>
      <ol>@for (p of vale(); track p.slot; let i = $index) { <li><b class="vez num">{{ i + 1 }}</b><f-arte class="caixinha" [peca]="loja.resumo()?.pecas?.[p.slot] ?? null" [t]="44" />
        <div><strong>{{ p.lugar }} <small>{{ p.nome }}</small></strong><p>Procure: {{ p.linhas.join(', ') }}</p><p class="aux">{{ muda(p.medidas) }}@if (p.perde.length) { <span class="alerta"> Em troca, perde: {{ p.perde.join(', ') }}.</span> }</p></div>
        <span class="n"><b class="ganho num">{{ p.ganho | pct }}</b><button class="bt" [disabled]="!!loja.ocupado()" (click)="procura.emit({ slot: p.slot, objetivo: o.momento.objetivo })">Buscar</button><button class="leve" (click)="abre.emit(p.slot)">Ver a peça</button></span></li> }
      @empty { <li class="nada">Nenhuma rara com quatro bons atributos melhora a sua build em 3% ou mais. Suas peças estão equilibradas para este momento.</li> }</ol>
      @if (fica().length) { <details><summary>Deixe como está: {{ nomes() }}</summary>@for (p of fica(); track p.slot) { <p class="aux"><b>{{ p.lugar }}:</b> {{ p.quebra || 'com quatro bons atributos, a nova daria ' + pct(p.ganho) + '. Não compensa agora.' }}</p> }</details> }
      <p class="aux">Cada espaço é testado com o mesmo esforço: uma rara com dois prefixos e dois sufixos bons, no menor valor do melhor tier até o nível 75, mais o que a sua peça segura de resistência, Espírito e atributos. O ganho é a média do que pesa no seu momento, e troca que tira 5% ou mais de algo que pesa vem depois das que só somam. Os números são do Path of Building; os pesos são critério da Forja. O preço de uma rara a Forja não sabe antes de você buscar.</p>
    } @else if (l.erro()) { <p class="faixa">{{ l.erro() }} <button class="leve" (click)="l.pede()">Tentar de novo</button></p> }
    @else if (!l.fazendo()) { <p class="fraco">{{ loja.semConta('Sem conta nesta build.') }}</p> }</section>`,
  styles: `:host { display: block; container-type: inline-size; } h3 { margin: 14px 0 4px; } .quem { display: inline-flex; gap: 6px; margin-left: auto; } ul, ol, p { margin: 0; } small { color: var(--fraco); font-weight: 400; }
    .momento { padding: 9px 12px; border: 1px solid var(--borda-ouro); border-radius: var(--raio); > b { color: var(--ouro-claro); font-size: 16px; } ul { padding-left: 18px; list-style: disc; color: var(--texto-2); } }
    .runas li { display: flex; justify-content: space-between; gap: 12px; padding: 7px 0; border-top: 1px solid var(--linha); &:first-child { border: 0; } small { display: block; } b { color: var(--titulo); } } .ganho { color: var(--ganho) !important; }
    ol li { display: grid; grid-template-columns: 22px 44px minmax(0, 1fr) auto; gap: 4px 12px; align-items: center; padding: 10px 0; border-top: 1px solid var(--linha); &:first-child { border: 0; } strong { color: var(--titulo); } p { color: var(--texto-2); } .aux { font-size: 13px; } } .vez { color: var(--ouro); font-size: 17px; text-align: center; } ol li.nada { display: block; }
    .n { display: grid; justify-items: end; align-content: start; gap: 3px; white-space: nowrap; > b { font-size: 16px; } } details { margin: 8px 0; summary { cursor: pointer; color: var(--texto-2); } p { margin: 4px 0; } } .aux { margin-top: 6px; }
    @container (max-width: 560px) { ol li { grid-template-columns: 22px minmax(0, 1fr); f-arte { display: none; } .n { grid-column: 2; display: flex; align-items: center; gap: 10px; } } }`,
})
export class OrdemTrocaTela {
  protected readonly loja = inject(Loja);
  protected readonly l = inject(LojaOrdem);
  readonly abre = output<string>(); readonly procura = output<{ slot: string; objetivo: Objetivo }>();
  protected readonly o = computed(() => (this.l.fixo() ? this.l.fixa() : this.l.o()));
  protected readonly objetivo = computed(() => nomeObjetivo(this.loja.objetivo()));
  protected readonly vale = computed(() => this.o()?.pecas.filter((p) => p.vale) ?? []);
  protected readonly fica = computed((): PecaOrdem[] => this.o()?.pecas.filter((p) => !p.vale) ?? []);
  protected readonly nomes = computed(() => this.fica().map((p) => p.lugar).join(', '));
  protected pct(x: number): string { return `${x.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`; }
  /** O que muda daquilo que pesa agora. */
  protected muda(v: Medidas): string { const w = this.o()!.momento.objetivo.pesos; return (Object.keys(w) as Medida[]).filter((k) => Math.abs(v[k] ?? 0) >= 0.5).map((k) => `${CURTO[k] ?? medida(k).nome} ${sinal(k, v[k]!)}`).join(', '); }
  protected preco(r: RunaOrdem): string {
    if (r.divine == null) return 'sem preço na liga';
    const e = this.loja.e().mercado?.porDivine['exalted'];
    return r.divine >= 1 || !e ? `${num(r.divine, 1)} Divine` : r.divine * e >= 1 ? `${num(r.divine * e)} Exalted` : 'menos de 1 Exalted';
  }
}
