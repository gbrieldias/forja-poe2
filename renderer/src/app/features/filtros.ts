import { escreveNumero, leNumero } from '../../../../shared/texto';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import { comFolga } from '../../../../shared/anuncios';
import type { FiltroBusca, IdNumero, LinhaBusca, Preco, PropBusca, SimNao } from '../../../../shared/tipos';
import { Loja } from '../core/loja';
import { EscolheMoeda } from '../shared/arte';
import { Icone } from '../shared/icone';

/** `tmin` e `tmax`: o texto como a pessoa digitou */
interface Marca { liga: boolean; min: number | null; max: number | null; so: boolean; tmin?: string; tmax?: string }
type Estado = 'corrupted' | 'mirrored' | 'sanctified' | 'identificado';
type Alvo = 'categoria' | 'base' | 'craft';
const ORIGEM: Record<string, string> = { rune: 'Rune', implicit: 'Implícito', enchant: 'Encantado', fractured: 'Fraturado', desecrated: 'Desecrated', crafted: 'Craftado' };
const FOLGAS = [0, 5, 10, 15, 20];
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
      @for (n of nums(); track n.id) { @let m = mn()[n.i]; <span class="caixa" [class.ligada]="m.liga"><label class="lin"><input type="checkbox" [checked]="m.liga" (change)="mexe(mn, n.i, { liga: !m.liga })">{{ n.pt }}</label><input class="num" type="text" inputmode="numeric" [attr.aria-label]="(n.exato ? '' : 'Mínimo de ') + n.pt" [value]="escrito(m.min, m.tmin)" (input)="numero(mn, n.i, 'min', $any($event.target).value)"></span> }
    </div> }
    @if (tudo()) { <div class="fila">@for (s of estados; track s[0]) { <button class="bt estado" [class.nao]="est()[s[0]] === 'nao'" [class.sim]="est()[s[0]] === 'sim'" title="Clique para trocar entre não, sim e tanto faz" (click)="gira(s[0])">@if (est()[s[0]]) { <f-icone [n]="est()[s[0]] === 'nao' ? 'fecha' : 'certo'" [t]="12" /> }{{ s[1] }}: {{ est()[s[0]] === 'nao' ? 'não' : est()[s[0]] === 'sim' ? 'sim' : 'tanto faz' }}</button> }</div> }
    @if (total()) { <button class="dobra" [attr.aria-expanded]="tudo()" (click)="aberto.set(!tudo())"><f-icone [n]="tudo() ? 'baixo' : 'direita'" [t]="13" /><strong>{{ tudo() ? 'Filtros do item' : ligados() ? 'Filtros escolhidos' : 'Mais filtros' }}</strong><span class="aux num">{{ ligados() }} de {{ total() }} filtros</span></button> }
    @if (tudo() || ligados()) {
      <div class="tabela" role="group" aria-label="Filtros do item">
        <div class="cab aux"><span></span><span></span><span>mín</span><span>máx</span></div>
        @for (l of props(); track l.id; let i = $index) {
          @let m = mp()[i];
          @if (tudo() || m.liga) { <div class="linha" [class.ligada]="m.liga"><input type="checkbox" [id]="'fp' + i" [checked]="m.liga" (change)="mexe(mp, i, { liga: !m.liga })"><label class="txt" [for]="'fp' + i">{{ ingles() ? l.en : l.pt }}@if (l.id.startsWith('pseudo_')) { <small class="marca pseudo" title="O site soma todas as linhas deste tipo. As que entram na soma aparecem como já somada.">Pseudo</small> }</label>
            <input class="num" type="text" inputmode="decimal" [attr.aria-label]="'Mínimo de ' + l.pt" [value]="escrito(m.min, m.tmin)" (input)="numero(mp, i, 'min', $any($event.target).value)"><input class="num" type="text" inputmode="decimal" placeholder="máx" [attr.aria-label]="'Máximo de ' + l.pt" [value]="escrito(m.max, m.tmax)" (input)="numero(mp, i, 'max', $any($event.target).value)"></div> }
        }
        @for (l of preco().linhas; track $index; let i = $index) {
          @let m = ml()[i];
          @if (m.liga || (tudo() && (!l.somada || ocultos()))) { <div class="linha" [class.ligada]="m.liga"><input type="checkbox" [id]="'fl' + i" [checked]="m.liga" (change)="mexe(ml, i, { liga: !m.liga })">
            <div class="txt"><label [for]="'fl' + i">{{ l.pt || l.t }}</label>
              <span class="sob">@if (l.faixa; as f) { <small class="marca" [title]="'Faixa ' + f.tier + ' de ' + f.de">T{{ f.tier }}</small> }@if (l.origem) { <small class="marca" [class]="'o-' + l.origem">{{ origem[l.origem] }}</small> }
                @if (l.somada) { <small class="marca" [title]="'Já está somada em ' + l.somada">já somada</small> }@if (rolou(l); as r) { <span class="rolo" [title]="'Rolou ' + r.v + '% da faixa'"><i [style.width.%]="r.v"></i></span> }
                @if (temTipo(l)) { <span class="tipo"><button [attr.aria-pressed]="m.so" (click)="mexe(ml, i, { so: true })">só este tipo</button><button [attr.aria-pressed]="!m.so" (click)="mexe(ml, i, { so: false })">qualquer</button></span> }</span></div>
            @if (l.valor != null) { <input class="num" type="text" inputmode="decimal" [attr.aria-label]="'Mínimo de ' + (l.pt || l.t)" [value]="escrito(m.min, m.tmin)" (input)="numero(ml, i, 'min', $any($event.target).value)"><input class="num" type="text" inputmode="decimal" placeholder="máx" [attr.aria-label]="'Máximo de ' + (l.pt || l.t)" [value]="escrito(m.max, m.tmax)" (input)="numero(ml, i, 'max', $any($event.target).value)"> }</div> }
        }
        @if (tudo()) { @for (t of preco().semFiltro; track t; let i = $index) { <div class="linha sem" [class.ligada]="conferidas().includes(t)"><input type="checkbox" [id]="'fs' + i" [checked]="conferidas().includes(t)" (change)="confere(t)"><label class="txt" [for]="'fs' + i">{{ t }} <small class="marca" title="O site não tem um filtro para esta linha. Marcada, a Forja mostra só os anúncios trazidos que têm esta linha, com valor igual ou maior.">conferida na lista</small></label></div> } }
      </div>
    }
    @if (tudo()) { <div class="fila pe">
      @if (escondidas(); as n) { <button class="leve" [attr.aria-expanded]="ocultos()" title="Linhas que já entram num total de cima" (click)="ocultos.set(!ocultos())">{{ ocultos() ? 'Esconder os somados' : 'Ocultos (' + n + ')' }}</button> }
      <span class="cresce"></span><button class="leve" [disabled]="!ligados()" (click)="limpa()">Limpar filtros</button><button class="leve" title="Volta ao que a Forja marcou para este item" (click)="restaura()">Restaurar</button></div> }
    <div class="fila entre">
      <div class="fila folga"><div class="grupo" role="radiogroup" aria-label="Quanto aceitar abaixo do item">@for (f of folgas; track f) { <button role="radio" [attr.aria-checked]="folga() === f" [title]="f ? 'Aceita itens até ' + f + '% piores que o seu' : 'Do valor do seu item para cima'" (click)="folgaDe(f)">{{ f ? '−' + f + '%' : 'Exata' }}</button> }</div>
        @if (tudo()) { <label class="lin fraco">Outra<input class="num q" type="text" inputmode="decimal" aria-label="Outra folga, em %" [value]="folgas.includes(folga()) ? '' : escrito(folga())" (change)="folgaLivre($any($event.target))">%</label> }</div>
      @if (tudo() && (it.arma || it.defesa)) { <label class="lin fraco">Contar com qualidade<input class="num q" type="text" inputmode="numeric" [value]="q()" [disabled]="!!loja.ocupado()" (change)="qualidade($any($event.target))">%</label> }
    </div>
    @if (tudo()) { <div class="tres" role="group" aria-label="O que pedir ao site"><span class="aux">Pedir ao site só anúncios de</span>
      <f-escolhe-moeda [opcoes]="moedas" [valor]="moeda()" (muda)="moeda.set($event)" />
      <select aria-label="Tipo de venda" (change)="venda.set($any($event.target).value)">@for (x of vendas; track x[0]) { <option [value]="x[0]" [selected]="x[0] === venda()">{{ x[1] }}</option> }</select>
      <select aria-label="Anunciado há quanto tempo" (change)="desde.set($any($event.target).value)">@for (x of datas; track x[0]) { <option [value]="x[0]" [selected]="x[0] === desde()">{{ x[1] }}</option> }</select>
    </div> }`,
  styles: `
    :host { display: grid; gap: 9px; } .um .grupo button { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .entre { justify-content: space-between; }
    .caixa { display: inline-flex; align-items: center; gap: 6px; padding-left: 8px; border: 1px solid var(--linha-2); border-radius: var(--raio); background: var(--campo); color: var(--fraco); font-size: 13px; > input { width: 40px; min-height: 26px; border: 0; background: none; padding: 0 8px 0 0; text-align: right; } &.ligada { color: var(--texto); border-color: var(--ouro); } }
    .estado { font-size: 13px; min-height: 26px; color: var(--fraco); &.nao { color: var(--perda); } &.sim { color: var(--ganho); } }
    .dobra { display: flex; align-items: center; gap: 7px; padding: 5px 0; border: 0; border-top: 1px solid var(--linha); background: none; color: var(--fraco); text-align: left; strong { color: var(--titulo); } .aux { margin-left: auto; } }
    .cab, .linha { display: grid; grid-template-columns: 16px minmax(0, 1fr) 62px 62px; gap: 0 8px; align-items: center; } .cab { text-align: right; }
    .linha { padding: 4px 0; border-top: 1px solid var(--linha); color: var(--texto-2); > input[type='text'] { min-height: 26px; width: 100%; padding: 1px 7px; text-align: right; } &.ligada { color: var(--titulo); > input[type='text'] { border-color: var(--borda-ouro); } } &:not(.ligada) > input[type='text']:not(:focus) { color: var(--fraco); } }
    .sem > .txt { grid-column: 2 / -1; }
    .txt { min-width: 0; cursor: pointer; label { cursor: pointer; } } .sob { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; small { font-size: 11px; line-height: 16px; padding: 0 5px; } }
    .o-rune { color: var(--runa); } .o-implicit { color: var(--implicito); } .o-enchant { color: var(--encanto); } .o-fractured { color: var(--alerta); } .o-desecrated { color: var(--ganho); } .o-crafted { color: var(--info); }
    .rolo { width: 74px; height: 4px; border-radius: 2px; background: var(--elevado); overflow: hidden; i { display: block; height: 100%; background: var(--ouro); } }
    .tipo { display: inline-flex; gap: 8px; button { border: 0; background: none; padding: 0; font-size: 11.5px; color: var(--apagado); &:hover { color: var(--texto); } &[aria-pressed='true'] { color: var(--ouro-claro); text-decoration: underline; text-underline-offset: 3px; } } }
    .pseudo { margin-left: 7px; font-size: 11px; line-height: 16px; padding: 0 5px; color: var(--ouro-claro); } .pe { gap: 2px; .leve { font-size: 13px; padding: 2px 6px; } } .folga { gap: 6px; .grupo button { padding: 1px 8px; font-size: 13px; } .lin { font-size: 13px; } }
    .tres { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px 6px; > .aux { grid-column: 1 / -1; } select { font-size: 13px; } } .q { width: 44px !important; min-height: 26px; text-align: right; padding: 1px 7px; }`,
})
export class Filtros {
  protected readonly loja = inject(Loja);
  protected readonly escrito = escreveNumero;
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
  protected readonly folgas = FOLGAS;
  protected readonly ocultos = signal(true);
  protected readonly escondidas = computed(() => this.preco().linhas.filter((l, i) => l.somada && !this.ml()[i].liga).length);
  /** a pesquisa que os filtros de agora fazem */
  readonly link = signal('');
  private vez = 0;
  constructor() {
    effect((fim) => { const f = this.filtro(); this.loja.e().mercado?.liga; const n = ++this.vez, t = setTimeout(() => { if (f) void this.loja.pede('preco.link', { filtro: f }).then((r) => { if (n === this.vez) this.link.set(r.link); }, () => { if (n === this.vez) this.link.set(''); }); }, 200); fim(() => clearTimeout(t)); });
  }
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
  protected readonly mp = linkedSignal((): Marca[] => this.preco().props.map((x) => ({ liga: x.marca, min: this.pisoProp(x.valor, untracked(this.folga)), max: null, so: false })));
  protected readonly ml = linkedSignal((): Marca[] => this.preco().linhas.map((x) => this.marcaDe(x, untracked(this.folga))));
  /** No atributo invertido ("30% reduced"), o melhor é o menor: o valor do item vai no máximo. */
  private marcaDe(x: LinhaBusca, n: number): Marca { const v = x.valor == null ? null : comFolga(x.valor, n, { teto: x.inverte, inteiro: true }); return { liga: x.marca, min: x.inverte ? null : v, max: x.inverte ? v : null, so: false }; }
  private pisoProp(v: number, n: number): number { return comFolga(v, n); }
  protected readonly nums = computed(() => this.preco().numeros.map((n, i) => ({ ...n, i })).filter((n) => this.tudo() || this.mn()[n.i].liga));
  /** Linhas que o site não sabe procurar: marcadas, escolhem entre os anúncios que vieram. Não mudam a pesquisa. */
  readonly conferidas = linkedSignal((): string[] => { this.preco(); return []; });
  protected confere(t: string): void { this.conferidas.update((l) => (l.includes(t) ? l.filter((x) => x !== t) : [...l, t])); }
  protected readonly total = computed(() => this.props().length + this.preco().linhas.length + this.preco().semFiltro.length);
  protected readonly ligados = computed(() => [...this.mp(), ...this.ml()].filter((m) => m.liga).length + this.conferidas().length);
  /** Procurar a base para craft larga os atributos comuns, que vão ser trocados, e guarda o que não sai: nível, fratura, qualidade e sockets acima do normal. */
  protected mira(a: Alvo): void {
    const p = this.preco(), craft = a === 'craft';
    this.alvo.set(a);
    this.mp.update((m) => m.map((x, i) => ({ ...x, liga: !craft && p.props[i].marca })));
    this.ml.update((m) => m.map((x, i) => ({ ...x, liga: craft ? p.linhas[i].origem === 'fractured' : p.linhas[i].marca })));
    this.mn.update((m) => m.map((x, i) => ({ ...x, liga: p.numeros[i].marca || (craft && p.numeros[i].id === 'ilvl') })));
    this.raridade.set(craft ? 'nonunique' : this.raroDe());
  }
  /** Lembrada de uma vez para a outra. Lida sem depender dela: mudar a folga não pode apagar o que a pessoa digitou em outras linhas. */
  protected readonly folga = signal(this.loja.aj().folga);
  protected folgaDe(n: number): void {
    this.folga.set(n); void this.loja.tenta('ajustes.muda', { folga: n });
    this.mp.update((m) => m.map((x, i) => ({ ...x, min: this.pisoProp(this.props()[i].valor, n) }))); this.ml.update((m) => m.map((x, i) => { const y = this.marcaDe(this.preco().linhas[i], n); return { ...x, min: y.min, max: y.max }; }));
  }
  protected folgaLivre(c: HTMLInputElement): void { const n = leNumero(c.value); if (n != null && n >= 0 && n <= 90) this.folgaDe(n); else c.value = FOLGAS.includes(this.folga()) ? '' : String(this.folga()); }
  protected limpa(): void { this.conferidas.set([]); for (const s of [this.mp, this.ml]) s.update((m) => m.map((x) => ({ ...x, liga: false }))); }
  protected restaura(): void { this.conferidas.set([]); this.mira(this.alvo()); const n = this.folga(); this.mp.update((m) => m.map((x, i) => ({ ...x, min: this.pisoProp(this.props()[i].valor, n), max: null }))); this.ml.update((m) => m.map((x, i) => ({ ...this.marcaDe(this.preco().linhas[i], n), liga: x.liga }))); }
  protected mexe(s: { update: (f: (m: Marca[]) => Marca[]) => void }, i: number, a: Partial<Marca>): void { s.update((m) => m.map((x, k) => (k === i ? { ...x, ...a } : x))); }
  /** Mexer no número já marca a linha. */
  protected numero(s: { update: (f: (m: Marca[]) => Marca[]) => void }, i: number, k: 'min' | 'max', v: string): void { const n = leNumero(v); if (n !== undefined) this.mexe(s, i, { [k]: n, ['t' + k]: v, liga: true }); }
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
    const n = Math.round(leNumero(c.value) ?? NaN), raw = this.preco().raw;
    if (!(n >= 0 && n <= 100)) { c.value = String(this.q()); return; }
    const novo = /^Quality: .*$/m.test(raw) ? raw.replace(/^Quality: .*$/m, `Quality: ${n}`) : raw.replace(/^(Item Level: .*|Implicits: .*)$/m, `Quality: ${n}\n$1`);
    const r = await this.loja.tenta('preco.consulta', { texto: novo }, 'Refazendo os números');
    if (!r || this.preco().raw !== raw) { c.value = String(this.q()); return; }
    this.q.set(n);
    const nova = new Map(r.props.map((x) => [x.id, x.valor]));
    this.props.update((l) => l.map((x) => ({ ...x, valor: nova.get(x.id) ?? x.valor })));
    this.mp.update((m) => m.map((x, i) => ({ ...x, min: this.pisoProp(this.props()[i].valor, this.folga()) })));
  }
  private readonly filtro = computed((): FiltroBusca | null => {
    const p = this.preco(), it = p.item;
    if (!it) return null;
    const unico = it.rar === 'UNIQUE' && p.identificado, base = unico || this.alvo() !== 'categoria';
    return {
      props: this.props().map((x, i) => ({ id: x.id, min: this.mp()[i].min, max: this.mp()[i].max })).filter((_, i) => this.mp()[i].liga),
      linhas: p.linhas.map((x, i) => { const m = this.ml()[i]; return { ids: m.so ? x.ids.slice(0, 1) : x.ids, min: m.min, max: m.max }; }).filter((_, i) => this.ml()[i].liga),
      numeros: p.numeros.map((x, i): { id: IdNumero; min: number | null; max: number | null } => ({ id: x.id, min: this.mn()[i].min, max: x.exato ? this.mn()[i].min : null })).filter((_, i) => this.mn()[i].liga),
      categoria: it.categoria, base: base ? it.base : '', nome: unico ? it.nome : '', raridade: this.raridade(), ...this.est(), venda: this.venda(), moeda: this.moeda(), desde: this.desde(),
    };
  });
  /** A pesquisa dos filtros de agora, sem esperar o intervalo de quem está digitando. */
  async monta(): Promise<string> { const f = this.filtro(); if (!f) return ''; this.vez++; const r = await this.loja.tenta('preco.link', { filtro: f }, 'Montando a busca'); if (r) this.link.set(r.link); return r ? r.link : ''; }
}
