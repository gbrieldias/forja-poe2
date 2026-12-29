import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { mediaDe } from '../../../../shared/otimiza';
import { combinaNome } from '../../../../shared/nome-atributo';
import type { AnaliseSlot, ModMedido } from '../../../../shared/tipos';
import { entre, num, pct, tom } from '../core/formato';
import { Melhoria } from '../core/melhoria';

type Lado = 'Prefix' | 'Suffix';
interface Linha { id: string; nome: string; de: number; ate: number; semValor: boolean; m: ModMedido }
/** O nome sem os números: eles mudam em cada tier, e o que vale é o mínimo que a pessoa escrever. */
const nome = (m: ModMedido): string => (m.pt || m.t).replace(/\d+(?:[.,]\d+)?/g, '#');

/** Os prefixos e sufixos que a pessoa quer na peça. O resto continua com a Forja. */
@Component({
  selector: 'f-pede-atributos', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<header><h2>Atributos que a peça precisa ter</h2>@if (quantos()) { <button class="leve" (click)="limpa()">Limpar</button> }</header>
    <p class="aux">Mesmo que a sua peça de hoje não tenha. A busca só traz peças com eles, e a Forja escolhe o resto pelo que mais rende na sua build.</p>
    @if (a(); as x) { <div class="lados">@for (l of lados; track l[0]) {
      <div class="lado2" role="group" [attr.aria-label]="l[1]"><h3>{{ l[1] }}<span class="aux num"> {{ ocupados(l[0]) }} de 3</span></h3>
        @for (e of escolhidos(l[0]); track e.id) { <div class="pedido"><span class="qual">{{ e.nome }}<small class="aux num">de {{ n(e.de) }} a {{ n(e.ate) }}</small></span>
          @if (!e.semValor) { <label class="aux">a partir de<input type="number" step="any" placeholder="qualquer" [attr.aria-label]="'Valor mínimo: ' + e.nome" [value]="minimo(e.id)" (change)="poeMinimo(e.id, $any($event.target))"></label> }
          <button class="leve" [attr.aria-label]="'Tirar ' + e.nome" (click)="tira(e.id)">Tirar</button></div> }
        @for (k of mantidos(l[0]); track k.id) { <div class="pedido"><span class="qual">{{ k.nome }}<small class="aux">mantido da peça em uso</small></span></div> }
        @if (ocupados(l[0]) < 3) { <button type="button" class="bt poe" aria-haspopup="true" [attr.popovertarget]="'pede-' + l[0]">Adicionar {{ l[2] }}</button> }
        @else if (ocupados(l[0]) > 3) { <p class="aux alerta">Nenhuma peça tem mais de 3 {{ l[1].toLowerCase() }}. Tire {{ ocupados(l[0]) - 3 }}, ou a pesquisa não acha nada.</p> }
        <div popover class="solto surge" [id]="'pede-' + l[0]" (toggle)="abriu($event, busca)" #p><input #busca type="text" [attr.aria-label]="'Procurar ' + l[2]" placeholder="Procurar" [value]="texto()" (input)="texto.set(busca.value)">
          <div class="opcoes">@for (o of opcoes(l[0]); track o.id) { <button type="button" (click)="poe(o.id); p.hidePopover()"><span class="qual">{{ o.nome }}<small class="aux num">de {{ n(o.de) }} a {{ n(o.ate) }}</small></span><b class="num" [class]="tom(o.m.cheio)" title="Quanto rende nesta build, com os outros atributos">{{ pct(o.m.cheio) }}</b></button> } @empty { <p class="aux">Nenhum {{ l[2] }} com esse nome cabe nesta peça.</p> }</div></div>
      </div> }</div>
      @for (h of perdidos(); track h) { <p class="aux alerta">Um atributo escolhido antes não existe nesta peça. <button class="leve entra" (click)="tira(h)">Tirar da pesquisa</button></p> }
      @if (quantos()) { <p class="aux" role="status">{{ resultado() }}@if (m.semPedido(slot()); as x) { {{ x === 1 ? ' 1 peça já calculada saiu da lista por não ter isso.' : ' ' + x + ' peças já calculadas saíram da lista por não terem isso.' }} }</p> }
      <p class="aux">Atributos que ocupam uma linha com dois efeitos, os só de essência perfeita e os só dessecrados não aparecem aqui: o site não tem um filtro único para eles.</p> }
    @else { <p class="fraco" role="status">Testando quais atributos cabem nesta peça.</p> }`,
  host: { class: 'quadro' },
  styles: `:host { display: grid; gap: 8px; } h3 { font-size: 14px; } .lados { display: grid; gap: 12px 28px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); align-items: start; } .lado2 { display: grid; gap: 6px; min-width: 0; }
    .pedido { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; padding: 6px 0; border-top: 1px solid var(--linha); label { display: flex; align-items: center; gap: 6px; } input { width: 92px; min-height: 30px; } } .qual { flex: 1; min-width: 150px; display: grid; line-height: 1.35; small { font-size: 12px; } } .poe { justify-self: start; }
    [popover] { margin: 4px 0; padding: 8px; color: var(--texto); position-area: bottom span-right; position-try-fallbacks: flip-block, flip-inline; width: min(440px, 90vw); &:popover-open { display: grid; gap: 6px; } } .opcoes { display: grid; gap: 1px; max-height: min(360px, 45vh); overflow: auto; button { display: flex; align-items: center; gap: 12px; padding: 5px 8px; border: 0; border-radius: 6px; background: none; color: var(--texto); text-align: left; &:hover, &:focus-visible { background: var(--passa); } } } .entra { padding: 0 4px; color: var(--ouro-claro); }`,
})
export class PedeAtributos {
  protected readonly m = inject(Melhoria);
  readonly slot = input.required<string>();
  /** a análise de agora; enquanto ela é refeita, o que cabe na peça continua sendo o da última */
  readonly agora = input<AnaliseSlot | null>(null);
  protected readonly tom = tom; protected readonly pct = pct;
  protected readonly lados: [Lado, string, string][] = [['Prefix', 'Prefixos', 'prefixo'], ['Suffix', 'Sufixos', 'sufixo']];
  protected readonly a = computed(() => this.agora() ?? this.m.analise(this.slot()));
  protected readonly texto = signal('');
  private readonly lugar = computed(() => this.m.lugar(this.slot()));
  /** O que o site sabe procurar sozinho. O mesmo atributo pode existir dos dois lados: vale o que rende mais. */
  private readonly todos = computed((): Linha[] => {
    const l = new Map<string, Linha>();
    for (const m of this.a()?.mods ?? []) {
      if (m.ids.length !== 1 || m.especial) continue;
      const k = m.ids[0], a = mediaDe(m.de), b = mediaDe(m.ate), ja = l.get(k);
      if (!ja) l.set(k, { id: k, nome: nome(m), de: Math.min(a, b), ate: Math.max(a, b), semValor: /\b(?:reduced|less)\b/i.test(m.t) || !/\d/.test(m.t), m });
      else if (ja.m.tipo === m.tipo) { ja.de = Math.min(ja.de, a, b); ja.ate = Math.max(ja.ate, a, b); }
    }
    return [...l.values()];
  });
  private readonly idsMantidos = computed(() => this.m.mantem(this.slot()).filter((x) => !/^(?:implicit|enchant|rune)\./.test(x)).map((x) => x.replace(/^.*stat_/, '')));
  protected readonly quantos = computed(() => this.lugar().exige.length);
  protected escolhidos(l: Lado): Linha[] { const e = this.lugar().exige; return this.todos().filter((x) => x.m.tipo === l && e.includes(x.id)); }
  protected mantidos(l: Lado): Linha[] { const e = this.lugar().exige, k = this.idsMantidos(); return this.todos().filter((x) => x.m.tipo === l && k.includes(x.id) && !e.includes(x.id)); }
  protected ocupados(l: Lado): number { return this.escolhidos(l).length + this.mantidos(l).length; }
  protected readonly perdidos = computed(() => { const t = new Set(this.todos().map((x) => x.id)); return this.lugar().exige.filter((h) => !t.has(h)); });
  /** Duas da mesma família não cabem juntas numa peça. */
  protected opcoes(l: Lado): Linha[] {
    const usa = new Set([...this.escolhidos('Prefix'), ...this.escolhidos('Suffix'), ...this.mantidos('Prefix'), ...this.mantidos('Suffix')].map((x) => x.m.familia));
    return this.todos().filter((x) => x.m.tipo === l && !usa.has(x.m.familia) && combinaNome(`${x.nome} ${x.m.t}`, this.texto())).sort((x, y) => y.m.cheio - x.m.cheio);
  }
  protected readonly resultado = computed(() => {
    const x = this.agora(); if (!x) return 'Calculando o que combina com o que você escolheu.';
    const g = this.m.filtros().ganho, v = x.viavel?.ganho;
    return `Com o que você escolheu, uma peça bem completada rende perto de ${pct(v ?? 0)} nesta build, e a melhor possível ${pct(x.melhor?.ganho ?? 0)}.${(x.topo ?? 0) < g ? ` Nem a melhor chega ao ganho mínimo de ${num(g)}%, então a pesquisa não exige esse ganho.` : ''}`;
  });
  protected n(v: number): string { return num(v, Number.isInteger(v) ? 0 : 1); }
  protected minimo(id: string): number | '' { return this.lugar().exigeMin?.[id] ?? ''; }
  protected abriu(e: Event, c: HTMLInputElement): void { if ((e as ToggleEvent).newState === 'open') { this.texto.set(''); c.value = ''; c.focus(); } }
  protected poe(id: string): void { const l = this.lugar(); if (l.exige.includes(id)) return; this.m.mudaLugar(this.slot(), { exige: [...l.exige, id].slice(-12), fora: l.fora.filter((x) => x !== id) }); }
  protected tira(id: string): void { this.m.exigeDeMenos(this.slot(), [id]); }
  protected limpa(): void { this.m.exigeDeMenos(this.slot(), this.lugar().exige); }
  protected poeMinimo(id: string, c: HTMLInputElement): void {
    const { [id]: _, ...resto } = this.lugar().exigeMin ?? {}, v = c.value.trim() === '' ? null : entre(c.value, -10_000, 100_000, 0);
    this.m.mudaLugar(this.slot(), { exigeMin: v == null ? resto : { ...resto, [id]: v } }); c.value = v == null ? '' : String(v);
  }
}
