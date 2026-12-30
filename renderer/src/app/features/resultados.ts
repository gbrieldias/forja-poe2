import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { fronteira, porques, CLASSES } from '../../../../shared/recomenda';
import { rotulo } from '../../../../shared/constantes';
import type { Comparacao } from '../../../../shared/tipos';
import { entre, num, NumPipe, pct, PctPipe, tom } from '../core/formato';
import { Loja } from '../core/loja';
import { type Cand, Melhoria, ORDENS, principalDe, type OrdemCand, soReserva } from '../core/melhoria';
import { Arte, Moeda } from '../shared/arte';
import { Icone } from '../shared/icone';
import { LadoALado, SeloTela } from '../shared/pecas';
import { Troca } from '../shared/troca';

/** As peças à venda já calculadas na build: a tabela, a troca escolhida e, a pedido, a comparação completa. Ordenar e filtrar não calcula nada de novo. */
@Component({
  selector: 'f-resultados', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, Icone, LadoALado, Moeda, NumPipe, PctPipe, SeloTela, Troca],
  template: `
    @if (todas().length) {
      <div class="barra2"><h2>Resultados <span class="aux num">{{ vis().length === todas().length ? '' : (vis().length | num) + ' de ' }}{{ todas().length | num }}</span></h2>
        <label class="lin aux"><input type="checkbox" [checked]="so()" (change)="so.set(!so())">Só as que melhoram</label>
        @if (!loja.simples()) { <label class="lin aux">Ganho mínimo<input type="number" class="min" step="0.5" [value]="minimo() ?? ''" (input)="minimo.set($any($event.target).value.trim() === '' ? null : entre($any($event.target).value, -1000, 100000, 0))">%</label>
          <select aria-label="De onde" (change)="fonte.set($any($event.target).value)"><option value="">Únicos e anúncios</option><option value="unicos">Só únicos</option><option value="anuncios">Só anúncios</option></select>
          <label class="lin aux" title="Esconde a peça que outra supera ao mesmo tempo em dano, defesa e preço"><input type="checkbox" [checked]="front()" (change)="front.set(!front())">Só as que ninguém supera</label> }
        <select class="ord" aria-label="Ordenar por" (change)="m.ordem.set($any($event.target).value)">@for (o of ordens; track o[0]) { <option [value]="o[0]" [selected]="o[0] === m.ordem()">{{ o[1] }}</option> }</select>
        @if (m.busca().itens.length) { <button class="leve" (click)="limpa()">Limpar anúncios</button> }</div>
      <div class="dupla">
        <div class="quadro lista" role="listbox" aria-label="Peças à venda" tabindex="0" (keydown)="tecla($event)">
          <div class="linha cab" aria-hidden="true"><span class="item">Equipamento</span><span class="preco">Preço</span><span class="dps">{{ principal().nome }}</span><span class="vida">{{ principal().id === 'ehp' ? 'DPS' : 'EHP' }}</span><span class="custo" title="Quanto cada Divine Orb gasto rende">Por Divine</span><span class="ganhou">Ganho</span></div>
          @for (k of vis().slice(0, quantos()); track k.id) {
            @let v = k.c.op[0].veredito;
            <div role="option" class="linha" [attr.aria-selected]="k.id === atual()?.id" [class.velho]="k.velho" (click)="visto.set(k.id)"><span class="item"><f-arte class="caixinha" [peca]="k.c.item" [t]="46" />
              <span class="nome"><b class="corta" [class]="k.c.item.rar">{{ k.c.item.nomePt }}</b><small class="corta">@if (selos()[k.id]; as s) { <span class="marca ouro">{{ s }}</span> } @else if (v.quebra.length) { <f-selo [selo]="v.selo" [nome]="v.nome" /> } @else if (rotuloDe(k); as c) { <span class="marca" [class.alerta]="c.alerta" [class.ganho]="c.ganho" [title]="c.diz">{{ c.nome }}</span> }@if (varios()) { {{ rotulo(k.slot) }}, }{{ k.c.item.basePt }}</small></span></span>
              <span class="preco num">@if (preco(k.c); as x) { <f-moeda [n]="x.n" [v]="x.v | num: x.v < 10 ? 1 : 0" [so]="true" [t]="24" /><span class="qual">{{ x.n }}</span> } @else { <small>sem preço</small> }</span>
              <span class="dps num">{{ principal().valor(k.c.op[0].novo) }}</span><span class="vida num" [class]="tom(principal().id === 'ehp' ? k.dano : k.vida)">{{ (principal().id === 'ehp' ? k.dano : k.vida) | pct }}</span>
              <span class="custo num">{{ porDivine(k) }}</span><b class="ganhou num" [class]="tom(k.ganho)">{{ k.ganho | pct }}</b></div>
          } @empty { <p class="fraco nada">Nenhuma peça passa nestes filtros. {{ so() ? 'Desmarque "Só as que melhoram" para ver as outras.' : '' }}</p> }
          @if (vis().length > quantos()) { <button class="leve mais" (click)="quantos.set(quantos() + 60)">Mostrar mais {{ min(60, vis().length - quantos()) }}</button> }
        </div>
        @if (atual(); as k) {
          @let o = k.c.op[0]; @let v = o.veredito;
          <button class="bt leva" (click)="cartao.scrollIntoView({ block: 'nearest', behavior: 'smooth' })">Ver comparação</button>
          <section class="quadro impacto" aria-label="Comparar itens" #cartao><h2>Comparar itens</h2>
            <f-troca [comp]="k.c" [op]="o" [preco]="preco(k.c)">
              <ng-container aviso>
                @if (k.velho) { <p class="aviso alerta">Conta feita antes de a build mudar.</p> }
                @if (k.troca && !v.quebra.length) { <p class="aviso alerta">Melhora um lado e piora outro: {{ k.troca }}</p> }
                @if (soReserva(k) && k.ganho > 0) { <p class="aviso alerta">{{ loja.skill() ? 'Esta habilidade' : 'O seu ataque' }} usa outro conjunto de armas. A conta supõe sempre ligado o que esta peça concede; no jogo, isso depende de você trocar de conjunto.</p> }
                @if (fora(k.c).length) { <p class="aviso alerta">Fora da conta: {{ fora(k.c).join('; ') }}</p> }
              </ng-container>
              @if (razoes(); as r) { <details class="razao" open><summary>{{ selos()[k.id] === 'Recomendada' ? 'Por que a Forja recomenda este item' : 'O que esta peça muda' }}</summary>
                <ul>@for (x of r.bom; track $index) { <li class="sim">{{ x }}</li> }@for (x of r.ruim; track $index) { <li class="nao">{{ x }}</li> } @empty { @if (!r.bom.length) { <li>Nenhum número do seu objetivo muda.</li> } }</ul></details> }
              <button class="bt prim largo" [disabled]="!!loja.ocupado()" [title]="k.media ? 'Abre o mercado oficial com este item à venda' : 'Abre o mercado oficial só com esta peça, para você comprar'" (click)="noSite(k)"><f-icone n="lupa" [t]="15" />Ver esta peça no mercado</button>
              <div class="acoes"><button class="bt" [attr.aria-expanded]="detalhe()" (click)="abreDetalhe(ficha)">{{ detalhe() ? 'Esconder detalhes' : 'Ver detalhes' }}</button><button class="bt" (click)="usa(k)">Usar na build</button></div>
              <div class="fila pe"><button class="leve" (click)="loja.tenta('historico.guarda', { raw: k.c.raw, slot: k.slot, preco: k.c.preco }, '', guardou)">Guardar</button><button class="leve" title="Copia o item para colar no Path of Building" (click)="copia(k)">Copiar</button>@if (!k.media) { @if (m.pesquisa(); as p) { <button class="leve" title="Abre de novo a pesquisa em que este anúncio apareceu, com todas as peças" (click)="m.abre(p, 'site')">Todos os anúncios</button> }<button class="leve" title="Tira esta peça da lista" (click)="loja.tenta('melhora.tira', { id: k.id })">Tirar</button> }</div>
            </f-troca></section>
        }
      </div>
      <div #ficha>@if (detalhe() && atual(); as k) { <section class="quadro peca surge" aria-label="Comparação completa"><header><h2>Comparação completa</h2><button class="leve" (click)="detalhe.set(false)">Esconder</button></header>
        <f-lado-a-lado [atual]="k.c.op[0].atual" [nova]="k.c.item" [antes]="k.c.antes" [depois]="k.c.op[0].novo">@if (k.c.op[0].perde.length) { <p class="aux">Perde: {{ k.c.op[0].perde.join(', ') }}</p> }@if (custo(k); as t) { <p class="aux">{{ t }}</p> }</f-lado-a-lado></section> }</div> }`,
  styles: `:host { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); container-type: inline-size; } .barra2 { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; margin-top: 6px; h2 { margin-right: auto; font-size: 18px; } } .min { width: 64px; min-height: 28px !important; }
    .dupla { display: grid; gap: 12px 14px; grid-template-columns: minmax(0, 1fr); align-items: start; } .lista { padding: 0 5px 5px; max-height: 452px; overflow: auto; }
    .linha { display: grid; grid-template-columns: minmax(0, 1fr) 84px 92px 84px; align-items: center; gap: 0 12px; min-height: 58px; padding: 5px 14px 5px 7px; border-radius: 8px; cursor: pointer; position: relative; &::before { content: ''; position: absolute; left: 6px; right: 6px; top: 0; height: 1px; background: var(--linha); } &:nth-child(2)::before { display: none; } &:hover { background: rgb(255 255 255 / .045); } &.velho { opacity: .6; }
      &[aria-selected='true'] { background: linear-gradient(90deg, rgb(227 189 118 / .27), rgb(227 189 118 / .1)); box-shadow: inset 0 0 0 1px var(--ouro), var(--reflexo); &::before, + .linha::before { display: none; } } }
    .lista:focus-visible { outline-offset: -2px; } .cab { position: sticky; top: 0; z-index: 1; min-height: 38px; margin: 0 -5px; padding-inline: 19px; border-radius: 9px 9px 0 0; background: var(--cab) !important; border-bottom: 1px solid var(--linha-2); color: var(--texto-2); font-size: 11.5px; font-weight: 600; letter-spacing: .09em; text-transform: uppercase; cursor: default; box-shadow: var(--reflexo); &::before { display: none; } .ganhou { font-size: inherit; } }
    .item { display: flex; align-items: center; gap: 13px; min-width: 0; } .nome { display: grid; flex: 1; min-width: 0; line-height: 1.35; b { font-size: 15px; } small { color: var(--fraco); font-size: 12px; .marca, f-selo { font-size: 11px; line-height: 16px; padding: 0 6px; margin-right: 6px; } } }
    .preco { display: flex; align-items: center; gap: 7px; color: var(--texto); small { color: var(--apagado); font-size: 12px; } } .qual, .vida, .custo { display: none; } .dps { text-align: right; font-weight: 600; } .vida, .custo { text-align: right; } .custo { color: var(--texto-2); } .ganhou { text-align: right; font-size: 15px; } .nada { padding: 14px 9px; } .mais { width: 100%; justify-content: center; padding: 8px; }
    .leva { justify-self: end; } .impacto { display: grid; gap: 10px; padding: 14px 16px; > h2 { font-size: 18px; } } .largo { width: 100%; min-height: 38px; font-size: 15px; } .acoes { display: flex; gap: 8px; > * { flex: 1; } } .pe { justify-content: center; gap: 2px; } .razao { summary { font-weight: 600; color: var(--destaque); cursor: pointer; padding: 2px 0; } ul { display: grid; gap: 5px; margin: 6px 0 2px; } li { position: relative; padding-left: 16px; font-size: 13px; line-height: 1.4; &::before { content: '+'; position: absolute; left: 0; font-weight: 700; } &.sim::before { color: var(--ganho); } &.nao::before { content: '–'; color: var(--alerta); } } }
    .aviso { font-size: 13px; padding-left: 10px; border-left: 2px solid currentColor; }
    @container (min-width: 640px) { .linha { grid-template-columns: minmax(0, 1fr) 168px 92px 74px 84px; } .qual, .vida { display: inline; } }
    @container (min-width: 980px) { .dupla { grid-template-columns: minmax(0, 1fr) 330px; } .leva { display: none; } .lista { max-height: 640px; } }
    @container (min-width: 1180px) { .dupla { grid-template-columns: minmax(0, 1fr) 360px; } .linha { grid-template-columns: minmax(0, 1fr) 168px 92px 74px 88px 84px; } .custo { display: inline; } }`,
})
export class Resultados {
  protected readonly loja = inject(Loja);
  protected readonly m = inject(Melhoria);
  /** os espaços mostrados; mais de um quando a tela é a de todas as peças */
  readonly lugares = input.required<string[]>();
  protected readonly rotulo = rotulo; protected readonly tom = tom; protected readonly entre = entre; protected readonly soReserva = soReserva; protected readonly min = Math.min;
  protected readonly ordens: [OrdemCand, string][] = ORDENS;
  protected readonly so = signal(false); protected readonly minimo = signal<number | null>(null); protected readonly fonte = signal<'' | 'unicos' | 'anuncios'>('');
  protected readonly varios = computed(() => this.lugares().length > 1);
  protected readonly todas = computed(() => { const l = this.lugares(); const n = this.mais(); return [...this.m.todos(), ...this.m.presas().filter((k) => n.includes(k.id))].filter((k) => l.includes(k.slot)); });
  /** peças que só entram na lista por fazerem parte de um plano */
  readonly mais = input<string[]>([]);
  protected readonly vis = computed(() => {
    const melhores = this.front() ? fronteira(this.todas().map((k) => this.m.oferta(k))) : null, q = this.minimo(), f = this.fonte(), teto = this.m.filtros().teto, max = teto > 0 ? this.m.emDivine([teto, this.m.filtros().moeda, '']) : null;
    return this.m.ordena(this.todas().filter((k) => (!melhores || melhores.has(k.id)) && (!this.so() || (k.ganho > 0.05 && !k.c.op[0].veredito.quebra.length)) && (q == null || k.ganho >= q) && (!f || (f === 'unicos') === !!k.media) && (max == null || k.divine == null || k.divine <= max * 1.0001)));
  });
  /** as peças do plano recomendado: o destaque da lista acompanha o plano, para a tela dizer uma coisa só */
  readonly doPlano = input<string[]>([]);
  protected readonly selos = computed(() => { const d = this.m.destaques(this.vis()), l = this.doPlano(); return !l.length ? d : { ...Object.fromEntries(Object.entries(d).filter(([, v]) => v !== 'Recomendada')), ...Object.fromEntries(l.map((x) => [x, 'Recomendada'])) } as Record<string, string>; });
  protected readonly quantos = linkedSignal({ source: this.lugares, computation: () => 60 });
  readonly abre = input<{ id: string } | null>(null);
  protected readonly visto = linkedSignal(() => this.abre()?.id ?? '');
  protected readonly atual = computed((): Cand | null => this.vis().find((k) => k.id === this.visto()) ?? this.vis()[0] ?? null);
  /** a coluna do meio segue o objetivo escolhido; o DPS do jogo é o mais comum */
  protected readonly principal = computed(() => principalDe(this.loja.objetivo(), this.todas()[0].c.antes, this.loja.naLuta() == null ? 'DPS' : 'DPS na luta'));
  protected readonly razoes = computed(() => { const k = this.atual(); return k ? porques(k.c, this.loja.objetivo(), this.m.analise(k.slot)) : null; });
  protected readonly front = signal(false);
  protected rotuloDe(k: Cand): { nome: string; diz: string; alerta: boolean; ganho: boolean } | null {
    const c = this.m.classe(k); if (c === 'equivalente' || c === 'downgrade') return null;
    return { nome: CLASSES[c].nome, diz: c === 'condicionado' ? (k.troca ? `Piora ${k.troca}` : `Desliga ${k.c.op[0].perde.join(', ')}`) : CLASSES[c].diz, alerta: c === 'condicionado' || c === 'situacional', ganho: c === 'significativo' };
  }
  protected readonly detalhe = signal(false);
  protected abreDetalhe(onde: HTMLElement): void { this.detalhe.update((x) => !x); if (this.detalhe()) setTimeout(() => onde.scrollIntoView({ block: 'nearest', behavior: this.loja.aj().animar ? 'smooth' : 'auto' })); }
  protected porDivine(k: Cand): string { return k.divine && k.divine >= 1 && k.ganho > 0.05 && !k.troca ? pct(k.ganho / k.divine, 2) : ''; }
  protected readonly guardou = (): string => 'Guardada no histórico.';

  protected fora(c: Comparacao): string[] { return c.naoCalculado.filter((x) => !c.item.naoLidas.includes(x)); }
  /** Preço pequeno em divine fica ilegível: aí vale em Exalted Orb, pela cotação do dia. */
  protected preco(c: Comparacao): { n: string; v: number } | null { const p = c.preco, e = this.loja.e().mercado?.porDivine['exalted']; return !p ? null : p[1] === 'divine' && p[0] < 1 && e ? { n: 'Exalted Orb', v: p[0] * e } : { n: p[2], v: p[0] }; }
  /** Abaixo de 1 divine a divisão daria milhares por cento, que não ajudam a escolher. */
  protected custo(k: Cand): string { return k.divine && k.divine >= 1 && k.ganho > 0.05 && !k.troca ? `Cada Divine Orb gasto rende ${pct(k.ganho / k.divine, 2)}. O preço dela é de ${num(k.divine, 1)} divine.` : ''; }
  protected tecla(e: KeyboardEvent): void {
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key], l = this.vis().slice(0, this.quantos());
    if (!d || !l.length) return;
    e.preventDefault();
    const i = Math.min(l.length - 1, Math.max(0, l.findIndex((k) => k.id === this.atual()?.id) + d));
    this.visto.set(l[i].id);
    (e.currentTarget as HTMLElement).querySelectorAll('[role=option]')[i]?.scrollIntoView({ block: 'nearest' });
  }
  protected limpa(): void { void this.loja.tenta('melhora.tira', { id: null }); }
  protected usa(k: Cand): void { void this.loja.tenta('build.veste', { slot: k.slot, raw: k.c.raw }, '', () => `${k.c.item.nomePt} entrou na build. Dá para desfazer em Builds salvas.`); }
  protected copia(k: Cand): void { void this.loja.copia(k.c.raw, 'Copiada. Dá para colar no Path of Building.'); }
  protected async noSite(k: Cand): Promise<void> {
    if (!k.media) { await this.loja.tenta('mercado.peca', { raw: k.c.raw, para: 'melhorar', slot: k.slot }, 'Abrindo esta peça no mercado'); return; }
    const r = await this.loja.tenta('preco.link', { filtro: { props: [], linhas: [], categoria: null, base: k.c.item.base, raridade: 'unique', nome: k.c.item.nome, numeros: [], identificado: '', corrupted: 'nao', mirrored: '', sanctified: '', venda: 'securable', moeda: '', desde: '' } });
    if (r) await this.m.abre({ slot: k.slot, link: r.link }, 'site');
  }
}
