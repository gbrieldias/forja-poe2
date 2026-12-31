import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import type { EstadoMoedas, PrecoMoeda } from '../../../../shared/tipos';
import { PctPipe, QuandoPipe, tom } from '../core/formato';
import { Loja } from '../core/loja';
import { Arte, Moeda } from '../shared/arte';
import { Barra } from '../shared/barra';
import { CotacaoTela } from '../shared/cotacao';
import { Icone } from '../shared/icone';
import { ColOrdem, Ordem } from '../shared/tabela';
import { fino } from './preco-partes';
import { Unicos } from './unicos';

const GRUPOS: [string, string][] = [['Currency', 'Orbs e moedas'], ['Runes', 'Runas'], ['Essences', 'Essências'], ['Ritual', 'Omens e Ritual'], ['Breach', 'Breach e catalysts'], ['Abyss', 'Abyss'], ['Delirium', 'Delirium'], ['Verisium', 'Verisium e alloys'], ['Expedition', 'Expedition'], ['SoulCores', 'Soul cores'], ['Idols', 'Idols'], ['Fragments', 'Fragmentos e chaves'], ['UncutGems', 'Gemas não lapidadas'], ['LineageSupportGems', 'Suportes de linhagem']];
const NOME_GRUPO = new Map(GRUPOS);
/** Onde a runa se encaixa, como o Path of Building escreve. O que não está aqui aparece como veio. */
const ONDE: Record<string, string> = { helmet: 'Capacete', gloves: 'Luvas', boots: 'Botas', 'body armour': 'Peitoral', shield: 'Escudo', weapon: 'Armas', armour: 'Armaduras', caster: 'Varinha ou cajado' };
/** Menos que isto em Divine Orb trocado: o preço saiu de poucas trocas. */
const POUCO = 1;

@Component({
  selector: 'f-currency', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, Barra, CotacaoTela, Moeda, Icone, ColOrdem, PctPipe, QuandoPipe, Unicos],
  template: `<div class="pag"><div class="topo"><div><h1>Currency</h1>@if (aba() === 'moedas' && e()?.liga) { <p>Liga {{ e()!.liga }}</p> }</div>
      @if (aba() === 'moedas') { @if (e()?.exalted) { <span class="chip num" title="Quanto vale 1 Divine Orb"><f-moeda n="divine" [v]="1" [so]="true" /> = <f-moeda n="exalted" [v]="fino(e()!.exalted)" [so]="true" /> = <f-moeda n="chaos" [v]="fino(e()!.chaos)" [so]="true" /></span> }
      <f-cotacao /><button class="bt" [disabled]="indo()" (click)="atualiza()">@if (indo()) { <i class="gira"></i> } @else { <f-icone n="renova" [t]="14" /> }{{ indo() ? 'Consultando o mercado' : 'Atualizar agora' }}</button> }</div>
    <nav class="abas" role="tablist" aria-label="O que ver">@for (a of abas; track a[0]) { <button role="tab" [attr.aria-selected]="aba() === a[0]" (click)="aba.set(a[0])">{{ a[1] }}</button> }</nav>
    @if (aba() === 'moedas' && passo(); as x) { <f-barra [ativo]="true" [feito]="x.feitas / x.total" [texto]="'Consultando o mercado: hora ' + (x.feitas + 1) + ' de ' + x.total + '.'" /> }
    @if (aba() === 'unicos') { <f-unicos /> } @else if (e(); as m) {
      @if (m.itens.length) {
        <div class="grupos" role="group" aria-label="Grupo">@for (g of grupos(); track g.id) { <button class="bt" [attr.aria-pressed]="!busca() && grupo() === g.id" (click)="abre(g.id, q)">{{ g.nome }} <span class="aux num">{{ g.n }}</span></button> }</div>
        <div class="duas" [class.com]="item()">
          <section class="quadro"><header><h2>{{ busca() ? 'Resultados' : titulo() }} <span class="aux num">{{ vista().length }}</span></h2><input #q placeholder="Procurar em todos os grupos" aria-label="Procurar item" (input)="busca.set(q.value.trim().toLowerCase())"></header>
            @if (vista().length) { <div class="rolagem alta"><table class="num zebra"><thead><tr><th class="fino"></th><th fOrd="nome" [ordem]="ordem">Item</th><th fOrd="valor" [ordem]="ordem" [numero]="true">Exalted</th><th fOrd="chaos" [ordem]="ordem" [numero]="true">Chaos</th><th fOrd="divine" [ordem]="ordem" [numero]="true">Divine</th><th fOrd="semana" [ordem]="ordem" [numero]="true">7 dias</th><th fOrd="volume" [ordem]="ordem" [numero]="true" title="Quanto trocou de mão, em Divine Orb">Negociado</th></tr></thead>
              <tbody>@for (p of vista(); track p.nome) { <tr class="clica" [class.on]="ver() === p.nome" (click)="escolhe(p.nome)"><td class="fino"><button class="leve so" [class.ouro]="favoritas().has(p.nome)" [attr.aria-pressed]="favoritas().has(p.nome)" [attr.aria-label]="'Favorita: ' + p.nome" (click)="$event.stopPropagation(); favorita(p.nome)"><f-icone [n]="favoritas().has(p.nome) ? 'estrela' : 'estrela-vazia'" [t]="15" /></button></td>
                <td><button class="item" [attr.aria-expanded]="ver() === p.nome" (click)="$event.stopPropagation(); escolhe(p.nome)"><f-arte [peca]="{ nome: p.nome }" [t]="28" /><span>{{ p.nome }}</span></button></td><td class="n"><b>{{ fino(p.divine * m.exalted) }}</b></td><td class="n">{{ fino(p.divine * m.chaos) }}</td><td class="n">{{ fino(p.divine) }}</td><td class="n" [class]="'n ' + tom(p.semana)">{{ p.semana == null ? '-' : (p.semana | pct) }}</td><td class="n" [class.alerta]="p.volume < pouco">{{ fino(p.volume) }}</td></tr> }</tbody></table></div> }
            @else { <p class="fraco">{{ busca() ? 'Nenhum item com esse nome.' : grupo() === 'favoritas' ? 'Marque a estrela de um item para ele aparecer aqui.' : 'Nada neste grupo.' }}</p> }
          </section>
          @if (item(); as p) { <aside class="quadro"><header><h2>{{ p.nome }}</h2><button class="leve so" aria-label="Fechar" (click)="ver.set('')"><f-icone n="fecha" [t]="15" /></button></header>
            <div class="cabeca"><f-arte [peca]="{ nome: p.nome }" [t]="64" /><div><span class="fraco">{{ nomeGrupo(p) }}</span>@let k = melhor(p.divine); <p class="valor num"><f-moeda [n]="k.n" [v]="k.v" [t]="24" /></p><span class="num" [class]="tom(p.semana)">{{ p.semana == null ? 'Sem preço de 7 dias atrás' : (p.semana | pct) + ' em 7 dias' }}</span></div></div>
            <dl class="par"><dt>Em Exalted Orb</dt><dd>{{ fino(p.divine * m.exalted) }}</dd><dt>Em Chaos Orb</dt><dd>{{ fino(p.divine * m.chaos) }}</dd><dt>Em Divine Orb</dt><dd>{{ fino(p.divine) }}</dd><dt>Negociado, em Divine Orb</dt><dd>{{ fino(p.volume) }}</dd></dl>
            @if (compra(p, m); as c) { <p class="fraco num">{{ c }}</p> }
            @if (p.volume < pouco) { <p class="alerta">Quase ninguém negociou este item. O preço pode estar longe do real.</p> }
            <table class="num"><thead><tr><th>Quantidade</th><th class="n">Vale</th><th class="n">Em Exalted Orb</th></tr></thead><tbody>@for (n of [5, 10, 20, 50, 100]; track n) { @let y = melhor(p.divine * n); <tr><td>{{ n }}</td><td class="n"><f-moeda [n]="y.n" [v]="y.v" [so]="true" /></td><td class="n">{{ fino(p.divine * n * m.exalted) }}</td></tr> }</tbody></table>
            @if (efeito().length) { <div class="copia faz"><h3>O que faz</h3>@for (f of efeito(); track $index) { <div>@if (f[0]) { <span class="aux">{{ onde(f[0]) }}</span> }@for (l of f[1]; track $index) { <p>{{ l }}</p> }</div> }</div> }
            <p class="aux num">{{ p.oficial ? 'Trocas oficiais até' : 'Média do poe.ninja,' }} {{ p.quando | quando }}</p></aside> }
        </div>
        <p class="aux num">@if (oficial()) { Trocas oficiais até {{ m.quando | quando }}, atualizadas sozinhas de hora em hora. Item sem troca nas últimas horas fica com o preço anterior. } @else { Médias do poe.ninja, {{ m.quando | quando }}. Atualizar agora busca as trocas das últimas horas, publicadas pela GGG. }</p>
      } @else { <section class="quadro vazio">@if (esperando()) { <p role="status">Consultando o mercado: as trocas das últimas horas{{ m.liga ? ' na liga ' + m.liga : '' }}.</p><i class="correndo" style="width: 240px"></i> } @else { <p>{{ m.erro || 'Ainda não há preços' + (m.liga ? ' da liga ' + m.liga : '') + '.' }}</p><button class="bt" (click)="atualiza()">Tentar de novo</button> }</section> }
    }</div>`,
  styles: `.grupos { display: flex; flex-wrap: wrap; gap: 6px; .bt { padding-inline: 10px; min-height: 28px; } }
    .duas { display: grid; gap: 12px; align-items: start; grid-template-columns: minmax(0, 1fr); } .duas > aside { order: -1; } @container (min-width: 860px) { .duas.com { grid-template-columns: minmax(0, 1fr) 320px; } .duas > aside { order: 0; position: sticky; top: 14px; } }
    header > input { width: 240px; } .alta { max-height: max(360px, calc(100vh - 270px)); } td { padding-block: 3px; } td.alerta { color: var(--alerta); }
    .ouro { color: var(--ouro-claro); } .clica { cursor: pointer; &.on > td { background: var(--marcado) !important; } } .item { display: inline-flex; align-items: center; gap: 8px; padding: 0; border: 0; background: none; text-align: left; }
    aside { display: grid; gap: 10px; > header { margin-bottom: 0; } } .cabeca { display: flex; gap: 14px; align-items: center; } .valor { font-size: 22px; color: var(--titulo); } .faz { display: grid; gap: 6px; }`,
})
export class Currency {
  private readonly loja = inject(Loja);
  protected readonly fino = fino; protected readonly tom = tom; protected readonly pouco = POUCO;
  protected readonly e = signal<EstadoMoedas | null>(null);
  protected readonly passo = signal<{ feitas: number; total: number } | null>(null); protected readonly indo = signal(false);
  protected readonly abas: ['moedas' | 'unicos', string][] = [['moedas', 'Moedas e itens de troca'], ['unicos', 'Únicos']]; protected readonly aba = signal<'moedas' | 'unicos'>('moedas');
  protected readonly grupo = signal('todos'); protected readonly busca = signal(''); protected readonly ver = signal('');
  protected readonly efeito = signal<[string, string[]][]>([]);
  protected readonly ordem = new Ordem<PrecoMoeda>({ nome: (p) => p.nome, valor: (p) => p.divine, chaos: (p) => p.divine, divine: (p) => p.divine, semana: (p) => p.semana, volume: (p) => p.volume }, 'valor');
  protected readonly favoritas = computed(() => new Set(this.e()?.favoritas));
  protected readonly item = computed(() => this.e()?.itens.find((p) => p.nome === this.ver()) ?? null);
  protected readonly grupos = computed(() => {
    const l = this.e()?.itens ?? [], n = new Map<string, number>(), f = this.favoritas();
    for (const p of l) n.set(p.grupo, (n.get(p.grupo) ?? 0) + 1);
    // grupo que ainda não existe aparece com o nome que veio
    const novos = [...n.keys()].filter((g) => !NOME_GRUPO.has(g)).map((g): [string, string] => [g, g]);
    return [{ id: 'todos', nome: 'Tudo', n: l.length }, { id: 'favoritas', nome: 'Favoritas', n: l.filter((p) => f.has(p.nome)).length }, ...[...GRUPOS, ...novos].filter(([id]) => n.has(id)).map(([id, nome]) => ({ id, nome, n: n.get(id)! }))];
  });
  protected readonly oficial = computed(() => !!this.e()?.itens.some((p) => p.oficial));
  protected readonly titulo = computed(() => this.grupos().find((g) => g.id === this.grupo())?.nome ?? '');
  /** A busca procura em tudo, seja qual for o grupo aberto. */
  protected readonly vista = computed(() => {
    const l = this.e()?.itens ?? [], q = this.busca(), g = this.grupo(), f = this.favoritas();
    return this.ordem.poe(q ? l.filter((p) => p.nome.toLowerCase().includes(q) || this.nomeGrupo(p).toLowerCase().includes(q)) : g === 'todos' ? l : l.filter((p) => (g === 'favoritas' ? f.has(p.nome) : p.grupo === g)));
  });
  constructor() {
    inject(DestroyRef).onDestroy(window.forja.ouve('moedas', (p) => this.passo.set(p && p.feitas < p.total ? p : null)));
    // a cotação se renova sozinha: quando ela muda, a lista acompanha, sem sumir enquanto a nova não chega
    effect(() => { void this.loja.e().mercado; untracked(() => void this.carrega()); });
    void this.loja.pede('mercado.atualiza', null).catch(() => undefined).finally(() => { this.abriu.set(true); void this.carrega(); });
  }
  /** a consulta que começa ao abrir a tela já terminou, com ou sem preço */
  private readonly abriu = signal(false);
  protected readonly esperando = computed(() => !this.abriu() || this.indo());
  private async carrega(): Promise<void> { const v = await this.loja.tenta('moedas.estado', null); if (v) this.e.set(v); }
  protected nomeGrupo(p: PrecoMoeda): string { return NOME_GRUPO.get(p.grupo) ?? p.grupo; }
  protected onde(s: string): string { return ONDE[s] ?? s[0].toUpperCase() + s.slice(1); }
  protected abre(g: string, q: HTMLInputElement): void { this.grupo.set(g); this.busca.set(''); q.value = ''; }
  /** Na moeda em que se costuma cobrar. */
  protected melhor(d: number): { n: string; v: string } {
    const m = this.e()!;
    return d >= 0.5 ? { n: 'divine', v: fino(d) } : d * m.chaos >= 1 ? { n: 'chaos', v: fino(d * m.chaos) } : { n: 'exalted', v: fino(d * m.exalted) };
  }
  protected compra(p: PrecoMoeda, m: EstadoMoedas): string {
    const ex = p.divine * m.exalted, q = (v: number) => fino(v <= 0.1 ? Math.floor(1 / v) : 1 / v);
    return ex < 1 ? `1 Exalted Orb compra ${q(ex)}.` : p.divine < 1 ? `1 Divine Orb compra ${q(p.divine)}.` : '';
  }
  protected async escolhe(nome: string): Promise<void> {
    if (this.ver() === nome) return this.ver.set('');
    this.ver.set(nome); this.efeito.set([]);
    const f = await this.loja.tenta('moedas.efeito', { nome });
    if (f && this.ver() === nome) this.efeito.set(f);
  }
  protected async favorita(nome: string): Promise<void> { if (await this.loja.tenta('moedas.favorita', { nome, sim: !this.favoritas().has(nome) })) await this.carrega(); }
  protected async atualiza(): Promise<void> {
    if (this.indo()) return;
    this.indo.set(true); this.passo.set(null);
    try { if (await this.loja.tenta('moedas.atualiza', null, '', (r) => r.texto)) await this.carrega(); } finally { this.indo.set(false); this.passo.set(null); }
  }
}
