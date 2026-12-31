// Quanto custa cada único da liga e, nos que mudam de uma cópia para outra, quanto custa com o modificador escolhido.
import { ChangeDetectionStrategy, Component, computed, effect, inject, linkedSignal, signal, untracked } from '@angular/core';
import { leNumero } from '../../../../shared/texto';
import type { FiltroBusca, PrecosUnicos, PrecoUnico } from '../../../../shared/tipos';
import { PctPipe, QuandoPipe, tom } from '../core/formato';
import { Loja } from '../core/loja';
import { Abrindo } from '../shared/abrindo';
import { Arte, Moeda } from '../shared/arte';
import { Icone } from '../shared/icone';
import { ColOrdem, Ordem } from '../shared/tabela';
import { Anuncios } from './anuncios';
import { CabecaLiga, fino, vale } from './preco-partes';

type Mod = PrecoUnico['mods'][number];
const GRUPOS: [string, string][] = [['Diamonds', 'Diamonds'], ['UniqueWeapons', 'Armas'], ['UniqueArmours', 'Armaduras'], ['UniqueAccessories', 'Acessórios'], ['UniqueJewels', 'Outras jewels'], ['UniqueFlasks', 'Frascos'], ['UniqueCharms', 'Charms'], ['UniqueTablets', 'Tablets']];
/** O nome do que faltou, como a pessoa conhece: as Diamonds vêm na lista de jewels. */
const FALTOU = new Map([...GRUPOS, ['UniqueJewels', 'Jewels']] as [string, string][]);
/** Mais do que isto junto quase nunca acha um anúncio. */
const MAX = 4;
@Component({
  selector: 'f-unicos', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Abrindo, Anuncios, Arte, CabecaLiga, ColOrdem, Icone, Moeda, PctPipe, QuandoPipe],
  template: `<div class="alto"><p class="fraco">Preço médio de cada único. Clique em um para pesquisar com o modificador que você quer.</p><div class="vai"><f-cabeca-liga />@if (d(); as m) { @if (m.itens.length) { <span class="aux num">Preços de {{ m.quando | quando }}</span> } }<button class="bt prim" [disabled]="indo() || (!d() && !falhou())" (click)="atualiza()"><f-icone n="renova" [t]="14" />{{ indo() ? 'Atualizando…' : 'Atualizar agora' }}</button></div></div>
    @if (d(); as m) {
      @if (m.faltam.length) { <p class="faixa">O poe.ninja não entregou: {{ faltou() }}.<button class="leve" [disabled]="indo()" (click)="atualiza()">Tentar de novo</button></p> }
      @if (m.itens.length) {
        <div class="grupos" role="group" aria-label="Grupo">@for (g of grupos(); track g.id) { <button class="bt" [attr.aria-pressed]="!nome() && grupo() === g.id" (click)="abre(g.id, q)">{{ g.nome }} <span class="aux num">{{ g.n }}</span></button> }</div>
        <div class="duas" [class.com]="item()">
          <section class="quadro"><header><h2>{{ nome() ? 'Resultados' : titulo() }} <span class="aux num">{{ vista().length }}</span></h2><input #q placeholder="Procurar em todos os grupos" aria-label="Procurar único" (input)="nome.set(q.value.trim().toLowerCase())"></header>
            @if (vista().length) { <div class="rolagem alta"><table class="num zebra"><thead><tr><th fOrd="nome" [ordem]="ordem">Item</th><th fOrd="valor" [ordem]="ordem" [numero]="true">Preço</th><th fOrd="exalted" [ordem]="ordem" [numero]="true">Exalted</th><th fOrd="semana" [ordem]="ordem" [numero]="true">7 dias</th><th fOrd="anuncios" [ordem]="ordem" [numero]="true">À venda</th></tr></thead>
            <tbody>@for (x of vista(); track x.id) { @let k = vale(x.divine, m.exalted); <tr class="clica" [class.on]="ver() === x.id" (click)="escolhe(x.id)"><td><button class="item" [attr.aria-expanded]="ver() === x.id" (click)="$event.stopPropagation(); escolhe(x.id)"><f-arte [peca]="{ nome: x.nome, base: x.base, rar: 'UNIQUE' }" [t]="32" /><span class="nb"><span class="UNIQUE">{{ x.nome }}</span><span class="aux">{{ x.base }}{{ x.corrompido ? ', corrompido' : '' }}</span></span></button></td>
              <td class="n"><b><f-moeda [n]="k.n" [v]="k.v" [so]="true" /></b></td><td class="n">{{ m.exalted ? fino(x.divine * m.exalted) : '-' }}</td><td [class]="'n ' + tom(x.semana)">{{ x.semana == null ? '-' : (x.semana | pct) }}</td><td class="n">{{ x.anuncios == null ? '-' : fino(x.anuncios) }}</td></tr> }</tbody></table></div> } @else { <p class="fraco">Nenhum único com esse nome.</p> }
            <p class="aux num">poe.ninja, {{ m.liga }}. Os preços mudam uma vez por hora.</p></section>
          @if (item(); as x) { <aside class="quadro"><header><h2 class="UNIQUE">{{ x.nome }}</h2><button class="leve so" title="Fechar" aria-label="Fechar" (click)="ver.set('')"><f-icone n="fecha" [t]="15" /></button></header>
            @let k = vale(x.divine, m.exalted);
            <div class="cabeca"><f-arte [peca]="{ nome: x.nome, base: x.base, rar: 'UNIQUE' }" [t]="64" /><div><span class="fraco">{{ x.base }}{{ x.corrompido ? ', corrompido' : '' }}</span><p class="valor num"><f-moeda [n]="k.n" [v]="k.v" [t]="24" /></p></div></div>
            @if (x.mods.length) {
              <h3>Modificador <span class="aux num">{{ quer().length ? quer().length + ' de no máximo ' + max : '' }}</span></h3>
              @for (q of quer(); track q.m.t) { <div class="posto"><span class="cresce">{{ q.m.pt }}</span>@if (q.m.valor) { <label class="lin aux">mín.<input class="num" type="text" inputmode="decimal" title="Com dois números na mesma linha, vale a média deles" [attr.aria-label]="'Valor mínimo de ' + q.m.pt" (input)="minimo(q.m, $any($event.target).value)"></label> }<button class="leve so" title="Tirar" [attr.aria-label]="'Tirar ' + q.m.pt" (click)="marca(q.m)"><f-icone n="fecha" [t]="13" /></button></div> }
              @if (quer().length < max) {
                @if (x.mods.length > 8) { <input placeholder="Procurar modificador" aria-label="Procurar modificador" [value]="busca()" (input)="busca.set($any($event.target).value)"> }
                <div class="rolagem lista">@for (y of cabem().slice(0, 60); track y.t) { <button class="leve" (click)="marca(y)">{{ y.pt }}</button> } @empty { <p class="fraco">Nenhum modificador com esse texto.</p> }
                  @if (cabem().length > 60) { <p class="aux num">Mais {{ cabem().length - 60 }}. Escreva parte do nome para achar.</p> }</div> }
            }
            <h3>Anúncios</h3><f-anuncios [busca]="pesquisa" [preco]="alvo()!" /></aside> }
        </div>
      } @else { <section class="quadro"><p class="fraco">O poe.ninja ainda não tem preço de únicos na liga {{ m.liga }}.</p></section> }
    } @else { <section class="quadro"><f-abrindo [erro]="falhou()" (denovo)="traz()">Buscando os preços…</f-abrindo></section> }`,
  styles: `:host { display: grid; gap: 12px; min-width: 0; grid-template-columns: minmax(0, 1fr); } .alto { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 8px; p { margin: 0; } } .vai { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; }
    .grupos { display: flex; flex-wrap: wrap; gap: 6px; .bt { padding-inline: 10px; min-height: 28px; } } header > input { width: 240px; } .alta { max-height: max(360px, calc(100vh - 270px)); } .nb { display: grid; line-height: 1.25; }
    .duas { display: grid; gap: 12px; align-items: start; grid-template-columns: minmax(0, 1fr); } .duas > aside { order: -1; } @container (min-width: 860px) { .duas.com { grid-template-columns: minmax(0, 1fr) 400px; } .duas > aside { order: 0; } }
    td { padding-block: 4px; } .clica { cursor: pointer; &.on > td { background: var(--marcado) !important; } } .item { display: inline-flex; align-items: center; gap: 8px; padding: 0; border: 0; background: none; text-align: left; }
    aside { display: grid; gap: 8px; min-width: 0; > header { margin-bottom: 0; } } .cabeca { display: flex; gap: 14px; align-items: center; } .valor { font-size: 22px; color: var(--titulo); }
    .posto { display: flex; align-items: center; gap: 8px; padding: 4px 4px 4px 10px; border: 1px solid var(--borda-ouro); border-radius: var(--raio); font-size: 13.5px; .cresce { flex: 1; min-width: 0; } input { width: 64px; text-align: right; } }
    .lista { display: grid; align-content: start; max-height: 240px; .leve { justify-content: start; height: auto; text-align: left; white-space: normal; } }`,
})
export class Unicos {
  private readonly loja = inject(Loja);
  protected readonly fino = fino; protected readonly vale = vale; protected readonly tom = tom; protected readonly max = MAX;
  protected readonly d = signal<PrecosUnicos | null>(null); protected readonly falhou = signal(''); protected readonly indo = signal(false);
  protected readonly ver = signal('');
  protected readonly ordem = new Ordem<PrecoUnico>({ nome: (x) => x.nome, valor: (x) => x.divine, exalted: (x) => x.divine, semana: (x) => x.semana, anuncios: (x) => x.anuncios }, 'valor');
  protected readonly grupo = signal('todos'); protected readonly nome = signal('');
  protected readonly grupos = computed(() => {
    const l = this.d()?.itens ?? [], n = new Map<string, number>();
    for (const x of l) n.set(x.grupo, (n.get(x.grupo) ?? 0) + 1);
    return [{ id: 'todos', nome: 'Tudo', n: l.length }, ...GRUPOS.filter(([id]) => n.has(id)).map(([id, nome]) => ({ id, nome, n: n.get(id)! }))];
  });
  protected readonly titulo = computed(() => this.grupos().find((g) => g.id === this.grupo())?.nome ?? '');
  protected readonly faltou = computed(() => (this.d()?.faltam ?? []).map((t) => FALTOU.get(t) ?? t).join(', '));
  /** A busca procura em tudo, seja qual for o grupo aberto. */
  protected readonly vista = computed(() => {
    const l = this.d()?.itens ?? [], q = this.nome(), g = this.grupo();
    return this.ordem.poe(q ? l.filter((x) => x.nome.toLowerCase().includes(q) || x.base.toLowerCase().includes(q)) : g === 'todos' ? l : l.filter((x) => x.grupo === g));
  });
  protected readonly item = computed(() => this.d()?.itens.find((x) => x.id === this.ver()) ?? null);
  /** Os modificadores escolhidos são do único aberto: outro começa sem nenhum. */
  protected readonly quer = linkedSignal((): { m: Mod; min: number | null }[] => { this.ver(); return []; });
  protected readonly busca = linkedSignal(() => { this.ver(); return ''; });
  protected readonly cabem = computed(() => {
    const p = this.busca().toLowerCase().split(/\s+/).filter(Boolean), ja = new Set(this.quer().map((q) => q.m.t));
    return (this.item()?.mods ?? []).filter((m) => !ja.has(m.t) && p.every((s) => m.pt.toLowerCase().includes(s) || m.t.toLowerCase().includes(s)));
  });
  protected readonly alvo = computed(() => { const x = this.item(); return x && { raw: x.id, nome: x.nome, naBuild: false, item: { nomePt: x.nome, basePt: x.base } }; }, { equal: (a, b) => a?.raw === b?.raw });
  private readonly filtro = computed((): FiltroBusca | null => {
    const x = this.item();
    return x && { props: [], linhas: this.quer().map((q) => ({ ids: q.m.ids, min: q.min, max: null })), numeros: [], categoria: null, base: x.base, nome: x.nome, raridade: 'unique', identificado: '', corrupted: '', mirrored: '', sanctified: '', venda: 'securable', moeda: '', desde: '' };
  });
  private readonly link = signal('');
  private vez = 0; private pedida = 0;
  /** O que a lista de anúncios precisa saber da pesquisa, como em Consultar preço. */
  protected readonly pesquisa = {
    link: this.link,
    conferidas: signal<string[]>([]),
    monta: async (): Promise<string> => { const f = this.filtro(); if (!f) return ''; const n = ++this.vez, r = await this.loja.tenta('preco.link', { filtro: f }, 'Montando a busca'); if (!r || n !== this.vez) return ''; this.link.set(r.link); return r.link; },
  };
  constructor() {
    // outra liga, outro preço
    const liga = computed(() => this.loja.aj().liga);
    effect(() => { liga(); untracked(() => void this.traz()); });
    effect((fim) => {
      const f = this.filtro(); this.d()?.liga; const n = ++this.vez, t = setTimeout(() => { if (f) void this.loja.pede('preco.link', { filtro: f }).then((r) => { if (n === this.vez) this.link.set(r.link); }, () => { if (n === this.vez) this.link.set(''); }); }, 200);
      fim(() => clearTimeout(t));
    });
  }
  protected async traz(): Promise<void> {
    const n = ++this.pedida;
    this.d.set(null); this.falhou.set('');
    try { const r = await this.loja.pede('unicos.lista', { novo: false }); if (n === this.pedida) this.d.set(r); } catch (e) { if (n === this.pedida) this.falhou.set((e as Error).message); }
  }
  /** Busca de novo o que está publicado. A lista de antes fica na tela até a nova chegar, e continua se a nova não vier inteira. */
  protected async atualiza(): Promise<void> {
    if (this.indo()) return;
    const antes = this.d();
    if (!antes) return this.traz();
    const n = ++this.pedida;
    this.indo.set(true);
    const r = await this.loja.tenta('unicos.lista', { novo: true });
    this.indo.set(false);
    // trocou de liga no meio: a resposta não é mais desta tela
    if (!r || n !== this.pedida) return;
    if (r.faltam.length > antes.faltam.length) return this.loja.diz('A lista nova não veio inteira, e os preços de antes continuam. Tente de novo daqui a pouco.', 'perda');
    this.d.set(r);
    this.loja.diz(r.quando > antes.quando ? 'Preços atualizados.' : 'Estes já são os preços mais novos.', 'ganho');
  }
  protected abre(g: string, q: HTMLInputElement): void { this.grupo.set(g); this.nome.set(''); q.value = ''; }
  protected escolhe(id: string): void { this.ver.set(this.ver() === id ? '' : id); }
  protected marca(m: Mod): void { this.quer.update((l) => (l.some((q) => q.m === m) ? l.filter((q) => q.m !== m) : [...l, { m, min: null }])); this.busca.set(''); }
  protected minimo(m: Mod, v: string): void { const n = leNumero(v); if (n !== undefined) this.quer.update((l) => l.map((q) => (q.m === m ? { ...q, min: n } : q))); }
}
