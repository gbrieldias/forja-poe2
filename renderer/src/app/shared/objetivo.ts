// Escolha do que importa para a pessoa. Fica gravada em cada build e vale para comparar, melhorar e buscar.
import { ChangeDetectionStrategy, Component, computed, inject, input, model, output } from '@angular/core';
import { casas, COM_MINIMO, medida, MEDIDAS, nomeObjetivo, OBJETIVO, OBJETIVOS, PROPRIO } from '../../../../shared/objetivos';
import type { Medida, Medidas, Objetivo } from '../../../../shared/tipos';
import { entre } from '../core/formato';
import { Loja } from '../core/loja';
import { Icone } from './icone';

type Chave = 'pesos' | 'minimos';
@Component({
  selector: 'f-objetivo', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Icone],
  template: `
    <div class="fila">@if (parte() !== 'pesos') { <label class="rot cresce">O que melhorar nesta build<select aria-label="Objetivo" (change)="pronto($any($event.target).value)">@for (o of objetivos(); track o.id) { <option [value]="o.id" [selected]="o.id === x().id">{{ o.nome }}</option> }@if (x().id === proprio || !loja.simples()) { <option [value]="proprio" [selected]="x().id === proprio">Objetivo próprio</option> }</select></label> }
      @if (parte() !== 'lista' && !loja.simples()) { <button class="bt" [attr.aria-expanded]="aberto()" (click)="aberto.set(!aberto())">Pesos e mínimos<f-icone [n]="aberto() ? 'baixo' : 'direita'" [t]="13" /></button> }</div>
    @if (parte() !== 'lista' && !aberto() && minimos().length) { <p class="aux">Mínimos exigidos: {{ resumoMinimos() }}.</p> }
    @if (parte() !== 'pesos') { @if (semAmbush(); as x) { <p class="aux alerta">{{ x }}@if (podeLigar()) { <button class="leve" [disabled]="!!loja.e().calculando" (click)="liga()">Ligar o Ambush</button> }</p> } }
    @if (parte() !== 'lista' && aberto() && !loja.simples()) {
      <div class="editor">
        <div><h3>Quanto cada coisa pesa</h3>
          @for (p of pesos(); track p.m.id) { <div class="reg"><span class="cresce" [title]="p.m.nota ?? ''">{{ p.m.nome }}</span><input type="number" min="0" max="10" step="0.5" [value]="p.v" [attr.aria-label]="'Peso de ' + p.m.nome" (change)="poe('pesos', p.m.id, $any($event.target))"><button class="leve so" [attr.aria-label]="'Tirar ' + p.m.nome" (click)="tira('pesos', p.m.id)"><f-icone n="fecha" [t]="12" /></button></div> }
          <select aria-label="Juntar outra medida" (change)="junta('pesos', $any($event.target))"><option value="">Juntar outra medida</option>@for (g of grupos('pesos'); track g.nome) { <optgroup [label]="g.nome">@for (m of g.l; track m.id) { <option [value]="m.id">{{ m.nome }}</option> }</optgroup> }</select></div>
        <div><h3>O que não pode ficar abaixo de</h3>
          @for (p of minimos(); track p.m.id) { <div class="reg"><span class="cresce" [title]="p.m.nota ?? ''">{{ p.m.nome }}{{ p.m.unidade ? ' (' + p.m.unidade.trim() + ')' : '' }}</span><input type="number" step="any" [value]="p.v" [attr.aria-label]="'Mínimo de ' + p.m.nome" (change)="poe('minimos', p.m.id, $any($event.target))"><button class="leve so" [attr.aria-label]="'Tirar ' + p.m.nome" (click)="tira('minimos', p.m.id)"><f-icone n="fecha" [t]="12" /></button></div> }
          <select aria-label="Exigir um mínimo" (change)="junta('minimos', $any($event.target))"><option value="">Exigir um mínimo</option>@for (g of grupos('minimos'); track g.nome) { <optgroup [label]="g.nome">@for (m of g.l; track m.id) { <option [value]="m.id">{{ m.nome }}</option> }</optgroup> }</select></div>
        <p class="aux tudo">O ganho é a média das variações, com esses pesos. Uma troca que deixa a build abaixo de um mínimo vai para o fim da lista. O mínimo novo começa no valor que a build tem agora.</p>
      </div>
    }`,
  styles: `:host { display: grid; gap: 8px; width: 100%; } .fila { align-items: end; } select { width: 100%; }
    .editor { display: grid; gap: 10px 28px; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); padding: 10px 12px; border: 1px solid var(--linha); border-radius: var(--raio); background: var(--fundo-2); align-items: start; > div { display: grid; gap: 4px; } } .reg { display: flex; align-items: center; gap: 6px; min-height: 30px; input { width: 92px; min-height: 26px; } } .tudo { grid-column: 1 / -1; max-width: 80ch; }`,
})
export class EscolheObjetivo {
  protected readonly loja = inject(Loja);
  readonly mudou = output<void>();
  /** só a lista, ou só pesos e mínimos: em Melhorar uma peça os dois ficam separados */
  readonly parte = input<'' | 'lista' | 'pesos'>('');
  readonly aberto = model(false);
  /** escolheu montar o próprio objetivo */
  readonly monta = output<void>();
  protected readonly proprio = PROPRIO;
  /** O Ambush desta build: nulo quando nenhuma habilidade dela o usa. */
  private readonly ambush = computed(() => this.loja.resumo()?.estados?.find((x) => x.id === 'ambush') ?? null);
  /** O objetivo do Ambush só aparece para quem tem como usar. */
  protected readonly objetivos = computed(() => OBJETIVOS.filter((o) => !o.pesos.ambush || !!this.ambush() || this.x().id === o.id));
  protected readonly podeLigar = computed(() => this.ambush()?.atual === 0);
  /** Por que o Ambush pedido no objetivo ainda não entra na conta. */
  protected readonly semAmbush = computed(() => !this.x().pesos.ambush || this.loja.conta()?.ambush || this.loja.e().calculando || !this.loja.conta() ? '' : this.podeLigar() ? 'O Ambush está desligado na conta, então nenhuma peça mostra ganho nele.' : 'A habilidade escolhida no Resumo não causa dano em Ambush. Escolha outra para comparar as peças.');
  protected readonly x = computed(() => this.loja.objetivo());
  private lista(k: Chave) { return (Object.entries(this.x()[k]) as [Medida, number][]).map(([id, v]) => ({ m: medida(id), v })).filter((p) => p.m); }
  protected readonly pesos = computed(() => this.lista('pesos'));
  protected readonly minimos = computed(() => this.lista('minimos'));
  protected readonly resumoMinimos = computed(() => this.minimos().map((p) => `${p.m.nome} ${casas(p.m, p.v)}`).join(', '));
  protected grupos(k: Chave) {
    const l = (k === 'pesos' ? MEDIDAS : COM_MINIMO).filter((m) => this.x()[k][m.id] == null);
    return [...new Set(l.map((m) => m.grupo))].map((nome) => ({ nome, l: l.filter((m) => m.grupo === nome) }));
  }
  /** Quem escolhe o Ambush quer ele na conta: liga junto. */
  private async grava(o: Objetivo): Promise<void> { if (await this.loja.tenta('build.ajusta', { objetivo: o, ...(o.pesos.ambush && !this.x().pesos.ambush && this.podeLigar() ? this.ligado() : {}) })) this.mudou.emit(); }
  private ligado() { return { combate: { ...this.loja.e().perfil?.combate, ambush: 1 } }; }
  protected liga(): void { void this.loja.tenta('build.ajusta', this.ligado()); }
  protected pronto(id: string): void {
    const p = OBJETIVOS.find((o) => o.id === id), x = this.x();
    if (!p) { this.aberto.set(true); this.monta.emit(); }
    void this.grava(p ? { id, pesos: { ...p.pesos }, minimos: x.minimos } : { ...x, id: PROPRIO });
  }
  private muda(k: Chave, v: Medidas): void { const x = this.x(); void this.grava({ ...x, ...(k === 'pesos' ? { id: PROPRIO } : {}), [k]: v }); }
  protected poe(k: Chave, id: Medida, c: HTMLInputElement): void { const n = k === 'pesos' ? entre(c.value, 0, 10, 1) : entre(c.value, -1e9, 1e9, 0); c.value = String(n); this.muda(k, { ...this.x()[k], [id]: n }); }
  protected tira(k: Chave, id: Medida): void { const { [id]: _, ...r } = this.x()[k]; this.muda(k, k === 'pesos' && !Object.keys(r).length ? { ...OBJETIVO.pesos } : r); }
  protected junta(k: Chave, c: HTMLSelectElement): void {
    const id = c.value as Medida; c.value = '';
    if (!id) return;
    const conta = this.loja.conta(), m = medida(id);
    this.muda(k, { ...this.x()[k], [id]: k === 'pesos' ? 1 : conta ? Math.floor(m.le(conta) * 100) / 100 : 0 });
  }
}
/** Modo simples ou avançado. Fica nas telas em que ele muda alguma coisa. */
@Component({
  selector: 'f-modo', changeDetection: ChangeDetectionStrategy.OnPush, host: { class: 'grupo', role: 'radiogroup', 'aria-label': 'Quanto mostrar' },
  template: `<button role="radio" [attr.aria-checked]="loja.simples()" title="O essencial, com os filtros já escolhidos" (click)="poe('simples')">Simples</button><button role="radio" [attr.aria-checked]="!loja.simples()" title="Todos os filtros, pesos, mínimos e contas por atributo" (click)="poe('avancado')">Avançado</button>`,
})
export class Modo { protected readonly loja = inject(Loja); protected poe(modo: 'simples' | 'avancado'): void { if (this.loja.aj().modo !== modo) void this.loja.tenta('ajustes.muda', { modo }); } }
export { nomeObjetivo };
