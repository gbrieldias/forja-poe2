// O personagem de quem joga, montado dentro da Forja: o registro do jogo dá classe, nível e passivas; peças e habilidades entram por Ctrl+C e Ctrl+V.
import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { rotulo } from '../../../../shared/constantes';
import { ESSENCIAIS } from '../../../../shared/completude';
import type { AchadoLog, DadosArvore, Falta, PecaRef, PontoExtra } from '../../../../shared/tipos';
import { NumPipe, QuandoPipe } from '../core/formato';
import { Loja } from '../core/loja';
import { Arte } from '../shared/arte';
import { ComDica } from '../shared/dica';
import { Icone } from '../shared/icone';
import { pedeExtras } from '../shared/extras';
import { Registro } from '../shared/registro';
import { MontarSkills } from './montar-skills';
import { conta } from '../../../../shared/texto';

const OnPush = ChangeDetectionStrategy.OnPush;
type Passo = 'quem' | 'pecas' | 'skills' | 'passivas' | 'bonus' | 'pronto';
const PASSOS: { id: Passo; nome: string }[] = [{ id: 'quem', nome: 'Personagem' }, { id: 'pecas', nome: 'Equipamento' }, { id: 'skills', nome: 'Habilidades' }, { id: 'passivas', nome: 'Passivas' }, { id: 'bonus', nome: 'Bônus' }, { id: 'pronto', nome: 'Resumo' }];
export const ESTADO: Record<Falta['estado'], [string, string]> = { completo: ['Completo', 'ganho'], parcial: ['Parcial', 'alerta'], pendente: ['Pendente', 'perda'], conferir: ['Precisa conferir', 'alerta'] };

/** Achar o personagem no registro do jogo, ou dizer quem ele é. */
@Component({
  selector: 'f-montar-quem', changeDetection: OnPush, imports: [Arte, QuandoPipe, RouterLink],
  template: `
    <section class="quadro"><header><h2>Personagens que jogaram neste PC</h2><button class="bt" [disabled]="lendo()" (click)="procura()">Procurar de novo</button></header>
      @if (lendo()) { <p class="fraco">Lendo o registro do jogo. Num arquivo grande leva alguns segundos.</p> }
      @else if (!arquivo()) { <div class="vazio"><p>O registro do jogo não foi encontrado neste PC. Ele se chama Client.txt e fica na pasta logs, dentro da pasta do Path of Exile 2.</p><button class="bt prim" (click)="escolhe()">Escolher o arquivo</button></div> }
      @else {
        <ul class="linhas">@for (x of lista(); track x.nome) { <li>
          <f-arte [classe]="x.asc || x.classe" [l]="62" [a]="46" /><span class="cresce"><b class="corta">{{ x.nome }}</b><small class="aux">{{ x.asc || x.classe }}, nível {{ x.nivel }}. {{ x.pontos ? conta(x.pontos, 'passiva', 'passivas') + ' no registro' : 'Sem passivas no registro' }}. Visto {{ x.quando | quando }}</small>@if (x.desde > 2) { <small class="aux">O registro começa no nível {{ x.desde }}: o que veio antes você completa.</small> }</span>
          @if (x.perfil) { <button class="bt" [disabled]="!!loja.ocupado()" (click)="monta(x.nome)">{{ x.perfil === loja.e().perfil?.id ? 'Aberto' : 'Abrir' }}</button> } @else { <button class="bt" [class.prim]="$first" [disabled]="!!loja.ocupado()" (click)="monta(x.nome)">É este</button> }</li>
        } @empty { <li class="fraco">O registro existe, mas nenhum personagem subiu de nível nele. Diga ao lado quem ele é.</li> }</ul>
        <p class="aux arq">Lido de <span class="copia">{{ arquivo() }}</span></p><button class="leve" (click)="escolhe()">Usar outro arquivo</button>
      }</section>
    <div class="pilha">
      <section class="quadro"><header><h2>Meu personagem não está na lista</h2></header>
        <div class="campos"><label class="rot">Nome<input #n maxlength="40" placeholder="Como quiser chamar"></label>
          <label class="rot">Classe<select (change)="classe.set($any($event.target).value); asc.set('')"><option value="">Escolha</option>@for (c of classes(); track c.id) { <option [value]="c.nome" [selected]="c.nome === classe()">{{ c.nome }}</option> }</select></label>
          <label class="rot">Ascendência<select [disabled]="!classe()" (change)="asc.set($any($event.target).value)"><option value="">Ainda não tem</option>@for (a of ascs(); track a.id) { <option [value]="a.nome" [selected]="a.nome === asc()">{{ a.nome }}</option> }</select></label>
          <label class="rot">Nível<input #v type="number" min="1" max="100" value="1"></label></div>
        <button class="bt" [disabled]="!classe() || !!loja.ocupado()" (click)="mao(n.value, +v.value)">Começar por aqui</button></section>
      <section class="quadro"><header><h2>O que a Forja lê nesse arquivo</h2></header><p class="fraco prosa">O próprio jogo grava o Client.txt. Dele saem a classe, a ascendência, o nível e as passivas que você marcou. Peças e habilidades não estão lá: você copia no jogo e cola aqui.</p><p class="fraco prosa">O bate-papo também fica nesse arquivo. A Forja pula essas linhas, não guarda nada delas, não muda o arquivo e não envia nada para fora.</p><a class="leve" routerLink="/importar">Prefiro importar uma build pronta</a></section>
    </div>`,
  styles: `:host { display: grid; gap: 12px; align-items: start; } @container (min-width: 780px) { :host { grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr); } } li .cresce { display: grid; } .arq { margin-top: 10px; word-break: break-all; } .campos { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 12px; input, select { width: 100%; text-align: left; } } .prosa { margin-bottom: 8px; } .leve { padding-left: 0; }`,
})
export class MontarQuem {
  protected readonly loja = inject(Loja);
  protected readonly conta = conta;
  private readonly rota = inject(Router);
  protected readonly lendo = signal(true); protected readonly arquivo = signal(''); protected readonly lista = signal<AchadoLog[]>([]);
  protected readonly classe = signal(''); protected readonly asc = signal(''); private readonly dados = signal<DadosArvore | null>(null);
  protected readonly classes = computed(() => (this.dados()?.classes ?? []).filter((c) => c.asc.length));
  protected readonly ascs = computed(() => this.classes().find((c) => c.nome === this.classe())?.asc ?? []);
  constructor() { void this.procura(); void this.loja.arvore().then((d) => this.dados.set(d), () => undefined); }
  protected async procura(): Promise<void> { this.lendo.set(true); const r = await this.loja.tenta('jogo.acha', null); this.arquivo.set(r?.arquivo ?? ''); this.lista.set(r?.lista ?? []); this.lendo.set(false); }
  protected async escolhe(): Promise<void> { if (await this.loja.tenta('ajustes.registro', null)) await this.procura(); }
  protected async monta(nome: string): Promise<void> { if (await this.loja.tenta('jogo.cria', { nome }, 'Montando o personagem')) this.segue(); }
  protected async mao(nome: string, nivel: number): Promise<void> { if (await this.loja.tenta('jogo.criaMao', { nome, classe: this.classe(), asc: this.asc(), nivel: Math.min(100, Math.max(1, Math.round(nivel) || 1)) }, 'Criando o personagem')) this.segue(); }
  private segue(): void { void this.rota.navigate(['/montar'], { queryParams: { passo: 'pecas' } }); }
}

const LUGAR: [string, string][] = [['Weapon 1', 'a1'], ['Helmet', 'el'], ['Weapon 2', 'a2'], ['Body Armour', 'pe'], ['Amulet', 'am'], ['Ring 1', 'r1'], ['Ring 2', 'r2'], ['Gloves', 'lu'], ['Belt', 'ci'], ['Boots', 'bo'], ['Flask 1', 'f1'], ['Flask 2', 'f2'], ['Charm 1', 'c1'], ['Charm 2', 'c2'], ['Charm 3', 'c3'], ['Weapon 1 Swap', 'b1'], ['Weapon 2 Swap', 'b2']];
/** Encaixe que não vem da árvore (dentro de uma luva, dado por um óleo) não aparece na build lida: a peça sai do próprio texto dela. */
const doTexto = (slot: string, raw: string): PecaRef => { const l = raw.split(/\r?\n/), rar = /^Rarity: (\w+)/i.exec(l[0])?.[1].toUpperCase() ?? '', nome = l[1] ?? '', base = /RARE|UNIQUE/.test(rar) ? (l[2] ?? '') : nome; return { slot, nome, base, basePt: base, rar, linhas: [], pt: [], runas: 0 }; };
interface Nicho { slot: string; area: string; p: PecaRef | null; estado: string; diz: string }
/** Os espaços do personagem: o que já foi registrado, o que falta e o que está mesmo vazio. */
@Component({
  selector: 'f-montar-pecas', changeDetection: OnPush, imports: [Arte, ComDica, Registro],
  template: `
    <div class="pilha"><f-registro [slot]="aberto()" modo="peca" (feito)="aberto.set('')" />
      <section class="quadro"><header><h2>O que falta</h2><span class="aux num">{{ conta(registradas(), 'registrada', 'registradas') }}</span></header>
        @if (faltam().length) { <p class="fraco">Clique no que você não usa e marque como vazio. O resto pode ficar para depois: cada peça é salva na hora.</p><div class="chips">@for (s of faltam(); track s) { <button class="chip" (click)="aberto.set(s)">{{ rotulo(s) }}</button> }</div> }
        @else { <p class="ganho">Todos os espaços principais estão respondidos.</p> }
        @if (!encaixes().length) { <p class="fraco">As joias aparecem aqui quando o encaixe delas estiver marcado na sua árvore.</p> }</section></div>
    <section class="quadro bon" aria-label="Espaços do personagem">
      <div class="boneco">@for (n of nichos(); track n.slot) { <button class="nicho" [style.grid-area]="n.area" [class]="n.p?.rar ?? n.estado" [attr.aria-pressed]="n.slot === aberto()" [attr.aria-label]="rotulo(n.slot) + ': ' + n.diz" [fDica]="n.p ? { peca: n.p, slot: n.slot } : null" (click)="abre(n.slot)">@if (n.p) { <f-arte [peca]="n.p" [l]="1" [a]="1" [diz]="rotulo(n.slot)" /> } @else { <small>{{ rotulo(n.slot) }}</small>@if (n.estado !== 'pendente') { <small class="e">{{ n.estado }}</small> } }</button> }</div>
      @if (outros().length) { <div class="joias">@for (n of outros(); track n.slot) { <button class="nicho" [class]="n.p?.rar ?? n.estado" [attr.aria-pressed]="n.slot === aberto()" [attr.aria-label]="rotulo(n.slot) + ': ' + n.diz" [fDica]="n.p ? { peca: n.p, slot: n.slot } : null" (click)="abre(n.slot)">@if (n.p) { <f-arte [peca]="n.p" [t]="34" diz="Jewel" /> } @else { <small>{{ rotulo(n.slot) }}</small> }</button> }</div> }
      @if (escolhido(); as n) { <div class="sel"><div class="cresce"><b>{{ rotulo(n.slot) }}{{ perto(n.slot) }}</b><span class="fraco">{{ n.p ? n.p.nome : n.diz }}</span></div>
        @if (n.p) { <button class="bt" (click)="larga(n.slot)">Tirar a peça</button> } @else if (n.estado === 'vazio') { <button class="bt" (click)="vazio(n.slot, false)">Não está vazio</button> } @else { <button class="bt" (click)="vazio(n.slot, true)">Está vazio mesmo</button> }</div>
      } @else { <p class="aux">Clique num espaço para escolher onde a próxima peça entra. Sem escolher, a Forja acha o lugar dela.</p> }
    </section>`,
  styles: `:host { display: grid; gap: 12px; align-items: start; } @container (min-width: 780px) { :host { grid-template-columns: minmax(0, 960px) 436px; } }
    .chips { display: flex; flex-wrap: wrap; gap: 5px; margin: 8px 0 2px; } .chip:hover { border-color: var(--ouro); } .bon { display: grid; gap: 10px; }
    .boneco { --c: 44px; display: grid; gap: 6px; justify-content: center; grid-template-columns: repeat(8, var(--c)); grid-auto-rows: var(--c); grid-template-areas: 'a1 a1 . el el . a2 a2' 'a1 a1 . el el am a2 a2' 'a1 a1 r1 pe pe r2 a2 a2' 'b1 b1 . pe pe . b2 b2' 'b1 b1 . pe pe . b2 b2' 'lu lu . ci ci . bo bo' 'lu lu c1 c2 c3 . bo bo' 'f1 f1 . . . . f2 f2'; }
    .nicho { display: grid; place-content: center; justify-items: center; padding: 3px; border: 1px solid var(--linha-2); border-radius: 4px; background: var(--campo); min-width: 0; min-height: 0; overflow: hidden; f-arte { width: 100% !important; height: 100% !important; } &:has(f-arte) { place-content: stretch; justify-items: stretch; } small { font-size: 11px; line-height: 1.2; text-align: center; color: var(--fraco); } .e { color: var(--apagado); } &:hover { background: var(--passa); } &[aria-pressed='true'] { background: var(--marcado); outline: 1px solid var(--ouro); outline-offset: -1px; } }
    .pendente { border-color: var(--ouro-escuro); small { color: var(--ouro-claro); } } .vazio, .opcional { background: var(--fundo-2); border-style: dashed; border-color: var(--linha); display: grid; max-width: none; } .UNIQUE { border-color: var(--l-unico); } .RARE { border-color: var(--l-raro); } .MAGIC { border-color: var(--l-magico); }
    .joias { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; border-top: 1px solid var(--linha); padding-top: 10px; .nicho { width: 46px; height: 46px; } } .sel { display: flex; align-items: center; gap: 10px; border-top: 1px solid var(--linha); padding-top: 10px; > div { display: grid; } }`,
})
export class MontarPecas {
  protected readonly loja = inject(Loja);
  protected readonly conta = conta;
  protected readonly rotulo = rotulo;
  protected readonly aberto = signal('');
  private readonly j = computed(() => this.loja.e().perfil?.jogo);
  protected readonly extras = pedeExtras(this.loja);
  protected readonly encaixes = computed(() => this.extras()?.encaixes ?? []);
  private readonly peca = computed(() => { const f = this.loja.e().minha; return new Map([...(f?.pecas ?? []).map((p): [string, PecaRef] => [p.slot, p]), ...(f?.passivas?.joias ?? []).map((x): [string, PecaRef] => [`Jewel ${x.no}`, { slot: 'Jewel', nome: x.nome, base: x.base, basePt: x.base, rar: x.rar ?? '', linhas: x.linhas, pt: x.pt, runas: 0 }])]); });
  private nicho(slot: string, area = ''): Nicho {
    const j = this.j(), tem = j?.pecas[slot], p = tem ? (this.peca().get(slot) ?? doTexto(slot, tem.raw)) : null, vazio = !!j?.vazios?.includes(slot), estado = vazio ? 'vazio' : ESSENCIAIS.includes(slot) || slot.startsWith('Jewel ') ? 'pendente' : 'opcional';
    return { slot, area, p, estado, diz: p ? 'registrada' : { vazio: 'vazio', pendente: 'ainda não registrado', opcional: 'só se você usar' }[estado]! };
  }
  protected readonly nichos = computed(() => LUGAR.map(([s, a]) => this.nicho(s, a)));
  protected readonly outros = computed(() => { const fixos = new Set(LUGAR.map(([s]) => s)); return [...new Set([...this.encaixes().map((n) => `Jewel ${n.no}`), ...Object.keys(this.j()?.pecas ?? {})])].filter((s) => !fixos.has(s)).map((s) => this.nicho(s)); });
  protected readonly faltam = computed(() => this.nichos().filter((n) => n.estado === 'pendente' && !n.p).map((n) => n.slot));
  protected readonly registradas = computed(() => Object.keys(this.j()?.pecas ?? {}).length);
  protected readonly escolhido = computed(() => [...this.nichos(), ...this.outros()].find((n) => n.slot === this.aberto()));
  protected perto(s: string): string { const p = this.encaixes().find((n) => `Jewel ${n.no}` === s)?.perto; return p ? ` perto de ${p}` : ''; }
  protected abre(s: string): void { this.aberto.update((v) => (v === s ? '' : s)); }
  protected larga(slot: string): void { void this.loja.tenta('build.larga', { slot }); this.aberto.set(''); }
  protected vazio(slot: string, sim: boolean): void { const l = (this.j()?.vazios ?? []).filter((x) => x !== slot); void this.loja.tenta('jogo.muda', { vazios: sim ? [...l, slot] : l }); this.aberto.set(''); }
}

/** O que o registro contou da árvore e o que só a pessoa sabe. */
@Component({
  selector: 'f-montar-passivas', changeDetection: OnPush, imports: [RouterLink, Icone],
  template: `@if (extras(); as x) { @let j = loja.e().perfil!.jogo!;
    <section class="quadro"><header><h2>O que já está marcado</h2><button class="bt" [disabled]="!!loja.ocupado()" (click)="le()"><f-icone n="renova" [t]="14" />Ler o registro agora</button></header>
      <dl class="par"><dt>Passivas na árvore</dt><dd>{{ x.pontos }}</dd><dt>Da ascendência</dt><dd>{{ x.ascendencia }}</dd>@if (j.set1.length || j.set2.length || j.set3?.length) { <dt>Só com um conjunto de armas</dt><dd>{{ j.set1.length + j.set2.length + (j.set3?.length ?? 0) }}</dd> }<dt>Cabem com uma arma na mão</dt><dd>{{ x.saldo.cabem }}: {{ x.saldo.nivel }} do nível, {{ x.saldo.missao }} de missão{{ x.saldo.ascendencia ? ', ' + x.saldo.ascendencia + ' da ascendência' : '' }}</dd><dt>Podem ser de conjunto</dt><dd>{{ x.saldo.doConjunto }} em cada um dos {{ x.saldo.conjuntos }} conjuntos{{ x.saldo.virou ? ': ' + x.saldo.missao + ' de missão e ' + x.saldo.virou + ' da ascendência' : '' }}</dd><dt>De onde veio</dt><dd>{{ j.nosDe === 'registro' ? 'Registro do jogo' : 'Marcadas por você' }}</dd></dl>
      @if (x.faltam > 0) { <p class="faixa">O nível {{ j.nivel }} já deu pelo menos {{ x.pontos + x.faltam }} pontos, sem contar os de missão. {{ x.faltam === 1 ? 'Falta 1' : 'Faltam ' + x.faltam }}. Ou você ainda não gastou, ou o registro não tem o começo.</p> }
      @if (x.soltos) { <div class="faixa sol"><p>{{ x.soltos === 1 ? '1 ponto do registro não liga' : x.soltos + ' pontos do registro não ligam' }} na sua árvore e {{ x.soltos === 1 ? 'fica' : 'ficam' }} fora da conta. O jogo grava o clique antes de você confirmar: se desistiu, pode descartar. Se você tem mesmo esses pontos, falta marcar o caminho: na árvore eles aparecem com um anel claro.</p><button class="bt" [disabled]="!!loja.ocupado()" (click)="loja.tenta('jogo.esquece', null)">Descartar</button></div> }
      <div class="fila"><a class="bt prim" routerLink="/arvore" [queryParams]="{ edita: 1 }"><f-icone n="arvore" [t]="14" />{{ x.pontos ? 'Conferir na árvore' : 'Marcar na árvore' }}</a></div>
      @if (x.saldo.passam) { <p class="faixa">Você tem {{ x.pontos }} marcadas, e com uma arma na mão cabem {{ x.saldo.cabem }}. As de um conjunto de armas não valem junto com as de outro, e a conta está somando todas. Em Conferir na árvore, escolha cada conjunto e clique nas que são dele: o que depende de cada uma vai junto. Este aviso some quando couber.</p> }
      <p class="aux">O registro não diz quais pontos valem só com um conjunto de armas. Se você usa isso, escolha o conjunto na árvore e clique nesses pontos.</p></section>
    <div class="pilha">
      <section class="quadro"><header><h2>Nível e ascendência</h2></header><div class="fila"><label class="rot">Nível<input type="number" min="1" max="100" [value]="j.nivel" (change)="muda({ nivel: entre(+$any($event.target).value, 1, 100) })"></label><label class="rot">Ascendência<select (change)="muda({ asc: $any($event.target).value })"><option value="" [selected]="!j.asc">Ainda não tem</option>@for (a of ascs(); track a.id) { <option [value]="a.nome" [selected]="a.nome === j.asc">{{ a.nome }}</option> }</select></label>
        <label class="rot">Armas na mão<select (change)="muda({ arma: $any(+$any($event.target).value) })"><option value="1" [selected]="(j.arma ?? 1) === 1">Conjunto 1</option><option value="2" [selected]="j.arma === 2">Conjunto 2</option></select></label></div></section>
      @if (x.atributos.total) { <section class="quadro"><header><h2>Pontos de atributo</h2><span class="aux num">{{ conta(x.atributos.total, 'ponto', 'pontos') }}</span></header><p class="fraco">O registro mostra que você marcou, mas não para qual atributo. No jogo, abra a ficha do personagem e aperte {{ loja.aj().teclas.ler || 'a tecla de ler a tela' }}: com as suas peças já na build, a Forja descobre sozinha. Ou conte na sua árvore.</p>
        <div class="fila">@for (a of ATR; track a[0]) { <label class="rot"><span [class]="a[2]">{{ a[1] }}</span><input type="number" min="0" [max]="x.atributos.total" [value]="atr()[a[0]]" (change)="poe(a[0], +$any($event.target).value)"></label> }<button class="bt" [disabled]="soma() !== x.atributos.total" (click)="muda({ atributos: atr() })">Guardar</button></div>
        @if (soma() !== x.atributos.total) { <p class="alerta aux">A soma está em {{ soma() }}. Precisa dar {{ x.atributos.total }}.</p> }</section> }
      @if (x.escolhas.length) { <section class="quadro"><header><h2>Passivas com escolha</h2></header>@for (e of x.escolhas; track e.no) { <label class="rot esc">{{ e.nome }}<select (change)="escolha(e, +$any($event.target).value)"><option value="0">Escolha</option>@for (o of e.op ?? []; track o.id) { <option [value]="o.id" [selected]="op(e.no) === o.id">{{ o.nome }}: {{ (o.p ?? o.e).join(', ') }}</option> }</select></label> }</section> }
    </div> }`,
  styles: `:host { display: grid; gap: 12px; align-items: start; } @container (min-width: 780px) { :host { grid-template-columns: repeat(2, minmax(0, 1fr)); } } .faixa, .fila { margin-top: 10px; } .sol { flex-wrap: wrap; p { flex: 1 1 240px; } } .aux { margin-top: 8px; } .fila { align-items: end; } .fila input { width: 84px; } .esc { margin-bottom: 8px; select { width: 100%; } }`,
})
export class MontarPassivas {
  protected readonly loja = inject(Loja);
  protected readonly conta = conta;
  protected readonly ATR = [['str', 'Força', 'c-forca'], ['dex', 'Destreza', 'c-destreza'], ['int', 'Inteligência', 'c-inteligencia']] as const;
  protected readonly extras = pedeExtras(this.loja);
  private readonly dados = signal<DadosArvore | null>(null);
  protected readonly ascs = computed(() => this.dados()?.classes.find((c) => c.nome === this.loja.e().perfil?.jogo?.classe)?.asc ?? []);
  protected readonly atr = linkedSignal(() => { const a = this.extras()?.atributos; return { str: a?.str ?? 0, dex: a?.dex ?? 0, int: a?.int ?? 0 }; });
  protected readonly soma = computed(() => { const a = this.atr(); return a.str + a.dex + a.int; });
  constructor() { void this.loja.arvore().then((d) => this.dados.set(d), () => undefined); }
  protected readonly entre = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, Math.round(v) || a));
  protected poe(k: 'str' | 'dex' | 'int', v: number): void { this.atr.update((a) => ({ ...a, [k]: Math.max(0, Math.round(v) || 0) })); }
  protected op(no: number): number | undefined { return this.loja.e().perfil?.jogo?.escolhas.find((x) => x.no === no)?.op; }
  protected escolha(e: PontoExtra, op: number): void { const l = (this.loja.e().perfil?.jogo?.escolhas ?? []).filter((x) => x.no !== e.no); this.muda({ escolhas: op ? [...l, { no: e.no, op }] : l }); }
  protected muda(a: Parameters<Loja['pede']>[1] & object): void { void this.loja.tenta('jogo.muda', a as never); }
  protected le(): void { void this.loja.tenta('build.atualiza', null, 'Lendo o registro do jogo', (r) => r.texto); }
}

/** Os bônus permanentes da campanha. O jogo não grava, então a pessoa confere. */
@Component({
  selector: 'f-montar-bonus', changeDetection: OnPush, imports: [],
  template: `@if (extras(); as x) { @let j = loja.e().perfil!.jogo!;
    <section class="quadro"><header><h2>Bônus que as missões dão para sempre</h2><button class="bt" (click)="todos(x.bonus)">Marcar todos</button><button class="bt" (click)="muda([])">Limpar</button></header>
      <p class="fraco prosa">Marque os que você já ganhou.@if (j.nivel >= 65 && !j.bonusOk) { Pelo seu nível, a Forja deixou marcados os que não têm escolha. }</p>
      <ul class="lista">@for (b of x.bonus; track b.no) { <li [class.on]="tem(b.no)"><label><input type="checkbox" [checked]="tem(b.no)" (change)="alterna(b)"><span><b>{{ b.nome }}</b>@if (!b.op) { <small class="aux">{{ (b.p ?? b.e).join(', ') }}</small> }</span></label>
        @if (b.op) { <select [attr.aria-label]="'Escolha de ' + b.nome" (change)="opcao(b, +$any($event.target).value)"><option value="0">Ainda não escolhi</option>@for (o of b.op; track o.id) { <option [value]="o.id" [selected]="op(b.no) === o.id">{{ (o.p ?? o.e).join(', ') || o.nome }}</option> }</select> }</li> }</ul>
      <div class="fila">@if (j.bonusOk) { <span class="ganho">Conferido.</span> } @else { <button class="bt prim" (click)="ok()">Está certo assim</button> }</div></section> }`,
  styles: `.lista { display: grid; gap: 6px; margin: 10px 0; @container (min-width: 760px) { grid-template-columns: repeat(2, minmax(0, 1fr)); } } li { display: grid; gap: 6px; align-content: start; padding: 7px 10px; background: var(--fundo-2); border: 1px solid var(--linha); border-radius: 4px; &.on { border-color: var(--ouro-escuro); } select { width: 100%; } } label { display: flex; gap: 10px; align-items: flex-start; input { margin-top: 2px; } span { display: grid; } }`,
})
export class MontarBonus {
  protected readonly loja = inject(Loja);
  protected readonly extras = pedeExtras(this.loja);
  private l() { return this.loja.e().perfil?.jogo?.bonus ?? []; }
  protected tem(no: number): boolean { return this.l().some((x) => x.no === no); }
  protected op(no: number): number | undefined { return this.l().find((x) => x.no === no)?.op; }
  protected muda(bonus: { no: number; op?: number }[]): void { void this.loja.tenta('jogo.muda', { bonus }); }
  protected alterna(b: PontoExtra): void { this.muda(this.tem(b.no) ? this.l().filter((x) => x.no !== b.no) : [...this.l(), { no: b.no }]); }
  protected opcao(b: PontoExtra, op: number): void { this.muda([...this.l().filter((x) => x.no !== b.no), ...(op ? [{ no: b.no, op }] : [])]); }
  protected todos(l: PontoExtra[]): void { this.muda(l.map((b) => ({ no: b.no, ...(this.op(b.no) ? { op: this.op(b.no)! } : {}) }))); }
  protected ok(): void { void this.loja.tenta('jogo.muda', { bonusOk: true }, '', () => 'Bônus conferidos.'); }
}

@Component({
  selector: 'f-montar-pronto', changeDetection: OnPush, imports: [Arte, RouterLink, NumPipe, Icone],
  template: `@let p = loja.e().perfil!; @let j = p.jogo!; @let c = loja.conta();
    <section class="quadro"><header><h2>O que a Forja sabe do seu personagem</h2></header>
      <ul class="linhas">@for (f of loja.e().falta ?? []; track f.nome) { <li><div class="cresce"><b>{{ f.nome }}</b><span class="fraco">{{ f.diz }}</span>@if (f.efeito) { <small class="aux">{{ f.efeito }}</small> }</div><span class="marca" [class]="ESTADO[f.estado][1]">{{ ESTADO[f.estado][0] }}</span>@if (f.estado !== 'completo') { <a class="bt" routerLink="/montar" [queryParams]="{ passo: onde(f) }">Completar</a> }</li> }</ul></section>
    <section class="quadro"><header><h2 class="quem"><f-arte [classe]="j.asc || j.classe" [l]="62" [a]="46" />{{ p.nome }}</h2></header>
      @if (c) { <dl class="par num"><dt>{{ loja.skill()?.pt ?? 'Dano' }}</dt><dd><b class="ouro">{{ loja.dps() | num }} {{ loja.unidade() }}</b></dd><dt>Vida</dt><dd>{{ c.ficha['Life'] | num }}</dd><dt>Escudo de energia</dt><dd>{{ c.ficha['EnergyShield'] | num }}</dd><dt>EHP</dt><dd>{{ c.ficha['TotalEHP'] | num }}</dd><dt>Fogo, frio, raio, caos</dt><dd>{{ c.ficha['FireResist'] | num }}%, {{ c.ficha['ColdResist'] | num }}%, {{ c.ficha['LightningResist'] | num }}%, {{ c.ficha['ChaosResist'] | num }}%</dd></dl> } @else { <p class="fraco">{{ loja.semConta('Registre uma habilidade que causa dano para ver os números.') }}</p> }
      <p class="aux">Daqui em diante é só manter: nível e passivas entram sozinhos com o jogo aberto, e peça nova entra copiando de novo.</p>
      <div class="fila acoes"><a class="bt prim" routerLink="/resumo">Ver minha build</a><a class="bt" routerLink="/melhorar"><f-icone n="melhorar" [t]="14" />Procurar melhorias</a><a class="bt" routerLink="/comparar"><f-icone n="comparar" [t]="14" />Comparar uma peça</a>@if (!loja.e().referencia) { <a class="bt" routerLink="/referencia"><f-icone n="referencia" [t]="14" />Adicionar build de referência</a> }</div></section>`,
  styles: `:host { display: grid; gap: 12px; align-items: start; } @container (min-width: 780px) { :host { grid-template-columns: repeat(2, minmax(0, 1fr)); } } li > div { display: grid; } .quem { display: flex; align-items: center; gap: 12px; } .aux { margin-top: 8px; } .acoes { margin-top: 12px; }`,
})
export class MontarPronto {
  protected readonly loja = inject(Loja); protected readonly ESTADO = ESTADO;
  protected readonly onde = (f: Falta): string => ({ quem: 'passivas', pecas: 'pecas', skills: 'skills', passivas: 'passivas', bonus: 'bonus', atributos: 'passivas' })[f.id];
}

@Component({
  selector: 'f-montar', changeDetection: OnPush, imports: [MontarQuem, MontarPecas, MontarSkills, MontarPassivas, MontarBonus, MontarPronto, RouterLink, Icone],
  template: `<div class="pag">
    <div class="topo"><div><h1>{{ j() ? loja.e().perfil!.nome : 'Conectar meu personagem' }}</h1><p>{{ j() ? 'Tudo é salvo na hora. Pode sair e continuar depois.' : 'A Forja monta o seu personagem com o que o jogo grava e o que você copia.' }}</p></div>
      @if (j() && atual() !== 'quem') { <button class="bt" [disabled]="!loja.e().perfil!.mudancas.length" (click)="loja.tenta('build.desfaz', null, '', $any(diz))"><f-icone n="desfaz" [t]="14" />Desfazer</button> }</div>
    <nav class="passos" aria-label="Etapas">@for (p of passos; track p.id; let i = $index) { <a [class.aqui]="p.id === atual()" [class.nao]="!j() && p.id !== 'quem'" [attr.aria-current]="p.id === atual() ? 'step' : null" routerLink="/montar" [queryParams]="{ passo: j() || p.id === 'quem' ? p.id : 'quem' }"><i class="num" [class]="cor(p.id)">@if (cor(p.id) === 'ok') { <f-icone n="certo" [t]="12" /> } @else { {{ i + 1 }} }</i><span>{{ p.nome }}</span></a> }</nav>
    @switch (atual()) { @case ('quem') { <f-montar-quem /> } @case ('pecas') { <f-montar-pecas /> } @case ('skills') { <f-montar-skills /> } @case ('passivas') { <f-montar-passivas /> } @case ('bonus') { <f-montar-bonus /> } @case ('pronto') { <f-montar-pronto /> } }
    @if (j() && atual() !== 'pronto') { <div class="fila fim">@if (outro(-1); as p) { <a class="bt" routerLink="/montar" [queryParams]="{ passo: p.id }">Voltar</a> }@if (outro(1); as p) { <a class="bt" [class.prim]="feito()" routerLink="/montar" [queryParams]="{ passo: p.id }">{{ feito() ? 'Continuar: ' : 'Deixar para depois e ir para: ' }}{{ p.nome }}</a> }</div> }
  </div>`,
  styles: `.passos { display: flex; gap: 4px; border: 1px solid var(--linha); border-radius: var(--raio); background: var(--fundo-2); padding: 4px; overflow: auto; a { flex: 1; display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 32px; padding: 0 10px; border-radius: 4px; color: var(--texto-2); text-decoration: none; white-space: nowrap; &:hover { background: var(--elevado); color: var(--titulo); } &.aqui { background: var(--marcado); color: var(--titulo); } &.nao { color: var(--apagado); pointer-events: none; } }
    i { width: 20px; height: 20px; flex: none; display: grid; place-items: center; border-radius: 50%; border: 1px solid var(--linha-2); font-style: normal; font-size: 12px; &.ok { border-color: var(--ganho); color: var(--ganho); } &.meio { border-color: var(--alerta); color: var(--alerta); } } } .fim { justify-content: flex-end; }`,
})
export class Montar {
  protected readonly loja = inject(Loja);
  readonly passo = input('');
  protected readonly passos = PASSOS;
  protected readonly j = computed(() => this.loja.e().perfil?.jogo ?? null);
  protected readonly diz = (r: { texto: string }): string => r.texto;
  private estado(p: Passo): Falta['estado'] | null { const l = (this.loja.e().falta ?? []).filter((f) => (p === 'passivas' ? ['passivas', 'atributos'].includes(f.id) : f.id === p)); return l.length ? (l.find((f) => f.estado !== 'completo')?.estado ?? 'completo') : p === 'bonus' ? 'completo' : null; }
  protected readonly atual = computed((): Passo => { const p = this.passo() as Passo; if (!this.j()) return 'quem'; if (PASSOS.some((x) => x.id === p)) return p; return (['pecas', 'skills', 'passivas', 'bonus'] as Passo[]).find((x) => this.estado(x) !== 'completo') ?? 'pronto'; });
  protected cor(p: Passo): string { if (!this.j()) return ''; const e = this.estado(p); return p === 'pronto' ? '' : e === 'completo' ? 'ok' : e === 'pendente' ? '' : 'meio'; }
  protected readonly feito = computed(() => this.atual() === 'quem' || !['pendente', 'parcial'].includes(this.estado(this.atual()) ?? ''));
  protected outro(d: number): { id: Passo; nome: string } | undefined { return PASSOS[PASSOS.findIndex((p) => p.id === this.atual()) + d]; }
}
