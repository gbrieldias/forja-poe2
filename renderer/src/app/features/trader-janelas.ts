// "Query Options" e "Stat Weight Multipliers" do Path of Building, com os mesmos controles, na mesma ordem e com os mesmos padrões.
import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal, type OnInit } from '@angular/core';
import { metricaPt, opcaoPt, PESOS_PADRAO, type EscolhaTrader, type LinhaTrader, lugarTrader, type Metrica, type ModTrader, type NumeroTrader, type OpcoesTrader, type PesoTrader, type ValoresTrader } from '../../../../shared/trader';
import { entre, num } from '../core/formato';
import { Loja } from '../core/loja';
import { LojaTrader } from '../core/trader';
import { EscolheMoeda } from '../shared/arte';
import { Icone } from '../shared/icone';
import { Acha, Janelinha, type OpcaoLista } from '../shared/janelinha';

const MARCAS: ['corrompidos' | 'espelhados', string, string][] = [
  ['corrompidos', 'Modificadores de corrupção', 'Conta o que uma corrupção pode dar ao item, tanto nos pesos quanto na pesquisa'],
  ['espelhados', 'Itens espelhados', 'Inclui itens espelhados, que não podem mais ser modificados'],
];
const ESCOLHAS: [EscolhaTrader, string, string][] = [
  ['runas', 'Comportamento das runas', 'Copiar atuais: ignora as runas dos anúncios e usa as suas.\nManter: conta as runas de cada anúncio.\nRemover: compara todos sem runas.'],
  ['anoint', 'Comportamento dos encantamentos', 'Copiar atuais: usa o encantamento da sua peça.\nManter: conta o de cada anúncio.\nRemover: compara todos sem encantamento.'],
  ['joia', 'Encaixe da Jewel', 'Em qual encaixe da árvore a Jewel vai entrar'],
  ['tipoJoia', 'Tipo de Jewel', 'Comum ou com raio na árvore'],
];
const NUMEROS: [NumeroTrader, string, string, number][] = [
  ['nivel', 'Nível máximo', 'O nível que o item pode pedir. Vazio: qualquer um.', 100],
  ['ward', 'Proteção rúnica mínima', 'Vazio: qualquer uma.', 99999],
  ['encaixes', 'Encaixes vazios', 'Quantos encaixes de runa livres o item precisa ter', 99],
];
@Component({
  selector: 'f-trader-opcoes', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Acha, EscolheMoeda, Icone, Janelinha],
  template: `<f-janelinha titulo="Opções de pesquisa" [sub]="lugar()" (fecha)="fecha.emit()">
    @if (erro()) { <p class="faixa perda" role="alert">{{ erro() }}</p> } @else if (o(); as o) {
      <form id="trader-opcoes" (submit)="$event.preventDefault(); vai()">
        @for (e of escolhas.slice(3); track e[0]) { @if (o.escolhas[e[0]]; as x) { <label class="lin" [title]="e[2]"><span>{{ e[1] }}</span><select [value]="escolha(e[0])" (change)="troca(e[0], +$any($event.target).value)">@for (t of x.l; track $index) { <option [value]="$index + 1" [selected]="$index + 1 === escolha(e[0])">{{ opcaoPt(t) }}</option> }</select></label> } }
        <div class="lin" title="Fora do equivalente em Exalted Orb, o site só mostra anúncios na moeda escolhida"><label for="tr-preco">Preço máximo</label><span class="preco"><input id="tr-preco" type="number" min="0" step="1" inputmode="numeric" placeholder="todos" [value]="v().preco ?? ''" (input)="numero('preco', $any($event.target).value, 9999999)">@if (o.escolhas.moeda; as x) { <f-escolhe-moeda [opcoes]="moedas(x.l)" [valor]="moedaVale(x.l)" (muda)="poeMoeda(x.l, $event)" /> }</span></div>
        <label class="lin" title="Só mostra itens que mantêm cada resistência marcada no mínimo. O mínimo se escolhe na aba Upgrader."><span>Não diminuir as resistências</span><input type="checkbox" [checked]="t.estado()?.resist" (change)="t.ajusta({ resist: $any($event.target).checked })"></label>
        @for (n of numeros.slice(0, 1); track n[0]) { @if (o.numeros[n[0]] != null) { <label class="lin" [title]="n[2]"><span>{{ n[1] }}</span><input type="number" min="0" [max]="n[3]" step="1" inputmode="numeric" [value]="v()[n[0]] ?? ''" (input)="numero(n[0], $any($event.target).value, n[3])"></label> } }
        <div class="lin"><span>Critérios de classificação</span><span class="crit"><ul>@for (p of pesos(); track p.stat) { <li>{{ metricaPt(p.stat, p.label) }} <b class="num">{{ num(p.peso, 2) }}</b></li> }</ul><button type="button" class="leve" (click)="abrePesos.emit(v())">Alterar</button></span></div>
        @if (o.mods; as mods) { @for (g of grupos; track g[0]) { <fieldset><legend>{{ g[1] }}</legend>
          @for (m of lista(g[0]); track m.id) { <div class="mod"><span [title]="m.t">{{ m.pt || m.t }}</span><input type="number" step="any" placeholder="mín." [attr.aria-label]="'Valor mínimo de ' + (m.pt || m.t)" [value]="m.min ?? ''" (input)="minimo(g[0], m.id, $any($event.target).value)"><button type="button" class="leve so" title="Tirar" [attr.aria-label]="'Tirar ' + (m.pt || m.t)" (click)="tira(g[0], m.id)"><f-icone n="fecha" [t]="13" /></button></div> }
          @if (lista(g[0]).length < (o.maxMods ?? 5)) { <f-acha [opcoes]="livres()" [rotulo]="g[2]" (escolhe)="acrescenta(g[0], $event)" /> }</fieldset> } }
        <details [open]="mais()" (toggle)="mais.set($any($event.target).open)"><summary>Mais opções<span class="aux">runas, encantamento, corrupção e encaixes</span></summary><div class="mais">
          @for (m of marcas; track m[0]) { @if (o.marcas[m[0]]; as x) { <label class="lin" [title]="x.liga ? m[2] : 'Este espaço só tem itens corrompidos ou nunca os tem'"><span>{{ m[1] }}</span><input type="checkbox" [disabled]="!x.liga" [checked]="marca(m[0])" (change)="poe(m[0], $any($event.target).checked)"></label> } }
          @for (e of escolhas.slice(0, 3); track e[0]) { @if (o.escolhas[e[0]]; as x) { <label class="lin" [title]="e[2]"><span>{{ e[1] }}</span><select [value]="escolha(e[0])" (change)="troca(e[0], +$any($event.target).value)">@for (t of x.l; track $index) { <option [value]="$index + 1" [selected]="$index + 1 === escolha(e[0])">{{ opcaoPt(t) }}</option> }</select></label> } }
          @for (n of numeros.slice(1); track n[0]) { @if (o.numeros[n[0]] != null) { <label class="lin" [title]="n[2]"><span>{{ n[1] }}</span><input type="number" min="0" [max]="n[3]" step="1" inputmode="numeric" [value]="v()[n[0]] ?? ''" (input)="numero(n[0], $any($event.target).value, n[3])"></label> } }
        </div></details>
      </form>
    } @else { <p class="fraco" role="status">Abrindo as opções deste espaço.</p> }
    <ng-container rodape><button type="button" class="bt" (click)="fecha.emit()">Cancelar</button><button type="submit" form="trader-opcoes" class="bt prim" [disabled]="!o()"><f-icone n="lupa" [t]="14" />Pesquisar</button></ng-container></f-janelinha>`,
  styles: `form, .mais { display: grid; gap: 8px; } details { border-top: 1px solid var(--linha); margin-top: 4px; padding-top: 8px; summary { cursor: pointer; color: var(--texto-2); .aux { margin-left: 10px; } &:hover { color: var(--texto); } } } .mais { margin-top: 8px; } .lin { display: grid; grid-template-columns: 172px minmax(0, 1fr); align-items: center; gap: 12px; min-height: 32px; color: var(--texto-2); > select, > input[type='number'] { width: 100%; text-align: left; } }
    .preco { display: grid; grid-template-columns: 78px minmax(0, 1fr); gap: 6px; input { width: 100%; text-align: left; } } .crit { display: flex; justify-content: space-between; align-items: start; gap: 8px; color: var(--texto); b { color: var(--destaque); font-weight: 600; } }
    fieldset { border: 0; border-top: 1px solid var(--linha); margin: 4px 0 0; padding: 10px 0 0; display: grid; gap: 6px; justify-items: start; min-width: 0; legend { float: left; width: 100%; padding: 0; font-weight: 600; color: var(--titulo); } }
    .mod { display: grid; grid-template-columns: minmax(0, 1fr) 76px auto; gap: 6px; align-items: center; width: 100%; line-height: 1.3; input { width: 100%; } }`,
})
export class TraderOpcoes implements OnInit {
  private readonly loja = inject(Loja); protected readonly t = inject(LojaTrader);
  readonly linha = input.required<LinhaTrader>(); readonly tinha = input.required<ValoresTrader>(); readonly pesos = input.required<PesoTrader[]>();
  readonly fecha = output<void>(); readonly pesquisa = output<ValoresTrader>(); /** leva o que já foi preenchido, para voltar igual */
  readonly abrePesos = output<ValoresTrader>();
  protected readonly o = signal<OpcoesTrader | null>(null); protected readonly erro = signal(''); protected readonly v = signal<ValoresTrader>({});
  protected readonly marcas = MARCAS; protected readonly escolhas = ESCOLHAS; protected readonly numeros = NUMEROS; protected readonly opcaoPt = opcaoPt; protected readonly metricaPt = metricaPt; protected readonly num = num;
  protected readonly grupos: ['exige' | 'bloqueia', string, string][] = [['exige', 'Modificadores obrigatórios', 'Adicionar modificador obrigatório'], ['bloqueia', 'Modificadores bloqueados', 'Adicionar modificador bloqueado']];
  protected readonly lugar = computed(() => lugarTrader(this.linha())); protected readonly mais = signal(false);
  ngOnInit(): void { this.v.set(structuredClone(this.tinha())); void this.carrega(this.tinha().tipoJoia); }
  private async carrega(tipoJoia?: number): Promise<void> {
    try {
      const o = await this.loja.pede('trader.opcoes', { linha: this.linha().linha, ...(tipoJoia ? { tipoJoia } : {}) }), ids = new Set(o.mods?.map((m) => m.id));
      this.o.set(o);
      // o que não existe neste tipo de item sai, em vez de derrubar a pesquisa
      this.v.update((v) => ({ ...v, exige: v.exige?.filter((m) => ids.has(m.id)), bloqueia: v.bloqueia?.filter((m) => ids.has(m.id)) }));
    } catch (e) { this.erro.set((e as Error).message); }
  }
  protected marca(k: 'corrompidos' | 'espelhados'): boolean { const x = this.o()!.marcas[k]!; return x.liga ? (this.v()[k] ?? x.v) : x.v; }
  protected escolha(k: EscolhaTrader): number { const x = this.o()!.escolhas[k]!, n = this.v()[k] ?? x.v; return n <= x.l.length ? n : x.v; }
  protected poe(k: keyof ValoresTrader, x: unknown): void { this.v.update((v) => { const { [k]: _, ...r } = v; return x === undefined ? r : { ...r, [k]: x }; }); }
  protected troca(k: EscolhaTrader, n: number): void { this.poe(k, n); if (k === 'tipoJoia') void this.carrega(n); }
  protected numero(k: NumeroTrader, t: string, max: number): void { this.poe(k, t.trim() === '' ? undefined : Math.round(entre(t, 0, max, 0))); }
  protected moedas(l: string[]): [string, string][] { return l.map((t) => [t, opcaoPt(t)]); }
  protected moedaVale(l: string[]): string { return l[this.escolha('moeda') - 1]; }
  protected poeMoeda(l: string[], t: string): void { this.poe('moeda', l.indexOf(t) + 1); }
  protected lista(k: 'exige' | 'bloqueia'): ModTrader[] { return this.v()[k] ?? []; }
  protected readonly livres = computed((): OpcaoLista[] => { const v = this.v(), tem = new Set([...(v.exige ?? []), ...(v.bloqueia ?? [])].map((m) => m.id)); return (this.o()?.mods ?? []).filter((m) => !tem.has(m.id)).map((m) => ({ id: m.id, t: m.pt || m.t, en: m.t })).sort((a, b) => a.t.replace(/^\P{L}+/u, '').localeCompare(b.t.replace(/^\P{L}+/u, ''), 'pt')); });
  protected acrescenta(k: 'exige' | 'bloqueia', x: OpcaoLista): void { this.poe(k, [...this.lista(k), { id: x.id, t: x.en!, pt: x.t }]); }
  protected tira(k: 'exige' | 'bloqueia', id: string): void { this.poe(k, this.lista(k).filter((m) => m.id !== id)); }
  protected minimo(k: 'exige' | 'bloqueia', id: string, t: string): void { this.poe(k, this.lista(k).map((m) => { if (m.id !== id) return m; const { min: _, ...r } = m, n = Number(t); return t.trim() === '' || !Number.isFinite(n) ? r : { ...r, min: entre(n, -1e6, 1e6, 0) }; })); }
  protected vai(): void {
    const o = this.o(), v = this.v(); if (!o) return;
    const r: ValoresTrader = {};
    for (const [k] of MARCAS) if (o.marcas[k]?.liga) r[k] = this.marca(k);
    for (const k of ['runas', 'anoint', 'joia', 'tipoJoia', 'moeda'] as const) if (o.escolhas[k]) r[k] = this.escolha(k);
    for (const k of ['preco', 'nivel', 'ward', 'encaixes'] as const) if (o.numeros[k] != null && v[k] != null) r[k] = v[k];
    if (v.exige?.length) r.exige = v.exige; if (v.bloqueia?.length) r.bloqueia = v.bloqueia;
    this.pesquisa.emit(r);
  }
}

/** Pesos entre 0 e 1, sobre o catálogo do Path of Building. Peso 0 sai da lista. */
@Component({
  selector: 'f-trader-pesos', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Acha, Icone, Janelinha],
  template: `<f-janelinha titulo="Pesos dos atributos" sub="O que vale na pesquisa, na nota e na ordem" (fecha)="fecha.emit()">
    <div class="l">@for (p of l(); track p.stat) { <div class="p"><span [id]="'p-' + p.stat" [title]="p.label">{{ metricaPt(p.stat, p.label) }}@if (menor(p.stat)) { <small class="aux">quanto menor, melhor</small> }</span>
      <input type="range" min="0.01" max="1" step="0.01" [value]="p.peso" [attr.aria-labelledby]="'p-' + p.stat" (input)="muda(p.stat, $any($event.target).value)"><input type="number" min="0.01" max="1" step="0.05" [value]="p.peso.toFixed(2)" [attr.aria-labelledby]="'p-' + p.stat" (change)="muda(p.stat, $any($event.target).value)">
      <button type="button" class="leve so" title="Tirar" [attr.aria-label]="'Tirar ' + metricaPt(p.stat, p.label)" (click)="tira(p.stat)"><f-icone n="fecha" [t]="13" /></button></div> } @empty { <p class="fraco">Escolha ao menos um atributo para pesquisar.</p> }</div>
    <f-acha [opcoes]="livres()" rotulo="Adicionar atributo" (escolhe)="acrescenta($event)" />
    <ng-container rodape><button type="button" class="leve padrao" (click)="restaura()">Restaurar padrão</button><button type="button" class="bt" (click)="fecha.emit()">Cancelar</button><button type="button" class="bt prim" [disabled]="!l().length" (click)="salva.emit(l())">Salvar</button></ng-container></f-janelinha>`,
  styles: `.l { display: grid; gap: 6px; margin-bottom: 10px; } .p { display: grid; grid-template-columns: minmax(0, 1fr) 120px 62px auto; gap: 10px; align-items: center; min-height: 34px; span { line-height: 1.25; } small { display: block; } input { width: 100%; } } .padrao { margin-right: auto; margin-left: -8px; }`,
})
export class TraderPesos implements OnInit {
  readonly metricas = input.required<Metrica[]>(); readonly tinha = input.required<PesoTrader[]>(); readonly fecha = output<void>(); readonly salva = output<PesoTrader[]>();
  protected readonly l = signal<PesoTrader[]>([]); protected readonly metricaPt = metricaPt;
  ngOnInit(): void { this.l.set(this.tinha().map((p) => ({ ...p }))); }
  protected menor(s: string): boolean { return !!this.metricas().find((m) => m.stat === s)?.menor; }
  protected readonly livres = computed((): OpcaoLista[] => { const tem = new Set(this.l().map((p) => p.stat)); return this.metricas().filter((m) => !tem.has(m.stat)).map((m) => ({ id: m.stat, t: metricaPt(m.stat, m.label), en: m.label })); });
  protected muda(stat: string, v: string): void { const peso = Math.round(entre(v, 0.01, 1, 1) * 100) / 100; this.l.update((l) => l.map((p) => (p.stat === stat ? { ...p, peso } : p))); }
  protected tira(stat: string): void { this.l.update((l) => l.filter((p) => p.stat !== stat)); }
  protected acrescenta(o: OpcaoLista): void { this.l.update((l) => [...l, { stat: o.id, label: o.en!, peso: 1 }]); }
  protected restaura(): void { this.l.set(PESOS_PADRAO.map((p) => ({ ...p, label: this.metricas().find((m) => m.stat === p.stat)?.label ?? p.stat }))); }
}
