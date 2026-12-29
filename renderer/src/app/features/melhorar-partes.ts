// Os quadros de Melhorar uma peça. Cada um mostra uma parte da análise; nenhum calcula nada.
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { rotulo } from '../../../../shared/constantes';
import type { Achado } from '../../../../shared/diagnostico';
import { MEDIDAS, medida, medidasDe } from '../../../../shared/objetivos';
import type { Conselho, Prioridade } from '../../../../shared/recomenda';
import type { AnaliseSlot, Medida, Medidas, ModMedido, Papel, Peca, PlanoBusca } from '../../../../shared/tipos';
import { num, NumPipe, pct, PctPipe, sinal, tom } from '../core/formato';
import { Loja } from '../core/loja';
import { CURTO, Melhoria } from '../core/melhoria';
import { Arte } from '../shared/arte';
import { Icone } from '../shared/icone';
import { ColOrdem, Ordem } from '../shared/tabela';
import { conta } from '../../../../shared/texto';

const OnPush = ChangeDetectionStrategy.OnPush;
const mostra = (id: Medida, v: Medidas): string => { const x = v[id] ?? 0; return Math.abs(x) < 0.05 ? '' : medida(id).escala === 'pontos' ? sinal(x) : pct(x); };

/** O que fazer, em uma frase e o porquê. Um por tela. */
@Component({
  selector: 'f-conselho', changeDetection: OnPush, imports: [Arte],
  template: `@let c = conselho(); <f-arte class="caixinha" [peca]="peca()" [t]="76" />
    <div class="tx"><span class="aux">{{ c.estimado ? 'Recomendação da Forja, estimada sem anúncio' : 'Recomendação da Forja, calculada com a peça inteira' }}</span><h2>{{ c.titulo }}</h2><p>{{ c.texto }}</p></div><ng-content />`,
  host: { class: 'quadro', '[class.alerta]': "conselho().tipo === 'condicionado'", '[class.quieto]': "conselho().tipo === 'nada'" },
  styles: `:host { display: flex; flex-wrap: wrap; align-items: center; gap: 14px 18px; border-color: var(--borda-ouro); } :host(.quieto) { border-color: var(--linha); } :host(.alerta) { border-color: var(--alerta-l); } .tx { flex: 1 1 320px; min-width: 0; display: grid; gap: 3px; h2 { font-size: 19px; line-height: 1.25; } p { max-width: 82ch; color: var(--texto); } }`,
})
export class QuadroConselho { readonly conselho = input.required<Conselho>(); readonly peca = input<Peca | null>(null); }

/** A ordem em que vale gastar. O que já tem preço e o que é estimativa ficam em colunas separadas. */
@Component({
  selector: 'f-primeiro', changeDetection: OnPush, imports: [Arte, PctPipe],
  template: `<header><h2>O que melhorar primeiro</h2>@if (faltam()) { <span class="aux" role="status">{{ faltam() }}</span> }</header>
    <table class="num zebra"><thead><tr><th>Peça</th><th class="n">Já à venda</th><th>Investimento</th><th class="n">Rara possível, estimada</th><th class="fino"></th></tr></thead><tbody>
      @for (p of l(); track p.slot) { <tr [class.fraco]="!p.vale"><td><span class="quem"><f-arte class="caixinha" [peca]="m.peca(p.slot)" [t]="38" /><span><b>{{ rotulo(p.slot) }}</b><small class="aux">{{ p.porque }}</small></span></span></td>
        <td class="n">@if (p.confirmado; as c) { <b class="ganho">{{ c.ganho | pct }}</b><small class="aux bl">{{ c.nome }}</small> } @else { <span class="aux">nenhuma</span> }</td><td>{{ gasto(p) }}</td>
        <td class="n">@if (p.ate > 0) { <b [class]="tom(p.ate)">{{ p.de > 0 ? faixa(p) : 'até ' + (p.ate | pct) }}</b> } @else { <span class="aux">não supera a sua</span> }</td>
        <td class="fino"><span class="fila"><button class="bt" (click)="abre.emit(p.slot)">Ver</button>@if (p.vale && m.analise(p.slot)?.planos?.[0]; as q) { <button class="bt" [class.prim]="$first" [disabled]="!!loja.ocupado()" [title]="q.porque" (click)="busca.emit({ slot: p.slot, plano: q })">{{ m.direto() ? 'Buscar' : 'Abrir busca' }}</button> }</span>@if (trazidos()[p.slot]; as n) { <small class="aux bl">{{ n === 1 ? '1 anúncio' : n + ' anúncios' }}</small> }</td></tr> } @empty { <tr><td colspan="5" class="fraco">{{ faltam() || 'Nenhuma peça para comparar.' }}</td></tr> }</tbody></table>
    <p class="aux">"Já à venda" é um único pelo preço médio do poe.ninja ou um anúncio que você trouxe, calculado inteiro na build. "Rara possível" é uma peça montada pela Forja, do tier médio ao valor mais alto: mostra onde há espaço para ganhar, e não garante que exista uma à venda.</p>`,
  host: { class: 'quadro' },
  styles: `.quem { display: flex; align-items: center; gap: 11px; > span { display: grid; min-width: 0; } b { color: var(--titulo); font-weight: 600; } small { line-height: 1.3; } } .fino .fila { flex-wrap: nowrap; gap: 6px; } .bl { display: block; max-width: 190px; margin-left: auto; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } p { max-width: 96ch; margin-top: 8px; }`,
})
export class Primeiro {
  protected readonly m = inject(Melhoria); protected readonly rotulo = rotulo; protected readonly tom = tom;
  readonly l = input.required<Prioridade[]>(); readonly faltam = input(''); readonly abre = output<string>(); readonly busca = output<{ slot: string; plano: PlanoBusca }>();
  protected readonly loja = inject(Loja);
  protected readonly trazidos = computed(() => { const r: Record<string, number> = {}; for (const x of this.m.busca().itens) r[x.slot] = (r[x.slot] ?? 0) + 1; return r; });
  protected faixa(p: Prioridade): string { return `${pct(p.de)} a ${pct(p.ate)}`; }
  protected gasto(p: Prioridade): string { const c = p.confirmado; return c ? (c.divine == null ? 'sem preço' : c.divine >= 1 ? `${num(c.divine, 1)} Divine` : 'menos de 1 Divine') : p.vale ? 'só com os anúncios' : ''; }
}

/** O que está fraco, faltando ou sobrando, com a conta que prova. */
@Component({
  selector: 'f-diagnostico', changeDetection: OnPush,
  template: `<header><h2>Diagnóstico da build</h2></header>
    <ul>@for (a of l(); track a.id) { <li><span class="marca" [class.perda]="a.tipo === 'falha'" [class.alerta]="a.tipo === 'fraco'">{{ a.tipo === 'falha' ? 'Não funciona' : a.tipo === 'fraco' ? 'Ponto fraco' : 'Sobra' }}</span><span><b>{{ a.nome }}</b> {{ a.prova }}</span></li> }
      @empty { <li><span>A conta não achou nada fraco, faltando ou sobrando nesta build.</span></li> }</ul>`,
  host: { class: 'quadro' },
  styles: `ul { display: grid; gap: 8px; } li { display: grid; grid-template-columns: 104px minmax(0, 1fr); gap: 12px; align-items: baseline; .marca { justify-self: start; } > span:only-child { grid-column: 1 / -1; } b { color: var(--titulo); font-weight: 600; display: block; } }`,
})
export class Diagnostico { readonly l = input.required<Achado[]>(); }

/** O que a build precisa que a peça nova traga, o que rende e o que dá para perder. */
@Component({
  selector: 'f-precisa', changeDetection: OnPush, imports: [PctPipe],
  template: `<header><h2>O que esta build pede aqui</h2></header>
    <div class="cols">
      <div><h3>Sem a peça de hoje</h3><p>{{ semPeca() }}</p>
        <h3>A nova precisa trazer</h3>@if (precisa().length) { <ul>@for (e of precisa(); track e.id) { <li><b>{{ e.nome }}</b> {{ diz(e.falta) }}{{ e.un }}@if (!e.busca) { <span class="aux"> (conferido quando a peça chega)</span> }</li> }</ul> } @else { <p>Nada obrigatório: as outras peças seguram resistências e atributos.</p> }
        @if (custa(); as c) { <p class="aux">{{ c }}</p> }</div>
      <div><h3>O que mais rende</h3><ul class="n2">@for (m of rendem(); track $index) { <li><span>{{ m.pt || m.t }}@if (m.tem) { <span class="aux"> (a sua já tem)</span> }</span><b class="ganho num">{{ m.cheio | pct }}</b></li> } @empty { <li>Nenhum atributo possível aqui melhora o seu objetivo.</li> }</ul></div>
      <div><h3>O que a sua pode perder</h3><ul class="n2">@for (l of perde(); track $index) { <li><span>{{ l.pt || l.t }}</span><span class="aux num">{{ l.ganho < 0.05 ? 'não rende' : pct(l.ganho) }}</span></li> } @empty { <li>Tudo que ela tem rende nesta build.</li> }</ul></div>
    </div>`,
  host: { class: 'quadro' },
  styles: `:host { container-type: inline-size; } .cols { display: grid; gap: 14px 30px; grid-template-columns: minmax(0, 1fr); } @container (min-width: 760px) { .cols { grid-template-columns: repeat(3, minmax(0, 1fr)); } } h3 { font-size: 13px; color: var(--texto-2); margin: 0 0 5px; font-weight: 600; } p + h3, ul + h3 { margin-top: 12px; } ul { display: grid; gap: 4px; } .n2 li { display: flex; justify-content: space-between; gap: 12px; }`,
})
export class Precisa {
  private readonly loja = inject(Loja); protected readonly pct = pct; protected readonly diz = (n: number): string => num(n);
  readonly a = input.required<AnaliseSlot>();
  protected readonly precisa = computed(() => this.a().exige.filter((e) => e.falta > 0));
  protected readonly rendem = computed(() => this.a().mods.filter((m) => m.cheio > 0.1 && !m.especial && m.papel !== 'incompativel').sort((x, y) => y.cheio - x.cheio).slice(0, 6));
  protected readonly perde = computed(() => this.a().minhas.filter((l) => l.ganho < 0.5).slice(-5));
  protected readonly custa = computed(() => { const x = this.a(), m = x.melhor?.ganho; return x.semRestricao != null && m != null && x.semRestricao - m >= 1 ? `Sem essa exigência, a melhor rara possível daria ${pct(x.semRestricao)} em vez de ${pct(m)}.` : ''; });
  protected readonly semPeca = computed(() => {
    const x = this.a(), v = x.vSem, ids = [...new Set([...medidasDe(this.loja.objetivo()).map((m) => m.id), 'dps', 'ehp', 'vida', 'escudo', 'fogo', 'frio', 'raio', 'caos'] as Medida[])], l = ids.filter((k) => (v[k] ?? 0) <= -0.5).slice(0, 5).map((k) => `${(CURTO[k] ?? medida(k).nome)} ${mostra(k, v)}`);
    return [l.length ? `A build muda: ${l.join(', ')}.` : 'Nenhum número do seu objetivo cai.', x.sem.desligada ? 'A habilidade principal para de funcionar.' : '', x.perdeSem.length ? `Desliga ${x.perdeSem.join(', ')}.` : ''].filter(Boolean).join(' ');
  });
}

/** As pesquisas prontas. Cada uma procura uma coisa diferente; a primeira é a recomendada. */
@Component({
  selector: 'f-planos', changeDetection: OnPush, imports: [Icone, PctPipe],
  template: `<header><h2>Pesquisas para esta peça</h2>@if (!a().completa) { <span class="aux" role="status">Montando as outras.</span> }</header>
    @for (p of a().planos; track p.id) { <article><div class="cresce"><b>{{ p.nome }}</b><span class="aux num ate" title="Ganho da melhor rara que a Forja montou para esta pesquisa, com o valor do meio de cada tier">até {{ p.ganho | pct }}{{ outro(p) }}</span><p class="aux">{{ p.porque }}</p>
      @if (filtros()) { <details><summary>O que ela pede ao site</summary><ul>@for (f of p.filtros; track $index) { <li>{{ f }}</li> }</ul>@if (p.pesos.length) { <p class="aux">Peso de cada ponto: {{ pesos(p) }}.</p> }</details> }</div>
      <button class="bt" [class.prim]="$first" [disabled]="!!loja.ocupado()" (click)="procura.emit(p)"><f-icone n="lupa" [t]="14" />{{ m.direto() ? 'Buscar' : 'Abrir' }}</button>@if (m.direto()) { <button class="bt" [disabled]="!!loja.ocupado()" title="Abre a lista de anúncios numa janela" (click)="site.emit(p)">Ver no mercado</button> }</article> }
    @empty { <p class="fraco">Nenhuma pesquisa de rara vale a pena aqui agora.</p> }
    @if (a().deixadas.length) { <details><summary>{{ a().deixadas.length === 1 ? '1 estratégia ficou' : a().deixadas.length + ' estratégias ficaram' }} de fora</summary><ul>@for (d of a().deixadas; track $index) { <li><b>{{ d.nome }}.</b> {{ d.porque }}</li> }</ul></details> }`,
  host: { class: 'quadro' },
  styles: `article { display: flex; align-items: flex-start; gap: 14px; padding: 9px 0; border-top: 1px solid var(--linha); &:first-of-type { border-top: 0; padding-top: 0; } b { color: var(--titulo); font-weight: 600; } } .ate { margin-left: 10px; } summary { cursor: pointer; color: var(--fraco); padding: 3px 0; &:hover { color: var(--texto); } } ul { display: grid; gap: 3px; margin: 4px 0 6px; padding-left: 16px; list-style: disc; font-size: 13px; } .cresce { min-width: 0; }`,
})
export class Planos {
  protected readonly loja = inject(Loja);
  readonly a = input.required<AnaliseSlot>(); readonly filtros = input(false); readonly procura = output<PlanoBusca>(); readonly site = output<PlanoBusca>();
  protected readonly m = inject(Melhoria);
  protected outro(p: PlanoBusca): string { return Math.abs(p.geral - p.ganho) < 0.5 ? '' : ` nisso e ${pct(p.geral)} no objetivo todo`; }
  protected pesos(p: PlanoBusca): string { return p.pesos.slice(0, 8).map((x) => `${x.pt} vale ${num(x.peso, 2)}`).join('; ') + (p.pesos.length > 8 ? `; e mais ${p.pesos.length - 8}` : ''); }
}

const PAPEL: Record<Papel, [string, string]> = {
  obrigatorio: ['Obrigatório', 'Cobre algo que a build perde sem a peça de hoje'], prioritario: ['Prioritário', 'Rende pelo menos metade do que o melhor atributo rende'], desejavel: ['Desejável', 'Rende sozinho e também na peça já montada'],
  situacional: ['Situacional', 'Só rende em parte dos casos: sozinho, junto de outros, ou em algo fora do seu objetivo'], irrelevante: ['Pouco relevante', 'Não muda o seu objetivo'], incompativel: ['Incompatível', 'Piora o seu objetivo nesta build'],
};
/** Tudo que a análise mediu, para conferir. */
@Component({
  selector: 'f-detalhes-analise', changeDetection: OnPush, imports: [ColOrdem, NumPipe, PctPipe],
  template: `@let x = a(); <header><h2>Detalhes da análise</h2></header>
    <dl class="par"><dt>Habilidade da conta</dt><dd>{{ $any(loja.skill())?.pt || (x.antes.dps > 0 ? 'Ataque básico' : 'nenhuma') }}</dd><dt>Contra</dt><dd>{{ loja.cenario() }}</dd><dt>Atributos possíveis testados</dt><dd>{{ x.mods.length | num }}</dd><dt>Contas do Path of Building</dt><dd>{{ x.contas | num }} em {{ x.ms / 1000 | num: 1 }} s</dd>
      <dt>Peças calculadas neste espaço</dt><dd>{{ calculadas() }}</dd>@if (x.prova; as p) { <dt title="Correlação entre a soma de pontos que o site usa e o ganho calculado, em raras sorteadas. 1 seria acompanhar sempre">Os pontos acompanham a conta</dt><dd>{{ p.r | num: 2 }} de 1, em {{ p.n }} raras sorteadas</dd> }</dl>
    <h3>Atributos medidos</h3>
    <p class="aux">Valor do meio do melhor tier no nível {{ x.nivel }}, numa {{ x.basePt }} sem a peça de hoje. "Sozinho" é na peça lisa; "Com os outros", na peça já montada. A diferença mostra o retorno que cai ou a combinação que se multiplica.</p>
    <table class="num zebra"><thead><tr><th fOrd="nome" [ordem]="ordem">Atributo</th><th>Papel</th><th fOrd="liso" [ordem]="ordem" [numero]="true">Sozinho</th><th fOrd="cheio" [ordem]="ordem" [numero]="true">Com os outros</th>@for (m of colunas(); track m.id) { <th [fOrd]="m.id" [ordem]="ordem" [numero]="true">{{ curto(m.id) }}</th> }<th class="fino">Na busca</th></tr></thead><tbody>
      @for (r of ordem.poe(vista()).slice(0, tudo() ? 300 : 12); track $index) { <tr><td>{{ r.pt || r.t }}@if (r.tem) { <span class="aux"> (a sua tem)</span> }@if (r.especial) { <span class="marca" title="Não sai no sorteio comum">{{ r.especial === 'desecrated' ? 'desecrated' : 'Perfect Essence' }}</span> }<div class="aux">{{ resto(r) }}</div></td>
        <td><span class="marca" [class.ouro]="r.papel === 'obrigatorio' || r.papel === 'prioritario'" [class.perda]="r.papel === 'incompativel'" [title]="papeis[r.papel][1]">{{ papeis[r.papel][0] }}</span></td><td class="n" [class]="tom(r.liso)">{{ r.liso | pct }}</td><td class="n" [class]="tom(r.cheio)"><b>{{ r.cheio | pct }}</b></td>@for (m of colunas(); track m.id) { <td class="n" [class]="tom(r.vCheio[m.id] ?? 0)">{{ mostra(m.id, r.vCheio) }}</td> }
        <td class="fino">@if (r.ids.length === 1 && !r.especial) { <select class="papel" [attr.aria-label]="'Na busca: ' + (r.pt || r.t)" (change)="marca(r, $any($event.target).value)"><option value="conta" [selected]="uso(r) === 'conta'">pelo que rende</option><option value="exige" [selected]="uso(r) === 'exige'">obrigatório</option><option value="fora" [selected]="uso(r) === 'fora'">ignorar</option></select> } @else { <span class="aux" title="O site não tem um filtro só para este atributo">sem filtro</span> }</td></tr> }</tbody></table>
    <button class="leve" (click)="tudo.set(!tudo())">{{ tudo() ? 'Mostrar só os primeiros' : 'Mostrar os ' + vista().length }}</button>
    @if (x.sinergias.length) { <h3>Combinações que rendem mais juntas</h3><table class="num zebra"><thead><tr><th>Par</th><th class="n">Somados</th><th class="n">Juntos</th></tr></thead><tbody>@for (s of x.sinergias; track $index) { <tr><td>{{ s.a }} e {{ s.b }}</td><td class="n">{{ s.soA + s.soB | pct }}</td><td class="n"><b class="ganho">{{ s.junto | pct }}</b></td></tr> }</tbody></table> }
    @if (x.bases.length > 1) { <h3>Bases</h3><table class="num zebra"><thead><tr><th>Base</th><th class="n">Sem atributos</th><th class="n">Melhor rara possível</th></tr></thead><tbody>@for (b of x.bases; track b.nome) { <tr><td>{{ b.pt }}@if (b.minha) { <span class="aux"> (a sua)</span> }</td><td class="n">{{ b.liso | pct }}</td><td class="n">@if (b.ganho != null) { <b [class]="tom(b.ganho)">{{ b.ganho | pct }}</b> } @else { <span class="aux">não cobre o que falta</span> }</td></tr> }</tbody></table> }`,
  host: { class: 'quadro' },
  styles: `h3 { margin: 16px 0 6px; } .par { max-width: 560px; } p { max-width: 92ch; margin-bottom: 6px; } .papel { min-height: 26px; padding: 0 26px 0 8px; font-size: 12.5px; width: 132px; color: var(--fraco); } td .marca { margin-left: 6px; } td:nth-child(2) .marca { margin-left: 0; }`,
})
export class DetalhesAnalise {
  protected readonly loja = inject(Loja); private readonly m = inject(Melhoria);
  protected readonly tom = tom; protected readonly papeis = PAPEL; protected readonly mostra = mostra;
  readonly a = input.required<AnaliseSlot>();
  protected readonly tudo = this.m.tudoAberto;
  protected readonly ordem = new Ordem<ModMedido>({ nome: (r) => r.pt || r.t, liso: (r) => r.liso, cheio: (r) => r.cheio, ...Object.fromEntries(MEDIDAS.map((k) => [k.id, (r: ModMedido) => r.vCheio[k.id] ?? 0])) }, 'cheio');
  protected readonly vista = computed(() => this.a().mods.filter((x) => x.papel !== 'irrelevante' || this.tudo()));
  protected readonly colunas = computed(() => medidasDe(this.loja.objetivo()).slice(0, 4));
  protected curto(id: Medida): string { return CURTO[id] ?? medida(id).nome; }
  protected resto(r: ModMedido): string { const c = new Set<string>(this.colunas().map((x) => x.id)); return (Object.entries(r.v) as [Medida, number][]).filter(([k, x]) => !c.has(k) && k !== 'outras' && Math.abs(x) >= 0.05).sort((p, q) => Math.abs(q[1]) - Math.abs(p[1])).slice(0, 4).map(([k]) => `${this.curto(k)} ${mostra(k, r.v)}`).join(', '); }
  protected readonly calculadas = computed(() => { const x = this.a(), f = this.m.feitas()[x.slot], n = this.m.busca().itens.filter((i) => i.slot === x.slot).length; return `${conta(f?.testados ?? 0, 'único', 'únicos')} e ${conta(n, 'anúncio', 'anúncios')}`; });
  protected uso(r: ModMedido): 'conta' | 'exige' | 'fora' { const l = this.m.lugar(this.a().slot); return l.exige.includes(r.ids[0]) ? 'exige' : l.fora.includes(r.ids[0]) ? 'fora' : 'conta'; }
  protected marca(r: ModMedido, como: 'conta' | 'exige' | 'fora'): void {
    const id = r.ids[0], s = this.a().slot, l = this.m.lugar(s), sem = (y: string[]) => y.filter((z) => z !== id);
    if (this.uso(r) === como) return;
    const { [id]: _, ...minimos } = l.exigeMin ?? {};
    // numa gravação só: em duas, a segunda partiria do filtro de antes e traria a exigência de volta
    this.m.mudaLugar(s, { exige: como === 'exige' ? [...sem(l.exige), id].slice(-12) : sem(l.exige), fora: como === 'fora' ? [...sem(l.fora), id].slice(-80) : sem(l.fora), ...(como === 'exige' ? {} : { exigeMin: minimos }) });
  }
}

/** O que a troca não pode tirar da build. */
@Component({
  selector: 'f-restricoes', changeDetection: OnPush,
  template: `@let r = m.regras(); <b>Além disso</b>
    <label class="lin"><input type="checkbox" [checked]="r.atributos" (change)="m.mudaRegra({ atributos: !r.atributos })">Buscar só o que cobre os atributos que faltarem</label>
    <label class="lin"><input type="checkbox" [checked]="r.habilidades" (change)="m.mudaRegra({ habilidades: !r.habilidades })">Não desligar nenhuma habilidade</label>
    <label class="lin"><input type="checkbox" [checked]="r.vida" (change)="m.mudaRegra({ vida: !r.vida })">Não perder vida</label>
    @if (temEscudo()) { <label class="lin"><input type="checkbox" [checked]="r.escudo" (change)="m.mudaRegra({ escudo: !r.escudo })">Não perder escudo de energia</label> }
    <span class="fila"><label class="lin"><input type="checkbox" [checked]="r.defesa != null" (change)="m.mudaRegra({ defesa: r.defesa == null ? 5 : null })">Perder no máximo</label><input type="number" min="0" max="100" aria-label="Perda máxima de vida efetiva" [disabled]="r.defesa == null" [value]="r.defesa ?? 5" (change)="limite($any($event.target))"><span class="aux">% de EHP</span></span>
    <label class="lin"><input type="checkbox" [checked]="r.mesmaBase" (change)="m.mudaRegra({ mesmaBase: !r.mesmaBase })">Manter a mesma base</label>
    <label class="lin"><input type="checkbox" [checked]="r.unicos" (change)="m.mudaRegra({ unicos: !r.unicos })">Mostrar únicos</label>`,
  styles: `:host { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 18px; } b { font-weight: 500; color: var(--texto-2); } .fila { gap: 6px; flex-wrap: nowrap; } input[type='number'] { width: 58px; min-height: 28px; }`,
})
export class Restricoes {
  protected readonly m = inject(Melhoria); private readonly loja = inject(Loja);
  protected readonly temEscudo = computed(() => (this.loja.conta()?.ficha['EnergyShield'] ?? 0) > 0);
  protected limite(c: HTMLInputElement): void { const v = Math.min(100, Math.max(0, Number(c.value) || 0)); c.value = String(v); this.m.mudaRegra({ defesa: v }); }
}
