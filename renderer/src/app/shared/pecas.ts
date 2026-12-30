// Peças de tela que aparecem em mais de um lugar.
import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { casas, type DefMedida, MEDIDAS, variacao } from '../../../../shared/objetivos';
import { emparelha, type Identidade, type Par } from '../../../../shared/identidade';
import type { Conta, LinhaPeca, Medida, Objetivo, Peca, PecaRef, Selo } from '../../../../shared/tipos';
import { NumPipe, num, pct, sinal, tom } from '../core/formato';
import { Loja } from '../core/loja';
import { Arte } from './arte';
import { Icone } from './icone';

const OnPush = ChangeDetectionStrategy.OnPush;
/** Item pela imagem e pelo nome, numa linha: listas, tabelas e escolhas. */
@Component({
  selector: 'f-nome-peca', changeDetection: OnPush, imports: [Arte],
  template: `<f-arte class="caixinha" [peca]="p()" [t]="t()" /><span class="tx"><span [class]="p().rar ?? ''">{{ nome() }}</span>@if (sob()) { <small class="aux">{{ sob() }}</small> }</span>`,
  styles: ':host { display: inline-flex; align-items: center; gap: 9px; min-width: 0; max-width: 100%; } .tx { display: grid; min-width: 0; line-height: 1.25; }',
})
export class NomePeca { readonly p = input.required<Identidade>(); readonly nome = input.required<string>(); readonly sob = input(''); readonly t = input(36); }

/** Único aparece pelo nome; o resto, pela base, que é o que diz o que a peça é. */
export const nomePeca = (p: PecaRef): string => (p.rar === 'UNIQUE' ? p.nome : p.basePt || p.nome);

const TIPO: Record<string, string> = { Helmet: 'Capacete', 'Body Armour': 'Peitoral', Gloves: 'Luvas', Boots: 'Botas', Belt: 'Cinto', Amulet: 'Amuleto', Ring: 'Anel', Quiver: 'Aljava', Shield: 'Escudo', Focus: 'Foco', Jewel: 'Jewel', Flask: 'Frasco', Charm: 'Charm', Trap: 'Armadilha', Bow: 'Arco', Crossbow: 'Besta', Wand: 'Varinha', Sceptre: 'Cetro', Staff: 'Cajado', Spear: 'Lança', Flail: 'Mangual', Claw: 'Garra', Dagger: 'Adaga', Talisman: 'Talismã', 'One Hand Sword': 'Espada de uma mão', 'Two Hand Sword': 'Espada de duas mãos', 'One Hand Axe': 'Machado de uma mão', 'Two Hand Axe': 'Machado de duas mãos', 'One Hand Mace': 'Maça de uma mão', 'Two Hand Mace': 'Maça de duas mãos' };
/** Categoria da peça em português; a que ainda não tem nome aqui aparece como o Path of Building chama. */
export const tipoPeca = (p: Pick<Peca, 'tipo'>): string => TIPO[p.tipo] ?? p.tipo;

/** O item como o jogo descreve, com a faixa de cada atributo. */
@Component({
  selector: 'f-item', changeDetection: OnPush, imports: [NumPipe, Arte],
  template: `
    @let p = peca();
    @if (!semNome()) { <header><f-arte [peca]="p" [l]="arte() * .8" [a]="arte()" /><div><strong [class]="p.rar">{{ p.nomePt }}</strong>@if (p.basePt !== p.nomePt) { <span class="fraco">{{ p.basePt }}</span> }@if (p.tipo) { <span class="aux">{{ rotuloTipo() }}</span> }</div></header> }
    @if (p.arma; as a) { <p class="num arma"><span><b>{{ a.pdps + a.edps | num }}</b> DPS da arma</span><span>{{ a.pdps | num }} físico</span>@if (a.edps >= 1) { <span>{{ a.edps | num }} elemental</span> }<span>{{ a.aps | num: 2 }} ataques/s</span><span>{{ a.crit | num: 1 }}% crítico</span></p> }
    @if (defesas().length) { <p class="num arma">@for (d of defesas(); track d[0]) { <span><b>{{ d[1] | num }}{{ d[2] }}</b> {{ d[0] }}</span> }</p> }
    <ul>@for (x of linhas(); track $index) { @let l = x.l; <li [class]="l.k + ' ' + x.p" [title]="diz(x.p)"><span>{{ l.pt || l.t }}</span>@if (l.faixa; as f) { <small class="marca" [title]="'Faixa ' + f.tier + ' de ' + f.de + (f.tipo === 'Prefix' ? ', prefixo' : ', sufixo')">T{{ f.tier }}</small> }</li> }</ul>
    @if (p.concede.length) { <p class="aux">Concede a habilidade {{ p.concede.join(', ') }}</p> }
    <p class="aux num">Pede nível {{ p.nivelReq | num }}@if (p.ilvl) {, nível do item {{ p.ilvl | num }}}@if (p.q) {, qualidade {{ p.q | num }}%}@if (p.corrompido) {, <span class="perda">corrompido</span>}</p>
    @if (p.naoLidas.length) { <p class="alerta aux">O Path of Building não calcula: {{ p.naoLidas.join('; ') }}</p> }`,
  styles: `
    :host { display: grid; gap: 6px; }
    header { display: flex; align-items: center; gap: 14px; > div { display: grid; min-width: 0; } strong { font-size: 15px; line-height: 1.25; } }
    li { display: flex; gap: 10px; justify-content: space-between; align-items: baseline; padding: 1px 0; color: var(--explicito); small { font-size: 11px; line-height: 16px; padding: 0 5px; } }
    .implicito { color: var(--implicito); } .runa { color: var(--runa); } .encanto { color: var(--encanto); }
    .sobe { color: var(--ganho); } .desce { color: var(--perda); } .muda { color: var(--alerta); } .igual { color: var(--fraco); }
    .arma { display: flex; flex-wrap: wrap; gap: 0 12px; color: var(--fraco); font-size: 13px; b { color: var(--titulo); } }`,
})
export class Item {
  readonly peca = input.required<Peca>(); readonly semNome = input(false);
  /** altura da imagem no alto */
  readonly arte = input(88);
  protected readonly rotuloTipo = computed(() => tipoPeca(this.peca()));
  /** com outra peça ao lado: `lado` é qual das duas é esta */
  readonly contra = input<{ outra: Peca | null; lado: 'atual' | 'nova' } | null>(null);
  protected readonly linhas = computed((): { l: LinhaPeca; p: Par | '' }[] => { const c = this.contra(), p = this.peca(); return !c || (c.lado === 'nova' && !c.outra) ? p.linhas.map((l) => ({ l, p: '' as const })) : c.lado === 'atual' ? emparelha(p, c.outra!).a : emparelha(c.outra, p).b; });
  protected diz(p: Par | ''): string { const n = this.contra()?.lado === 'nova'; return p === 'unica' ? (n ? 'A peça em uso não tem' : 'A peça nova não tem') : p === 'sobe' ? 'Maior que na peça em uso' : p === 'desce' ? 'Menor que na peça em uso' : p === 'muda' ? 'Diferente da peça em uso' : ''; }
  protected readonly defesas = computed((): [string, number, string][] => { const d = this.peca().defesa ?? {}; return ([['armadura', d.ar, ''], ['evasão', d.ev, ''], ['escudo de energia', d.es, ''], ['ward', d.ward, ''], ['bloqueio', d.block, '%'], ['espírito', d.spirit, '']] as [string, number | undefined, string][]).filter((x): x is [string, number, string] => !!x[1]); });
}

const COR: Record<Selo, string> = { Excelente: 'ganho', Significativo: 'ganho', Upgrade: 'ganho', Marginal: '', Equivalente: '', Downgrade: 'perda', DowngradeSignificativo: 'perda', Minimo: 'alerta', Incompativel: 'alerta', SemDados: 'alerta' };
@Component({ selector: 'f-selo', changeDetection: OnPush, template: '{{ nome() }}', host: { '[class]': '"marca " + cor()' }, styles: ':host { font-weight: 600; }' })
export class SeloTela { readonly selo = input.required<Selo>(); readonly nome = input.required<string>(); protected readonly cor = computed(() => COR[this.selo()]); }

interface LinhaMuda { id: string; nome: string; nota: string; foco: boolean; a: string; d: string; v: number; cor: string; dif: string }
/** Cada número da build, antes e depois. `todas`: também os que ficam iguais. */
function linhasDe(a: Conta, d: Conta, o: Objetivo, cenario: string, medidas: readonly DefMedida[], todas = false, nomeJogo = 'DPS no jogo'): LinhaMuda[] {
  const jogo = a.jogo && d.jogo ? [{ id: 'jogo', nome: nomeJogo, nota: nomeJogo === 'DPS no jogo' ? 'O número que a tela do jogo mostra, sem inimigo' : 'Com o que você marcou em Variáveis do dano, sem inimigo. O painel do jogo não conta tudo isso', foco: !!o.pesos.dps, a: num(a.jogo.dps), d: num(d.jogo.dps), v: d.jogo.dps - a.jogo.dps, cor: tom(d.jogo.dps - a.jogo.dps), dif: a.jogo.dps ? pct((d.jogo.dps / a.jogo.dps - 1) * 100) : 'novo' }] : [];
  const amb = a.ambush ? ([['ambush', 'Ambush completo', 'total'], ['ambGolpe', 'Golpe em Ambush', 'golpe'], ['ambSangue', 'Corrupted Blood do Ambush', 'sangue'], ['ambEngulf', 'Explosão do Engulf', 'engulf']] as const).map(([id, nome, k]) => {
    const x = a.ambush![k], y = d.ambush?.[k] ?? 0;
    return { id, nome, nota: 'Dano de uma vez, contra o inimigo escolhido', foco: k === 'total' && !!(o.pesos.dps || o.pesos.ambush), a: num(x), d: num(y), v: y - x, cor: tom(y - x), dif: x ? pct((y / x - 1) * 100) : 'novo' };
  }) : [];
  return [...jogo, ...amb, ...medidas.filter((m) => m.id !== 'outras' && m.id !== 'ambush').map((m) => {
    const luta = (c: Conta): Conta => ({ ...c, peloJogo: false }), x = m.le(luta(a)), y = m.le(luta(d)), v = variacao(m, luta(a), luta(d)), foco = !!o.pesos[m.id] || o.minimos[m.id] != null;
    return { id: m.id, nome: m.id === 'dps' ? `DPS contra ${cenario}` : m.nome, nota: m.nota ?? '', foco, a: casas(m, x), d: casas(m, y), v, cor: tom(v), dif: m.escala === 'pontos' ? sinal(v, m.casas ? 1 : 0) : x === 0 ? 'novo' : pct(v) };
  })].filter((l) => todas || l.a !== l.d);
}

const BASICAS: Medida[] = ['dps', 'ehp', 'vida', 'escudo', 'fogo', 'frio', 'raio', 'caos'];
/** Antes e depois de cada medida que mudou. No modo simples, só as principais e as do objetivo. */
@Component({
  selector: 'f-mudancas', changeDetection: OnPush,
  template: `@if (linhas().length) { <div class="cab aux"><span></span><span>Agora</span><span>Com ela</span><span>Diferença</span></div> }
    @for (l of linhas(); track l.id) { <div [title]="l.nota"><span class="fraco" [class.foco]="l.foco">{{ l.nome }}</span><span class="num v">{{ l.a }}</span><b class="num v">{{ l.d }}</b><span class="num v" [class]="l.cor">{{ l.dif }}</span></div> } @empty { <p class="fraco">Nenhum número muda.</p> }`,
  styles: `:host { display: grid; } div { display: grid; grid-template-columns: minmax(0, 1fr) 76px 76px 66px; gap: 6px; padding: 4px 0; border-top: 1px solid var(--linha); } .cab { border: 0; padding-top: 0; text-align: right; } .v { text-align: right; } .foco { color: var(--titulo); }`,
})
export class Mudancas {
  private readonly loja = inject(Loja);
  readonly antes = input.required<Conta>(); readonly depois = input.required<Conta>(); readonly max = input(40);
  protected readonly linhas = computed(() => { const o = this.loja.objetivo(), so = this.loja.simples(); return linhasDe(this.antes(), this.depois(), o, this.loja.cenario(), MEDIDAS.filter((m) => !so || BASICAS.includes(m.id) || o.pesos[m.id] || o.minimos[m.id] != null), false, this.loja.nomeBase()).slice(0, this.max()); });
}

/** Diz que o dano é estimado, e com que suposição. Só aparece quando a Forja completou a conta do Path of Building, ou quando só uma das armas conta. */
@Component({ selector: 'f-estimativa', changeDetection: OnPush, template: '@if (texto(); as t) { <p class="aux"><b class="alerta">Estimativa da Forja.</b> {{ t }}</p> } @if (c().soArma; as a) { <p class="aux">Só o dano da {{ a }}, a arma que tem o Engulf in Darkness. A tela do jogo mostra a média das duas mãos.</p> }', styles: ':host { display: block; &:empty { display: none; } } p { margin: 6px 0 0; }' })
export class Estimativa {
  readonly c = input.required<Conta>();
  protected readonly texto = computed(() => {
    const e = this.c().estimativa, bonus = e?.mais ? `${num(e.mais)}% mais dano físico e de caos do Archon of Chayula` : '';
    if (!e) return '';
    if (e.tipo === 'tornado') return `É o DPS de um tornado do Archon of Chayula que acerta o inimigo sem parar, 5 vezes por segundo, já com ${bonus}. Dois tornados juntos não entram na conta.`;
    if (e.tipo === 'archon') return `A conta inclui ${bonus}, como se ele ficasse ativo o tempo todo.`;
    return `É o dano de uma explosão, não por segundo, ${e.decay ? `com ${num(e.decay)} de Decay no inimigo: ${num(e.acertos)} ${e.acertos === 1 ? 'acerto seu' : 'acertos seus'} de ${num(e.porAcerto)}` : 'sem Decay no inimigo'}.${bonus ? ` Inclui ${bonus}.` : ''} O valor real muda com o Decay acumulado na hora.`;
  });
}

const PRINCIPAIS = ['jogo', 'dps', 'ehp', 'golpe', 'vida', 'escudo', 'armadura', 'evasao', 'fogo', 'frio', 'raio', 'caos'];
/** O que a pessoa ganha e o que perde, separado, e o que fica igual do principal. Vale nos dois modos: é a resposta da tela. */
@Component({
  selector: 'f-saldo', changeDetection: OnPush, imports: [Estimativa],
  template: `<div class="lados">@for (q of [{ t: 'O que você ganha', l: ganha(), nada: 'Nenhum número sobe.' }, { t: 'O que você perde', l: perde(), nada: 'Nenhum número cai.' }]; track q.t) { <section><h3>{{ q.t }}</h3>@for (l of q.l; track l.id) { <div class="linha" [title]="l.nota"><span [class.foco]="l.foco">{{ l.nome }}<small class="num">de {{ l.a }} para {{ l.d }}</small></span><b class="num" [class]="l.cor">{{ l.dif }}</b></div> } @empty { <p class="fraco">{{ q.nada }}</p> }</section> }</div>
    @if (igual(); as t) { <p class="aux">Fica igual: {{ t }}.</p> }<f-estimativa [c]="depois()" />`,
  styles: `:host { display: grid; gap: 8px; } .lados { display: grid; gap: 10px 26px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr)); align-items: start; } h3 { margin-bottom: 4px; } .linha { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; padding: 4px 0; border-top: 1px solid var(--linha); > span { min-width: 0; } b { flex: none; } } small { display: block; color: var(--fraco); font-size: 12px; } .foco { color: var(--titulo); }`,
})
export class Saldo {
  private readonly loja = inject(Loja);
  readonly antes = input.required<Conta>(); readonly depois = input.required<Conta>();
  private readonly linhas = computed(() => linhasDe(this.antes(), this.depois(), this.loja.objetivo(), this.loja.cenario(), MEDIDAS, true, this.loja.nomeBase()));
  protected readonly ganha = computed(() => this.linhas().filter((l) => l.a !== l.d && l.v > 0));
  protected readonly perde = computed(() => this.linhas().filter((l) => l.a !== l.d && l.v < 0));
  protected readonly igual = computed(() => this.linhas().filter((l) => l.a === l.d && PRINCIPAIS.includes(l.id) && l.a !== '0').map((l) => `${l.nome} ${l.a}`).join(', '));
}

/** A peça em uso, o que muda e a peça nova, lado a lado. O que vier dentro da marca fica no meio, embaixo dos números. */
@Component({
  selector: 'f-lado-a-lado', changeDetection: OnPush, imports: [Item, Mudancas, Saldo],
  template: `<section><h3>Em uso</h3>@if (atual(); as a) { <f-item [peca]="a" [contra]="{ outra: nova(), lado: 'atual' }" /> } @else { <p class="fraco">Nada equipado aqui.</p> }</section>
    <section class="meio"><ng-content select="[alto]" />@if (saldo()) { <f-saldo [antes]="antes()" [depois]="depois()" /> } @else { <f-mudancas [antes]="antes()" [depois]="depois()" /> }<ng-content /></section>
    <section><h3>Nova</h3><f-item [peca]="nova()" [contra]="{ outra: atual(), lado: 'nova' }" /></section>`,
  styles: `:host { display: grid; gap: 14px 26px; align-items: start; grid-template-columns: minmax(0, 1fr); container-type: normal; } section { min-width: 0; display: grid; gap: 8px; align-content: start; } .meio { order: -1; }
    @container (min-width: 620px) { :host { grid-template-columns: repeat(2, minmax(0, 1fr)); } .meio { grid-column: 1 / -1; } } @container (min-width: 1000px) { :host { grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr) minmax(0, 1fr); } .meio { grid-column: auto; order: 0; } }`,
})
export class LadoALado { readonly saldo = input(false); readonly atual = input.required<Peca | null>(); readonly nova = input.required<Peca>(); readonly antes = input.required<Conta>(); readonly depois = input.required<Conta>(); }

/** O jogo mostrou um DPS e a conta dá outro, bem longe: nenhuma troca calculada aqui é confiável até isso fechar. */
@Component({
  selector: 'f-nao-bate', changeDetection: OnPush, imports: [NumPipe],
  template: `@if (loja.naoBate(); as x) { <div class="faixa erro" role="status"><span class="cresce"><b>A conta não bate com o jogo.</b> O painel mostrou <b class="num">{{ x.jogo | num }}</b> de DPS em {{ loja.skill()?.pt }}, e a conta dá <b class="num">{{ x.conta | num }}</b>. Confira nesta ordem: as peças que dão nível, as armas, os suportes e o grau deles, as passivas e a Rage. Até fechar, não confie nas trocas de dano. Trocou de build? Leia as habilidades de novo.</span></div> }`,
  styles: ':host { display: contents; }',
})
export class NaoBate { protected readonly loja = inject(Loja); }

/** Personagem montado na Forja com partes faltando: avisa antes de a pessoa confiar no número. */
@Component({
  selector: 'f-incompleta', changeDetection: OnPush, imports: [RouterLink, NaoBate],
  template: `<f-nao-bate />@if (falta(); as f) { <div class="faixa"><span class="cresce">Seu personagem está incompleto: {{ f }}. Os números podem ser diferentes dos do jogo.</span><a class="bt" routerLink="/montar">Completar</a></div> }`,
  styles: ':host { display: contents; } .bt { flex: none; }',
})
export class Incompleta { private readonly loja = inject(Loja); protected readonly falta = computed(() => (this.loja.e().falta ?? []).filter((f) => f.estado === 'pendente' || f.estado === 'parcial').map((f) => `${f.nome.toLowerCase()} (${f.diz.charAt(0).toLowerCase()}${f.diz.slice(1)})`).join('; ')); }

/** Tela sem nada ainda: diz o que falta e leva até lá. */
@Component({
  selector: 'f-falta', changeDetection: OnPush, imports: [RouterLink],
  template: `<div class="quadro"><div class="vazio"><h2>{{ titulo() }}</h2><p>{{ texto() }}</p><a class="bt prim" [routerLink]="rota()">{{ botao() }}</a></div></div>`,
})
export class Falta { readonly titulo = input('Nenhuma build selecionada'); readonly texto = input('Conecte o seu personagem ou importe uma build.'); readonly botao = input('Começar'); readonly rota = input('/resumo'); }

/** Minha build ou a de referência. */
@Component({
  selector: 'f-lado', changeDetection: OnPush, host: { class: 'grupo' },
  template: `<button [attr.aria-pressed]="!ref()" (click)="muda.emit(false)">Minha build</button><button [attr.aria-pressed]="ref()" [disabled]="!loja.fase()" (click)="muda.emit(true)">Referência</button>`,
})
export class Lado { protected readonly loja = inject(Loja); readonly ref = input.required<boolean>(); readonly muda = output<boolean>(); }

/** Escolha da fase da referência. */
@Component({
  selector: 'f-fase', changeDetection: OnPush, imports: [Icone],
  template: `
    @if (loja.e().referencia; as r) {
      <button class="leve so" title="Fase anterior" aria-label="Fase anterior" [disabled]="loja.e().fase === 0" (click)="vai(loja.e().fase - 1)"><f-icone n="esquerda" /></button>
      <select aria-label="Fase da referência" (change)="vai(+$any($event.target).value)">@for (f of r.fases; track f.id; let i = $index) { <option [value]="i" [selected]="i === loja.e().fase">{{ f.titulo || 'Fase ' + (i + 1) }}</option> }</select>
      <button class="leve so" title="Próxima fase" aria-label="Próxima fase" [disabled]="loja.e().fase >= r.fases.length - 1" (click)="vai(loja.e().fase + 1)"><f-icone n="direita" /></button>
    }`,
  styles: ':host { display: inline-flex; align-items: center; gap: 2px; min-width: 0; } select { width: 230px; min-width: 90px; flex: 0 1 auto; }',
})
export class SeletorFase { protected readonly loja = inject(Loja); protected vai(i: number): void { void this.loja.tenta('ref.fase', { i }); } }

