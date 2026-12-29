// Os quadros do Conselheiro da Forja: os planos de compra, onde o dinheiro para de render, como corrigir a build e o que foi calculado.
// Nenhum calcula nada: os números chegam prontos do processo principal, e as frases de shared/explica.ts.
import { Abrindo } from '../shared/abrindo';
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, output } from '@angular/core';
import { rotulo } from '../../../../shared/constantes';
import { semEfeito, type Achado } from '../../../../shared/diagnostico';
import { comparaPlanos, divines, explicaPlano, ondeParar, PLANOS } from '../../../../shared/explica';
import type { Curva, Efeito, Montado, PlanoBusca, PlanoCompra } from '../../../../shared/tipos';
import { num, NumPipe, pct, PctPipe, tom } from '../core/formato';
import { Conselheiro, FUNDO } from '../core/conselheiro';
import { Loja } from '../core/loja';
import { Melhoria, principalDe } from '../core/melhoria';
import { Arte, Moeda } from '../shared/arte';
import { Icone } from '../shared/icone';

const OnPush = ChangeDetectionStrategy.OnPush;

/** Os planos lado a lado, e o porquê do escolhido embaixo. */
@Component({
  selector: 'f-planos-compra', changeDetection: OnPush, imports: [Arte, Icone, Moeda, NumPipe, PctPipe],
  template: `<header><h2>{{ titulo() }}</h2><ng-content select="[cab]" /></header>
    <div class="grade" role="listbox" [attr.aria-label]="titulo()">@for (p of l(); track p.nome) {
      <button type="button" class="plano" role="option" [attr.aria-selected]="p === visto()" (click)="qual.set(p.nome)">
        <span class="alto"><b>{{ planos[p.nome].nome }}</b><strong class="num" [class]="tom(p.ganho)">{{ p.ganho | pct }}</strong></span><small class="aux">{{ planos[p.nome].diz }}</small>
        <span class="pecas">@for (id of p.ids; track id) { @if (c.cand(id); as x) { <span class="p"><f-arte class="caixinha" [peca]="x.k.c.item" [t]="40" /><span class="tx"><b class="corta" [class]="x.k.c.item.rar">{{ x.k.c.item.nomePt || x.k.c.item.basePt }}</b><small class="corta">{{ rotulo(x.slot) }}</small></span><span class="num aux">{{ divines(x.k.divine) }}</span></span> } }</span>
        <span class="pe num"><span class="tot"><f-moeda n="Divine Orb" [so]="true" [t]="20" />{{ p.custo ?? 0 | num: (p.custo ?? 0) < 10 ? 1 : 0 }}</span><span>{{ principal(p) }}</span><span>EHP {{ p.medidas.ehp ?? 0 | pct }}</span></span></button> }</div>
    @if (visto(); as p) { @let e = explica(); <section class="porque" [attr.aria-label]="'Por que o plano ' + planos[p.nome].nome">
      <div><h3>O que muda na build</h3><ul>@for (x of e.bom; track $index) { <li class="sim">{{ x }}</li> }@for (x of e.ruim; track $index) { <li class="nao">{{ x }}</li> }</ul></div>
      @if (e.junto.length) { <div><h3>O papel de cada peça</h3><ul>@for (x of e.junto; track $index) { <li>{{ x }}</li> }</ul></div> }
      @if (e.ordem) { <p>{{ e.ordem }}</p> }
      <div class="fila">@for (id of p.ids; track id) { @if (c.cand(id); as x) { <button class="bt" (click)="abre.emit(x.k.id)"><f-icone n="lupa" [t]="14" />Ver {{ x.k.c.item.nomePt || x.k.c.item.basePt }}</button> } }</div></section> }
    @for (x of compara(); track $index) { <p class="aux">{{ x }}</p> }`,
  host: { class: 'quadro' },
  styles: `:host { container-type: inline-size; } .grade { display: grid; gap: 10px; grid-template-columns: minmax(0, 1fr); } @container (min-width: 720px) { .grade { grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); } }
    .plano { display: grid; gap: 7px; align-content: start; grid-template-rows: auto auto 1fr auto; padding: 12px 14px; border: 1px solid var(--linha-2); border-radius: var(--raio); background: var(--fundo-2); color: var(--texto); text-align: left; &:hover { border-color: var(--linha-3); } &[aria-selected='true'] { border-color: var(--borda-ouro); background: var(--marcado); } > small { min-height: 2.6em; } }
    .alto { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; b { font-size: 16px; font-weight: 600; color: var(--titulo); } strong { font-size: 22px; font-weight: 700; } } .pecas { display: grid; gap: 6px; align-content: start; } .p { display: flex; align-items: center; gap: 10px; min-width: 0; > .num { white-space: nowrap; } } .tx { display: grid; flex: 1; min-width: 0; line-height: 1.25; b { font-weight: 500; font-size: 14px; } small { color: var(--fraco); font-size: 12px; } }
    .pe { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 14px; padding-top: 8px; border-top: 1px solid var(--linha); color: var(--texto-2); font-size: 13.5px; } .tot { display: flex; align-items: center; gap: 6px; font-weight: 600; color: var(--titulo); font-size: 15px; }
    .porque { display: grid; gap: 12px 30px; margin: 14px 0 8px; > p { max-width: 90ch; } @container (min-width: 760px) { grid-template-columns: repeat(2, minmax(0, 1fr)); > p, > .fila { grid-column: 1 / -1; } } } h3 { font-size: 13px; color: var(--texto-2); font-weight: 600; margin: 0 0 5px; } ul { display: grid; gap: 5px; } .sim { color: var(--ganho); } .nao { color: var(--perda); }`,
})
export class PlanosCompra {
  protected readonly c = inject(Conselheiro); private readonly loja = inject(Loja);
  protected readonly planos = PLANOS; protected readonly rotulo = rotulo; protected readonly tom = tom; protected readonly divines = divines;
  readonly l = input.required<PlanoCompra[]>(); readonly titulo = input('Planos de compra'); /** compara cada plano com o mais barato que ele */ readonly degrau = input(false);
  readonly abre = output<string>();
  protected readonly qual = linkedSignal<PlanoCompra[], string>({ source: this.l, computation: (l, a) => (a && l.some((x) => x.nome === a.value) ? a.value : l.find((x) => x.nome === 'recomendado')?.nome ?? l[0]?.nome ?? '') });
  protected readonly visto = computed(() => this.l().find((x) => x.nome === this.qual()) ?? null);
  protected readonly explica = computed(() => explicaPlano(this.visto()!, this.loja.objetivo(), this.c.nome));
  protected readonly compara = computed(() => (this.degrau() ? comparaPlanos(this.l()) : []));
  protected principal(p: PlanoCompra): string { const o = principalDe(this.loja.objetivo(), p.antes); return o.id === 'ehp' ? `DPS ${pct(p.medidas.dps ?? 0)}` : `${o.nome} ${o.id === 'dps' || p.medidas[o.id] == null ? pct(p.medidas.dps ?? 0) : o.dif(p.antes, p.novo).replace(` ${o.nome}`, '')}`; }
}

/** Quanto cada quantia a mais ainda rende, e a partir de onde quase não ajuda. */
@Component({
  selector: 'f-degraus', changeDetection: OnPush, imports: [NumPipe, PctPipe],
  template: `<header><h2>Quanto o dinheiro ainda rende</h2></header>
    <table class="num zebra"><thead><tr><th>Gastando</th><th class="n">Peças</th><th class="n">Ganho</th><th class="barra" aria-hidden="true"></th><th class="n">Cada Divine a mais rende</th></tr></thead><tbody>
      @for (x of linhas(); track x.custo) { <tr [class.ouro]="x.custo === para()?.custo"><td>{{ divines(x.custo) }}</td><td class="n">{{ x.n }}</td><td class="n"><b class="ganho">{{ x.ganho | pct }}</b></td><td class="barra" aria-hidden="true"><span [style.width.%]="x.parte"></span></td><td class="n">@if (x.cada != null) { {{ x.cada | num: 2 }} pontos } @else { <span class="aux">primeira compra</span> }</td></tr> }</tbody></table>
    @if (para(); as p) { <p>Com {{ divines(p.custo) }} você já tem {{ parte(p.ganho) }}% do maior ganho achado. Daí em diante, guardar a currency costuma valer mais do que gastar.</p> }
    <p class="aux">Só conta o que está na Forja: os únicos com preço médio e os anúncios que você trouxe. Não é o melhor do mercado inteiro.</p>`,
  host: { class: 'quadro' },
  styles: `.barra { width: 26%; } td.barra span { display: block; height: 8px; border-radius: 2px; background: var(--ouro); } tr.ouro td { background: var(--marcado); } p { max-width: 90ch; margin-top: 8px; }`,
})
export class Degraus {
  readonly l = input.required<Montado['degraus']>(); protected readonly divines = divines;
  protected readonly para = computed(() => ondeParar(this.l()));
  protected parte(g: number): string { return num((g / this.l().at(-1)!.ganho) * 100); }
  protected readonly linhas = computed(() => { const l = this.l(), topo = l.at(-1)?.ganho ?? 1, t = l.map((x, i) => ({ ...x, parte: (x.ganho / topo) * 100, cada: i ? (x.ganho - l[i - 1].ganho) / Math.max(0.05, x.custo - l[i - 1].custo) : null })); return t.length <= 9 ? t : t.filter((x, i) => i === 0 || i === t.length - 1 || x.custo === this.para()?.custo || i % Math.ceil(t.length / 7) === 0); });
}

/** Onde procurar o que falta. Cada lugar já foi montado e calculado junto; a pesquisa é uma por clique. */
@Component({
  selector: 'f-compensa', changeDetection: OnPush, imports: [Arte, Icone],
  template: `@let r = c.compensado()!.r; @if (r.falta.length) { <p>Falta repor {{ falta() }}.</p> }
    @if (r.lugares.length) { <table class="num zebra"><thead><tr><th>Onde repor</th><th class="n">Ganho{{ dupla() ? ' das duas juntas' : '' }}, estimado</th><th>O que procurar nela</th><th class="fino"></th></tr></thead><tbody>
      @for (x of r.lugares; track x.slot) { <tr [class.fraco]="x.quebra.length"><td><span class="fila"><f-arte class="caixinha" [peca]="m.peca(x.slot)" [t]="34" /><b>{{ rotulo(x.slot) }}</b></span></td>
        <td class="n">@if (x.quebra.length) { <span class="aux">não basta: {{ x.quebra[0] }}</span> } @else { <b [class]="tom(x.ate)">{{ x.de > 0 && x.de < x.ate ? pct(x.de) + ' a ' + pct(x.ate) : 'até ' + pct(x.ate) }}</b> }</td><td class="aux">{{ x.linhas.join('; ') }}</td>
        <td class="fino">@if (!x.quebra.length && x.plano; as p) { <button class="bt" [class.prim]="$first" [disabled]="!!loja.ocupado()" (click)="busca.emit({ slot: x.slot, plano: x.plano! })"><f-icone n="lupa" [t]="14" />{{ m.direto() ? 'Buscar' : 'Abrir' }}</button> }</td></tr> }</tbody></table>
      <p class="aux">Estimativa com raras montadas pela Forja, do tier médio ao melhor. O preço só aparece com os anúncios, e aí o plano é refeito com as peças de verdade.</p> }
    @if (r.semSaida) { <p class="alerta">{{ r.semSaida }}</p> }`,
  styles: `:host { display: grid; gap: 8px; margin-top: 8px; } .fila { flex-wrap: nowrap; }`,
})
export class CompensaTela {
  /** repõe o que uma peça tira, e não um ponto fraco da build */ readonly dupla = input(false);
  protected readonly c = inject(Conselheiro); protected readonly m = inject(Melhoria); protected readonly loja = inject(Loja); protected readonly rotulo = rotulo; protected readonly tom = tom; protected readonly pct = pct;
  readonly busca = output<{ slot: string; plano: PlanoBusca }>();
  protected readonly falta = computed(() => this.c.compensado()!.r.falta.map((x) => `${num(x.n)}${x.un} de ${x.nome.toLowerCase()}`).join(' e '));
}

/** As peças fortes que sozinhas seriam reprovadas. */
@Component({
  selector: 'f-presas', changeDetection: OnPush, imports: [Arte, CompensaTela, PctPipe],
  template: `<header><h2>Fortes, mas só acompanhadas</h2></header><p class="aux">Dariam mais do que o melhor plano, e sozinhas deixam a build abaixo de um mínimo. A Forja pode dizer que outra troca repõe o que elas tiram.</p>
    @for (x of l(); track x.id) { @if (c.cand(x.id); as k) { <article><f-arte class="caixinha" [peca]="k.k.c.item" [t]="44" /><div class="cresce"><b [class]="k.k.c.item.rar">{{ k.k.c.item.nomePt || k.k.c.item.basePt }}</b> <b class="ganho num">{{ x.ganho | pct }}</b><p class="aux">{{ rotulo(k.slot) }}, {{ divines(k.k.divine) }}. {{ x.quebra.join('. ') }}.</p></div>
      <button class="bt" [disabled]="!!c.fazendo()" (click)="procura.emit({ de: x.id, slot: k.slot, raw: k.k.c.raw })">Onde repor</button></article>
      @if (c.compensado()?.de === x.id) { <f-compensa [dupla]="true" (busca)="busca.emit($event)" /> } } }`,
  host: { class: 'quadro' },
  styles: `article { display: flex; align-items: center; gap: 12px; padding: 8px 0; border-top: 1px solid var(--linha); &:first-of-type { margin-top: 8px; } .cresce { min-width: 0; } }`,
})
export class Presas {
  protected readonly c = inject(Conselheiro); protected readonly rotulo = rotulo; protected readonly divines = divines;
  readonly l = input.required<Montado['presas']>(); readonly procura = output<{ de: string; slot: string; raw: string }>(); readonly busca = output<{ slot: string; plano: PlanoBusca }>();
}

/** O que o diagnóstico achou, com o caminho para resolver. */
@Component({
  selector: 'f-corrige', changeDetection: OnPush, imports: [Abrindo, Arte, CompensaTela, PctPipe],
  template: `<section class="quadro"><header><h2>O que corrigir</h2></header>
      @for (a of l(); track a.id) { <article><span class="marca" [class.perda]="a.tipo === 'falha'" [class.alerta]="a.tipo === 'fraco'">{{ a.tipo === 'falha' ? 'Não funciona' : a.tipo === 'fraco' ? 'Ponto fraco' : 'Sobra' }}</span><div class="cresce"><b>{{ a.nome }}</b><p>{{ a.prova }}</p></div>
        @if (a.pede?.length) { <button class="bt" [disabled]="!!c.fazendo() || parado()" [title]="parado() ? 'Espere a análise das peças terminar' : ''" (click)="corrige.emit(a)">Onde corrigir</button> }</article>
        @if (c.compensado()?.de === a.id) { <f-compensa (busca)="busca.emit($event)" /> } } @empty { <p>A conta não achou nada fraco, faltando ou sobrando nesta build.</p> }</section>
    <section class="quadro"><header><h2>Atributos que não mudam nada</h2></header>
      @if (gastos().length) { <table class="zebra"><thead><tr><th>Peça</th><th>Linhas sem efeito na conta</th></tr></thead><tbody>@for (g of gastos(); track g.slot) { <tr><td><span class="fila"><f-arte class="caixinha" [peca]="m.peca(g.slot)" [t]="34" /><b>{{ rotulo(g.slot) }}</b></span></td><td>{{ g.l.join('; ') }}</td></tr> }</tbody></table>
        <p class="aux">Medido tirando a linha da peça e refazendo a conta. Resistência que sobra e atributo que nada pede entram aqui; Espírito e atributo que algo usa, não. Uma linha ainda pode servir para algo que a conta não vê.</p> } @else { <p class="aux">{{ parado() ? 'Medindo cada peça.' : 'Todas as linhas das suas peças mudam alguma coisa na conta.' }}</p> }</section>
    <section class="quadro"><header><h2>O que faz esta build crescer</h2></header>
      @if (cresce(); as x) { <div class="cols"><div><h3>Rende agora</h3><ul>@for (y of x.sim; track $index) { <li><span>{{ y.pt }}</span><b class="ganho num">{{ y.g | pct }}</b></li> } @empty { <li>Nenhum dos aumentos testados mexe no seu objetivo.</li> }</ul></div>
        <div><h3>Não muda nada</h3><p class="aux">{{ x.nao.join('; ') || 'Tudo que foi testado muda alguma coisa.' }}</p></div></div><p class="aux">Cada aumento foi testado sozinho, com a build inteira recalculada.</p> } @else if (falha()) { <f-abrindo [erro]="falha()" (denovo)="denovo.emit()" /> } @else { <p class="aux">Testando um aumento de cada vez.</p> }</section>`,
  styles: `:host { display: grid; gap: 12px; container-type: inline-size; } article { display: flex; align-items: flex-start; gap: 14px; padding: 9px 0; border-top: 1px solid var(--linha); &:first-of-type { border-top: 0; } > .marca { min-width: 92px; text-align: center; } b { color: var(--titulo); font-weight: 600; } .cresce { min-width: 0; } p { max-width: 90ch; } } .cols { display: grid; gap: 14px 34px; @container (min-width: 760px) { grid-template-columns: repeat(2, minmax(0, 1fr)); } } h3 { font-size: 13px; color: var(--texto-2); font-weight: 600; margin: 0 0 5px; } ul { display: grid; gap: 4px; } .cols li { display: flex; justify-content: space-between; gap: 12px; } .fila { flex-wrap: nowrap; } p.aux { margin-top: 8px; max-width: 96ch; }`,
})
export class Corrige {
  protected readonly c = inject(Conselheiro); protected readonly m = inject(Melhoria); protected readonly rotulo = rotulo;
  readonly l = input.required<Achado[]>(); readonly lugares = input.required<string[]>(); readonly parado = input(false); readonly passos = input<(Efeito & { g: number })[] | null>(null);
  readonly falha = input(''); readonly denovo = output();
  readonly corrige = output<Achado>(); readonly busca = output<{ slot: string; plano: PlanoBusca }>();
  protected readonly gastos = computed(() => this.lugares().flatMap((slot) => { const a = this.m.analise(slot), l = (a?.minhas ?? []).filter((x) => semEfeito(x, a!.antes)).map((x) => x.pt || x.t); return l.length ? [{ slot, l }] : []; }));
  protected readonly cresce = computed(() => { const l = this.passos(); return l && { sim: l.filter((x) => x.g > 0.05).sort((a, b) => b.g - a.g).slice(0, 8).map((x) => ({ pt: x.pt || x.t, g: x.g })), nao: l.filter((x) => Math.abs(x.g) <= 0.05).slice(0, 14).map((x) => x.pt || x.t) }; });
}

const FORMA: Record<Curva['tipo'], string> = { reta: 'rende igual em qualquer valor', cai: 'cada ponto a mais rende menos', para: 'para de render', salta: 'salta' };
/** O que foi calculado, o que ficou de fora e com que critério. */
@Component({
  selector: 'f-detalhes-conselho', changeDetection: OnPush, imports: [NumPipe],
  template: `@let x = r(); 
    <dl class="par"><dt>Peças na disputa</dt><dd>{{ x.opcoes | num }}</dd><dt>Conjuntos possíveis</dt><dd>{{ x.possiveis | num }}</dd><dt>Conjuntos calculados inteiros</dt><dd>{{ x.calculados | num }} em {{ x.ms / 1000 | num: 1 }} s</dd><dt>Reprovados por quebrar um mínimo</dt><dd>{{ x.reprovados | num }}</dd><dt title="Nenhum outro conjunto ganha destes em dano, defesa e preço ao mesmo tempo">Que ninguém supera em tudo</dt><dd>{{ x.naFronteira | num }}</dd><dt>Profundidade</dt><dd>{{ fundo[c.fundo()].nome }}. {{ fundo[c.fundo()].diz }}</dd></dl>
    <p class="aux">Os conjuntos que não foram calculados ficaram de fora por uma previsão feita com as trocas sozinhas. A previsão só escolhe o que calcular: nenhum número desta tela vem dela.</p>
    @if (curvas().length) { <h3>Quanto cada atributo rende conforme o valor</h3><table class="num zebra"><thead><tr><th>Atributo</th><th>Peça</th><th>Do menor ao maior valor</th><th>Como se comporta</th></tr></thead><tbody>@for (k of curvas(); track $index) { <tr><td>{{ k.c.pt }}</td><td>{{ rotulo(k.slot) }}</td><td>{{ pontos(k.c) }}</td><td>{{ forma(k.c) }}</td></tr> }</tbody></table> }`,
  styles: `:host { display: grid; gap: 10px; padding: 8px 0; } .par { max-width: 760px; } h3 { margin-top: 6px; } p { max-width: 92ch; }`,
})
export class DetalhesConselho {
  protected readonly c = inject(Conselheiro); private readonly m = inject(Melhoria); protected readonly fundo = FUNDO; protected readonly rotulo = rotulo;
  readonly r = input.required<Montado>(); readonly lugares = input.required<string[]>();
  protected readonly curvas = computed(() => this.lugares().flatMap((slot) => (this.m.analise(slot)?.curvas ?? []).map((c) => ({ slot, c }))));
  protected pontos(c: Curva): string { return c.pontos.map((p) => `${num(p.v, 1)}: ${pct(p.g)}`).join('; '); }
  protected forma(c: Curva): string { return FORMA[c.tipo] + (c.em == null ? '' : c.tipo === 'para' ? ` a partir de ${num(c.em, 1)}` : ` em ${num(c.em, 1)}`); }
}
