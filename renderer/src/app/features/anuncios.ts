// Os anúncios da pesquisa dentro da Forja: quantos há, quanto o item vale, a lista, e o que cada um faz na build.
// Os anúncios vêm da página do site oficial, quando a pessoa clica em "Pesquisar" ou em "Trazer para a Forja". A GGG não tem consulta de anúncios para programas (docs/API_GGG.md).
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, linkedSignal, signal, untracked } from '@angular/core';
import { agrupa, cotacaoVelha, DATAS, emDivine, estima, haQuanto, mostra, naMoeda, SEM_FILTRO, temLinhas } from '../../../../shared/anuncios';
import type { Marco } from '../../../../shared/andamento';
import type { Anuncio, Api, Comparacao, FiltroAnuncios, MoedaRef, Peca, Preco, PrecosCopiados } from '../../../../shared/tipos';
import { PctPipe, QuandoPipe, tom } from '../core/formato';
import { Loja } from '../core/loja';
import { EscolheMoeda, Moeda } from '../shared/arte';
import { Barra } from '../shared/barra';
import { ComDica } from '../shared/dica';
import { Icone } from '../shared/icone';
import { Impacto } from '../shared/impacto';
import type { Filtros } from './filtros';
import { fino, MOEDAS_REF } from './preco-partes';

const NIVEL = { alta: ['Confiança alta', 'ganho'], media: ['Confiança média', 'alerta'], baixa: ['Confiança baixa', 'perda'], insuficiente: ['Dados insuficientes', ''] } as const;
const PAG = 20, BUSCANDO = 'Buscando os preços no site oficial';
@Component({
  selector: 'f-anuncios', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Barra, Moeda, EscolheMoeda, Icone, ComDica, Impacto, PctPipe, QuandoPipe], host: { '[class.indo]': 'indo()' },
  template: `
    @let c = res(); @let janela = loja.aj().mercadoEm === 'janela';
    <div class="barra"><span class="cresce num">@if (c) { <b>{{ num(c.total ?? c.itens.length) }}</b> {{ c.total === 1 || (c.total == null && c.itens.length === 1) ? 'anúncio' : 'anúncios' }}@if (c.total != null && c.total > c.itens.length) {<span class="fraco">, {{ num(c.itens.length) }} aqui</span>} }</span>
      @if (busca().link()) { <button class="bt" [class.ligado]="vigia()" [attr.aria-expanded]="seguindo()" title="Guarda esta pesquisa para repetir depois e saber o que é novo" (click)="seguindo.set(!seguindo())">{{ vigia() ? 'Acompanhando' : 'Acompanhar' }}</button><button class="bt" title="Abre a mesma pesquisa no seu navegador" (click)="loja.tenta('mercado.abre', { url: busca().link(), fora: true })">Trade<f-icone n="abre" [t]="13" /></button> }
      <button class="bt prim" [disabled]="!!loja.ocupado()" (click)="pesquisa()"><f-icone n="lupa" [t]="14" />{{ indo() ? 'Pesquisando' : 'Pesquisar' }}</button></div>
    <div class="andando"><f-icone n="lupa" [t]="22" /><f-barra [ativo]="indo()" [texto]="marco()?.texto ?? 'Montando a pesquisa.'" [de]="marco()?.de ?? 0" [ate]="marco()?.ate ?? 0.1" [chave]="'' + vezes()" [parou]="parou()" /></div>
    @if (seguindo()) { <form class="segue" (submit)="$event.preventDefault(); segue(teto.value)"><label class="lin">Avisar até<input #teto class="num" type="text" inputmode="decimal" placeholder="sem limite" [value]="tetoAgora()"></label><f-escolhe-moeda [opcoes]="moedasTeto" [valor]="moedaTeto()" (muda)="moedaTeto.set($any($event))" /><button class="bt prim">Guardar</button>@if (vigia(); as v) { <button type="button" class="leve" (click)="larga(v.id)">Parar</button> }
      <p class="aux">A Forja não olha o site sozinha. Quando você repetir a pesquisa e trouxer os anúncios, ela mostra os que ainda não tinha visto.</p></form> }
    @if (falhou(); as x) { <p class="faixa perda" role="alert">{{ x }}</p> }
    @if (!c && !indo()) {
      <div class="passos"><p>@if (janela) { <b>Pesquisar</b> consulta o site oficial com estes filtros. @if (loja.aj().trazSo) { Os preços aparecem aqui, sem abrir janela. Só na primeira vez o site pede para entrar na sua conta. } @else { Lá, um clique em <b>Trazer para a Forja</b> e os preços aparecem aqui. } } @else { <b>Pesquisar</b> abre o navegador já com estes filtros. Na lista, aperte Ctrl+A e Ctrl+C, volte e clique em <b>Já copiei</b>. }</p>
        <div class="fila">@if (!janela) { <button class="bt" [disabled]="!!loja.ocupado()" (click)="pega()">Já copiei</button> } @else { <button class="leve" title="O site só mostra os anúncios para quem entrou na conta. A senha é digitada no site, e a Forja não a vê." (click)="loja.tenta('mercado.entra', null)">Entrar na conta do site</button><button class="leve" title="Para quem copiou a lista no navegador, com Ctrl+A e Ctrl+C" [disabled]="!!loja.ocupado()" (click)="pega()">Já copiei a lista</button> }</div></div>
    } @else if (c) {
      @if (c.link !== busca().link() && !indo()) { <div class="faixa"><span class="cresce">Os filtros mudaram. Estes anúncios são da pesquisa anterior.</span><button class="bt" [disabled]="!!loja.ocupado()" (click)="pesquisa()">Pesquisar de novo</button></div> }
      @if (c.itens.length && !itens().length) { <div class="vazio"><p>Nenhum dos {{ num(c.itens.length) }} anúncios trazidos tem {{ busca().conferidas().length === 1 ? 'a linha marcada' : 'as linhas marcadas' }} como conferida na lista. Traga mais anúncios ou desmarque.</p><button class="bt" (click)="busca().conferidas.set([])">Desmarcar</button></div> }
      @else if (c.itens.length) {
        <section class="est" [class.fraca]="!est()"><div class="lado"><span class="sob">Valor estimado</span>@if (est(); as e) { <span [class]="nivel(e.confianca)[1]" [title]="e.porque">{{ nivel(e.confianca)[0] }}</span> }</div>
          @if (est(); as e) { @let v = ref(e.valor);
            <p class="valor num">≈ <f-moeda [n]="v.n" [v]="fino(v.v)" [t]="28" /></p>
            <p class="num">@if (e.n > 1) { @let a = ref(e.de); @let b = ref(e.ate, a.n); De <f-moeda [n]="a.n" [v]="fino(a.v)" [so]="true" /> a <f-moeda [n]="b.n" [v]="fino(b.v)" [so]="true" />. }{{ e.porque }}@if (e.iscas) { {{ e.iscas === 1 ? 'Um preço baixo demais ficou de fora: costuma ser isca.' : 'Dois preços baixos demais ficaram de fora: costumam ser isca.' }} }</p>
          } @else { <p class="fraco">Sem estimativa: a maior parte dos anúncios está numa moeda sem cotação nesta liga.</p> }
          <div class="fila entre"><span class="aux num">{{ est()?.n ?? 0 }} {{ est()?.n === 1 ? 'vendedor' : 'vendedores' }} na conta, trazido em {{ c.quando | quando }}</span><label class="lin aux">Mostrar em<f-escolhe-moeda [opcoes]="refs" [valor]="loja.aj().moedaRef" (muda)="loja.tenta('ajustes.muda', { moedaRef: $any($event) })" /></label></div>
          @if (velha()) { <p class="alerta aux">A cotação das moedas tem mais de três horas ou é de outra liga, então a conversão pode estar longe do preço de agora.</p> }
        </section>
        <div class="filtra" role="group" aria-label="Filtrar os anúncios trazidos"><span class="aux">Mostrar, entre os que vieram</span>
          <f-escolhe-moeda [opcoes]="moedas()" [valor]="f().moeda" (muda)="muda({ moeda: $event })" />
          <select aria-label="Tipo de venda" (change)="muda({ compra: $any($event.target).value })">@for (o of compras; track o[0]) { <option [value]="o[0]" [selected]="o[0] === f().compra">{{ o[1] }}</option> }</select>
          <select aria-label="Anunciado há quanto tempo" (change)="muda({ desde: +$any($event.target).value })">@for (o of datas; track o[0]) { <option [value]="o[0]" [selected]="o[0] === f().desde">{{ o[1] }}</option> }</select>
          <span class="faixa2 num"><input type="text" inputmode="decimal" placeholder="mín" aria-label="Preço mínimo" [value]="lim().de" (change)="limite('de', $any($event.target).value)"> a <input type="text" inputmode="decimal" placeholder="máx" aria-label="Preço máximo" [value]="lim().ate" (change)="limite('ate', $any($event.target).value)"><f-moeda [n]="moedaLim()" [so]="true" /></span>
        </div>
        @if (vista().length) {
          <table class="num zebra"><thead><tr><th class="fino"></th><th [attr.aria-sort]="ordena('preco')"><button (click)="muda({ ordem: f().ordem === 'preco' ? 'caro' : 'preco' })">Preço{{ f().ordem === 'preco' ? ' ↑' : f().ordem === 'caro' ? ' ↓' : '' }}</button></th><th class="n"><button (click)="muda({ ordem: 'ilvl' })">Nível{{ f().ordem === 'ilvl' ? ' ↓' : '' }}</button></th><th class="n"><button (click)="muda({ ordem: 'novo' })">Anunciado{{ f().ordem === 'novo' ? ' ↓' : '' }}</button></th>@if (compara()) { <th class="n">Na build</th> }<th class="fino"></th></tr></thead>
            <tbody>@for (x of vista().slice(0, quantos()); track x.id) {
              @let y = conv(x); @let k = contas()[x.id];
              <tr [class.novo]="novos().has(x.id)"><td class="fino"><button class="leve so" [fDica]="dicaDe(x)" [attr.aria-expanded]="aberto() === x.id" [attr.aria-label]="'Ver ' + (x.nome || x.base)" (click)="aberto.set(aberto() === x.id ? '' : x.id)"><f-icone n="olho" [t]="16" /></button></td>
                <td><span class="pr"><f-moeda [n]="x.preco[1] in curtas ? x.preco[1] : x.preco[2]" [v]="fino(x.preco[0])" />@if (y) { <span class="fraco" title="Valor aproximado, pela cotação em uso">≈ {{ fino(y.v) }} <f-moeda [n]="y.n" [so]="true" [t]="15" /></span> } @else if (x.divine == null) { <span class="fraco" title="Não há cotação desta moeda na liga">sem cotação</span> }@if (x.imediata) { <f-icone class="ouro" n="raio" [t]="13" title="Compra imediata" /> }@if (x.vezes > 1) { <span class="marca" title="A mesma pessoa anunciou várias iguais">{{ x.vezes }}×</span> }</span></td>
                <td class="n">{{ x.ilvl || '' }}</td><td class="n" [class.fraco]="x.desde == null">{{ ha(x.desde) || 'não diz' }}</td>
                @if (compara()) { <td class="n">@if (k?.c?.op?.[0]; as o) { <button class="leve" [class]="tom(o.veredito.pontos)" [title]="o.veredito.quebra.join(' ') || 'Ver a comparação'" (click)="aberto.set(x.id)">@if (o.veredito.quebra.length) { <f-icone class="perda" n="aviso" [t]="13" /> }{{ o.veredito.pontos | pct }}</button> } @else if (k?.erro) { <span class="fraco" [title]="k!.erro">não calculado</span> } @else { <button class="leve" [disabled]="fazendo()" (click)="faz([x])">Comparar</button> }</td> }
                <td class="fino"><button class="leve so" title="Ver esta peça no mercado, para comprar" [attr.aria-label]="'Ver no mercado ' + (x.nome || x.base)" [disabled]="!!loja.ocupado()" (click)="loja.tenta('mercado.peca', { raw: limpo(x), para: 'preco' }, 'Abrindo esta peça no mercado')"><f-icone n="lupa" [t]="15" /></button><button class="leve so" title="Copiar o texto do item" [attr.aria-label]="'Copiar ' + (x.nome || x.base)" (click)="loja.copia(limpo(x), 'Item copiado.')"><f-icone n="copia" [t]="15" /></button></td></tr>
              @if (aberto() === x.id) { <tr class="det"><td [attr.colspan]="compara() ? 6 : 5"><strong [class]="x.rar">{{ x.nome || x.base }}</strong> <span class="fraco">{{ x.nome ? x.base : '' }}{{ x.corrompido ? ', corrompido' : '' }}</span><ul>@for (l of x.pt; track $index) { <li>{{ l }}</li> }</ul>
                @if (k?.c; as z) { @if (z.op[0]; as o) { @for (q of o.veredito.quebra; track q) { <p class="perda">{{ q }}</p> }<f-impacto [antes]="z.antes" [depois]="o.novo" /> } @else { <p class="fraco">Esta peça não entra em nenhum espaço da build.</p> } }</td></tr> }
            }</tbody></table>
          <div class="fila entre">@if (vista().length > quantos()) { <button class="leve" (click)="quantos.set(quantos() + pag)">Mostrar mais {{ min(pag, vista().length - quantos()) }}</button> } @else { <span class="aux">{{ num(vista().length) }} {{ vista().length === 1 ? 'linha' : 'linhas' }}</span> }
            @if (compara()) { @if (fazendo()) { <button class="bt" (click)="para()">Parar a comparação</button> } @else if (faltam().length) { <button class="bt" title="Calcula cada um na sua build. O preço não entra nesta conta." (click)="faz(faltam())"><f-icone n="comparar" [t]="14" />Comparar {{ faltam().length === 1 ? 'o que falta' : 'os ' + faltam().length + ' que aparecem' }}</button> } }</div>
        } @else { <div class="vazio"><p>Nenhum dos {{ num(c.itens.length) }} anúncios passa nestes filtros.</p><button class="bt" (click)="f.set(sem)">Limpar filtros</button></div> }
      } @else { <p class="fraco">{{ c.semPreco ? 'Os anúncios trazidos estavam todos sem preço.' : 'A pesquisa não trouxe nenhum anúncio. Aceite uma folga maior ou desmarque algum filtro.' }}</p> }
      @if (c.itens.length && c.semPreco) { <p class="aux">{{ c.semPreco === 1 ? 'Um anúncio estava sem preço e ficou de fora.' : c.semPreco + ' anúncios estavam sem preço e ficaram de fora.' }}</p> }
      <div class="fila entre"><button class="leve" (click)="esquece()">Limpar os resultados</button>@if (janela && loja.aj().trazSo) { <button class="bt" [disabled]="!!loja.ocupado()" title="Traz os próximos anúncios da mesma pesquisa" (click)="traMais(c)">Trazer mais</button> } @else if (janela) { <button class="bt" title="Volta à mesma lista. Role até onde quiser e traga: os novos entram junto." (click)="loja.tenta('mercado.abre', { url: c.link || busca().link(), para: 'preco', mais: true })">{{ c.total != null && c.total > c.itens.length ? 'Ver os ' + num(c.total) + ' no site e trazer mais' : 'Trazer mais do site' }}</button> } @else { <button class="bt" [disabled]="!!loja.ocupado()" (click)="pega()">Já copiei mais</button> }</div>
    }`,
  styles: `:host { display: grid; gap: 9px; min-width: 0; container-type: inline-size; } p { margin: 0; }
    .barra { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; padding: 7px 8px 7px 12px; border: 1px solid var(--linha); border-radius: var(--raio); background: var(--campo); .bt { display: inline-flex; align-items: center; gap: 6px; } .ligado { color: var(--ouro-claro); border-color: var(--borda-ouro); } }
    .andando { display: none; align-items: center; gap: 12px; padding: 13px 14px; border: 1px solid var(--ouro); border-radius: var(--raio); background: var(--g-quadro); color: var(--ouro-claro); &:has([role='progressbar']) { display: flex; } }
    :host(.indo) > :not(.barra, .andando) { opacity: .35; pointer-events: none; transition: opacity .2s; }
    .segue { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 9px 12px; border: 1px solid var(--linha-2); border-radius: var(--raio); input { width: 96px; text-align: right; } p { flex-basis: 100%; } }
    .passos { display: grid; gap: 4px; color: var(--texto-2); font-size: 13.5px; .fila { margin-left: -8px; } }
    .est { display: grid; gap: 5px; padding: 10px 12px; border: 1px solid var(--borda-ouro); border-radius: var(--raio); background: var(--campo); &.fraca { border-color: var(--linha-2); } p { font-size: 13.5px; color: var(--texto-2); } .valor { font-size: 25px; font-weight: 600; color: var(--ouro-claro); line-height: 1.25; text-align: center; + p { text-align: center; } } .entre label { font-size: 12px; } }
    .lado, .entre { display: flex; align-items: center; justify-content: space-between; gap: 8px; } .lado > span:last-child { font-size: 13px; font-weight: 600; }
    .filtra { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px 6px; > .aux { grid-column: 1 / -1; } select { font-size: 13px; } } .faixa2 { display: flex; align-items: center; gap: 6px; color: var(--fraco); input { flex: 1; width: 0; text-align: right; } } @container (min-width: 700px) { .filtra { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
    td { padding-block: 3px; } th button { cursor: pointer; } .pr { display: inline-flex; align-items: center; flex-wrap: wrap; gap: 2px 7px; } .pr .fraco { display: inline-flex; align-items: center; gap: 3px; font-size: 13px; } .novo > td:first-child { box-shadow: inset 2px 0 var(--ouro); } .so { min-height: 26px; } td .leve { font-size: 13px; &.ganho { color: var(--ganho); } &.perda { color: var(--perda); } }
    @container (max-width: 520px) { th, td { padding-inline: 4px; } th { letter-spacing: 0; } .pr f-moeda { white-space: normal; } .so { width: 26px; } td .leve:not(.so) { padding-inline: 4px; } }
    .det td { background: var(--campo) !important; padding: 9px 12px 11px; ul { margin: 4px 0 8px; } li { color: var(--explicito); } }`,
})
export class Anuncios {
  protected readonly loja = inject(Loja);
  private readonly casca = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  readonly busca = input.required<Pick<Filtros, 'link' | 'monta' | 'conferidas'>>();
  readonly preco = input.required<Pick<Preco, 'raw' | 'nome' | 'naBuild'> & { item: Pick<Peca, 'nomePt' | 'basePt'> | null }>();
  readonly noJogo = input(false);
  protected readonly fino = fino; protected readonly num = (n: number): string => n.toLocaleString('pt-BR'); protected readonly min = Math.min; protected readonly tom = tom; protected readonly pag = PAG; protected readonly sem = SEM_FILTRO;
  protected readonly refs = MOEDAS_REF; protected readonly datas = DATAS;
  protected readonly compras: [FiltroAnuncios['compra'], string][] = [['', 'Qualquer venda'], ['ja', 'Compra imediata'], ['fala', 'Falando com a pessoa']];
  protected readonly moedasTeto: [string, string][] = [['divine', 'Divine Orb'], ['exalted', 'Exalted Orb'], ['chaos', 'Chaos Orb']];
  protected readonly curtas: Record<string, 1> = { divine: 1, exalted: 1, chaos: 1 };
  protected nivel(c: keyof typeof NIVEL): readonly [string, string] { return NIVEL[c]; }

  /** Outro item na tela: os anúncios do anterior não são deste. */
  protected readonly res = linkedSignal((): PrecosCopiados | null => { this.preco().raw; return null; });
  /** Pesquisou por aqui e ainda espera: o que chegar da janela do mercado é deste item. */
  private readonly espera = linkedSignal(() => { this.preco().raw; return false; });
  protected readonly f = linkedSignal((): FiltroAnuncios => { this.preco().raw; return SEM_FILTRO; });
  /** Por que a última pesquisa não trouxe nada. Fica à vista até a próxima, ou até um filtro mudar. */
  protected readonly falhou = linkedSignal(() => { this.preco().raw; this.busca().link(); return ''; });
  /** A pesquisa no site, do clique até a lista chegar: a barra só existe nesse tempo. Com a janela do mercado à vista, quem mostra o andamento é ela. */
  protected readonly indo = signal(false); protected readonly marco = signal<Marco | null>(null); protected readonly parou = signal(false); protected readonly vezes = signal(0);
  private async comBarra(p: Api['mercado.abre']['a']): Promise<boolean> {
    const so = this.loja.aj().mercadoEm === 'janela' && this.loja.aj().trazSo;
    this.marco.set(null); this.parou.set(false); this.vezes.update((n) => n + 1); this.indo.set(so);
    if (so) setTimeout(() => this.casca.querySelector('.andando')?.scrollIntoView({ block: 'nearest' }), 60);
    const r = await this.loja.tenta('mercado.abre', p, so ? BUSCANDO : '');
    if (r === null) this.parou.set(true);
    this.indo.set(false);
    return r !== null;
  }
  protected readonly quantos = linkedSignal(() => { this.f(); this.res()?.link; return PAG; });
  protected readonly aberto = linkedSignal(() => { this.res()?.link; return ''; });
  protected readonly novos = signal<Set<string>>(new Set());
  private readonly taxas = computed(() => { const m = this.loja.e().mercado, r = this.res(); return m && (!r?.liga || m.liga === r.liga) ? m.porDivine : {}; });
  protected readonly velha = computed(() => { const m = this.loja.e().mercado; return !Object.keys(this.taxas()).length || cotacaoVelha(m); });
  /** A cotação pode ser atualizada com a lista na tela. */
  protected readonly itens = computed((): Anuncio[] => { const t = this.taxas(), pede = this.busca().conferidas(); return (this.res()?.itens ?? []).filter((x) => !pede.length || temLinhas(x, pede)).map((x) => ({ ...x, divine: emDivine(x.preco[0], x.preco[1], t) })); });
  protected readonly est = computed(() => estima(this.itens(), this.res()?.total ?? null));
  protected readonly vista = computed(() => agrupa(mostra(this.itens(), this.f())));
  protected readonly moedas = computed((): [string, string][] => { const m = new Map(this.itens().map((x) => [x.preco[1], x.preco[2]])); return [['', 'Qualquer moeda'], ...[...m].sort((a, b) => a[1].localeCompare(b[1]))]; });
  protected readonly compara = computed(() => this.preco().naBuild && !!this.loja.e().perfil);
  /** muda só com outra build ou outro objetivo, e não a cada aviso do programa */
  private readonly dona = computed(() => { const p = this.loja.e().perfil; return p ? JSON.stringify([p.id, p.objetivo]) : ''; });
  constructor() {
    // sem marco, a janela do mercado apareceu porque o site quer falar com a pessoa: a barra sai
    const solta = window.forja.ouve('busca', (m) => { if (!this.indo()) return; if (m) this.marco.set(m); else { this.parou.set(true); this.indo.set(false); } });
    // com a tela fechada, a conta dos anúncios que faltam para
    inject(DestroyRef).onDestroy(() => { this.rodada++; solta(); });
    // repetir a pesquisa que já foi feita mostra na hora o que veio dela
    effect(() => { const l = this.busca().link(); if (!l) return; untracked(() => { if (this.res()?.link === l) return; void this.loja.pede('preco.guardados', { link: l }).then((r) => { if (r && this.busca().link() === l) this.poe(r); }, () => undefined); }); });
    effect(() => { const c = this.loja.copiados(); if (!c) return; untracked(() => { if (this.espera() || c.link === this.busca().link() || (c.link && c.link === this.res()?.link)) this.poe(c); }); });
    // outra build ou outro objetivo: a comparação antiga não vale mais
    effect(() => { this.dona(); this.loja.conta(); untracked(() => { this.para(); this.contas.set({}); }); });
  }
  private poe(r: PrecosCopiados): void { const antes = new Set(this.res()?.link === r.link ? this.res()!.itens.map((x) => x.id) : []); this.novos.set(new Set(antes.size ? r.itens.filter((x) => !antes.has(x.id)).map((x) => x.id) : [])); this.res.set(r); }
  protected muda(a: Partial<FiltroAnuncios>): void { this.f.update((x) => ({ ...x, ...a })); }
  protected ordena(o: 'preco'): string | null { return this.f().ordem === o ? 'ascending' : this.f().ordem === 'caro' ? 'descending' : null; }

  // ---------- moedas ----------
  protected ref(d: number, igual?: string): { v: number; n: string } { return naMoeda(d, igual ? (igual as MoedaRef) : this.loja.aj().moedaRef, this.taxas()); }
  /** O valor convertido, só quando a moeda do anúncio é outra. */
  protected conv(x: Anuncio): { v: number; n: string } | null { if (x.divine == null) return null; const y = this.ref(x.divine); return y.n === x.preco[1] ? null : y; }
  protected readonly moedaLim = computed(() => { const r = this.loja.aj().moedaRef; return r === 'auto' ? 'divine' : r; });
  protected readonly lim = computed(() => { const u = this.taxas(), t = (v: number | null) => (v == null ? '' : fino(this.moedaLim() === 'divine' ? v : v * (u[this.moedaLim()] ?? NaN))); return { de: t(this.f().de), ate: t(this.f().ate) }; });
  protected limite(k: 'de' | 'ate', v: string): void { const n = numero(v); this.muda({ [k]: n == null ? null : emDivine(n, this.moedaLim(), this.taxas()) }); }
  protected ha(d: number | null): string { return haQuanto(d); }
  /** Sem a primeira linha, que a página não diz, e com a base escrita como no jogo. */
  protected limpo(x: Anuncio): string { return x.raw.replace(/^Item Class: \?\n/, '').replace(new RegExp(`^${x.base.replace(/[^\w ]/g, '.')}$`, 'im'), x.base); }
  protected dicaDe(x: Anuncio): { peca: { slot: string; nome: string; base: string; basePt: string; rar: string; linhas: string[]; pt: string[]; runas: number } } { return { peca: { slot: '', nome: x.nome, base: x.base, basePt: x.base, rar: x.rar, linhas: x.pt, pt: x.pt, runas: 0 } }; }

  // ---------- pesquisa ----------
  protected async pesquisa(): Promise<void> { const l = await this.busca().monta(); if (!l) return; this.espera.set(true); this.falhou.set('');
    const certo = await this.comBarra({ url: l, para: 'preco' }), x = this.loja.recado();
    if (!certo && x?.tom === 'perda' && this.busca().link() === l) this.falhou.set(x.texto); }
  protected async traMais(c: PrecosCopiados): Promise<void> {
    const n = c.itens.length;
    if (!(await this.comBarra({ url: c.link || this.busca().link(), para: 'preco', mais: true })) && this.loja.recado()?.tom === 'perda') return;
    if (this.res()?.itens.length === n) this.loja.diz('O site não mostrou nenhum anúncio novo.');
  }
  protected async pega(): Promise<void> {
    const t = await this.loja.tenta('item.copiado', null, 'Lendo o que você copiou');
    if (typeof t !== 'string' || !t) return this.loja.diz('A última coisa copiada não é uma lista de anúncios.', 'perda');
    const r = await this.loja.tenta('preco.anuncios', { texto: t, link: this.busca().link() }, 'Lendo os anúncios');
    if (r) this.poe(r);
  }
  protected esquece(): void { const l = this.res()?.link; this.res.set(null); this.contas.set({}); this.espera.set(false); if (this.loja.copiados()?.link === l) this.loja.copiados.set(null); if (l) void this.loja.pede('preco.esquece', { link: l }); }

  // ---------- acompanhar ----------
  protected readonly seguindo = linkedSignal(() => { this.preco().raw; return false; });
  protected readonly vigia = computed(() => this.loja.e().vigias.find((v) => v.link === this.busca().link()) ?? null);
  protected readonly moedaTeto = linkedSignal((): 'divine' | 'exalted' | 'chaos' => { const v = this.vigia()?.limite, e = this.est(); return (v?.[1] ?? (e ? this.ref(e.de).n : 'divine')) as 'divine'; });
  protected readonly tetoAgora = computed(() => { const v = this.vigia(), e = this.est(); return v ? (v.limite ? fino(v.limite[0]) : '') : e ? fino(this.ref(e.de, this.moedaTeto()).v) : ''; });
  protected segue(v: string): void {
    const n = numero(v), p = this.preco();
    if (v.trim() && !(n && n > 0)) return this.loja.diz('Escreva o preço máximo em número, ou deixe vazio.', 'perda');
    void this.loja.tenta('preco.vigia', { nome: [p.nome, p.item && p.item.basePt !== p.nome ? p.item.basePt : ''].filter(Boolean).join(', ').slice(0, 120) || 'Item', link: this.busca().link(), limite: n ? [n, this.moedaTeto()] : null }, '', () => 'Pesquisa guardada em Preços e moedas.');
    this.seguindo.set(false);
  }
  protected larga(id: string): void { void this.loja.tenta('preco.larga', { id }); this.seguindo.set(false); }

  // ---------- na build ----------
  protected readonly contas = linkedSignal((): Record<string, { c?: Comparacao; erro?: string }> => { this.res()?.link; return {}; });
  protected readonly fazendo = signal(false);
  private rodada = 0;
  protected readonly faltam = computed(() => this.vista().slice(0, this.quantos()).filter((x) => !this.contas()[x.id]));
  protected para(): void { this.rodada++; this.fazendo.set(false); }
  /** Uma de cada vez: é a mesma conta de Comparar itens, feita pelo Path of Building. */
  protected async faz(l: Anuncio[]): Promise<void> {
    const n = ++this.rodada; this.fazendo.set(true);
    for (const x of l) {
      const r = await this.loja.pede('item.compara', /^-{8}/m.test(x.raw) ? { texto: x.raw } : { raw: x.raw }).then((c) => ({ c }), (e: Error) => ({ erro: e.message }));
      if (n !== this.rodada) return;
      this.contas.update((m) => ({ ...m, [x.id]: r }));
    }
    this.fazendo.set(false);
  }
}
const numero = (v: string): number | null => { const t = v.trim(); if (!t) return null; const n = Number(t.includes(',') || /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t); return Number.isFinite(n) ? n : null; };
