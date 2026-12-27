import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import type { FiltroBusca, IdNumero, LinhaBusca, Preco, PropBusca, SimNao } from '../../../../shared/tipos';
import { Loja } from '../core/loja';
import { EscolheMoeda } from '../shared/arte';
import { Icone } from '../shared/icone';

interface Marca { liga: boolean; min: number | null; max: number | null; so: boolean }
type Estado = 'corrupted' | 'mirrored' | 'sanctified' | 'identificado';
type Alvo = 'categoria' | 'base' | 'craft';
const ORIGEM: Record<string, string> = { rune: 'Rune', implicit: 'Implícito', enchant: 'Encantado', fractured: 'Fraturado', desecrated: 'Desecrated', crafted: 'Craftado' };
const folga = (v: number): number => (v < 0 ? v : Math.floor(v * 9) / 10);
/** Número como se escreve aqui: "1.234,5", "1.200" e "12,5". */
const lido = (v: string): number | null | undefined => { if (v.trim() === '') return null; const n = Number(v.includes(',') || /^\s*-?\d{1,3}(\.\d{3})+\s*$/.test(v) ? v.replace(/\./g, '').replace(',', '.') : v); return Number.isFinite(n) ? n : undefined; };

/** Tudo que dá para pedir na busca de um item parecido, já preenchido com o que ele tem. O que vem marcado é decidido em main/src/trade/categorias.ts. */
@Component({
  selector: 'f-filtros', changeDetection: ChangeDetectionStrategy.OnPush, imports: [EscolheMoeda, Icone],
  template: `
    @let it = preco().item!;
    <div class="fila um">
      <div class="grupo cresce" role="radiogroup" aria-label="Procurar por">
        @if (it.rar === 'UNIQUE' && preco().identificado) { <button role="radio" aria-checked="true">{{ it.nomePt }}, {{ it.basePt }}</button> }
        @else {
          @if (it.categoria) { <button role="radio" [attr.aria-checked]="alvo() === 'categoria'" (click)="mira('categoria')">Categoria: {{ preco().classe }}</button> }
          <button role="radio" [attr.aria-checked]="alvo() === 'base'" (click)="mira('base')">Base: {{ it.basePt }}</button>
          @if (preco().baseDeCraft) { <button role="radio" title="Só a base, com o nível do item e o que ela tem de especial" [attr.aria-checked]="alvo() === 'craft'" (click)="mira('craft')">Base para craft</button> }
        }</div>
      <select aria-label="Raridade" [class]="cor()" (change)="raridade.set($any($event.target).value)">@for (r of raridades; track r[0]) { <option [value]="r[0]" [selected]="r[0] === raridade()">{{ r[1] }}</option> }</select>
    </div>
    @if (nums().length) { <div class="fila">
      @for (n of nums(); track n.id) { @let m = mn()[n.i]; <span class="caixa" [class.ligada]="m.liga"><label class="lin"><input type="checkbox" [checked]="m.liga" (change)="mexe(mn, n.i, { liga: !m.liga })">{{ n.pt }}</label><input class="num" type="text" inputmode="numeric" [attr.aria-label]="(n.exato ? '' : 'Mínimo de ') + n.pt" [value]="m.min ?? ''" (input)="numero(mn, n.i, 'min', $any($event.target).value)"></span> }
    </div> }
    @if (tudo()) { <div class="fila">@for (s of estados; track s[0]) { <button class="bt estado" [class.nao]="est()[s[0]] === 'nao'" [class.sim]="est()[s[0]] === 'sim'" title="Clique para trocar entre não, sim e tanto faz" (click)="gira(s[0])">@if (est()[s[0]]) { <f-icone [n]="est()[s[0]] === 'nao' ? 'fecha' : 'certo'" [t]="12" /> }{{ s[1] }}: {{ est()[s[0]] === 'nao' ? 'não' : est()[s[0]] === 'sim' ? 'sim' : 'tanto faz' }}</button> }</div> }
    @if (total()) { <button class="dobra" [attr.aria-expanded]="tudo()" (click)="aberto.set(!tudo())"><f-icone [n]="tudo() ? 'baixo' : 'direita'" [t]="13" /><strong>{{ tudo() ? 'Filtros do item' : ligados() ? 'Filtros escolhidos' : 'Mais filtros' }}</strong><span class="aux num">{{ ligados() }} de {{ total() }} marcados</span></button> }
    @if (tudo() || ligados()) {
      <div class="tabela" role="group" aria-label="Filtros do item">
        <div class="cab aux"><span></span><span></span><span>mín</span><span>máx</span></div>
        @for (l of props(); track l.id; let i = $index) {
          @let m = mp()[i];
          @if (tudo() || m.liga) { <div class="linha" [class.ligada]="m.liga"><input type="checkbox" [id]="'fp' + i" [checked]="m.liga" (change)="mexe(mp, i, { liga: !m.liga })"><label class="txt" [for]="'fp' + i">{{ ingles() ? l.en : l.pt }}</label>
            <input class="num" type="text" inputmode="decimal" [attr.aria-label]="'Mínimo de ' + l.pt" [value]="m.min ?? ''" (input)="numero(mp, i, 'min', $any($event.target).value)"><input class="num" type="text" inputmode="decimal" placeholder="máx" [attr.aria-label]="'Máximo de ' + l.pt" [value]="m.max ?? ''" (input)="numero(mp, i, 'max', $any($event.target).value)"></div> }
        }
        @for (l of preco().linhas; track $index; let i = $index) {
          @let m = ml()[i];
          @if (tudo() || m.liga) { <div class="linha" [class.ligada]="m.liga"><input type="checkbox" [id]="'fl' + i" [checked]="m.liga" (change)="mexe(ml, i, { liga: !m.liga })">
            <div class="txt"><label [for]="'fl' + i">{{ l.pt || l.t }}</label>
              <span class="sob">@if (l.faixa; as f) { <small class="marca" [title]="'Faixa ' + f.tier + ' de ' + f.de">T{{ f.tier }}</small> }@if (l.origem) { <small class="marca" [class]="'o-' + l.origem">{{ origem[l.origem] }}</small> }
                @if (rolou(l); as r) { <span class="rolo" [title]="'Rolou ' + r.v + '% da faixa'"><i [style.width.%]="r.v"></i></span> }
                @if (temTipo(l)) { <span class="tipo"><button [attr.aria-pressed]="m.so" (click)="mexe(ml, i, { so: true })">só este tipo</button><button [attr.aria-pressed]="!m.so" (click)="mexe(ml, i, { so: false })">qualquer</button></span> }</span></div>
            @if (l.valor != null) { <input class="num" type="text" inputmode="decimal" [attr.aria-label]="'Mínimo de ' + (l.pt || l.t)" [value]="m.min ?? ''" (input)="numero(ml, i, 'min', $any($event.target).value)"><input class="num" type="text" inputmode="decimal" placeholder="máx" [attr.aria-label]="'Máximo de ' + (l.pt || l.t)" [value]="m.max ?? ''" (input)="numero(ml, i, 'max', $any($event.target).value)"> }</div> }
        }
      </div>
    }
    <div class="fila entre">
      <div class="grupo" role="radiogroup" aria-label="Folga dos mínimos"><button role="radio" [attr.aria-checked]="!amplo()" (click)="folgaDe(false)">Exata</button><button role="radio" [attr.aria-checked]="amplo()" (click)="folgaDe(true)">Ampla (−10%)</button></div>
      @if (tudo() && (it.arma || it.defesa)) { <label class="lin fraco">Contar com qualidade<input class="num q" type="text" inputmode="numeric" [value]="q()" [disabled]="!!loja.ocupado()" (change)="qualidade($any($event.target))">%</label> }
    </div>
    @if (tudo()) { <div class="tres">
      <f-escolhe-moeda [opcoes]="moedas" [valor]="moeda()" (muda)="moeda.set($event)" />
      <select aria-label="Tipo de venda" (change)="venda.set($any($event.target).value)">@for (x of vendas; track x[0]) { <option [value]="x[0]" [selected]="x[0] === venda()">{{ x[1] }}</option> }</select>
      <select aria-label="Anunciado há quanto tempo" (change)="desde.set($any($event.target).value)">@for (x of datas; track x[0]) { <option [value]="x[0]" [selected]="x[0] === desde()">{{ x[1] }}</option> }</select>
    </div> }
    <div class="fila"><button class="bt prim cresce" [disabled]="!!loja.ocupado()" (click)="pesquisa()"><f-icone n="lupa" [t]="14" />Pesquisar no site</button>@if (loja.aj().mercadoEm === 'janela') { <button class="leve" title="O site do jogo só mostra os anúncios para quem entrou na conta. A senha é digitada no site, e a Forja não a vê." (click)="loja.tenta('mercado.entra', null)">Entrar na conta</button> }<ng-content /></div>`,
  styles: `
    :host { display: grid; gap: 9px; } .um .grupo button { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .entre { justify-content: space-between; }
    .caixa { display: inline-flex; align-items: center; gap: 6px; padding-left: 8px; border: 1px solid var(--linha-2); border-radius: var(--raio); background: var(--campo); color: var(--fraco); font-size: 13px; > input { width: 40px; min-height: 26px; border: 0; background: none; padding: 0 8px 0 0; text-align: right; } &.ligada { color: var(--texto); border-color: var(--ouro); } }
    .estado { font-size: 13px; min-height: 26px; color: var(--fraco); &.nao { color: var(--perda); } &.sim { color: var(--ganho); } }
    .dobra { display: flex; align-items: center; gap: 7px; padding: 5px 0; border: 0; border-top: 1px solid var(--linha); background: none; color: var(--fraco); text-align: left; strong { color: var(--titulo); } .aux { margin-left: auto; } }
    .cab, .linha { display: grid; grid-template-columns: 16px minmax(0, 1fr) 62px 62px; gap: 0 8px; align-items: center; } .cab { text-align: right; }
    .linha { padding: 4px 0; border-top: 1px solid var(--linha); color: var(--texto-2); > input[type='text'] { min-height: 26px; width: 100%; padding: 1px 7px; text-align: right; } &.ligada { color: var(--titulo); > input[type='text'] { border-color: var(--borda-ouro); } } &:not(.ligada) > input[type='text']:not(:focus) { color: var(--fraco); } }
    .txt { min-width: 0; cursor: pointer; label { cursor: pointer; } } .sob { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; small { font-size: 11px; line-height: 16px; padding: 0 5px; } }
    .o-rune { color: var(--runa); } .o-implicit { color: var(--implicito); } .o-enchant { color: var(--encanto); } .o-fractured { color: var(--alerta); } .o-desecrated { color: var(--ganho); } .o-crafted { color: var(--info); }
    .rolo { width: 74px; height: 4px; border-radius: 2px; background: var(--elevado); overflow: hidden; i { display: block; height: 100%; background: var(--ouro); } }
    .tipo { display: inline-flex; gap: 8px; button { border: 0; background: none; padding: 0; font-size: 11.5px; color: var(--apagado); &:hover { color: var(--texto); } &[aria-pressed='true'] { color: var(--ouro-claro); text-decoration: underline; text-underline-offset: 3px; } } }
    .tres { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; select { font-size: 13px; } } .q { width: 44px !important; min-height: 26px; text-align: right; padding: 1px 7px; }`,
})
export class Filtros {
  protected readonly loja = inject(Loja);
  readonly preco = input.required<Preco>();
  protected readonly origem = ORIGEM;
  protected readonly raridades: [FiltroBusca['raridade'], string][] = [['rare', 'Raro'], ['magic', 'Mágico'], ['normal', 'Normal'], ['unique', 'Único'], ['nonunique', 'Menos únicos'], ['any', 'Qualquer raridade']];
  protected readonly estados: [Estado, string][] = [['corrupted', 'Corrompido'], ['mirrored', 'Espelhado'], ['sanctified', 'Santificado'], ['identificado', 'Identificado']];
  protected readonly moedas: [string, string][] = [['', 'Qualquer moeda'], ['exalted', 'Exalted Orb'], ['divine', 'Divine Orb'], ['chaos', 'Chaos Orb'], ['exalted_divine', 'Exalted ou Divine']];
  protected readonly vendas: [FiltroBusca['venda'], string][] = [['securable', 'Compra imediata'], ['available', 'Imediata ou pessoalmente'], ['online', 'Pessoalmente, online'], ['any', 'Todos os anúncios']];
  protected readonly datas: [string, string][] = [['', 'Qualquer data'], ['1hour', 'Última hora'], ['12hours', 'Últimas 12 horas'], ['1day', 'Último dia'], ['3days', 'Últimos 3 dias'], ['1week', 'Última semana'], ['1month', 'Último mês']];
  protected readonly ingles = computed(() => this.loja.aj().itensEm === 'en');
  /** No modo simples só aparece o que já veio marcado; a seta mostra o resto. */
  private readonly aberto = linkedSignal((): boolean | null => { this.loja.simples(); return null; });
  protected readonly tudo = computed(() => this.aberto() ?? !this.loja.simples());
  protected readonly amplo = signal(false);
  protected readonly moeda = signal(''); protected readonly venda = signal<FiltroBusca['venda']>('securable'); protected readonly desde = signal('');
  protected readonly alvo = linkedSignal((): Alvo => (this.preco().porBase || !this.preco().item?.categoria || this.preco().item?.rar === 'NORMAL' ? 'base' : 'categoria'));
  private raroDe(): FiltroBusca['raridade'] { const p = this.preco(); return ({ RARE: 'rare', MAGIC: 'magic', NORMAL: 'normal', UNIQUE: 'unique' } as const)[p.item?.rar ?? ''] ?? 'any'; }
  protected readonly raridade = linkedSignal(() => this.raroDe());
  protected readonly cor = computed(() => ({ rare: 'RARE', magic: 'MAGIC', unique: 'UNIQUE' } as Record<string, string>)[this.raridade()] ?? '');
  protected readonly est = linkedSignal((): Record<Estado, SimNao> => {
    const p = this.preco(), i = p.item, peca = !!i && ['RARE', 'MAGIC', 'NORMAL'].includes(i.rar);
    return { corrupted: i?.corrompido ? 'sim' : peca || i?.rar === 'UNIQUE' ? 'nao' : '', mirrored: p.espelhado ? 'sim' : peca ? 'nao' : '', sanctified: p.santificado ? 'sim' : peca ? 'nao' : '', identificado: p.identificado ? '' : 'nao' };
  });
  protected readonly props = linkedSignal((): PropBusca[] => this.preco().props);
  protected readonly q = linkedSignal(() => this.preco().item?.q ?? 0);
  protected readonly mn = linkedSignal((): Marca[] => this.preco().numeros.map((x) => ({ liga: x.marca, min: x.valor, max: null, so: false })));
  protected readonly mp = linkedSignal((): Marca[] => this.preco().props.map((x) => ({ liga: x.marca, min: this.piso(x.valor), max: null, so: false })));
  protected readonly ml = linkedSignal((): Marca[] => this.preco().linhas.map((x) => this.marcaDe(x)));
  /** No atributo invertido ("30% reduced"), o melhor é o menor: o valor do item vai no máximo. */
  private marcaDe(x: LinhaBusca): Marca { const v = this.piso(x.valor); return { liga: x.marca, min: x.inverte ? null : v, max: x.inverte ? v : null, so: false }; }
  protected readonly nums = computed(() => this.preco().numeros.map((n, i) => ({ ...n, i })).filter((n) => this.tudo() || this.mn()[n.i].liga));
  protected readonly total = computed(() => this.props().length + this.preco().linhas.length);
  protected readonly ligados = computed(() => [...this.mp(), ...this.ml()].filter((m) => m.liga).length);
  /** Procurar a base para craft larga os atributos comuns, que vão ser trocados, e guarda o que não sai: nível, fratura, qualidade e sockets acima do normal. */
  protected mira(a: Alvo): void {
    const p = this.preco(), craft = a === 'craft';
    this.alvo.set(a);
    this.mp.update((m) => m.map((x, i) => ({ ...x, liga: !craft && p.props[i].marca })));
    this.ml.update((m) => m.map((x, i) => ({ ...x, liga: craft ? p.linhas[i].origem === 'fractured' : p.linhas[i].marca })));
    this.mn.update((m) => m.map((x, i) => ({ ...x, liga: p.numeros[i].marca || (craft && p.numeros[i].id === 'ilvl') })));
    this.raridade.set(craft ? 'nonunique' : this.raroDe());
  }
  private piso(v: number | null): number | null { return v == null ? null : this.amploAgora ? folga(v) : v; }
  private amploAgora = false;
  protected folgaDe(sim: boolean): void {
    this.amploAgora = sim; this.amplo.set(sim);
    this.mp.update((m) => m.map((x, i) => ({ ...x, min: this.piso(this.props()[i].valor) }))); this.ml.update((m) => m.map((x, i) => { const n = this.marcaDe(this.preco().linhas[i]); return { ...x, min: n.min, max: n.max }; }));
  }
  protected mexe(s: { update: (f: (m: Marca[]) => Marca[]) => void }, i: number, a: Partial<Marca>): void { s.update((m) => m.map((x, k) => (k === i ? { ...x, ...a } : x))); }
  /** Mexer no número já marca a linha. */
  protected numero(s: { update: (f: (m: Marca[]) => Marca[]) => void }, i: number, k: 'min' | 'max', v: string): void { const n = lido(v); if (n !== undefined) this.mexe(s, i, { [k]: n, liga: true }); }
  protected gira(k: Estado): void { this.est.update((e) => ({ ...e, [k]: ({ nao: 'sim', sim: '', '': 'nao' } as const)[e[k]] })); }
  protected temTipo(l: LinhaBusca): boolean { return l.ids.length > 1 && ['crafted', 'desecrated', 'fractured'].includes(l.origem); }
  /** Quanto da faixa o atributo rolou, em %. */
  protected rolou(l: LinhaBusca): { v: number } | null {
    const v = (l.t.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number), r = l.faixa?.r ?? l.varia;
    if (!r?.length) return null;
    const p = r.flatMap(([a, b], i) => (v[i] == null || a == null || b == null || a === b ? [] : [(v[i] - a) / (b - a)]));
    return p.length ? { v: Math.round(Math.min(1, Math.max(0, p.reduce((a, b) => a + b, 0) / p.length)) * 100) } : null;
  }
  /** O Path of Building refaz os números da peça com a qualidade pedida. */
  protected async qualidade(c: HTMLInputElement): Promise<void> {
    const n = Math.round(lido(c.value) ?? NaN), raw = this.preco().raw;
    if (!(n >= 0 && n <= 100)) { c.value = String(this.q()); return; }
    const novo = /^Quality: .*$/m.test(raw) ? raw.replace(/^Quality: .*$/m, `Quality: ${n}`) : raw.replace(/^(Item Level: .*|Implicits: .*)$/m, `Quality: ${n}\n$1`);
    const r = await this.loja.tenta('preco.consulta', { texto: novo }, 'Refazendo os números');
    if (!r || this.preco().raw !== raw) { c.value = String(this.q()); return; }
    this.q.set(n);
    const nova = new Map(r.props.map((x) => [x.id, x.valor]));
    this.props.update((l) => l.map((x) => ({ ...x, valor: nova.get(x.id) ?? x.valor })));
    this.mp.update((m) => m.map((x, i) => ({ ...x, min: this.piso(this.props()[i].valor) })));
  }
  protected async pesquisa(): Promise<void> {
    const p = this.preco(), it = p.item!, unico = it.rar === 'UNIQUE' && p.identificado, base = unico || this.alvo() !== 'categoria';
    const filtro: FiltroBusca = {
      props: this.props().map((x, i) => ({ id: x.id, min: this.mp()[i].min, max: this.mp()[i].max })).filter((_, i) => this.mp()[i].liga),
      linhas: p.linhas.map((x, i) => { const m = this.ml()[i]; return { ids: m.so ? x.ids.slice(0, 1) : x.ids, min: m.min, max: m.max }; }).filter((_, i) => this.ml()[i].liga),
      numeros: p.numeros.map((x, i): { id: IdNumero; min: number | null; max: number | null } => ({ id: x.id, min: this.mn()[i].min, max: x.exato ? this.mn()[i].min : null })).filter((_, i) => this.mn()[i].liga),
      categoria: it.categoria, base: base ? it.base : '', nome: unico ? it.nome : '', raridade: this.raridade(), ...this.est(), venda: this.venda(), moeda: this.moeda(), desde: this.desde(),
    };
    const r = await this.loja.tenta('preco.link', { filtro }, 'Montando a busca');
    if (!r) return;
    this.loja.copiados.set(null);
    await this.loja.tenta('mercado.abre', { url: r.link, para: 'preco' });
  }
}
