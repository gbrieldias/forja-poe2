import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, signal, untracked, viewChild, type OnDestroy } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { ArvoreAtlas, NoAtlas, RumoAtlas } from '../../../../shared/tipos';
import { Loja } from '../core/loja';
import { LojaMapas } from '../core/mapas';
import { ArteAtlas, type EstadoAtlas } from '../shared/arte-atlas';
import { LINHA } from '../shared/arvore-poe';
import { Icone } from '../shared/icone';
import { SemRegistro } from './tempos';
import { conta as plural, dobra } from '../../../../shared/texto';
import { Abrindo } from '../shared/abrindo';

interface Vista { u: number; x: number; y: number }
const RAIO = [52, 70, 104], PEGO = '#e3bd76', LIVRE = '#454954', RUMO = ['#75eda0', '#86b9f5'], AGORA = '#fff0cc';
const NOMES: Record<string, string> = { Main: 'Árvore principal', Incursion: 'Temple' };
/** A árvore do Atlas desenhada como a do jogo, com o que já está pego e o caminho recomendado numerado. */
@Component({
  selector: 'f-atlas', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Abrindo, Icone, RouterLink, SemRegistro],
  template: `<div class="pag"><div class="topo"><div><h1>Atlas</h1><p>{{ frase() }}</p></div></div>
    <f-sem-registro />
    <div class="ferro"><input placeholder="Procurar no Atlas" aria-label="Procurar no Atlas" [value]="busca()" (input)="busca.set($any($event.target).value)">@if (busca().length > 1) { <span class="aux num">{{ plural(acha().size, 'encontrada', 'encontradas') }}</span> }
      <div class="grupo" role="group" aria-label="Parte do Atlas">@for (g of partes(); track g[0]) { <button [attr.aria-pressed]="parte() === g[0]" (click)="vai(g[0])">{{ g[1] }}</button> }</div>
      <button class="bt so" title="Afastar" aria-label="Afastar" (click)="zoom(1 / 1.3)"><f-icone n="minimiza" [t]="14" /></button><button class="bt so" title="Aproximar" aria-label="Aproximar" (click)="zoom(1.3)"><f-icone n="mais" [t]="14" /></button>
      <ul class="legenda"><li><i [style.background]="cores[0]"></i>já pegou</li><li><i [style.background]="cores[1]"></i>pegar a seguir</li><li><i [style.background]="cores[2]"></i>prioridade na liga</li></ul></div>
    <div class="corpo">
      <div class="tela" #caixa><canvas #cv (pointerdown)="pega($event)" (pointermove)="move($event)" (pointerup)="arrasto = null" (pointercancel)="arrasto = null" (pointerleave)="sobre.set(null)" (wheel)="roda($event)"></canvas>
        @if (!arv()) { <f-abrindo class="meio" [erro]="falhou()" (denovo)="traz()">Abrindo o Atlas…</f-abrindo> }
        @if (sobre(); as n) { <div class="dica" [style.left.px]="dica().x" [style.top.px]="dica().y"><strong [class]="n.t === 2 ? 'especial' : 'ouro'">{{ n.nome }}</strong>@for (l of n.e; track $index) { <p>{{ l }}</p> }@if (n.op.length) { <p class="fraco">Escolha uma:</p>@for (l of n.op; track $index) { <p>• {{ l }}</p> } }@if (e()?.dicas?.[n.i]; as d) { <p class="ganho">{{ d }}</p> }<p class="aux">{{ diz(n) }}</p></div> }
      </div>
      @if (e(); as a) { <aside>
        @if (e0(); as m) { <section class="quadro quer"><header><h2>O que você quer farmar?</h2>@if (!escolhe()) { <button class="leve" (click)="abreObj.set(true)">Trocar</button> }</header>
          @if (escolhe()) { <p class="aux">A Forja diz em quais árvores e pontos gastar.</p>
            <div role="radiogroup" aria-label="O que você quer farmar">@for (o of m.objetivos; track o.id) { <button role="radio" [attr.aria-checked]="o.id === m.objetivo?.id" (click)="objetivo(o.id)"><strong>{{ o.nome }}</strong><small class="fraco">{{ o.diz }}</small></button> }
              <button role="radio" [attr.aria-checked]="!m.objetivo" (click)="objetivo('')"><strong>Sem objetivo</strong><small class="fraco">Cada árvore segue a ordem da Forja ou a escolha feita nela.</small></button></div> }
          @else if (m.objetivo; as o) { <p class="alvo">{{ o.nome }}</p><details [open]="parte() === 'Main'"><summary>Em quais árvores gastar</summary><p class="aux">Da mais útil para a menos. Cada uma tem os próprios pontos.</p>
            <ol class="linhas">@for (x of plano(); track x.arvore) { <li><button [attr.aria-current]="x.grupo === parte() ? 'true' : null" (click)="vai(x.grupo)"><b class="num" [style.background]="cores[0]">{{ $index + 1 }}</b><span class="todo"><strong>{{ x.nome }}</strong>@if (x.falta) { <small>{{ x.meu ? 'Pegue agora' : 'Ainda fechado. Por ora' }}: {{ x.prox }}</small><small class="fraco">{{ plural(x.falta, 'ponto', 'pontos') }} para {{ x.foco }}</small> }@else { <small class="ganho">Você já tem os pontos de {{ x.foco }}</small> }@if (x.porque) { <small class="fraco">{{ x.porque }}.</small> }</span></button></li> }</ol></details>
            @if (primeira(); as p) { <button class="bt" (click)="farma(p)">Farmar {{ p }}</button> } }
          @else { <p class="alvo">Sem objetivo</p> }</section> }
        <section class="quadro"><header><h2>{{ liga() || 'Árvore principal' }}</h2><span class="aux num">{{ conta().tem }} de {{ conta().de }} pontos</span></header>
          @if (lista()[0]; as r) { <div class="agora"><span class="etq">{{ foco() && r.quer ? 'Pegue agora, para ' + foco()!.nome : 'Pegue agora' }}</span><strong>{{ r.clica }}</strong>
            @if (foco() && !r.quer && falta().n) { <p class="fraco">O que falta para {{ foco()!.nome }} ainda está fechado. Enquanto não abre, siga a ordem da Forja.</p> }
            @for (l of agora()?.e ?? []; track $index) { <p>{{ l }}</p> }
            @if (r.agora !== r.no) { <p class="fraco">É o caminho até {{ r.nome }}: {{ r.nos.length }} pontos no total.</p> }
            @if (r.opcao) { <p>{{ r.agora === r.no ? 'Escolha' : 'Lá, escolha' }}: <strong>{{ r.opcao }}</strong></p> }
            @if (r.porque) { <p class="fraco">{{ r.porque }}.</p> }@if (r.requisito) { <p class="alerta">Abre com: {{ r.requisito }}</p> }
            <div class="fila"><button class="bt" (click)="foca(r.agora)">Ver na árvore</button><button class="bt" (click)="marca([r.agora], true)">Já tenho</button></div></div> }
          @else { <p class="ganho">Tudo o que foi recomendado já está pego.</p> }</section>
        @if (parte()) { <section class="quadro"><details><summary>Você já tem {{ conta().tem }} {{ conta().tem === 1 ? 'ponto' : 'pontos' }}</summary>
          @if (tenho(); as t) { @if (!t.nomes.length && !t.pequenos) { <p class="fraco">Nenhum ponto desta árvore no registro do jogo. Se você já pegou algum, marque com Já tenho.</p> }
            <ul class="linhas tem">@for (n of t.nomes; track n.i) { <li><button (click)="foca(n.i)"><span>{{ n.nome }}</span></button><button class="leve so" title="Não tenho este ponto" [attr.aria-label]="'Não tenho ' + n.nome" (click)="marca([n.i], false)"><f-icone n="fecha" [t]="12" /></button></li> }</ul>
            @if (t.pequenos) { <p class="aux">{{ t.nomes.length ? 'E mais ' : '' }}{{ t.pequenos === 1 ? '1 ponto pequeno' : t.pequenos + ' pontos pequenos' }}.</p> } }</details></section> }
        @for (g of depois(); track g.titulo) { <section class="quadro"><header><h2>{{ g.titulo }}</h2></header>
          @if (liga() && $first) { <p class="aux">Se um ponto ainda estiver fechado no jogo, siga para o próximo.</p> }
          <ol class="linhas">@for (r of g.l; track r.no) { <li><button (click)="foca(r.no)"><b class="num" [style.background]="rumo().has(r.no) ? cores[r.lado] : 'var(--fraco)'">{{ r.n }}</b><span><strong>{{ r.nome }}</strong>@if (r.pt && r.pt !== r.nome) { <small>{{ r.pt }}</small> }@if (r.opcao) { <small>Escolha: {{ r.opcao }}</small> }<small class="fraco">{{ r.nos.length > 1 ? r.nos.length + ' pontos até ela. ' : '' }}{{ r.porque }}</small>@if (r.requisito) { <small class="alerta">Abre com: {{ r.requisito }}</small> }</span></button><button class="leve so" title="Já tenho este ponto e o caminho até ele" [attr.aria-label]="'Já tenho ' + r.nome" (click)="marca(r.nos, true)"><f-icone n="certo" [t]="14" /></button></li> }</ol></section> }
        @if (focos().length) { <section class="quadro quer"><header><h2>O que você quer {{ liga() ? 'de ' + liga() : 'da principal' }}</h2>@if (!abre()) { <button class="leve" (click)="troca.set(true)">Trocar</button> }</header>
          @if (abre()) { <p class="aux">Vale só para esta árvore, acima do objetivo.</p>
            <div role="radiogroup" [attr.aria-label]="'O que você quer ' + (liga() ? 'de ' + liga() : 'dos seus mapas')">
              <button role="radio" [attr.aria-checked]="!propria()" (click)="quero('')"><strong>{{ doObjetivo() ? 'Seguir o objetivo' : 'Sem preferência' }}</strong><small class="fraco">{{ semFoco() }}</small></button>
              @for (f of focos(); track f.id) { <button role="radio" [attr.aria-checked]="f.id === propria()" (click)="quero(f.id)"><strong>{{ f.nome }}</strong>@if (f.maior) { <span class="marca ouro">Maior ganho medido</span> }<small class="fraco">{{ f.diz }}</small>@if (f.medido) { <small>{{ f.medido }}.</small> }@if (f.cuidado) { <small class="alerta">{{ f.cuidado }}</small> }</button> }</div> }
          @else if (foco(); as f) { <p class="alvo">{{ f.nome }}</p>
            @if (falta().n) { <p><strong class="num">{{ falta().n === 1 ? 'Falta 1 ponto' : 'Faltam ' + falta().n + ' pontos' }}</strong>{{ falta().ja === falta().n ? '.' : falta().ja ? ', ' + falta().ja + ' já ' + (falta().ja === 1 ? 'aberto.' : 'abertos.') : ', ainda ' + (falta().n === 1 ? 'fechado.' : 'fechados.') }}</p> }@else { <p class="ganho">Você já tem todos os pontos disto.</p> }
            @if (f.cuidado) { <p class="alerta">{{ f.cuidado }}</p> }
            <details><summary>O que rende e o que marcar</summary><p class="fraco">{{ f.diz }}</p><p class="aux">{{ f.medido ? 'Medido: ' + f.medido + '.' : 'Ninguém publicou quanto rende.' }}</p>
              <ul class="linhas">@for (n of doFoco(); track n.i) { <li><button (click)="foca(n.i)"><span><strong>{{ n.nome }}</strong>@if (n.opcao) { <small>Escolha: {{ n.opcao }}</small> }@if (n.porque) { <small class="fraco">{{ n.porque }}.</small> }<small [class]="n.tem ? 'ganho' : 'fraco'">{{ n.tem ? (n.opcao ? 'Você já tem. Confira no jogo se esta é a opção marcada.' : 'Você já tem.') : 'Ainda falta.' }}</small></span></button></li> }</ul>
              <p class="aux">Trocar a opção de um ponto que você já tem não custa nada.</p></details> }
          @else { <p class="alvo">Sem preferência</p><p class="fraco">{{ semFoco() }}</p> }
          @if (liga()) { @if (meuFarm()) { <p class="aux">{{ liga() }} é o seu farm.</p> }@else { <button class="bt" (click)="farma(liga())">Farmar {{ liga() }}</button> } }@else { <a class="bt" routerLink="/farm">Escolher o farm</a> }</section> }
        @if (liga()) { @if (onde(); as o) { <section class="quadro"><header><h2>Onde ganhar pontos</h2></header><p>{{ o }}</p></section> } }
        @else { <section class="quadro"><header><h2>Árvores das ligas</h2></header><ul class="linhas">@for (l of ligas(); track l.grupo) { <li><button (click)="vai(l.grupo)"><span class="todo"><strong>{{ l.nome }}</strong>@if (l.quer) { <small class="ouro">Você quer {{ l.quer }}</small> }<small class="fraco">{{ l.prox ? 'Pegue agora: ' + l.prox : 'Tudo pego' }}</small></span><span class="aux num">{{ l.tem }} de {{ l.de }}</span></button></li> }</ul></section> }
        @if (!liga() && a.mestre; as s) { <section class="quadro"><header><h2>Mestre: {{ s.nome }}</h2></header><p>{{ s.texto }}.</p></section> }
        @if (a.soltos.length) { <p class="aux">{{ a.soltos.length === 1 ? '1 ponto não aparece no registro, mas precisa estar pego' : a.soltos.length + ' pontos não aparecem no registro, mas precisam estar pegos' }} para os outros ligarem.</p> }
        <p class="aux">Pesquisado em {{ a.data }}, patch {{ a.patch }}.</p></aside> }
    </div></div>`,
  styles: `:host { display: block; height: 100%; } .pag { height: 100%; padding-bottom: 14px; } .ferro { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; } .legenda { display: flex; flex-wrap: wrap; gap: 4px 14px; margin-left: auto; font-size: 13px; color: var(--fraco); li { display: flex; gap: 6px; align-items: center; } i { width: 10px; height: 10px; border-radius: 50%; } }
    .corpo { flex: 1; min-height: 0; display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr) 300px; } aside { .todo { flex: 1; } overflow: auto; display: grid; gap: 12px; align-content: start; button { display: flex; gap: 10px; width: 100%; padding: 4px; border: 0; border-radius: 4px; background: none; text-align: left; &:hover { background: var(--passa); } > b { flex: none; width: 22px; height: 22px; border-radius: 50%; color: #121418; display: grid; place-items: center; font-size: 12px; } } small { display: block; } }
    .agora { display: grid; gap: 5px; > strong { font-size: 17px; color: var(--titulo); } .etq { color: var(--ouro); font-size: 13px; font-weight: 600; } .fila { margin-top: 4px; } .bt { width: auto; padding: 0 12px; border: 1px solid var(--ouro-escuro); border-radius: 6px; } } li .leve { width: auto; flex: none; padding: 4px 6px; } .tem li { padding: 2px 0; }
    aside button[aria-current] { background: var(--marcado); } .quer { .alvo { font-size: 17px; font-weight: 600; color: var(--titulo); } details { margin-top: 6px; } [role=radiogroup] { display: grid; gap: 6px; margin: 8px 0; } .marca { display: inline-block; margin: 2px 6px; } [role=radio] { display: block; padding: 7px 10px; border: 1px solid var(--linha-2); border-radius: var(--raio-2); &:hover { border-color: var(--borda-ouro); } &[aria-checked='true'] { border-color: var(--ouro); background: var(--marcado); strong { color: var(--ouro-claro); } } } header .leve { width: auto; padding: 4px 6px; } > .bt { display: inline-flex; width: auto; margin-top: 8px; padding: 0 12px; border: 1px solid var(--borda-ouro); border-radius: 6px; } }
    .tela { position: relative; min-height: 260px; border: 1px solid var(--linha); border-radius: var(--raio); background: radial-gradient(ellipse at 50% 45%, #101a26, #080c11 70%); overflow: hidden; } canvas { position: absolute; inset: 0; width: 100%; height: 100%; cursor: grab; touch-action: none; &:active { cursor: grabbing; } } .meio { position: absolute; inset: 45% 0 auto; text-align: center; }
    .dica { position: absolute; width: 320px; pointer-events: none; padding: 8px 12px; background: var(--elevado); border: 1px solid var(--linha-2); border-radius: var(--raio); display: grid; gap: 3px; }`,
})
export class Atlas implements OnDestroy {
  private readonly loja = inject(Loja);
  protected readonly plural = plural;
  private readonly m = inject(LojaMapas);
  protected readonly cores = [PEGO, ...RUMO];
  protected readonly e = computed(() => this.m.e()?.atlas ?? null);
  protected readonly arv = signal<ArvoreAtlas | null>(null);
  protected readonly busca = signal('');
  protected readonly parte = signal('Main');
  protected readonly sobre = signal<NoAtlas | null>(null);
  protected readonly dica = signal({ x: 0, y: 0 });
  private readonly vista = signal<Vista | null>(null);
  private readonly tam = signal({ l: 0, a: 0 });
  private readonly cv = viewChild.required<ElementRef<HTMLCanvasElement>>('cv');
  private readonly caixa = viewChild.required<ElementRef<HTMLElement>>('caixa');
  protected arrasto: { x: number; y: number } | null = null;
  private quadro = 0;
  private readonly chegou = signal(0);
  private readonly arte = new ArteAtlas(() => this.chegou.update((n) => n + 1), () => this.loja.aj().imagens);
  /** dá para pegar agora: encosta em algo que a pessoa já tem */
  private readonly perto = computed(() => { const a = this.arv(), p = this.pegos(), r = new Set<number>(), tem = (i: number) => p.has(i) || a!.nos[i].inicio; for (const [x, y] of a?.fios ?? []) { if (tem(x) && !tem(y)) r.add(y); if (tem(y) && !tem(x)) r.add(x); } return r; });
  private readonly ro = new ResizeObserver(() => { const r = this.caixa().nativeElement; this.tam.set({ l: r.clientWidth, a: r.clientHeight }); });
  protected readonly frase = computed(() => { const a = this.e(), c = this.conta(); return a ? `${c.tem} de ${c.de} pontos ${this.liga() ? `em ${this.liga()}` : 'na árvore principal'}. Arraste para mover e use a roda do mouse para aproximar.` : 'A árvore do jogo, com o caminho recomendado.'; });
  protected readonly partes = computed((): [string, string][] => [...new Set((this.arv()?.nos ?? []).map((n) => n.grupo))].sort((a, b) => Number(b === 'Main') - Number(a === 'Main') || a.localeCompare(b)).map((g): [string, string] => [g, NOMES[g] ?? g]).concat([['', 'Tudo']]));
  protected readonly acha = computed(() => { const q = dobra(this.busca().trim()); return new Set(q.length < 2 ? [] : (this.arv()?.nos ?? []).filter((n) => !n.inicio && dobra([n.nome, ...n.e, ...n.op].join(' ')).includes(q)).map((n) => n.i)); });
  private readonly pegos = computed(() => new Set(this.e()?.pegos ?? []));
  /** o que vem a seguir: de cada nó, o lado, e nos recomendados o número da lista. Com uma escolha, só o caminho dela */
  protected readonly rumo = computed(() => { const r = new Map<number, { lado: 1 | 2; n: number }>(), so = !!this.foco() && this.falta().n > 0; this.lista().forEach((x, i) => (so && i && !x.quer ? [] : x.nos).forEach((k) => r.set(k, { lado: x.lado, n: k === x.no ? i + 1 : 0 }))); return r; });
  /** a árvore de liga aberta, com o nome que aparece na tela; vazio na principal */
  protected readonly liga = computed(() => { const p = this.parte(); return !p || p === 'Main' ? '' : (NOMES[p] ?? p); });
  /** o próximo, depois o que falta do que a pessoa quer, depois os outros: na principal só os 6 primeiros, numa liga a ordem inteira */
  protected readonly lista = computed((): RumoAtlas[] => { const l = this.liga(), r = (this.e()?.rumo ?? []).filter((x) => x.liga === l); if (!this.foco()) return l ? r : r.slice(0, 6); const [um, ...x] = r, resto = x.filter((y) => !y.quer); return um ? [um, ...x.filter((y) => y.quer), ...(l ? resto : resto.slice(0, 6))] : []; });
  /** quantos pontos faltam para o que a pessoa quer, e quantos deles já estão abertos */
  protected readonly falta = computed(() => { const l = this.lista().filter((x) => x.quer), n = (r: RumoAtlas[]) => r.reduce((s, x) => s + x.nos.length, 0); return { n: n(l), ja: n(l.filter((x) => x.aberto && !x.requisito)) }; });
  protected readonly depois = computed(() => { const f = this.foco(), l = this.lista().map((r, i) => ({ ...r, n: i + 1 })).slice(1), quer = l.filter((r) => f && r.quer), resto = l.filter((r) => !f || !r.quer); return [{ titulo: `Para ${f?.nome}, nesta ordem`, l: quer }, { titulo: quer.length ? 'Os outros, depois' : 'Depois, nesta ordem', l: resto }].filter((g) => g.l.length); });
  /** o ponto que se clica agora */
  protected readonly agora = computed(() => { const r = this.lista()[0]; return r ? (this.arv()?.nos[r.agora] ?? null) : null; });
  /** o que já está pego na árvore aberta: os de nome próprio e os marcados à mão, um a um, e quantos dos pequenos */
  protected readonly tenho = computed(() => { const p = this.pegos(), l = (this.arv()?.nos ?? []).filter((n) => !n.inicio && n.grupo === this.parte() && p.has(n.i)), meus = this.e()?.meus ?? [], nomes = l.filter((n) => n.t > 0 || meus.includes(n.i)).sort((a, b) => a.nome.localeCompare(b.nome)); return { nomes, pequenos: l.length - nomes.length }; });
  protected readonly conta = computed(() => { const a = this.e(); return (this.liga() ? a?.grupos[this.parte()] : a?.principal) ?? { tem: 0, de: 0 }; });
  protected readonly onde = computed(() => this.m.e()?.rota.ligas.find((x) => x.nome === this.liga())?.texto ?? '');
  protected readonly ligas = computed(() => this.partes().filter(([g]) => g && g !== 'Main').map(([grupo, nome]) => ({ grupo, nome, ...(this.e()?.grupos[grupo] ?? { tem: 0, de: 0 }), quer: this.m.e()?.quer[nome]?.nome ?? '', prox: this.e()?.rumo.find((x) => x.liga === nome)?.clica ?? '' })));
  /** o que dá para querer da árvore aberta, e o que a pessoa escolheu */
  private readonly chave = computed(() => this.liga() || (this.parte() ? 'Main' : ''));
  protected readonly focos = computed(() => this.m.e()?.focos[this.chave()] ?? []);
  protected readonly foco = computed(() => this.m.e()?.quer[this.chave()] ?? null);
  protected readonly troca = signal(false);
  protected readonly abre = this.troca;
  /** null: a pessoa não mexeu, e a lista de objetivos abre sozinha enquanto não há nenhuma escolha */
  protected readonly abreObj = signal<boolean | null>(null);
  protected readonly e0 = computed(() => { const m = this.m.e(); return m?.objetivos.length ? m : null; });
  protected readonly escolhe = computed(() => this.abreObj() ?? !Object.keys(this.m.e()?.quer ?? {}).length);
  /** a escolha feita nesta árvore; vazio quando ela segue o objetivo ou a ordem da Forja */
  protected readonly propria = computed(() => { const id = this.loja.aj().quer[this.chave()] ?? ''; return this.focos().some((f) => f.id === id) ? id : ''; });
  protected readonly doObjetivo = computed(() => this.focos().find((f) => f.id === this.m.e()?.objetivo?.arvores.find((x) => x.arvore === this.chave())?.foco)?.nome ?? '');
  /** as árvores do objetivo, com o ponto de agora e quanto falta em cada uma */
  protected readonly plano = computed(() => { const m = this.m.e(), rumo = this.e()?.rumo ?? [];
    return (m?.objetivo?.arvores ?? []).map((x) => { const l = rumo.filter((y) => y.liga === (x.arvore === 'Main' ? '' : x.arvore)), f = m!.quer[x.arvore]; return { arvore: x.arvore, grupo: x.arvore === 'Temple' ? 'Incursion' : x.arvore, nome: NOMES[x.arvore] ?? x.arvore, foco: f?.nome ?? '', porque: f?.id === x.foco ? x.porque : '', prox: l[0]?.clica ?? '', meu: !!l[0]?.quer, falta: l.filter((y) => y.quer).reduce((s, y) => s + y.nos.length, 0) }; }); });
  /** a liga mais útil do objetivo, enquanto ela não é o farm da pessoa */
  protected readonly primeira = computed(() => { const p = this.m.e()?.objetivo?.arvores.find((x) => x.arvore !== 'Main')?.arvore ?? ''; return p === this.loja.aj().farm.id ? '' : p; });
  /** trocar o objetivo recomeça as escolhas de cada árvore: senão uma antiga seguraria a nova */
  protected objetivo(id: string): void { const { Objetivo: _, ...q } = this.loja.aj().quer; this.abreObj.set(false); this.troca.set(false); void this.loja.tenta('ajustes.muda', { quer: id ? { Objetivo: id } : this.m.e()?.objetivo ? {} : q }); }
  protected readonly semFoco = computed(() => (this.doObjetivo() ? `${this.doObjetivo()}.` : this.doFarm() ? `Segue o seu farm, ${this.doFarm()}.` : 'Segue a ordem da Forja.'));
  /** os pontos do foco, também os já pegos: neles a pessoa só troca a opção */
  protected readonly doFoco = computed(() => { const f = this.foco(), p = this.pegos(), l = (this.arv()?.nos ?? []).filter((n) => !n.inicio && n.grupo === this.parte()); return f ? [...new Set([...f.primeiro, ...Object.keys(f.opcoes)])].flatMap((nome) => { const n = l.find((x) => x.nome === nome); return n ? [{ i: n.i, nome, opcao: f.opcoes[nome] ?? '', porque: f.motivos?.[nome] ?? '', tem: p.has(n.i) }] : []; }) : []; });
  protected readonly meuFarm = computed(() => { const g = this.m.e()?.escolha?.guia; return !!g && !!this.liga() && g.liga === this.liga(); });
  /** o farm escolhido, quando ele manda na árvore aberta */
  protected readonly doFarm = computed(() => (this.parte() === 'Main' || this.meuFarm() ? (this.m.e()?.escolha?.guia.nome ?? '') : ''));
  protected quero(id: string): void { const { [this.chave()]: _, ...q } = this.loja.aj().quer; this.troca.set(false); void this.loja.tenta('ajustes.muda', { quer: id ? { ...q, [this.chave()]: id } : q }); }
  protected farma(id: string): void { void this.loja.tenta('ajustes.muda', { farm: { id, nivel: this.loja.aj().farm.nivel } }); }
  protected readonly falhou = signal('');
  protected traz(): void { this.falhou.set(''); void this.loja.pede('mapas.arvore', null).then((a) => this.arv.set(a), (e: Error) => this.falhou.set(e.message)); }
  constructor() {
    this.traz();
    effect(() => { this.ro.observe(this.caixa().nativeElement); });
    effect(() => { if (this.arv() && this.tam().l && !untracked(this.vista)) untracked(() => this.vai('Main')); });
    effect(() => { const a = this.arv(), v = this.vista(), t = this.tam(), p = this.pegos(), r = this.rumo(), acha = this.acha(), s = this.sobre()?.i, ja = this.lista()[0]?.agora ?? -1; this.chegou(); if (!a || !v || !t.l) return; cancelAnimationFrame(this.quadro); this.quadro = requestAnimationFrame(() => this.pinta(a, v, t, p, r, acha, ja, s)); });
  }
  ngOnDestroy(): void { this.ro.disconnect(); cancelAnimationFrame(this.quadro); }
  private pinta(a: ArvoreAtlas, v: Vista, t: { l: number; a: number }, pegos: Set<number>, rumo: Map<number, { lado: 1 | 2; n: number }>, acha: Set<number>, ja: number, sobre?: number): void {
    const k = this.cv().nativeElement, d = devicePixelRatio, l = Math.round(t.l * d), h = Math.round(t.a * d), x = k.getContext('2d')!;
    if (k.width !== l || k.height !== h) { k.width = l; k.height = h; }
    x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, l, h); x.setTransform(v.u * d, 0, 0, v.u * d, v.x * d, v.y * d);
    const cor = (i: number): string => (pegos.has(i) ? PEGO : rumo.has(i) ? RUMO[rumo.get(i)!.lado - 1] : LIVRE), esc = v.u * d, perto = this.perto(), tem = (n: NoAtlas) => n.inicio || pegos.has(n.i);
    x.imageSmoothingQuality = 'medium';
    for (const n of a.nos) if (n.inicio) this.arte.fundo(x, n, esc);
    // cada tipo de linha num traço só, com as camadas das linhas do jogo; o caminho recomendado leva a cor da legenda por cima
    const fios = { solta: new Path2D(), pega: new Path2D(), r1: new Path2D(), r2: new Path2D() };
    for (const f of a.fios) {
      const p = a.nos[f[0]], q = a.nos[f[1]], tp = tem(p), tq = tem(q), r = (rumo.has(p.i) || tp) && (rumo.has(q.i) || tq), k = fios[tp && tq ? 'pega' : r ? ((rumo.get(p.i) ?? rumo.get(q.i))!.lado === 1 ? 'r1' : 'r2') : 'solta'];
      if (f.length > 2) { const i = Math.atan2(p.y - f[3], p.x - f[2]), j = Math.atan2(q.y - f[3], q.x - f[2]), g = (((j - i) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); k.moveTo(p.x, p.y); k.arc(f[2], f[3], Math.hypot(p.x - f[2], p.y - f[3]), i, j, g > Math.PI); } else { k.moveTo(p.x, p.y); k.lineTo(q.x, q.y); }
    }
    const risca = (p: Path2D, camadas: [number, string][]) => { for (const [w, c] of camadas) if (w * v.u > 0.5 || w === camadas[0][0]) { x.strokeStyle = c; x.lineWidth = Math.max(w, 1.1 / v.u); x.stroke(p); } };
    risca(fios.solta, LINHA.solta);
    for (const [p, c] of [[fios.r1, RUMO[0]], [fios.r2, RUMO[1]]] as const) risca(p, [[20, '#0b0a04'], [12, c]]);
    risca(fios.pega, v.u < 0.09 ? [[20, '#ffd784']] : LINHA.pega);
    x.textAlign = 'center'; x.textBaseline = 'middle';
    for (const n of a.nos) {
      const r = RAIO[n.t], c = cor(n.i), livre = c === LIVRE && !acha.has(n.i), folga = n.inicio ? 260 : r + 40;
      if ((n.x + folga) * v.u + v.x < 0 || (n.x - folga) * v.u + v.x > t.l || (n.y + folga) * v.u + v.y < 0 || (n.y - folga) * v.u + v.y > t.a) continue;
      if (n.inicio) {
        if (!this.arte.inicio(x, n, esc)) { x.beginPath(); x.arc(n.x, n.y, 110, 0, 7); x.fillStyle = '#1a1c21'; x.fill(); x.lineWidth = 12; x.strokeStyle = PEGO; x.stroke(); }
        x.font = '600 64px Forja, sans-serif'; x.lineWidth = 14; x.strokeStyle = '#080c11'; x.strokeText(n.nome, n.x, n.y + 175); x.fillStyle = '#f5dda8'; x.fillText(n.nome, n.x, n.y + 175); continue;
      }
      const estado: EstadoAtlas = pegos.has(n.i) || n.i === sobre ? 2 : perto.has(n.i) || rumo.has(n.i) ? 1 : 0;
      if (this.arte.no(x, n, estado, esc)) {
        // por fora da moldura, só o que a do jogo não diz: o caminho recomendado e o que a busca achou
        if (acha.has(n.i) || (rumo.has(n.i) && !pegos.has(n.i))) { x.beginPath(); x.arc(n.x, n.y, r + 10, 0, 7); x.strokeStyle = acha.has(n.i) ? '#fff0cc' : c; x.lineWidth = Math.max(acha.has(n.i) ? 18 : 10, 1.8 / v.u); x.stroke(); }
        continue;
      }
      x.beginPath(); x.arc(n.x, n.y, r, 0, 7); x.fillStyle = livre ? '#121418' : '#2a2822'; x.fill();
      x.beginPath(); x.arc(n.x, n.y, r, 0, 7); x.strokeStyle = acha.has(n.i) ? '#fff0cc' : n.i === sobre ? '#faf9f6' : c; x.lineWidth = acha.has(n.i) ? 26 : livre ? 9 : 15; x.stroke();
    }
    // o ponto que se clica agora, com um tamanho que se acha mesmo com a árvore inteira na tela
    const j = a.nos[ja];
    if (j) {
      const r = RAIO[j.t] + Math.max(26, 9 / v.u), f = Math.max(58, 13 / v.u);
      x.beginPath(); x.arc(j.x, j.y, r, 0, 7); x.strokeStyle = AGORA; x.lineWidth = Math.max(14, 3 / v.u); x.stroke();
      x.font = `700 ${f}px Forja, sans-serif`; x.lineWidth = f / 4; x.strokeStyle = '#121418'; x.strokeText('Agora', j.x, j.y - r - f * 0.8); x.fillStyle = AGORA; x.fillText('Agora', j.x, j.y - r - f * 0.8);
    }
    // os números por cima de todos os pontos: há vizinhos encostados
    for (const [i, { n: o }] of rumo) {
      if (!o) continue;
      const n = a.nos[i], q = RAIO[n.t] * 0.8;
      x.beginPath(); x.arc(n.x + q, n.y - q, 44, 0, 7); x.fillStyle = cor(i); x.fill(); x.fillStyle = '#121418'; x.font = '700 58px Forja, sans-serif'; x.fillText(String(o), n.x + q, n.y - q + 4);
    }
  }
  protected marca(nos: number[], tem: boolean): void { void this.loja.tenta('mapas.ponto', { nos, tem }); }
  protected vai(g: string): void {
    this.parte.set(g); this.troca.set(false); this.caixa().nativeElement.nextElementSibling?.scrollTo(0, 0);
    const l = (this.arv()?.nos ?? []).filter((n) => !g || n.grupo === g), t = this.tam();
    if (!l.length || !t.l) return;
    const xs = l.map((n) => n.x), ys = l.map((n) => n.y), x0 = Math.min(...xs) - 200, x1 = Math.max(...xs) + 200, y0 = Math.min(...ys) - 200, y1 = Math.max(...ys) + 240, u = Math.min(t.l / (x1 - x0), t.a / (y1 - y0));
    this.vista.set({ u, x: t.l / 2 - ((x0 + x1) / 2) * u, y: t.a / 2 - ((y0 + y1) / 2) * u });
  }
  protected foca(i: number): void { const n = this.arv()?.nos[i], t = this.tam(), u = Math.max(0.3, this.vista()?.u ?? 0); if (n) { this.vista.set({ u, x: t.l / 2 - n.x * u, y: t.a / 2 - n.y * u }); this.mostra(n, t.l / 2, t.a / 2); } }
  protected zoom(f: number, x = this.tam().l / 2, y = this.tam().a / 2): void { const v = this.vista(); if (!v) return; const u = Math.min(1.2, Math.max(0.02, v.u * f)), k = u / v.u; this.vista.set({ u, x: x - (x - v.x) * k, y: y - (y - v.y) * k }); }
  protected roda(e: WheelEvent): void { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * 0.0015), e.offsetX, e.offsetY); }
  protected pega(e: PointerEvent): void { this.arrasto = { x: e.clientX, y: e.clientY }; (e.target as HTMLElement).setPointerCapture(e.pointerId); }
  protected move(e: PointerEvent): void {
    const v = this.vista(), a = this.arv();
    if (!v || !a) return;
    if (this.arrasto) { this.vista.set({ ...v, x: v.x + e.clientX - this.arrasto.x, y: v.y + e.clientY - this.arrasto.y }); this.arrasto = { x: e.clientX, y: e.clientY }; return; }
    const x = (e.offsetX - v.x) / v.u, y = (e.offsetY - v.y) / v.u, n = a.nos.find((q) => !q.inicio && Math.hypot(q.x - x, q.y - y) < RAIO[q.t] + 4 / v.u) ?? null;
    if (n) this.mostra(n, e.offsetX, e.offsetY); else this.sobre.set(null);
  }
  private mostra(n: NoAtlas, x: number, y: number): void {
    const a = 80 + [...n.e, ...n.op, this.e()?.dicas[n.i] ?? ''].reduce((s, t) => s + Math.ceil(t.length / 42) * 23, 0), t = this.tam();
    this.sobre.set(n); this.dica.set({ x: Math.max(6, Math.min(x + 16, t.l - 330)), y: Math.max(6, Math.min(y + 16, t.a - a)) });
  }
  protected diz(n: NoAtlas): string { const r = this.rumo().get(n.i); return this.e()?.soltos.includes(n.i) ? 'Pegou, pelo caminho até os outros' : this.e()?.meus.includes(n.i) ? 'Marcado por você' : this.pegos().has(n.i) ? 'Já pegou' : r ? (r.n ? `Número ${r.n} da lista` : 'No caminho do próximo ponto') : 'Ainda não pegou'; }
}
