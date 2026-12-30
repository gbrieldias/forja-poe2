import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CENARIOS, rotulo } from '../../../../shared/constantes';
import { atributosIncertos } from '../../../../shared/completude';
import { doPainel } from '../../../../shared/tela';
import { quebrado } from '../../../../shared/desliga';
import type { Cenario, Conjuntos, EstadoCombate, ExtrasDano, ForaDaConta } from '../../../../shared/tipos';
import { NumPipe, PctPipe, QuandoPipe, entre, inteiro, num, tom } from '../core/formato';
import { Loja } from '../core/loja';
import { Arte } from '../shared/arte';
import { ComDica } from '../shared/dica';
import { Icone } from '../shared/icone';
import { Estimativa, Incompleta, NomePeca, SeletorFase } from '../shared/pecas';
import { Prioridades } from './diferencas';

const ORDEM = ['Weapon 1', 'Weapon 2', 'Weapon 1 Swap', 'Weapon 2 Swap', 'Weapon 1 Set 3', 'Weapon 2 Set 3', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Amulet', 'Ring 1', 'Ring 2', 'Ring 3', 'Belt'];
type Linha = [string, string, string];
/** Valor que quer dizer "o máximo que a build puder". */
const SEMPRE = ['rage', 'chamas', 'ambush', 'darkness', 'acertos', 'archon'];
const CHEIO = { rage: 999, power: 99, frenzy: 99, endurance: 99, chamas: 10, ambush: 1, darkness: 999, acertos: 100, archon: 1 } as const;
/** Situação da luta que só a Forja conta. O limite dela é do campo, não do jogo: por isso não há "usar o máximo". */
const situacao = (id: string): boolean => id.startsWith('s_');
/** `75% (105%)`: o que vale e, entre parênteses, a soma das peças quando ela passa do máximo. */
export const resist = (f: Record<string, number>, k: string): string => { const v = f[k], t = f[k + 'Total']; return v == null ? num(v) : `${num(v)}%${t != null && Math.round(t) > Math.round(v) ? ` (${num(t)}%)` : ''}`; };
/** Os números que respondem "como está a build": usados no resumo e no painel do jogo. */
function numeros(l: Loja): { defesa: Linha[]; res: Linha[] } {
  const f = l.conta()?.ficha ?? {}, min = l.aj().regua.res_min ?? 75;
  const r = (n: string, k: string, ruim: number): Linha => [n, resist(f, k), f[k] < ruim ? 'perda' : ''];
  return {
    defesa: [['Vida', num(f['Life']), ''], ['Escudo de energia', num(f['EnergyShield']), ''], ['Vida efetiva (EHP)', num(f['TotalEHP']), ''], ['Maior golpe suportado', num(f['SecondMinimalMaximumHitTaken']), ''], ['Armadura', num(f['Armour']), ''], ['Evasão', num(f['Evasion']), ''], ['Mana', num(f['Mana']), ''], ['Espírito livre', num(f['SpiritUnreserved']), (f['SpiritUnreserved'] ?? 0) < 0 ? 'perda' : ''], ['Força, Destreza, Inteligência', [f['Str'], f['Dex'], f['Int']].map((x) => num(x)).join(', '), '']],
    res: [r('Fogo', 'FireResist', min), r('Frio', 'ColdResist', min), r('Raio', 'LightningResist', min), r('Caos', 'ChaosResist', 0)],
  };
}
@Component({
  selector: 'f-dano-skills', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, NumPipe],
  template: `@for (s of dano(); track s.id) { <button [class.usa]="s.id === loja.resumo()!.usar" [title]="'Calcular com ' + s.pt" (click)="loja.tenta('build.ajusta', { skill: s.id })"><f-arte [gema]="{ nome: s.gema || s.nome, suporte: false }" [t]="26" /><span class="corta">{{ s.pt }}@if (s.estimativa) { <small class="fraco">&ngsp;{{ s.modo === 'uso' ? 'estimativa, por explosão' : 'estimativa' }}</small> } @else if (s.gema === 'Engulf in Darkness') { <small class="fraco">&ngsp;por explosão</small> } @else if (s.painelUso) { <small class="fraco">&ngsp;por uso</small> }</span><i><b [style.width.%]="(s.v / dano()[0].v) * 100"></b></i><span class="num">{{ s.v | num }}</span></button> } @empty { <p class="fraco">{{ loja.semConta('Nenhuma habilidade desta build causa dano.') }}</p> }`,
  styles: `:host { display: grid; } button { display: grid; grid-template-columns: 26px minmax(0, 1fr) 64px 82px; gap: 10px; align-items: center; min-height: 34px; padding: 0 6px; margin: 0 -6px; background: none; border: 0; border-radius: 4px; text-align: left; &:hover { background: var(--passa); } } i { height: 5px; border-radius: 3px; background: var(--campo); overflow: hidden; } b { display: block; height: 100%; background: var(--ouro-escuro); } .num { text-align: right; } .usa { color: var(--titulo); font-weight: 600; b { background: var(--ouro); } .num { color: var(--ouro-claro); } }`,
})
export class DanoSkills {
  protected readonly loja = inject(Loja);
  readonly max = input(8);
  protected readonly dano = computed(() => (this.loja.resumo()?.skills ?? []).map((s) => ({ ...s, v: s.jogo ? doPainel(s) : s.dps })).filter((s) => s.v > 0).sort((a, b) => b.v - a.v).slice(0, this.max()));
}
/** O que a pessoa pode mudar na conta: flames, Ambush, Rage, cargas e situações da luta. O Path of Building começa com tudo em zero. */
@Component({
  selector: 'f-combate', changeDetection: ChangeDetectionStrategy.OnPush, imports: [NumPipe, QuandoPipe],
  template: `@if (l().length || escondidas()) { <section [class.quadro]="!mini()"><header><h2>Variáveis do dano</h2>@if (loja.conta()?.dps) { <span class="aux num">{{ loja.skill()?.pt }}: <b>{{ loja.dps() | num }}</b> {{ loja.unidade() }}@if (loja.naLuta(); as v) {, na luta <b>{{ v | num }}</b> }</span> }</header>
    <p class="aux">Mude aqui o que vale na conta. Todas as habilidades são refeitas na hora.</p>
    <div class="campos">@for (x of l(); track x.id) { @if (x.max === 1) { <label class="liga"><input type="checkbox" [checked]="!!x.atual" [disabled]="!!loja.e().calculando" (change)="vale(x, x.atual ? 0 : 1)"><span>{{ x.nome }}</span></label> } @else { <label [class.zero]="!x.atual"><span>{{ x.nome }}</span><input type="number" min="0" [max]="x.max" [value]="x.atual" [disabled]="!!loja.e().calculando" (change)="poe(x, $any($event.target))">@if (comMax(x)) { <span class="num">de {{ x.max }}</span> }@if (comMax(x) && x.atual < x.max) { <button class="leve" type="button" [disabled]="!!loja.e().calculando" (click)="vale(x, x.max)">Usar o máximo</button> }</label> } }
    @if (escondidas()) { <button class="leve" type="button" [attr.aria-expanded]="todas()" (click)="todas.set(!todas())">{{ todas() ? 'Mostrar menos' : 'Mostrar mais ' + escondidas() }}</button> }</div>
    @if (loja.naLuta(); as v) { <p class="aux">{{ loja.porQueLuta() }} Na luta, com tudo o que está marcado aqui: <b class="num">{{ v | num }}</b> {{ loja.unidadeLuta() }}.</p> }
    @if (temSituacao()) { <p class="aux">Marque o que vale na sua luta. Só aparece o que alguma linha desta build usa, e o que está em zero ou desmarcado não conta. Parte dessas linhas o Path of Building não lê: a conta delas é da Forja.</p> }
    @if (loja.conta()?.jogo?.deLuta; as l) { <p class="num">O DPS no jogo não conta o que veio ligado na build e só vale em luta ({{ l.join(', ') }}). Com isso, <b>{{ loja.conta()!.jogo!.luta ?? 0 | num }}</b>.@if (cargas().length) { <br><button class="leve rente" type="button" [disabled]="!!loja.e().calculando" (click)="contaCargas()">Contar {{ nomes() }}</button> }</p> }
    @if (loja.rage(); as g) { @if (loja.conta()?.jogo?.comRage; as cheia) { <p class="num">Sem Rage <b>{{ loja.conta()!.jogo!.semRage ?? 0 | num }}</b>, com ela cheia <b>{{ cheia | num }}</b> de {{ loja.nomeBase() }}.</p> }
      @if (lida(); as x) { <p class="aux">Rage identificada pela tela do jogo {{ x.quando | quando }}.</p> } @else { <p class="aux" [class.alerta]="!g.atual">{{ g.atual ? '' : 'A conta está sem Rage. ' }}Para a Forja identificar a sua, abra a tela de habilidades no jogo e aperte {{ loja.aj().teclas.ler || 'a tecla de ler a tela, que você escolhe em Painéis no jogo' }}.</p> } }</section> }`,
  styles: `:host { display: block; &:empty { display: none; } } section:not(.quadro) > header { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; flex-wrap: wrap; } section:not(.quadro) h2 { font-size: 15px; } .campos { display: flex; flex-wrap: wrap; gap: 6px 20px; align-items: center; margin: 8px 0; } label { display: flex; align-items: center; gap: 7px; font-size: 13px; } label > span:first-child { color: var(--fraco); } input { width: 58px; min-height: 26px; } .liga input { width: 17px; min-height: 0; } p { margin: 4px 0 0; } b { color: var(--titulo); }`,
})
export class Combate {
  protected readonly loja = inject(Loja);
  readonly mini = input(false);
  protected readonly todas = signal(false);
  private readonly tudo = computed(() => (this.loja.conta()?.dps ? [...(this.loja.resumo()?.estados ?? [])] : []).sort((a, b) => Number(SEMPRE.includes(b.id)) - Number(SEMPRE.includes(a.id))));
  /** Carga em zero começa escondida no modo simples: a maioria das builds não junta nenhuma. */
  private readonly essencial = computed(() => this.tudo().filter((x) => SEMPRE.includes(x.id) || x.atual > 0 || !this.loja.simples()));
  protected readonly escondidas = computed(() => this.tudo().length - this.essencial().length);
  protected readonly l = computed(() => (this.todas() ? this.tudo() : this.essencial()));
  protected readonly temSituacao = computed(() => this.l().some((x) => situacao(x.id)));
  protected comMax(x: EstadoCombate): boolean { return x.id !== 'acertos' && !situacao(x.id); }
  /** A leitura só vale enquanto a conta usa o que ela achou. */
  protected readonly lida = computed(() => { const x = this.loja.e().perfil?.rageLida, g = this.loja.rage(); return x && g && Math.min(x.rage, g.max) === g.atual ? x : null; });
  protected poe(x: EstadoCombate, c: HTMLInputElement): void { const v = entre(c.value, 0, x.max, x.atual); c.value = String(v); this.vale(x, Math.round(v)); }
  /** Rage e cargas que vieram ligadas na build: entram no DPS do jogo quando a pessoa diz que as tem. */
  protected readonly cargas = computed(() => (this.loja.resumo()?.estados ?? []).filter((x) => ['rage', 'power', 'frenzy', 'endurance'].includes(x.id) && x.atual > 0 && (this.loja.e().perfil?.combate as Record<string, number> | undefined)?.[x.id] == null));
  protected readonly nomes = computed(() => this.cargas().map((x) => x.nome).join(', '));
  protected contaCargas(): void { void this.loja.tenta('build.ajusta', { combate: { ...this.loja.e().perfil?.combate, ...Object.fromEntries(this.cargas().map((x) => [x.id, x.atual >= x.max ? (CHEIO[x.id as keyof typeof CHEIO] ?? x.max) : x.atual])) } }); }
  /** No máximo, segue o máximo da build mesmo que ele mude com uma peça. */
  protected vale(x: EstadoCombate, v: number): void { if (v !== x.atual) void this.loja.tenta('build.ajusta', { combate: { ...this.loja.e().perfil?.combate, [x.id]: v >= x.max ? (CHEIO[x.id as keyof typeof CHEIO] ?? x.max) : v } }); }
}
/** O painel de habilidades do jogo ao lado da conta: o que não bate se acerta aqui, à mão, sem depender da foto. */
@Component({
  selector: 'f-igual', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, NumPipe, RouterLink],
  template: `@if (l().length) { <section [class.quadro]="!mini()"><header><h2>Igual ao jogo</h2><span class="aux">{{ certas() }} de {{ l().length }} conferidas</span></header>
    <p class="aux">Abra o painel de habilidades no jogo, fora de luta, e copie o nível e o DPS de cada uma. A qualidade está na gema. O painel não conta Ambush nem o estado do inimigo, e aqui eles também ficam de fora. {{ loja.aj().teclas.ler ? loja.aj().teclas.ler + ' com o painel aberto preenche sozinho.' : '' }}</p>
    <table class="num"><thead><tr><th scope="col">Habilidade</th><th scope="col">Nível</th><th scope="col">Qualidade</th><th scope="col">DPS no jogo</th><th scope="col">Situação</th></tr></thead><tbody>
    @for (x of l(); track x.en) { <tr><th scope="row"><div><f-arte [gema]="{ nome: x.en, suporte: false }" [t]="26" /><span>{{ x.pt }}@if (x.sup === 0) { <a class="alerta" routerLink="/montar">sem suportes, escolher</a> }</span></div></th>
      <td>@if (x.fixo) { {{ x.nivel }} } @else { <input type="number" min="1" max="40" [attr.aria-label]="'Nível de ' + x.pt + ' no jogo'" [value]="x.nivel" [disabled]="!!loja.e().calculando" (change)="nivel(x, $any($event.target))"> }</td>
      <td><input type="number" min="0" max="100" [attr.aria-label]="'Qualidade de ' + x.pt + ', em %'" [value]="x.qualidade" [disabled]="!!loja.e().calculando" (change)="quali(x, $any($event.target))"> %</td>
      <td><input class="dps" type="text" inputmode="numeric" [attr.aria-label]="'DPS de ' + x.pt + ' no jogo'" [value]="x.tela ? (x.tela.dps | num) : ''" [placeholder]="x.conta | num" [disabled]="!!loja.e().calculando" (change)="dps(x, $any($event.target))">@if (x.uso) { <small class="fraco">por uso</small> }</td>
      <td [class]="x.tom">{{ x.diz }}@if (x.tela) { <button class="leve" type="button" [disabled]="!!loja.e().calculando" (click)="solta(x.en)">Limpar</button> }</td></tr> }</tbody></table></section> }`,
  styles: `:host { display: block; &:empty { display: none; } } section:not(.quadro) > header { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; } section:not(.quadro) h2 { font-size: 15px; } p { margin: 4px 0 8px; } table { width: 100%; border-collapse: collapse; font-size: 13.5px; } th, td { padding: 4px 6px; text-align: left; font-weight: 400; vertical-align: middle; } thead th { color: var(--fraco); font-size: 12px; } tbody tr { border-top: 1px solid var(--linha); } small { margin-left: 6px; } tbody th { position: static; background: none; box-shadow: none; padding-left: 0; > div { display: flex; align-items: center; gap: 8px; } text-transform: none; letter-spacing: 0; font-size: 13.5px; color: var(--texto); span { display: grid; line-height: 1.25; } a { font-size: 12px; } } input { width: 56px; min-height: 28px; } .dps { width: 100px; } .leve { margin-left: 6px; }`,
})
export class Igual {
  protected readonly loja = inject(Loja);
  readonly mini = input(false);
  /** Uma linha por habilidade que tem DPS no painel do jogo. A gema que ativa outra mostra lá o nível dela, e não o da de dentro: esse não se digita aqui. */
  protected readonly l = computed(() => {
    const r = this.loja.resumo(), p = this.loja.e().perfil, vistas = new Set<string>();
    return (r?.skills ?? []).filter((s) => s.gema && (s.jogo ?? 0) > 0 && !s.estimativa && !vistas.has(s.gema) && vistas.add(s.gema)).map((s) => {
      const tela = p?.tela?.[s.gema], g = p?.jogo?.skills.find((x) => x.en === s.gema), conta = doPainel(s), bate = tela && Math.abs(conta / tela.dps - 1) < 0.005;
      const [diz, tom] = tela?.longe ? [`Longe: a conta dá ${num(tela.longe)}`, 'perda'] : g?.total ? ['Falta a peça que dá nível', 'alerta'] : bate ? ['Igual ao jogo', 'ganho'] : tela ? [`Mudou desde a leitura: ${num(conta)}`, 'fraco'] : ['Não conferida', 'fraco'];
      return { en: s.gema, pt: s.pt, nivel: s.nivel, qualidade: s.qualidade, conta, uso: s.painelUso, tela, diz, tom, fixo: !!g?.dentro?.length, sup: g && !g.dada ? g.suportes.length : null, certa: !!tela && !tela.longe };
    });
  });
  protected readonly certas = computed(() => this.l().filter((x) => x.certa).length);
  private manda(a: { en: string; nivel?: number; qualidade?: number; dps?: number | null }): void { void this.loja.tenta('build.tela', a, '', (r) => r.texto); }
  protected nivel(x: { en: string; nivel: number }, c: HTMLInputElement): void { const v = Math.round(entre(c.value, 1, 40, x.nivel)); c.value = String(v); if (v !== x.nivel) this.manda({ en: x.en, nivel: v }); }
  protected quali(x: { en: string; qualidade: number }, c: HTMLInputElement): void { const v = Math.round(entre(c.value, 0, 100, x.qualidade)); c.value = String(v); if (v !== x.qualidade) this.manda({ en: x.en, qualidade: v }); }
  protected dps(x: { en: string; tela?: { dps: number } }, c: HTMLInputElement): void { const v = inteiro(c.value); c.value = x.tela ? num(x.tela.dps) : ''; if (v || x.tela) this.manda({ en: x.en, dps: v || null }); }
  protected solta(en: string): void { this.manda({ en, dps: null }); }
}
/** O golpe que sai do Stealth e o que ele deixa. Só aparece com o Ambush ligado na conta. */
@Component({
  selector: 'f-ambush', changeDetection: ChangeDetectionStrategy.OnPush, imports: [NumPipe],
  template: `@if (loja.conta()?.ambush; as a) { <h3>Ambush completo <b class="num">{{ a.total | num }}</b></h3><dl class="par num"><dt>Golpe em Ambush</dt><dd>{{ a.golpe | num }}</dd><dt>Corrupted Blood deixado</dt><dd>{{ a.sangue | num }}</dd>@if (a.engulf || a.semEngulf) { <dt>Explosão do Engulf</dt><dd [class.alerta]="a.semEngulf">{{ a.semEngulf ? 'não calculada' : (a.engulf | num) }}</dd> }</dl><p class="aux">Dano de uma vez, contra {{ loja.cenario() }}. O Corrupted Blood e o Engulf são contas da Forja: o Path of Building não os junta ao golpe.</p> }`,
  styles: `:host { display: block; margin-top: 10px; &:empty { display: none; } } h3 { display: flex; justify-content: space-between; margin: 0 0 4px; } b { color: var(--ouro-claro); } p { margin: 4px 0 0; }`,
})
export class Ambush { protected readonly loja = inject(Loja); }
const TIPO: Record<string, string> = { Physical: 'Físico', Fire: 'Fogo', Cold: 'Frio', Lightning: 'Raio', Chaos: 'Caos' };
/**
 * O dano da habilidade em duas abas. "No jogo" é o que o painel do jogo mostra, e nada mais. O que o jogo não soma nesse número (inimigo, projéteis,
 * lacaios, Rage cheia) fica em "Cálculos extras", e as linhas saem do que a habilidade tem, em qualquer classe.
 */
@Component({
  selector: 'f-dano', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Ambush, Estimativa, NumPipe],
  template: `@if (loja.conta(); as c) {
    <nav class="abas" role="tablist" aria-label="Dano da habilidade"><button role="tab" [attr.aria-selected]="!extra()" (click)="extra.set(false)">No jogo</button><button role="tab" [attr.aria-selected]="extra()" (click)="extra.set(true)">Cálculos extras</button></nav>
    @if (!extra()) {
      <dl class="par num">@for (x of jogo(); track x[0]) { <dt>{{ x[0] }}</dt><dd>{{ x[1] }}</dd> }</dl>
      @if (loja.naLuta()) { <p class="aux">{{ loja.porQueLuta() }}{{ ativos() ? ' Na luta entra o que você marcou em Variáveis do dano: ' + ativos() + '.' : '' }}</p> }
      @else if (ativos(); as t) { <p class="aux">Contando {{ t }}, como você marcou em Variáveis do dano.</p> }
      @if (loja.conta()?.jogo?.golpes) { <p class="aux">Cada uso bate com as duas armas. O painel do jogo mostra a média dos dois golpes, e aqui é igual.</p> }
    } @else {
      <p class="aux">Tudo aqui parte de {{ loja.base() | num }}, o {{ loja.naLuta() ? 'DPS na luta' : 'número' }} da aba No jogo, e não muda ele.</p>
      @if (falhou()) { <p class="alerta">{{ falhou() }}</p> } @else if (!vem()) { <p class="fraco">Calculando contra cada inimigo.</p> }
      @if (vem(); as v) { @if (v.inimigos.length) { <h3>Contra cada inimigo</h3>@if (c.jogo?.golpes) { <p class="aux">Já com os golpes das duas armas.</p> }<dl class="par num">@for (x of v.inimigos; track x.id) { <dt>{{ x.nome }}</dt><dd>{{ x.dps | num }}</dd> }</dl> } }
      @if (linhas().length) { <h3>Desta habilidade</h3><dl class="par num">@for (x of linhas(); track x[0]) { <dt>{{ x[0] }}@if (x[2]) { <small class="aux">{{ x[2] }}</small> }</dt><dd>{{ x[1] }}</dd> }</dl> }
      <f-ambush /><f-estimativa [c]="c" />
    } }`,
  styles: `:host { display: block; } .abas { margin-bottom: 8px; } h3 { margin: 12px 0 4px; font-size: 14px; } p { margin: 6px 0; } dt small { display: block; }`,
})
export class Dano {
  protected readonly loja = inject(Loja);
  protected readonly extra = signal(false);
  protected readonly vem = signal<ExtrasDano | null>(null);
  protected readonly falhou = signal('');
  private readonly calculando = computed(() => this.loja.e().calculando);
  private vez = 0;
  constructor() {
    effect(() => {
      const r = this.loja.resumo(), pronto = this.extra() && !!r?.usar && !this.calculando();
      untracked(() => {
        const vez = ++this.vez;
        this.vem.set(null); this.falhou.set('');
        if (pronto) void this.loja.pede('build.extras', null).then((x) => { if (vez === this.vez) this.vem.set(x); }, (e: Error) => { if (vez === this.vez) this.falhou.set(e.message); });
      });
    });
  }
  protected readonly jogo = computed((): [string, string][] => {
    const c = this.loja.conta(), s = this.loja.skill(), v = this.loja.naLuta(), j = c?.jogo && { ...c.jogo, ...(v != null ? c.jogo.noPainel : {}) };
    if (!c || !s) return [];
    const uso = c.modo === 'uso' || !!c.estimativa && c.estimativa.tipo !== 'archon';
    return [
      ['Nível', num(s.nivel)], ...(s.qualidade ? [['Qualidade', num(s.qualidade) + '%'] as [string, string]] : []),
      [uso || j?.painelUso ? 'Dano por uso' : 'DPS', num(this.loja.dps())], ...(v != null ? [['Na luta', num(v) + ' ' + this.loja.unidadeLuta()] as [string, string]] : []), ...(j?.medio ? [['Dano médio por golpe', num(j.medio)] as [string, string]] : []),
      ...(j?.faixa ?? []).map((x): [string, string] => [TIPO[x.t] ?? x.t, `${num(x.min)} a ${num(x.max)}`]),
      ...(j?.velocidade ? [['Usos por segundo', num(j.velocidade, 2)] as [string, string]] : []), ...(j?.critico ? [['Chance de crítico', num(j.critico, 2) + '%'] as [string, string]] : []), ...(j?.multi ? [['Dano do crítico', num(j.multi * 100) + '%'] as [string, string]] : []),
    ];
  });
  protected readonly ativos = computed(() => { const c = this.loja.e().perfil?.combate as Record<string, number> | undefined; return (this.loja.resumo()?.estados ?? []).filter((x) => x.atual > 0 && (c?.[x.id] ?? 0) > 0).map((x) => (x.max === 1 ? x.nome : `${x.nome} ${x.atual}`)).join(', '); });
  /** Cada linha: nome, valor e o que ele quer dizer. Só entra o que esta habilidade tem. */
  protected readonly linhas = computed((): [string, string, string][] => {
    const c = this.loja.conta(), d = this.loja.base(), l: [string, string, string][] = [];
    if (!c) return l;
    const a = c.alcance ?? {}, j = c.jogo, n = (x: number): string => num(x, Number.isInteger(x) ? 0 : 1), of = c.of;
    // dano contínuo não se soma por projétil
    if (a.projeteis && j?.medio && c.modo === 'dps') l.push([`${n(a.projeteis)} projéteis por uso`, num(d * a.projeteis), 'Se todos acertarem. É o máximo: depende da distância e de quantos inimigos há']);
    if (a.lacaios) l.push([`${n(a.lacaios)} lacaios juntos`, num(d * a.lacaios), 'Com todos vivos e batendo ao mesmo tempo']);
    if (a.totens) l.push([`${n(a.totens)} totens juntos`, num(d * a.totens), 'Com todos no chão e batendo ao mesmo tempo']);
    if (j?.golpes) l.push(['As duas armas somadas', num(d * j.golpes), 'O painel do jogo mostra a média dos dois golpes']);
    if (j?.comRage && j.semRage != null) l.push(['Sem Rage', num(j.semRage), ''], ['Com a Rage cheia', num(j.comRage), '']);
    if (j?.luta && j.deLuta?.length) l.push(['Com o que só vale em luta', num(j.luta), j.deLuta.join(', ')]);
    for (const [k, t] of [['BleedDPS', 'Sangramento'], ['PoisonDPS', 'Veneno'], ['IgniteDPS', 'Queimadura']]) if (of[k] > 0) l.push([`${t}, por segundo`, num(of[k]), `Contra ${this.loja.cenario()}, enquanto durar`]);
    if (a.corrente) l.push(['Ricochetes', n(a.corrente), 'Inimigos a mais por acerto']);
    if (a.atravessa) l.push(['Atravessa', n(a.atravessa), 'Inimigos por projétil']);
    if (a.divide) l.push(['Bifurca', n(a.divide) + 'x', '']);
    if (a.separa) l.push(['Divide em', n(a.separa), 'Projéteis novos ao acertar']);
    if (a.raio) l.push(['Raio da área', num(a.raio, 1) + ' m', '']);
    return l;
  });
}
/** O que já está desligado na build de agora, com o conserto. Sem nada quebrado, não aparece. */
@Component({
  selector: 'f-quebrado', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (l().length) { <section class="q" [class.talvez]="talvez()" role="status"><b>{{ talvez() ? 'Confira seus pontos de atributo' : 'Desligado na sua build agora' }}</b>@if (!talvez()) { @for (x of l(); track x) { <p>{{ x }}.</p> } }
    @else { <p>A Forja ainda não sabe para onde foram os seus pontos, e por isso não dá para dizer se alguma peça ou gema está desligada. Abra a ficha do personagem no jogo e aperte {{ loja.aj().teclas.ler || 'a tecla de ler a tela' }}, que ela descobre.</p> }</section> }`,
  styles: `:host:empty { display: none; } .q { display: grid; gap: 4px; padding: 9px 12px; border: 1px solid var(--perda-l); border-radius: var(--raio); background: var(--perda-f); } b { color: var(--perda); } p { margin: 0; } .talvez { border-color: var(--alerta-l); background: var(--alerta-f); b { color: var(--alerta); } }`,
})
export class Quebrado {
  protected readonly loja = inject(Loja);
  protected readonly talvez = computed(() => atributosIncertos(this.loja.e().falta));
  protected readonly l = computed(() => { const c = this.loja.conta(); return c ? quebrado(c) : []; });
}
/** O que o Path of Building não leu ou não conseguiu calcular nesta build. */
@Component({
  selector: 'f-fora', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (l().length) { <details class="faixa"><summary>{{ falhou() ? 'Uma conta falhou. ' : '' }}Ficou fora da conta: {{ dano() === 1 ? '1 linha pode' : dano() + ' linhas podem' }} mudar o dano, de {{ l().length }} no total</summary><ul>@for (g of grupos(); track g.nome) { <li><b>{{ g.nome }}</b>@for (x of g.l; track $index) { <div [class.fraco]="!x.dano">{{ x.pt || x.t }}</div> }</li> }</ul></details> }`,
  styles: `:host:empty { display: none; } ul { display: grid; gap: 6px; margin: 8px 0 0; max-height: 320px; overflow: auto; } b { color: var(--titulo); font-weight: 600; }`,
})
export class ForaConta {
  protected readonly loja = inject(Loja);
  protected readonly l = computed(() => { const f = this.loja.resumo()?.fora; return Array.isArray(f) ? f : []; });
  protected readonly dano = computed(() => this.l().filter((x) => x.dano).length);
  protected readonly falhou = computed(() => this.l().some((x) => x.tipo === 'falha'));
  protected readonly grupos = computed(() => {
    const m = new Map<string, ForaDaConta[]>();
    for (const x of this.l()) { const n = x.tipo === 'peca' ? `${rotulo(x.slot ?? '')}: ${x.onde}` : x.tipo === 'passiva' ? `Passiva: ${x.onde}` : x.tipo === 'suporte' ? `Suporte sem efeito em ${x.onde}` : x.tipo === 'maldicao' ? `Maldição: ${x.onde}` : `Conta que falhou: ${x.onde}`; m.set(n, [...(m.get(n) ?? []), x]); }
    return [...m].map(([nome, l]) => ({ nome, l }));
  });
}
/** Conjuntos de gemas, peças e árvore salvos dentro da build no Path of Building. */
@Component({
  selector: 'f-conjuntos', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@for (t of tipos; track t[0]) { @if (l()?.[t[0]]; as s) { @if (s.length) { <label class="rot">{{ t[1] }}<select [disabled]="s.length === 1" (change)="troca(t[0], +$any($event.target).value)">@for (x of s; track $index) { <option [value]="$index" [selected]="x.ativo">{{ x.nome }}</option> }</select></label> } } }`,
  styles: ':host { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }',
})
export class SeletorConjuntos { protected readonly loja = inject(Loja); protected readonly l = computed(() => this.loja.e().conjuntos); protected readonly tipos: [keyof Conjuntos, string][] = [['gemas', 'Gemas'], ['pecas', 'Peças'], ['arvore', 'Árvore']];
  protected troca(tipo: keyof Conjuntos, i: number): void {
    const p = this.loja.e().perfil, mexida = tipo === 'pecas' ? Object.keys(p?.pecas ?? {}).length : tipo === 'gemas' && p?.mudancas.some((m) => /(skills?|habilidades?) lidas?/.test(m.texto)) ? 1 : 0;
    void this.loja.tenta('build.conjunto', { tipo, i }, '', () => (mexida ? 'Conjunto trocado. O que você tinha posto à mão no outro saiu da conta; dá para desfazer em Builds salvas.' : ''));
  }
}

/** Versão curta, para o painel do jogo. */
@Component({
  selector: 'f-vista-geral', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, Quebrado, ForaConta, NumPipe, Dano, Combate, Igual, Prioridades, DanoSkills],
  template: `
    @let r = loja.resumo(); @let c = loja.conta(); @let p = loja.e().perfil;
    <div class="alto">
      @if (c && loja.skill(); as s) { <f-arte [gema]="{ nome: s.gema || s.nome, suporte: false }" [t]="40" /> }
      <div class="dano">@if (c) { <strong class="num">{{ loja.dps() | num }}</strong><span class="fraco">{{ loja.unidade() }} com {{ loja.skill()?.pt }}@if (loja.naLuta(); as v) {, na luta {{ v | num }} {{ loja.unidadeLuta() }} }</span> } @else if (r || loja.e().calculando || loja.e().erro) { <span class="fraco">{{ loja.semConta('Nenhuma habilidade que causa dano nesta build.') }}</span> }</div>
      <select aria-label="Habilidade calculada" [disabled]="!r" (change)="loja.tenta('build.ajusta', { skill: $any($event.target).value || null })"><option value="" [selected]="!p?.skill">Habilidade automática</option>@for (s of r?.skills; track s.id) { <option [value]="s.id" [selected]="p?.skill === s.id">{{ s.pt }}{{ s.estimativa ? ' (estimativa)' : '' }}</option> }</select>
      <select aria-label="Contra quem" (change)="cenario($any($event.target).value)">@for (x of cenarios; track x.id) { <option [value]="x.id" [selected]="p?.cenario === x.id">{{ x.nome }}</option> }</select>
    </div>
    <f-dano />
    <f-combate [mini]="true" /><f-igual [mini]="true" />
    <f-quebrado /><f-fora />
    @if (c?.desligada) { <p class="alerta">{{ c!.desligada }}</p> }
    @if (r?.avisoSkill; as a) { <p class="alerta">{{ a }}</p> }
    @if (c) { <dl class="ficha num">@for (x of [...n().defesa.slice(0, 6), ...n().res]; track x[0]) { <div><dt>{{ x[0] }}</dt><dd [class]="x[2]">{{ x[1] }}</dd></div> }</dl> }
    <div class="dois">
      <section class="quadro"><header><h2>O que fazer primeiro</h2></header>@if (loja.dif()) { <f-prioridades [max]="6" /> } @else { <p class="fraco">Escolha um guia na Forja para ver o que falta.</p> }</section>
      @if (r) { <section class="quadro"><header><h2>Dano de cada habilidade</h2></header><f-dano-skills [max]="6" /></section> }
    </div>`,
  styles: `
    :host { display: grid; gap: 10px; container-type: inline-size; } .alto { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; } .dano { margin-right: auto; display: flex; align-items: baseline; gap: 8px; small { display: block; font-size: 12px; } strong { font-size: 26px; line-height: 1.1; color: var(--ouro-claro); } } select { max-width: 190px; }
    .ficha { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 1px; background: var(--linha); border: 1px solid var(--linha); border-radius: var(--raio); overflow: hidden; div { background: var(--painel); padding: 5px 10px; } dt { color: var(--fraco); font-size: 12px; white-space: nowrap; } dd { font-weight: 600; } } @container (max-width: 640px) { .ficha { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
    .dois { display: grid; gap: 10px; align-items: start; } @container (min-width: 640px) { .dois { grid-template-columns: repeat(2, minmax(0, 1fr)); } }`,
})
export class VistaGeral {
  protected readonly loja = inject(Loja);
  protected readonly cenarios = CENARIOS;
  protected readonly n = computed(() => numeros(this.loja));
  protected cenario(c: Cenario): void { void this.loja.tenta('build.ajusta', { cenario: c }); }
}

@Component({
  selector: 'f-resumo', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Arte, Dano, Combate, Igual, Quebrado, ForaConta, ComDica, NomePeca, Incompleta, Prioridades, DanoSkills, SeletorConjuntos, SeletorFase, RouterLink, Icone, NumPipe, PctPipe, QuandoPipe],
  template: `<div class="pag">
    @if (loja.e().perfil; as p) {
      @let r = loja.resumo(); @let c = loja.conta(); @let ref = loja.e().referencia;
      <div class="topo"><div class="quem">@if (r) { <f-arte class="retrato" [classe]="r.asc || r.classe" [l]="84" [a]="64" /> }<div><h1>{{ p.nome }}</h1>@if (r) { <p>{{ r.classe }}{{ r.asc && r.asc !== r.classe ? ', ' + r.asc : '' }}, nível {{ loja.nivel() }}{{ loja.e().mercado?.liga ? ', liga ' + loja.e().mercado!.liga : '' }}</p> }<p class="aux">{{ origem[p.origem.tipo] }}, atualizada {{ p.atualizado | quando }}</p></div></div>
        @if (p.origem.tipo !== 'guia') { <button class="bt" [disabled]="!!loja.ocupado()" (click)="atualiza()"><f-icone n="renova" [t]="14" />Atualizar</button> }@if (p.jogo) { <a class="bt" routerLink="/montar"><f-icone n="lapis" [t]="14" />Editar personagem</a> }<a class="bt" routerLink="/comparar"><f-icone n="comparar" />Comparar peça</a><a class="bt prim" routerLink="/melhorar"><f-icone n="melhorar" />Melhorar</a></div>
      <f-incompleta />
      @if (c?.desligada) { <p class="faixa">{{ c!.desligada }}</p> }
      @if (p.avisos?.length) { <details class="faixa"><summary>{{ p.avisos!.length === 1 ? 'Uma coisa do guia ficou' : p.avisos!.length + ' coisas do guia ficaram' }} de fora ou sem certeza</summary><ul>@for (a of p.avisos; track $index) { <li>{{ a }}</li> }</ul></details> }
      @if (r?.avisoSkill; as a) { <p class="faixa">{{ a }}</p> }
      <f-quebrado /><f-fora />
      <f-combate /><f-igual />
      <div class="col3">
        <div class="pilha">
          <section class="quadro"><header><h2 class="prin">@if (loja.skill(); as s) { <f-arte [gema]="{ nome: s.gema || s.nome, suporte: false }" [t]="34" /> }{{ loja.skill()?.pt ?? 'Dano' }}</h2>@if (c) { <strong class="num ouro dps">{{ loja.dps() | num }} {{ loja.unidade() }}</strong> }</header>
            @if (c) { <f-dano /> @if (loja.skill()?.suportes?.length) { <ul class="sup">@for (x of loja.skill()!.suportes; track $index; let i = $index) { <li class="chip"><f-arte [gema]="{ nome: x, suporte: true }" [t]="24" />{{ loja.skill()!.suportesPt[i] ?? x }}</li> }</ul> } }
            @else { <p class="fraco">{{ loja.semConta('Nenhuma habilidade que causa dano nesta build.') }}</p> }</section>
          <section class="quadro"><header><h2>Defesa</h2></header>
            @if (c) { <dl class="res num">@for (x of n().res; track x[0]; let i = $index) { <div [class]="'r' + i"><dt>{{ x[0] }}</dt><dd [class]="x[2]">{{ x[1] }}</dd></div> }</dl><dl class="par">@for (x of n().defesa; track x[0]) { <dt>{{ x[0] }}</dt><dd [class]="x[2]">{{ x[1] }}</dd> }</dl> }</section>
          <section class="quadro"><header><h2>Dano de cada habilidade</h2></header><f-dano-skills /></section>
        </div>
        <div class="pilha"><section class="quadro"><header><h2>Equipamento</h2><a class="leve" routerLink="/equipamento">Abrir</a></header>
          <table class="zebra"><tbody>@for (x of pecas(); track x.slot) { <tr class="vai" tabindex="0" role="link" [attr.aria-label]="'Abrir ' + rotulo(x.slot)" (click)="abre(x.slot)" (keydown.enter)="abre(x.slot)"><td class="fraco fino">{{ rotulo(x.slot) }}</td><td><div class="pc"><f-nome-peca [p]="x.p" [nome]="x.p.nomePt" [sob]="x.p.basePt !== x.p.nomePt ? x.p.basePt : ''" [t]="38" [fDica]="{ peca: x.p, slot: x.slot }" />@if (p.pecas[x.slot]) { <span class="marca ouro">trocada</span> }</div></td></tr> } @empty { <tr><td class="fraco">{{ loja.semConta('Nenhuma peça nesta build.') }}</td></tr> }</tbody></table></section>
          @if (skills().length) { <section class="quadro"><header><h2>Habilidades</h2><a class="leve" routerLink="/gemas">Abrir</a></header>
            <table class="zebra"><tbody>@for (s of skills(); track $index) { <tr><td><div class="gm"><f-arte [gema]="s.g" [t]="34" [fDica]="{ gema: s.g }" />{{ s.g.pt }}</div></td><td class="n fraco fino num">{{ s.g.nivel == null ? '' : 'nível ' + s.g.nivel }}</td><td><div class="sups">@for (x of s.sup; track $index) { <f-arte [gema]="x" [t]="26" [fDica]="{ gema: x }" /> }</div></td></tr> }</tbody></table></section> }</div>
        <div class="pilha">
          @if (!p.jogo) { <section class="quadro"><header><h2>Conjuntos do Path of Building</h2></header><f-conjuntos /></section> }
          <section class="quadro"><header><h2 class="corta gn">{{ ref ? ref.nome : 'Build de referência' }}</h2>@if (ref) { <a class="leve" routerLink="/diferencas">Diferenças</a> }</header>
            @if (ref) { <div class="fila fs"><f-fase />@if (loja.e().resumoFase?.conta; as k) { @if (c && k.dps > 0) { @let meu = loja.base() / (c.jogo?.fator ?? 1); <span class="num fraco">você tem <span [class]="tom(meu - (k.jogo?.dps ?? k.dps))">{{ (meu / (k.jogo?.dps ?? k.dps) - 1) * 100 | pct: 0 }}</span> do DPS dela</span> } }</div><f-prioridades [max]="9" /> }
            @else { <div class="vazio"><p>Escolha um guia ou a build de outra pessoa. A Forja compara com a sua e mostra o que falta, do mais importante para o menos.</p><a class="bt" routerLink="/referencia">Escolher referência</a></div> }</section>
        </div>
      </div>
    } @else {
      <section class="inicio"><header><h1>Bem-vindo à Forja</h1><p>Como você quer trazer a sua build?</p></header>
        <div class="dois">
          <a class="porta gr" routerLink="/montar"><f-icone n="lapis" [t]="24" /><b>Usar os meus itens, um a um</b><small>A Forja lê classe, nível e passivas do registro que o jogo grava. Cada peça e habilidade você copia no jogo com Ctrl+C e cola aqui com Ctrl+V.</small><small class="ed">É o seu personagem de verdade, sem outro programa.</small></a>
          <a class="porta gr" routerLink="/importar"><f-icone n="importa" [t]="24" /><b>Importar uma build pronta</b><small>Cole um link ou código e vem tudo de uma vez: poe.ninja, Path of Building, Maxroll, Mobalytics, pobb.in e outros.</small><small class="ed">É o mais rápido. De um guia, vêm as peças do autor.</small></a></div>
        <a class="porta" routerLink="/referencia"><f-icone n="referencia" [t]="20" /><span><b>Só adicionar um guia para seguir</b><small>Fica ao lado da sua build, para comparar. Não é obrigatório.</small></span><f-icone n="direita" /></a>
        <a class="porta" routerLink="/precos"><f-icone n="lupa" [t]="20" /><span><b>Explorar a Forja</b><small>Ver o preço de um item, as moedas e os painéis por cima do jogo já funcionam sem personagem.</small></span><f-icone n="direita" /></a></section>
    }</div>`,
  styles: `.inicio { display: grid; gap: 8px; width: min(720px, 100%); margin: clamp(0px, 5vh, 60px) auto 0; header { display: grid; gap: 4px; margin-bottom: 10px; } h1 { font-size: 26px; } header p { color: var(--fraco); font-size: 15px; } } .inicio .dois { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 6px; } .porta { display: flex; align-items: center; gap: 16px; padding: 12px 16px; background: var(--painel); border: 1px solid var(--linha); border-radius: var(--raio); color: var(--texto); text-decoration: none; span { flex: 1; display: grid; gap: 2px; } b { font-size: 15px; color: var(--titulo); } small { font-size: 13px; color: var(--fraco); } f-icone { color: var(--fraco); } &:hover { background: var(--passa); border-color: var(--linha-2); } } .porta.gr { flex-direction: column; align-items: flex-start; gap: 8px; padding: 18px; background: var(--marcado); border-color: var(--ouro); f-icone { color: var(--ouro-claro); } b { font-size: 17px; } small { color: var(--texto-2); } .ed { margin-top: auto; padding-top: 6px; color: var(--fraco); } } .dps { font-size: 17px; padding-right: 6px; } .sup { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 8px; .chip { padding: 2px 8px 2px 3px; } } .vai { cursor: pointer; } .quem { align-items: center !important; flex-wrap: nowrap !important; } .prin, .gm, .pc { display: flex; align-items: center; gap: 10px; min-width: 0; } .pc .marca { margin-left: auto; } .sups { display: flex; flex-wrap: wrap; gap: 4px; justify-content: flex-end; } .gn { max-width: 70%; } .fs { margin-bottom: 6px; justify-content: space-between; } h2 { min-width: 0; }
    .res { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-bottom: 6px; div { background: var(--fundo-2); border: 1px solid var(--linha); border-radius: 4px; padding: 3px 0 5px; text-align: center; } dt { font-size: 12px; color: var(--fraco); } dd { font-weight: 600; font-size: 15px; } .r0 dt { color: var(--fogo); } .r1 dt { color: var(--frio); } .r2 dt { color: var(--raio-c); } .r3 dt { color: var(--caos); } }`,
})
export class Resumo {
  protected readonly loja = inject(Loja);
  protected readonly rotulo = rotulo;
  protected readonly tom = tom;
  protected readonly origem = { codigo: 'Código colado', ninja: 'Pelo poe.ninja', arquivo: 'Pelo Path of Building', jogo: 'Montada na Forja', guia: 'De um guia, com as peças do autor' };
  protected readonly n = computed(() => numeros(this.loja));
  protected readonly pecas = computed(() => { const p = this.loja.resumo()?.pecas ?? {}; return ORDEM.filter((s) => p[s]).map((slot) => ({ slot, p: p[slot] })); });
  protected readonly skills = computed(() => (this.loja.e().minha?.grupos ?? []).filter((g) => g.ligado && !g.fonte).flatMap((g) => { const s = g.gemas.find((x) => !x.suporte && !x.dada); return s ? [{ g: s, sup: g.gemas.filter((x) => x.suporte) }] : []; }));
  protected atualiza(): void { void this.loja.tenta('build.atualiza', null, 'Buscando o personagem', (r) => r.texto); }
  protected abre(slot: string): void { location.hash = '#/equipamento?slot=' + encodeURIComponent(slot); }
}
