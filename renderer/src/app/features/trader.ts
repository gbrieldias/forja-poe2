// A janela Mercado: o "Trade for these items" do Path of Building. É o modo padrão de Melhorar equipamento.
import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked, type OnDestroy } from '@angular/core';
import { derruba, dizSomas, lugarTrader, metricaPt, ORDENS, passaAFaltar, VENDAS, type AchadoTrader, type LinhaTrader, type OrdemTrader, type PesoTrader, type ResultadoTrader, type ValoresTrader } from '../../../../shared/trader';
import type { Peca } from '../../../../shared/tipos';
import { RESISTENCIAS } from '../../../../shared/veredito';
import { entre, num, pct, tom } from '../core/formato';
import { Loja } from '../core/loja';
import { LojaTrader } from '../core/trader';
import { Arte } from '../shared/arte';
import { Barra } from '../shared/barra';
import { Preco } from '../shared/cotacao';
import { Icone } from '../shared/icone';
import { Item } from '../shared/pecas';
import { Resist } from './resist';
import { resist } from './resumo';
import { TraderOpcoes, TraderPesos } from './trader-janelas';

/** Avisa de toda queda que deixa a resistência abaixo de 75%, mesmo a que a pessoa não marcou. */
const TODAS = { fire: 75, cold: 75, lightning: 75, chaos: 75 };
@Component({
  selector: 'f-trader', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, Barra, Icone, Item, Preco, Resist, TraderOpcoes, TraderPesos],
  template: `
    @if (t.erro()) { <section class="quadro vazio"><header><h2>O Upgrader não abriu</h2></header><p>{{ t.erro() }}</p><button class="bt" (click)="t.abre()">Tentar de novo</button></section> }
    @else if (t.estado(); as e) {
      <section class="quadro barra-t">
        <div class="campo pesos"><span class="aux" title="O que conta mais na hora de comparar duas peças">O que você quer melhorar</span><button class="bt" [disabled]="ocupado()" (click)="pesos.set(true)"><span class="corta">{{ resumoPesos() }}</span><f-icone n="lapis" [t]="13" /></button></div>
        <p class="aux conta" >@if (usaDps()) { DPS total de {{ e.habilidade || 'nenhuma habilidade' }} }</p>
        <div class="trava"><label class="lin"><input type="checkbox" [disabled]="ocupado()" [checked]="e.resist" (change)="t.ajusta({ resist: $any($event.target).checked })">Não diminuir as resistências</label>@if (e.resist) { <f-resist titulo="abaixo de" [preso]="ocupado()" /> }</div>
        <details class="resto"><summary>Mais opções<span class="aux">{{ vendas[e.venda - 1] }}, {{ e.paginas * 10 }} anúncios por busca, liga {{ e.liga }}</span></summary><div class="fila">
          <label class="campo"><span class="aux">Tipo de venda</span><select [disabled]="ocupado()" (change)="t.ajusta({ venda: +$any($event.target).value })">@for (x of vendas; track x) { <option [value]="$index + 1" [selected]="$index + 1 === e.venda">{{ x }}</option> }</select></label>
          <label class="campo" title="Cada página do site traz 10 anúncios"><span class="aux">Páginas por busca</span><input type="number" min="1" max="10" step="1" [disabled]="ocupado()" [value]="e.paginas" (change)="t.ajusta({ paginas: entre($any($event.target).value, 1, 10, 2) })"></label></div></details>
      </section>
      @if (t.buscando() != null) { <section class="quadro anda"><f-barra [ativo]="true" [texto]="t.marco()?.texto ?? 'Preparando a pesquisa.'" [de]="t.marco()?.de ?? 0" [ate]="t.marco()?.ate ?? .05" [chave]="t.vezes() + ''" /><button class="bt" (click)="t.para()">Cancelar</button></section> }
      <div class="duas" [class.tem]="!!atual()">
        <section class="quadro espacos-t"><header><h2>Equipamento</h2>@if (t.abrindo()) { <span class="aux" role="status">Atualizando</span> }</header>
          <ul>@for (l of e.linhas; track l.linha) { @let r = de(l.linha); @if (l.unico && !e.linhas[$index - 1]?.unico) { <li class="sep aux">Únicos de efeito variável</li> }<li [class.vista]="r && t.vista() === l.linha" [class.foco]="slot() === l.slot && !l.unico">
            <button class="peca" [disabled]="!r" [attr.aria-pressed]="!!r && t.vista() === l.linha" [title]="r ? 'Ver os resultados' : ''" (click)="t.vista.set(l.linha)"><f-arte class="caixinha" [peca]="l.peca ?? (l.unico ? { nome: l.nome, rar: 'UNIQUE' } : null)" [t]="36" /><span class="quem"><small>{{ l.unico ? 'Único' : lugar(l) }}</small><b class="corta" [class]="l.peca?.rar ?? (l.unico ? 'UNIQUE' : 'vago')">{{ l.unico ? l.nome : l.peca ? (l.peca.nomePt || l.peca.nome) : 'Vazio' }}</b></span>
              @if (r) { <span class="achou num" [class]="tom(melhor(r))">{{ melhor(r) != null ? pct(melhor(r)) : 'nada' }}</span> }</button>
            <button class="leve" [disabled]="!l.serve || ocupado()" [title]="l.serve ? '' : 'Não há pesquisa para este espaço'" [attr.aria-label]="'Buscar melhor para ' + lugar(l)" (click)="opcoes.set(l)"><f-icone n="lupa" [t]="14" />Buscar melhor</button></li> }</ul></section>
        <section class="quadro achados">
          @if (atual(); as r) { @let l = linha(r.linha);
            <header><h2>Resultados: {{ l ? lugar(l) : '' }}</h2><label class="ordem"><span class="aux">Ordenar por</span><select [disabled]="ocupado()" (change)="t.ajusta({ ordem: $any($event.target).value })">@for (o of ordens; track o[0]) { <option [value]="o[0]" [selected]="o[0] === e.ordem" [disabled]="!r.ordem[o[0]]">{{ o[1] }}</option> }</select></label></header>
            <p class="aux num">{{ contagem(r) }}</p>
            @if (r.velho) { <p class="faixa">A build ou os pesos mudaram depois desta busca. Busque de novo.</p> }
            @if (r.travaVelha && !r.velho) { <p class="faixa">A proteção das resistências mudou depois desta busca. Busque de novo para o site seguir a escolha atual.</p> }
            @if (r.semOrdem) { <p class="faixa">O site não entregou a lista da maior pontuação para a menor. Pode haver itens melhores fora daqui.</p> }
            @if (r.ajuste) { <div class="faixa"><span>{{ r.ajuste === 'poucos' ? 'Vieram poucos itens com essa pontuação mínima.' : 'Vieram itens demais para ver só os melhores.' }}</span><button class="bt" [disabled]="ocupado()" (click)="t.refina(r.linha)">{{ r.ajuste === 'poucos' ? 'Baixar o mínimo e buscar' : 'Subir o mínimo e buscar' }}</button></div> }
            @if (lista(r).length) { <table><thead><tr><th></th><th>Item</th><th class="n" title="A mudança de cada atributo, na proporção dos pesos">Ganho</th><th class="n">Preço</th><th></th></tr></thead><tbody>
              @for (x of lista(r); track x.id; let i = $index) { @let aberto = aberta() === x.id;
                <tr [class.aberta]="aberto"><td class="n fraco num">{{ i + 1 }}</td><td><button class="nome" [attr.aria-expanded]="aberto" (click)="abre(r, x)"><f-arte class="caixinha" [peca]="x" [t]="36" /><span class="quem"><b [class]="x.rar">{{ x.nomePt || x.nome }}</b><small>{{ x.basePt || x.base }}</small>@if (avisos(r, x); as a) { <small class="alerta">{{ a }}</small> }</span></button></td>
                  <td class="n num" [class]="tom(x.pct)"><b>{{ pct(x.pct) }}</b></td><td class="n"><f-preco [p]="x.preco" /></td><td class="n"><button class="leve" title="Abre o mercado só com esta peça" (click)="noSite(x)"><f-icone n="abre" [t]="14" />Ver no mercado</button></td></tr>
                @if (aberto) { <tr class="det"><td></td><td colspan="4"><div class="dentro">
                  <table class="num"><thead><tr><th>Atributo</th><th class="n">Mudança</th><th class="n">Peso</th></tr></thead><tbody>@for (d of x.detalhes; track d.stat) { <tr><td>{{ metricaPt(d.stat, d.label) }}</td><td class="n" [class]="tom(d.pct)">{{ pct(d.pct) }}</td><td class="n">{{ num(d.peso, 2) }}</td></tr> }</tbody></table>
                  <table class="num"><thead><tr><th>Resistência</th><th class="n">Hoje</th><th class="n">Com este item</th></tr></thead><tbody>@for (z of resists(r, x); track z.nome) { <tr><td>{{ z.nome }}</td><td class="n">{{ z.de }}</td><td class="n" [class]="z.tom">{{ z.para }}</td></tr> }</tbody></table>
                  @if (peca(); as p) { <f-item [peca]="p" [semNome]="true" /> }
                  <div class="fila"><button class="bt prim" title="Abre o mercado só com esta peça, para você comprar" [disabled]="!!loja.ocupado()" (click)="noSite(x)"><f-icone n="abre" [t]="14" />Ver no mercado</button><button class="bt" [disabled]="!!loja.ocupado()" (click)="copia(x)"><f-icone n="copia" [t]="14" />Copiar item</button></div></div></td></tr> } }</tbody></table>
            } @else { <p class="fraco">{{ r.itens.length ? 'Todos os itens lidos derrubam uma resistência abaixo do mínimo. Clique em "Trazer mais" ou mude o mínimo.' : r.total === 0 && r.somas.length ? 'Nenhum anúncio mantém as resistências com estas opções. Aumente o preço máximo ou diminua o mínimo de resistência.' : r.total === 0 ? 'Nenhum anúncio com estas opções. Aumente o preço máximo ou tire um modificador obrigatório.' : 'Ainda não há anúncios lidos desta pesquisa.' }}</p> }
            <div class="fila pe">@if (r.lidos) { <button class="bt" [disabled]="ocupado()" (click)="t.mais(r.linha)"><f-icone n="mais" [t]="14" />Trazer mais</button> }<button class="bt" [disabled]="ocupado()" (click)="site(r)"><f-icone n="abre" [t]="14" />Abrir pesquisa no site</button>@if (!direto()) { <button class="bt" [disabled]="ocupado()" title="Copie a lista no site com Ctrl+A e Ctrl+C" (click)="t.cola(r.linha)">Usar anúncios copiados</button> }<button class="leve" [disabled]="ocupado()" (click)="t.tira(r.linha)">Limpar</button></div>
          } @else { <div class="nada"><h2>Nenhuma busca feita</h2><p class="fraco">Clique em "Buscar melhor" ao lado de um equipamento.</p></div> }
        </section></div>
      @if (opcoes(); as l) { @if (!pesos()) { <f-trader-opcoes [linha]="l" [tinha]="rascunho() ?? e.valores[l.linha] ?? {}" [pesos]="e.pesos" (fecha)="fechaOpcoes()" (abrePesos)="rascunho.set($event); pesos.set(true)" (pesquisa)="pesquisa(l, $event)" /> } }
      @if (pesos()) { <f-trader-pesos [metricas]="e.metricas" [tinha]="e.pesos" (fecha)="pesos.set(false)" (salva)="salvaPesos($event)" /> }
    } @else { <section class="quadro vazio"><p class="fraco" role="status">Carregando seu personagem.</p><i class="correndo" style="width: 220px"></i></section> }`,
  styles: `:host { display: grid; gap: 12px; } .resto { flex: 1 1 100%; border-top: 1px solid var(--linha); padding-top: 8px; summary { cursor: pointer; color: var(--texto-2); font-size: 13px; .aux { margin-left: 10px; } &:hover { color: var(--texto); } } .fila { margin-top: 10px; gap: 10px 18px; align-items: end; } } .trava { flex: 1 1 260px; min-height: 32px; display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; } .quem small.alerta { color: var(--alerta); } .barra-t { display: flex; flex-wrap: wrap; align-items: end; gap: 10px 18px; } .campo { display: grid; gap: 3px; min-width: 0; b { min-height: 32px; display: flex; align-items: center; font-weight: 500; } } .pesos .bt { max-width: 340px; } .conta { flex: 0 1 auto; text-align: right; align-self: center; }
    .anda { display: flex; align-items: center; gap: 16px; } .duas { display: grid; gap: 12px; align-items: start; grid-template-columns: minmax(0, 1fr); &.tem .achados { order: -1; } } @container (min-width: 780px) { .duas { grid-template-columns: minmax(310px, 2fr) minmax(0, 3fr); &.tem .achados { order: 0; } } }
    .espacos-t ul { display: grid; gap: 1px; margin: 0 -6px; } .espacos-t li { display: flex; align-items: center; gap: 8px; padding: 3px 6px; border-radius: var(--raio); &.vista { background: var(--marcado); box-shadow: inset 0 0 0 1px var(--borda-ouro); } &.foco:not(.vista) { box-shadow: inset 0 0 0 1px var(--borda-ouro); } &.sep { padding: 12px 6px 4px; } > .leve { flex: none; } }
    .peca, .nome { display: flex; align-items: center; gap: 10px; flex: 1; min-width: 0; padding: 2px; border: 0; background: none; color: inherit; text-align: left; &:disabled { cursor: default; opacity: 1; color: inherit; } } .quem { display: grid; min-width: 0; line-height: 1.25; flex: 1; small { color: var(--fraco); font-size: 12px; } b { font-weight: 500; &.UNIQUE, &.RELIC { color: var(--unico); } &.RARE { color: var(--raro); } &.MAGIC { color: var(--magico); } &.vago { color: var(--apagado); font-weight: 400; } } } .achou { font-weight: 600; font-size: 13px; }
    .achados { header { flex-wrap: wrap; } .faixa { margin-top: 8px; justify-content: space-between; flex-wrap: wrap; } > table { margin-top: 8px; } .ordem { display: flex; align-items: center; gap: 8px; } } .nome { width: 100%; &:hover b { text-decoration: underline; text-underline-offset: 3px; } } tr.aberta td { border-bottom: 0; } td .leve { white-space: nowrap; } .dentro { display: grid; gap: 12px; padding: 4px 0 10px; > table, > f-item { max-width: 440px; } } .pe { margin-top: 12px; flex-wrap: wrap; } .nada { display: grid; gap: 4px; justify-items: center; padding: 48px 12px; text-align: center; }`,
})
export class TraderTela implements OnDestroy {
  protected readonly t = inject(LojaTrader); protected readonly loja = inject(Loja);
  /** o espaço que a pessoa veio melhorar, de outra tela */
  readonly slot = input('');
  protected readonly vendas = VENDAS; protected readonly ordens = ORDENS; protected readonly lugar = lugarTrader; protected readonly metricaPt = metricaPt; protected readonly num = num; protected readonly pct = pct; protected readonly tom = tom; protected readonly entre = entre;
  protected readonly opcoes = signal<LinhaTrader | null>(null); protected readonly pesos = signal(false);
  protected readonly rascunho = signal<ValoresTrader | null>(null);
  protected readonly aberta = signal(''); protected readonly peca = signal<Peca | null>(null);
  protected readonly ocupado = computed(() => this.t.buscando() != null || this.t.abrindo());
  protected readonly direto = computed(() => this.loja.aj().mercadoEm === 'janela' && this.loja.aj().trazSo);
  protected readonly atual = computed(() => this.t.estado()?.resultados.find((r) => r.linha === this.t.vista()) ?? null);
  protected readonly resumoPesos = computed(() => { const l = this.t.estado()?.pesos ?? []; return l.slice(0, 3).map((p) => `${metricaPt(p.stat, p.label)} ${num(p.peso, 2)}`).join(', ') + (l.length > 3 ? ` e mais ${l.length - 3}` : ''); });
  protected readonly usaDps = computed(() => this.t.estado()?.pesos.some((p) => p.stat === 'FullDPS'));
  constructor() {
    // outra build, peça ou liga: o motor confere sozinho se algo mudou de verdade
    effect(() => { const e = this.loja.e(); void e.resumo; void e.mercado?.liga; void e.perfil?.id; if (!e.perfil || e.calculando) return; untracked(() => void this.t.abre()); });
  }
  ngOnDestroy(): void { if (this.t.buscando() != null) this.t.para(); }
  protected de(linha: number): ResultadoTrader | undefined { return this.t.estado()?.resultados.find((r) => r.linha === linha); }
  protected linha(n: number): LinhaTrader | undefined { return this.t.estado()?.linhas.find((l) => l.linha === n); }
  protected melhor(r: ResultadoTrader): number | null { const i = r.ordem.StatValue?.find((k) => this.serve(r, r.itens[k])); return i == null ? null : r.itens[i].pct; }
  /** Com a proteção ligada, o item que derruba uma resistência não aparece. A nota e a ordem dos outros não mudam. */
  private serve(r: ResultadoTrader, x: AchadoTrader): boolean { const e = this.t.estado()!; return !e.resist || !derruba(r.antes, x.ficha, e.minimos).length; }
  protected avisos(r: ResultadoTrader, x: AchadoTrader): string { return [...derruba(r.antes, x.ficha, TODAS).map((d) => `Resistência a ${d.nome} cai de ${num(d.de)}% para ${num(d.para)}%`), ...passaAFaltar(r.antes, x.ficha)].join('. '); }
  protected resists(r: ResultadoTrader, x: AchadoTrader): { nome: string; de: string; para: string; tom: string }[] { return RESISTENCIAS.map(([k, nome]) => ({ nome: nome[0].toUpperCase() + nome.slice(1), de: resist(r.antes, k), para: resist(x.ficha, k), tom: tom((x.ficha[k] ?? 0) - (r.antes[k] ?? 0)) })); }
  protected lista(r: ResultadoTrader): AchadoTrader[] { const o = r.ordem[this.t.estado()!.ordem as OrdemTrader] ?? r.ordem.StatValue ?? []; return o.map((i) => r.itens[i]).filter((x) => this.serve(r, x)); }
  protected contagem(r: ResultadoTrader): string {
    const l = [r.total == null ? '' : `${num(r.total)} ${r.total === 1 ? 'anúncio' : 'anúncios'} no site`, `${num(r.itens.length)} ${r.itens.length === 1 ? 'calculado' : 'calculados'}`];
    if (r.fora) l.push(`${num(r.fora)} fora por não caber neste espaço`);
    const n = r.itens.length - r.itens.filter((x) => this.serve(r, x)).length; if (n) l.push(`${num(n)} ${n === 1 ? 'escondido por diminuir' : 'escondidos por diminuir'} uma resistência`);
    return l.filter(Boolean).join(', ') + '.' + (r.somas.length ? ` A busca pediu itens com pelo menos: ${dizSomas(r.somas)}.` : '');
  }
  /** Ir para os pesos também tira a janela da tela: aí o rascunho fica. */
  protected fechaOpcoes(): void { if (this.pesos()) return; this.opcoes.set(null); this.rascunho.set(null); }
  protected pesquisa(l: LinhaTrader, v: ValoresTrader): void { this.opcoes.set(null); this.rascunho.set(null); this.aberta.set(''); void this.t.busca(l.linha, v); }
  protected salvaPesos(l: PesoTrader[]): void { this.pesos.set(false); void this.t.ajusta({ pesos: l.map(({ stat, peso }) => ({ stat, peso })) }); }
  protected async abre(r: ResultadoTrader, x: AchadoTrader): Promise<void> {
    if (this.aberta() === x.id) { this.aberta.set(''); return; }
    this.aberta.set(x.id); this.peca.set(null);
    const p = await this.loja.tenta('trader.peca', { linha: r.linha, id: x.id }); if (p && this.aberta() === x.id) this.peca.set(p);
  }
  protected copia(x: AchadoTrader): void { void this.loja.copia(x.raw, 'Texto do item copiado.'); }
  protected noSite(x: AchadoTrader): void { void this.loja.tenta('mercado.peca', { raw: x.anuncio, para: 'melhorar' }, 'Abrindo esta peça no mercado'); }
  protected site(r: ResultadoTrader): void { void this.loja.tenta('trader.site', { linha: r.linha }); }
}
