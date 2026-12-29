import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { daCarta, indice, LADO, nomeCasa } from '../../../../shared/templo';
import type { CasaTemplo, SalaTemplo } from '../../../../shared/tipos';
import { Loja } from '../core/loja';
import { LojaTemplo } from '../core/templo';
import { urlSala } from '../shared/arte';
import { CartaTemplo, tracoPath } from '../shared/carta-templo';
import { Icone } from '../shared/icone';

const ROM = ['', 'I', 'II', 'III', 'IV'];
/** o tabuleiro do jogo é um losango: a entrada fica no meio do lado de baixo à esquerda, e a Atziri no meio do lado de cima à direita */
const M = 40;
const POS = Array.from({ length: LADO * LADO }, (_, i) => { const c = i % LADO, r = Math.floor(i / LADO); return { i, casa: nomeCasa(i), x: (c - r) * M, y: (c + r) * M }; });
type Modo = '' | 'caiu' | 'architect';
/** Onde pôr cada sala do Vaal Temple. A pessoa marca as cartas que recebeu, e o tabuleiro numera as casas. */
@Component({
  selector: 'f-vista-templo', changeDetection: ChangeDetectionStrategy.OnPush, imports: [CartaTemplo, Icone],
  host: { '[class.mini]': 'mini()', '(document:paste)': 'colou($event)' },
  template: `@if (l.t(); as t) { @let e = l.e(); @let p = l.plano()!;
    <div class="ladoa">
      <section class="quadro"><header><h2>1. Mostre o console</h2><button class="bt" [class.prim]="!p.passos.length" [disabled]="lendo()" (click)="cola()">{{ lendo() ? 'Lendo…' : 'Colar print' }}</button></header>
        @if (tecla()) { <p><strong>No jogo:</strong> abra o console e aperte {{ tecla() }}. Os números aparecem em cima dele.</p> }
        <p><strong>Ou por print:</strong> Windows + Shift + S no console, e Ctrl+V aqui.</p>
        @if (duvidas().length) { <p class="faixa">Não reconhecido: {{ duvidas().join(', ') }}. Marque à mão.</p> }
        @if (e.cartas.length) { <div class="mao"><span class="aux">Suas cartas. Clique para tirar.</span><button class="leve" (click)="l.muda({ cartas: [], nao: [] })">Limpar</button></div><div class="baralho">@for (c of e.cartas; track $index) { <button class="carta com" [title]="'Tirar ' + t.nome(c)" (click)="larga(c)"><f-carta-templo [id]="c" [t]="24" />{{ t.nome(c) }}</button> }</div> }
        <details><summary>Marcar as cartas à mão</summary>
        <div class="baralho">@for (f of formas; track f) { <button class="carta so" title="Path com este formato" [attr.aria-label]="'Path, formato ' + $index" (click)="recebe('path' + f)"><f-carta-templo [id]="'path' + f" [t]="24" /></button> }@for (s of cartas(); track s.id) { <button class="carta" [title]="s.curto + '. ' + sobe(s)" (click)="recebe(s.id)">{{ s.nomes[0] }}</button> }</div></details>
      </section>
      <section class="quadro"><header><h2>2. Onde pôr</h2>@if (p.passos.length) { <button class="bt prim" (click)="tudo()">Coloquei todas</button> }</header>
        <label class="rot">O que você quer do templo<select (change)="l.muda({ objetivo: $any($event.target).value })">@for (o of t.d.objetivos; track o.id) { <option [value]="o.id" [selected]="o.id === e.objetivo">{{ o.nome }}</option> }</select></label>
        @if (!e.cartas.length) { <p class="fraco">Mostre o console, e aqui aparece a melhor casa para cada uma, já na ordem.</p> }
        <ol class="linhas">@for (q of p.passos; track q.mao) { <li [class.on]="sobre() === ix(q.casa)" (mouseenter)="sobre.set(ix(q.casa))" (mouseleave)="sobre.set(-1)"><b class="vez num">{{ $index + 1 }}</b><f-carta-templo [id]="q.carta" [t]="30" /><div class="cresce"><strong>{{ t.nome(q.carta) }}</strong> em <strong class="ouro num">{{ q.casa }}</strong>@for (x of q.porque; track $index) { <small>{{ x }}.</small> }</div>
          <button class="leve so" title="O jogo não deixa pôr aqui: procurar outra casa" aria-label="O jogo não deixa pôr aqui" (click)="recusa(q.carta, q.casa)"><f-icone n="fecha" [t]="13" /></button></li> }</ol>
        @for (c of p.sobram; track $index) { <p class="aux">{{ t.nome(c) }}: sem lugar que ajude agora. <button class="leve" (click)="larga(c)">Tirar da mão</button></p> }
        @if (p.passos.length) { <p class="aux">Clique no número, no tabuleiro, a cada carta que colocar. Se a casa não acender em verde no jogo, aperte o X, e a Forja acha outra.</p> }
        @if (e.nao.length) { <button class="leve" (click)="l.muda({ nao: [] })">Esquecer {{ e.nao.length === 1 ? 'a casa recusada' : 'as ' + e.nao.length + ' casas recusadas' }}</button> }
      </section>
      @if (!mini()) { <section class="quadro"><header><h2>O que o templo rende</h2></header>
        <table class="num"><thead><tr><th></th><th class="n">Agora</th><th class="n">Com as cartas</th></tr></thead><tbody>@for (r of rende(); track r.nome) { <tr><td>{{ r.nome }}</td><td class="n fraco">{{ r.a ? '+' + r.a + '%' : '' }}</td><td class="n" [class.ganho]="r.b > r.a" [class.perda]="r.b < r.a">{{ r.b ? '+' + r.b + '%' : '0' }}</td></tr> } @empty { <tr><td class="fraco" colspan="3">Ainda não há salas ligadas à entrada.</td></tr> }</tbody></table></section> }
      @if (med(); as m) { @if (m.protege != null || m.sobe != null) { <section class="quadro"><header><h2>Medallions</h2></header>
        @if (m.protege != null) { <p>Juatalotli's (protege uma sala): use em <strong class="ouro">{{ qual(m.protege) }}</strong>.</p> }@if (m.sobe != null) { <p>Quipolatl's (sobe um nível): use em <strong class="ouro">{{ qual(m.sobe) }}</strong>.</p> }</section> } }
      <label class="lin"><input type="checkbox" [checked]="e.nivel4" (change)="l.muda({ nivel4: !e.nivel4 })">Tenho a passiva Transcendent Progress (nível IV)</label>
    </div>
    <div class="ladob">
      <div class="fila"><button class="bt" [attr.aria-pressed]="modo() === 'caiu'" (click)="troca('caiu')">Marcar o que caiu</button><button class="bt" [disabled]="!l.volta()" (click)="l.desfaz()">Desfazer</button><button class="leve" (click)="novo()">{{ certeza() ? 'Apagar mesmo?' : 'Templo novo' }}</button></div>
      @if (modo() === 'caiu') { <p class="faixa">Voltou do templo? Clique em cada sala que não está mais lá. A que ligava outras vira Path, como no jogo.</p> }
      @else if (modo() === 'architect') { <p class="faixa">Clique na casa em que o Architect's Chamber aparece no seu console.</p> }
      @else if (!temArchitect()) { <p class="faixa"><span class="cresce">O lugar do Architect muda de pessoa para pessoa. Marque o seu uma vez.</span><button class="bt" (click)="troca('architect')">Marcar</button></p> }
      <div class="mesa">
      <svg viewBox="-364 -44 728 728" role="group" aria-label="Tabuleiro do templo">
        <text class="porta" x="-215" y="535">Entrada</text><text class="porta" x="215" y="118">Atziri</text>
        @for (q of quadro(); track q.i) { <g role="button" tabindex="0" [attr.transform]="'translate(' + q.x + ' ' + q.y + ')'" [class]="q.classe" [class.on]="sobre() === q.i || aberta() === q.i" [attr.aria-label]="q.diz" (click)="toca(q.i)" (keydown.enter)="toca(q.i)" (keydown.space)="$event.preventDefault(); toca(q.i)" (mouseenter)="sobre.set(q.i)" (mouseleave)="sobre.set(-1)"><title>{{ q.diz }}</title>
          <path d="M0 -37 37 0 0 37 -37 0Z" />@if (q.n) { <text class="gr" y="-7">{{ q.n }}</text><text class="em" y="8">{{ q.nome }}</text> } @else if (q.traco) { <path class="traco" [attr.d]="q.traco" /> } @else if (q.arte && !semArte().has(q.arte)) { <image [attr.href]="q.arte" x="-19" y="-21" width="38" height="38" (error)="falta(q.arte)" />@if (q.nivel !== 'I') { <text class="nv" x="17" y="19">{{ q.nivel }}</text> } } @else if (q.nome) { <text y="1">{{ q.nome }}</text><text class="ni" y="16">{{ q.nivel }}</text> } @else { <text class="ca" y="4">{{ q.casa }}</text> }</g> }
      </svg>
      @if (aberta() >= 0) { @let c = l.casas()[aberta()]; <section class="quadro solto surge" [class.dir]="direita()"><header><h2>{{ c ? qual(aberta()) : 'O que está em ' + nomeDe(aberta()) + '?' }}</h2><button class="leve so" aria-label="Fechar" (click)="aberta.set(-1)"><f-icone n="fecha" [t]="13" /></button></header>
        @if (c) { <div class="fila"><button class="bt" (click)="caiu(aberta())">Caiu</button><button class="bt" (click)="poe(null)">Tirar</button>
          @if (niveis(c).length) { <span class="aux">Nível no jogo:</span><div class="grupo">@for (n of niveis(c); track n) { <button [attr.aria-pressed]="(c.n ?? 0) === n" (click)="nivel(c, n)">{{ n ? rom[n] : 'Automático' }}</button> }</div> }</div>
          @if (t.dados(c.s); as s) { <p class="aux">{{ sobe(s) }}</p> } }
        @else { <div class="baralho">@for (x of fixas; track x[0]) { <button class="carta" (click)="poe(x[0])">{{ x[1] }}</button> }@for (s of t.d.salas; track s.id) { <button class="carta" (click)="poe(s.id)">{{ s.curto }}</button> }</div> }</section> }
      </div>
      <p class="aux">Regras do patch {{ t.d.patch }}, conferidas em {{ t.d.data }}. As ligações e o alcance do Generator vêm de testes de jogadores: na dúvida, vale o que o console mostra.</p>
    </div> } @else { <p class="fraco">Abrindo o templo…</p> }`,
  styles: `:host { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); align-items: start; } .ladoa, .ladob { display: grid; gap: 12px; min-width: 0; align-content: start; } .ladob { justify-items: stretch; }
    @container (min-width: 680px) { :host { grid-template-columns: minmax(230px, 5fr) minmax(0, 9fr); } } @container (min-width: 1100px) { :host { grid-template-columns: 400px minmax(0, 1fr); } }
    .baralho { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 6px; } .carta { padding: 3px 8px; min-height: 28px; border: 1px solid var(--linha-2); border-radius: 5px; background: var(--campo); color: var(--texto-2); font-size: 12.5px; &:hover { border-color: var(--ouro); color: var(--titulo); } }
    ol li { align-items: flex-start; border-radius: 4px; &.on { background: var(--marcado-f); } } small { display: block; color: var(--fraco); font-size: 12px; line-height: 1.35; } .mao { display: flex; align-items: center; justify-content: space-between; margin-top: 8px; } .com { display: inline-flex; align-items: center; gap: 6px; padding-left: 4px; } .so { padding: 2px; } details { margin-top: 8px; } summary { cursor: pointer; color: var(--texto-2); font-size: 13px; } p + p { margin-top: 4px; } .vez { flex: none; width: 22px; height: 22px; margin-top: 1px; border-radius: 50%; background: var(--ouro); color: var(--sobre-ouro); display: grid; place-items: center; font-size: 12px; } .rot { margin-bottom: 6px; } .quadro > .leve { padding-left: 0; }
    .mesa { position: relative; > .solto { position: absolute; top: 0; left: 0; width: min(330px, 100%); &.dir { left: auto; right: 0; } } }
    svg { display: block; width: 100%; max-height: calc(100vh / var(--zoom, 1) - 210px); min-height: 340px; } g { cursor: pointer; outline: 0; } path { fill: var(--campo); stroke: var(--linha-2); stroke-width: 1.5; } g:hover path, g.on path, g:focus-visible path { stroke: var(--ouro-claro); stroke-width: 2.5; }
    text { text-anchor: middle; fill: var(--titulo); font-size: 13px; font-weight: 600; pointer-events: none; } .ca { fill: var(--desligado); font-size: 11px; font-weight: 400; } .ni { fill: var(--ouro); font-size: 12px; } image { mix-blend-mode: screen; } .nv { fill: var(--ouro-claro); font-size: 15px; stroke: #0b0c0f; stroke-width: 4px; paint-order: stroke; } .porta { fill: var(--texto-2); font-size: 14px; } .gr { font-size: 18px; font-weight: 700; } .em { font-size: 12.5px; }
    .sala path { fill: var(--realce); stroke: var(--linha-3); } .path path { fill: var(--elevado); stroke: var(--ouro-apagado); } .path .traco, .path:hover .traco { fill: none; stroke: var(--ouro-escuro); stroke-width: 9; stroke-linecap: round; } .path text { fill: var(--texto-2); font-weight: 500; } .solta path { stroke: var(--perda); stroke-dasharray: 4 3; } .alvo path { fill: rgb(227 189 118 / .16); stroke: var(--ouro-medio); }
    .plano path { fill: var(--ouro); stroke: var(--ouro-claro); } .plano text { fill: var(--sobre-ouro); }
    :host(.mini) svg { max-height: none; }`,
})
export class VistaTemplo {
  readonly mini = input(false);
  protected readonly l = inject(LojaTemplo);
  private readonly loja = inject(Loja);
  protected readonly rom = ROM;
  /** cotovelos, retas, três saídas e a cruz: 1 em cima à direita, 2 embaixo à direita, 4 embaixo à esquerda, 8 em cima à esquerda */
  protected readonly formas = [3, 6, 12, 9, 5, 10, 7, 14, 13, 11, 15];
  protected readonly lendo = signal(false);
  protected readonly duvidas = signal<string[]>([]);
  protected readonly semArte = signal<ReadonlySet<string>>(new Set());
  protected readonly tecla = computed(() => this.loja.aj().teclas.templo);
  protected readonly fixas = [['path', 'Path'], ['architect', "Architect's Chamber"], ['restrita', 'Sala restrita']];
  protected readonly ix = indice;
  protected readonly nomeDe = nomeCasa;
  protected readonly sobre = signal(-1);
  protected readonly aberta = signal(-1);
  /** do lado contrário ao da casa, para não tapar o que a pessoa clicou */
  protected readonly direita = computed(() => (POS[this.aberta()]?.x ?? 0) < 0);
  protected readonly modo = signal<Modo>('');
  protected readonly certeza = signal(false);
  /** Legion e Transcendent Barracks não vêm como carta: uma Garrison é que se transforma. */
  protected readonly cartas = computed(() => this.l.t()!.d.salas.filter((s) => !s.vira));
  protected readonly temArchitect = computed(() => Object.values(this.l.e().casas).some((c) => c.s === 'architect'));
  protected readonly med = computed(() => { const t = this.l.t(), o = this.l.objetivo(); return t && o ? t.medalhoes(this.l.casas(), o, this.l.teto()) : null; });
  protected readonly rende = computed(() => { const t = this.l.t()!, p = this.l.plano()!, v = (x: number | undefined) => Math.round(x ?? 0); return Object.entries(t.d.efeitos).map(([k, nome]) => ({ nome: nome[0].toUpperCase() + nome.slice(1), a: v(p.antes.soma[k]), b: v(p.depois.soma[k]) })).filter((r) => r.a || r.b).sort((a, b) => b.b - a.b); });
  protected readonly quadro = computed(() => {
    const t = this.l.t()!, casas = this.l.casas(), p = this.l.plano()!, c = p.antes, passo = new Map(p.passos.map((q, k) => [indice(q.casa), { n: k + 1, q }]));
    return POS.map((q) => ({ traco: '', arte: '', ...q })).map((q) => {
      const s = c.sala[q.i], x = passo.get(q.i);
      if (x) return { ...q, n: x.n, nome: this.rot(x.q.carta), nivel: '', classe: 'plano', diz: `${x.n}. ${t.nome(x.q.carta)} em ${q.casa}. Clique quando colocar.` };
      if (!casas[q.i] || !s) return { ...q, n: 0, nome: '', nivel: '', classe: q.i === t.entrada || q.i === t.fim ? 'alvo' : '', diz: `${q.casa}, vazia${q.i === t.entrada ? ', junto da entrada' : q.i === t.fim ? ', embaixo da Atziri' : ''}` };
      const com = !!t.dados(s);
      if (s === 'path') q.traco = tracoPath(casas[q.i]!.p, 20);
      else if (this.loja.aj().imagens && s !== 'restrita') q.arte = urlSala(s);
      return { ...q, n: 0, nome: this.rot(s), nivel: com ? ROM[c.nivel[q.i]] : '', classe: (com ? 'sala' : s === 'path' ? 'path' : 'alvo') + (c.ligada[q.i] || s === 'architect' ? '' : ' solta'), diz: `${t.nome(s, c.nivel[q.i])} em ${q.casa}${c.ligada[q.i] ? '' : ', sem ligação com a entrada'}` };
    });
  });
  /** cabe dentro do losango */
  private rot(s: string): string { s = daCarta(s).s; return ({ generator: 'Generat.', commander: 'Command.', spymaster: 'Spymast.', synthflesh: 'Synthfl.', surgeon: 'Surgeon', alchemy: 'Alchemy', thaumaturge: 'Thaumat.', corruption: 'Corrupt.', sacrificial: 'Sacrif.', vault: 'Vault', golem: 'Golem', legion: 'Legion', transcendent: 'Transc.' } as Record<string, string>)[s] ?? this.l.t()!.curto(s); }
  protected sobe(s: SalaTemplo): string {
    const t = this.l.t()!, r = s.sobe, n = (x: string) => t.curto(x), l: string[] = [];
    if (r.cada) l.push(r.cada.map(n).join(' e '));
    if (r.conta) l.push(`cada ${r.conta.map(n).join(' ou ')}, da segunda em diante`);
    if (r.soma) l.push(`cada ${n(r.soma)}`);
    if (r.energia) l.push('a energia de um Generator, pelos Paths');
    return r.jogo ?? (r.copia ? `Fica com o nível do ${n(r.copia)} ao lado.` : l.length ? `Sobe com: ${l.join('; ')}.` : 'Tem um nível só.');
  }
  protected qual(i: number): string { const c = this.l.plano()!.antes, t = this.l.t()!, s = c.sala[i]; return s ? `${t.nome(s, c.nivel[i])}, em ${nomeCasa(i)}` : nomeCasa(i); }
  protected niveis(c: CasaTemplo): number[] { const s = this.l.t()!.dados(c.s); return !s || s.nomes.length === 1 ? [] : [0, 1, 2, 3, ...(this.l.teto() === 4 ? [4] : [])].filter((n) => n !== 1); }
  protected falta(u: string): void { this.semArte.update((x) => new Set(x).add(u)); }
  protected colou(e: ClipboardEvent): void { if ((e.target as Element | null)?.closest?.('input, textarea')) return; void this.cola(); }
  protected async cola(): Promise<void> {
    if (this.lendo()) return;
    this.lendo.set(true); this.modo.set(''); this.aberta.set(-1);
    try {
      const r = await this.loja.pede('templo.print', null);
      this.duvidas.set(r.duvidas);
      this.loja.diz(`Li ${r.salas} casas e ${r.cartas === 1 ? '1 carta' : `${r.cartas} cartas`}.`, 'ganho');
    } catch (x) { this.loja.diz((x as Error).message, 'perda'); }
    this.lendo.set(false);
  }
  protected recebe(s: string): void { const c = this.l.e().cartas; if (c.length < 12) this.l.muda({ cartas: [...c, s] }); }
  private semCarta(s: string): { cartas: string[]; nao?: string[] } { const c = [...this.l.e().cartas], i = c.indexOf(s); if (i >= 0) c.splice(i, 1); return c.length ? { cartas: c } : { cartas: c, nao: [] }; }
  protected larga(s: string): void { this.l.muda(this.semCarta(s)); }
  protected recusa(s: string, casa: string): void { this.l.muda({ nao: [...this.l.e().nao, `${s}@${casa}`] }); }
  protected tudo(): void { const x = [...this.l.casas()]; for (const q of this.l.plano()!.passos) x[indice(q.casa)] = daCarta(q.carta); this.l.poeCasas(x, { cartas: [], nao: [] }); this.loja.diz('Tabuleiro atualizado. Na volta, marque o que caiu.', 'ganho'); }
  protected troca(m: Modo): void { this.aberta.set(-1); this.modo.update((x) => (x === m ? '' : m)); }
  protected novo(): void { if (!this.certeza()) { this.certeza.set(true); setTimeout(() => this.certeza.set(false), 3000); return; } this.certeza.set(false); this.aberta.set(-1); const a = Object.entries(this.l.e().casas).filter(([, c]) => c.s === 'architect'); this.l.muda({ casas: Object.fromEntries(a), cartas: [], nao: [] }); }
  protected caiu(i: number): void { this.l.poeCasas(this.l.t()!.cai(this.l.casas(), i)); this.aberta.set(-1); }
  protected poe(s: string | null): void { this.l.poeCasa(this.aberta(), s ? { s } : null); this.aberta.set(-1); }
  protected nivel(c: CasaTemplo, n: number): void { this.l.poeCasa(this.aberta(), n ? { s: c.s, n } : { s: c.s }); }
  protected toca(i: number): void {
    const casa = this.l.casas()[i], q = this.l.plano()!.passos.find((x) => indice(x.casa) === i);
    if (this.modo() === 'architect') { const x = this.l.casas().map((c) => (c?.s === 'architect' ? null : c)); x[i] = { s: 'architect' }; this.l.poeCasas(x); this.modo.set(''); return; }
    if (this.modo() === 'caiu') { if (casa && casa.s !== 'architect') this.caiu(i); return; }
    if (q) { this.l.poeCasa(i, daCarta(q.carta), this.semCarta(q.carta)); return; }
    this.aberta.update((a) => (a === i ? -1 : i));
  }
}
@Component({
  selector: 'f-templo', changeDetection: ChangeDetectionStrategy.OnPush, imports: [VistaTemplo],
  template: `<div class="pag"><div class="topo"><div><h1>Vaal Temple</h1><p>A Forja lê o console por foto e diz em que casa pôr cada carta.</p></div></div><f-vista-templo /></div>`,
})
export class TemploTela {}
