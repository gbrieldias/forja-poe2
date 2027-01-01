import { ChangeDetectionStrategy, Component, computed, effect, ElementRef, inject, signal, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { rotulo } from '../../../../shared/constantes';
import { FILTROS } from '../../../../shared/otimiza';
import { aconselha } from '../../../../shared/recomenda';
import type { AbaPainel, AnaliseSlot, Cena, ModMedido } from '../../../../shared/tipos';
import { NumPipe, PctPipe, tom } from '../core/formato';
import { aparencia } from '../core/aparencia';
import { Loja } from '../core/loja';
import { Prioridades, VistaDiferencas } from '../features/diferencas';
import { VistaPecas } from '../features/equipamento';
import { VistaGemas } from '../features/gemas';
import { VistaNumeros } from '../features/numeros';
import { VistaMercado, VistaPreco, VistaRunas } from '../features/precos-item';
import { VistaFases } from '../features/progressao';
import { VistaGeral } from '../features/resumo';
import { VistaArvore } from '../features/arvore';
import { VistaTemplo } from '../features/templo';
import { VistaMapa } from './mapa';
import { SkillsLidas } from './skills-lidas';
import { Avaliacao } from '../shared/avaliacao';
import { Arte } from '../shared/arte';
import { Copiados } from '../shared/copiados';
import { DicaTela } from '../shared/dica';
import { VistaPronto } from '../shared/pronto';
import { VistaWaystone } from '../shared/waystone';
import { Logo } from '../shared/logo';
import { Icone } from '../shared/icone';
import { EscolheObjetivo } from '../shared/objetivo';
import { NaoBate, Item, Lado, SeletorFase } from '../shared/pecas';
import { campos } from './campo';

const ABAS: [AbaPainel, string][] = [['geral', 'Visão geral'], ['gemas', 'Habilidades'], ['pecas', 'Peças'], ['passivas', 'Passivas'], ['numeros', 'Números'], ['fases', 'Fases'], ['notas', 'Notas'], ['diferencas', 'Diferenças'], ['mapa', 'Mapa'], ['templo', 'Templo']];
const FICHA: Record<string, string> = { Life: 'Vida', EnergyShield: 'Escudo de energia', Mana: 'Mana', Spirit: 'Espírito', Armour: 'Armadura', Evasion: 'Evasão', Str: 'Força', Dex: 'Destreza', Int: 'Inteligência', FireResist: 'Fogo', ColdResist: 'Frio', LightningResist: 'Raio', ChaosResist: 'Caos', Nivel: 'Nível' };
/** O painel que aparece por cima do jogo. */
@Component({
  selector: 'f-painel', changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Logo, NaoBate, NgTemplateOutlet, Copiados, VistaWaystone, VistaPronto, Arte, SkillsLidas, DicaTela, VistaGeral, VistaGemas, VistaPecas, VistaNumeros, VistaFases, VistaDiferencas, VistaArvore, VistaMapa, VistaTemplo, VistaMercado, VistaPreco, VistaRunas, Prioridades, Avaliacao, EscolheObjetivo, Icone, Item, Lado, SeletorFase, NumPipe, PctPipe],
  host: { '[class.compacto]': '!cheio()' },
  template: `
    @if (loja.pronto()) {
      @let e = loja.e();
      <header #topo>
        <div class="alca" [class.preso]="loja.aj().preso"><span class="logo"><f-logo [a]="26" /></span></div>
        @if (cena()?.tipo === 'build') {
          @if (e.perfis.length > 1 && cheio()) { <select aria-label="Build" (change)="loja.tenta('build.escolhe', { id: $any($event.target).value })">@for (p of e.perfis; track p.id) { <option [value]="p.id" [selected]="p.id === e.perfil?.id">{{ p.nome }}</option> }</select> }
          <button [title]="cheio() ? 'Encolher' : 'Painel completo'" [attr.aria-label]="cheio() ? 'Encolher' : 'Painel completo'" (click)="loja.tenta('ajustes.muda', { modoPainel: cheio() ? 'compacto' : 'completo' })"><f-icone [n]="cheio() ? 'minimiza' : 'maximiza'" [t]="14" /></button>
        }
        <button [title]="loja.aj().preso ? 'Soltar para arrastar' : 'Prender neste lugar'" [attr.aria-label]="loja.aj().preso ? 'Soltar para arrastar' : 'Prender neste lugar'" [attr.aria-pressed]="loja.aj().preso" (click)="loja.tenta('ajustes.muda', { preso: !loja.aj().preso })"><f-icone [n]="loja.aj().preso ? 'prego' : 'solto'" [t]="16" /></button>
        <button title="Ajustes" aria-label="Ajustes" (click)="loja.tenta('janela.abre', { rota: 'overlay' })"><f-icone n="ajustes" [t]="16" /></button>
        <button title="Fechar" aria-label="Fechar" (click)="loja.tenta('painel.fecha', null)"><f-icone n="fecha" [t]="16" /></button>
      </header>
      <main #corpo><div class="dentro" #dentro [class.surge]="!!cena()"><f-nao-bate />
        <div class="titulo"><h1 class="corta">{{ titulo() }}</h1>@if (cena()?.tipo === 'build' && e.resumo; as r) { <span class="aux corta">{{ $any(r).asc || $any(r).classe }}, nível {{ loja.nivel() }}</span> }</div>
        @if (cena(); as c) {
          @switch (c.tipo) {
            @case ('build') {
              @if (aba() === 'mapa' && !(cheio() && (e.perfil || e.referencia))) { <f-vista-mapa /> }
              @else if (aba() === 'templo' && !(loja.aj().modoPainel === 'completo' && (e.perfil || e.referencia))) { <f-vista-templo [mini]="true" /> }
              @else if (!e.perfil && !e.referencia) { <div class="p"><h2>Nenhuma build carregada</h2><p class="fraco">Abra a Forja e importe a sua build ou um guia.</p><button class="bt prim" (click)="loja.tenta('janela.abre', { rota: 'builds' })">Abrir a Forja</button></div> }
              @else if (cheio()) {
                <nav class="abas" role="tablist">@for (a of abas; track a[0]) { <button role="tab" [attr.aria-selected]="aba() === a[0]" (click)="aba.set(a[0])">{{ a[1] }}</button> }</nav>
                @if (['gemas', 'pecas', 'fases', 'diferencas', 'passivas', 'notas'].includes(aba())) { <div class="fila troca">@if (aba() === 'gemas' || aba() === 'pecas') { <f-lado [ref]="ref()" (muda)="ref.set($event)" /> }<f-fase /></div> }
                @switch (aba()) {
                  @case ('geral') { @if (e.perfil) { <f-vista-geral /> } @else { <p class="fraco">Sem a sua build, só a referência aparece. Use as outras abas.</p> } }
                  @case ('gemas') { <f-vista-gemas [ref]="ref() || !e.minha" /> }
                  @case ('pecas') { <f-vista-pecas [ref]="ref() || !e.minha" [mini]="true" /> }
                  @case ('passivas') { <f-vista-arvore class="arv" [mini]="true" /> }
                  @case ('mapa') { <f-vista-mapa /> }
                  @case ('templo') { <f-vista-templo [mini]="true" /> }
                  @case ('numeros') { <f-vista-numeros /> }
                  @case ('fases') { @if (e.referencia) { <f-vista-fases /> } @else { <p class="fraco">{{ sem }}</p> } }
                  @case ('notas') { <p class="copia notas">{{ notas() || 'A referência não traz notas.' }}</p> }
                  @case ('diferencas') { @if (loja.dif()) { <f-vista-dif /> } @else { <p class="fraco">{{ sem }}</p> } }
                }
              } @else {
                <div class="p">
                  @if (loja.conta(); as k) { <p class="linha dps">@if (loja.skill(); as s) { <f-arte [gema]="{ nome: s.gema || s.nome, suporte: false }" [t]="32" /> }<span class="fraco">{{ loja.skill()?.pt ?? 'Dano por segundo' }}{{ k.estimativa ? ' (estimativa)' : '' }}</span><strong class="num ouro">{{ loja.dps() | num }}</strong></p>@if (loja.naLuta(); as v) { <p class="linha num"><span class="fraco">Na luta, com o que você marcou</span><b>{{ v | num }}</b></p> }<p class="linha num"><span class="fraco">Vida {{ k.ficha['Life'] | num }}</span><span class="fraco">Escudo {{ k.ficha['EnergyShield'] | num }}</span></p>@if (k.ambush; as a) { <p class="linha num"><span class="fraco">Ambush completo</span><b>{{ a.total | num }}</b></p> } }
                  @if (loja.fase()) { <f-fase /><f-prioridades [max]="4" /> } @else { <p class="aux">{{ sem }}</p> }</div>
              }
            }
            @case ('espera') { <p class="p fraco">{{ c.texto }}</p> }
            @case ('aviso') { <p class="p" [class]="c.tom">{{ c.texto }}</p> }
            @case ('comparar') { <ng-container [ngTemplateOutlet]="abasItem" />@if (lista()) { <f-copiados (escolhe)="abreCopia($event)" /> } @else { <f-avaliacao [texto]="outro() || c.comp.raw" [comp]="outro() ? null : c.comp" [origem]="outro() ? null : c.origem" [noJogo]="true" />@if (!outro()) { <p class="aux num p">{{ c.origem.de === 'foto' ? 'Lido da tela' : 'Item copiado' }} em {{ c.ms }} ms.</p> } } }
            @case ('preco') { <ng-container [ngTemplateOutlet]="abasItem" />@if (lista()) { <f-copiados (escolhe)="abreCopia($event)" /> } @else if (outro()) { <f-avaliacao [texto]="outro()" [noJogo]="true" /> } @else if (c.preco.item) { <f-avaliacao [texto]="c.preco.raw" [preco]="c.preco" [origem]="c.origem" [noJogo]="true" inicio="valor" /> } @else { <f-vista-preco [preco]="c.preco" [origem]="c.origem" [noJogo]="true" /> } }
            @case ('waystone') { @if (c.origem.duvidas.length) { <p class="alerta">Lido da tela com dúvida em: @for (d of c.origem.duvidas; track $index) { <span>{{ d.texto }}. </span> } Para um valor exato, aperte Ctrl+C em cima da Waystone e a tecla de novo.</p> }<f-waystone [aviso]="c.aviso" /> }
            @case ('craft') { <f-pronto [aviso]="c.aviso" /> }
            @case ('runas') { @if (outro()) { <button class="bt volta" (click)="outro.set('')"><f-icone n="esquerda" [t]="15" />Voltar à lista</button><f-avaliacao [texto]="outro()" [noJogo]="true" inicio="valor" /> } @else { <f-vista-runas [itens]="c.itens" [erro]="c.erro" (ver)="outro.set($event)" /> } }
            @case ('mercado') { <f-vista-mercado [precos]="c.precos" /> }
            @case ('vestir') { <div class="p">
              
              @if (vestida() || c.slot; as s) { <p class="ganho">Entrou em {{ rotulo(s) }}{{ (vestida() ? atual(c, s) : c.antes) ? ', no lugar de ' + (vestida() ? atual(c, s) : c.antes) : '' }}.</p><p class="fraco">O dano e a comparação já usam esta peça.</p><button class="bt" (click)="desfaz()">Desfazer</button> }
              @else {
                @if (c.origem.duvidas.length) { <p class="alerta">Lido da tela com dúvida em: @for (d of c.origem.duvidas; track $index) { <span>{{ d.texto }}. </span> } Confira, ou aperte Ctrl+C em cima da peça e tente de novo.</p> }
                <p>Em que lugar ela está?</p>@for (l of c.lugares; track l.slot) { <button class="bt" (click)="veste(c.raw, l.slot)">{{ rotulo(l.slot) }}{{ l.atual ? ', no lugar de ' + l.atual : ', que está vazio' }}</button> }
              }
              <f-item [peca]="c.item" /></div> }
            @case ('registrou') { <div class="p">@if (onde(); as s) { <p class="ganho">Registrada em {{ rotulo(s) }}.</p><button class="bt" (click)="desfaz()">Desfazer</button> }
              @else if (c.lugares.length) { <p>{{ c.texto }}</p>@for (l of c.lugares; track l.slot) { <button class="bt" (click)="registra(c.raw, l.slot)">{{ rotulo(l.slot) }}{{ l.atual ? ', no lugar de ' + l.atual : ', que está vazio' }}</button> } }
              @else { <p class="ganho">{{ c.texto }}</p><p class="fraco">O próximo item é só repetir: mouse em cima e a mesma tecla.</p><button class="bt" (click)="desfaz()">Desfazer</button> }</div> }
            @case ('melhorar') { <div class="p"><h2>{{ rotulo(c.slot) }}</h2>@if (c.atual) { <f-item [peca]="c.atual" /> }<f-objetivo (mudou)="refaz(c.slot, c.analise.nivel)" />@let a = refeita() ?? c.analise; @if (conselho(); as x) { <p><b>{{ x.titulo }}</b></p><p>{{ x.texto }}</p> }<h3>O que mais rende aqui</h3><ul class="linhas">@for (r of rende(a); track $index) { <li><span class="cresce">{{ r.pt || r.t }}</span><span class="num ganho">{{ r.cheio | pct }}</span></li> } @empty { <li class="fraco">Nenhum atributo deste espaço melhora o objetivo escolhido.</li> }</ul><div class="fila">@if (a.planos[0]; as p) { <button class="bt prim" [disabled]="!!loja.ocupado()" (click)="procura(c.slot, p.link)"><f-icone n="lupa" [t]="14" />Pesquisar no site</button> }<button class="bt" (click)="loja.tenta('janela.abre', { rota: 'melhorar' })">Abrir na Forja</button></div></div> }
            @case ('skills') { <div class="p">@if (c.rage; as g) { @if (g.rage != null) { <p><b class="ouro num">Rage {{ g.rage }} de {{ g.max }}</b>, já valendo na conta. O jogo mostra {{ g.lido | num }} de DPS, e a conta com ela dá {{ g.conta ?? 0 | num }}.</p>@if (g.rage < g.max) { <p class="alerta">Você está sem a Rage cheia agora. Lutando com ela no máximo, seriam {{ g.cheia | num }}.</p><button class="bt" (click)="rageCheia()">Contar com a Rage cheia</button> } } @else { <p class="alerta">O jogo mostra {{ g.lido | num }} de DPS. A conta vai de {{ g.sem | num }} sem Rage a {{ g.cheia | num }} com ela cheia, então {{ g.talvez ? 'pode ser Rage ' + g.talvez + ', ou então falta uma peça, um suporte ou um efeito ativo. Leia parado, com a Rage zerada ou cheia, para ter certeza.' : 'a diferença é outra: uma peça, um suporte, cargas ou um efeito ativo.' }}</p> } }<f-skills-lidas [skills]="c.skills" /></div> }
            @case ('ficha') { <div class="p"><table class="num"><thead><tr><th></th><th class="n">No jogo</th><th class="n">Na build</th></tr></thead><tbody>@for (l of ficha(c.ficha); track l[0]) { <tr><td class="fraco">{{ l[0] }}</td><td class="n">{{ l[1] | num }}</td><td class="n">{{ l[2] | num }}</td></tr> }</tbody></table>@if (c.ficha['Nivel']; as n) { <button class="bt" (click)="nivel(n)">Usar o nível {{ n }}</button> }@if (tres(c.ficha); as a) { <button class="bt" [disabled]="!!loja.ocupado()" (click)="loja.tenta('leitura.atributos', a, 'Conferindo os atributos', diz)">Descobrir meus pontos de atributo</button> }</div> }
          }
        }
        @if (loja.recado(); as r) { <p class="faixa" [class]="r.tom" role="status">{{ r.texto }}</p> }
      </div></main>
      <f-dica />
    }
    <ng-template #abasItem>@if (loja.vistos().length > 1) { <nav class="abas" role="tablist" aria-label="Itens"><button role="tab" [attr.aria-selected]="!lista()" (click)="lista.set(false)">Este item</button><button role="tab" [attr.aria-selected]="lista()" (click)="lista.set(true)">Copiados ({{ loja.vistos().length }})</button></nav> }</ng-template>`,
  styles: `
    :host { display: grid; grid-template: auto minmax(0, 1fr) / minmax(0, 1fr); height: 100%; box-shadow: inset 0 1px 0 rgb(255 255 255 / calc(.2 * var(--luz))); }
    header { display: flex; align-items: center; gap: 2px; min-height: 44px; min-width: 0; margin: 0 14px; border-bottom: 1px solid var(--linha-2); > button { width: 32px; height: 32px; flex: none; border: 0; border-radius: var(--raio); background: none; color: var(--texto-2); display: grid; place-items: center; &:hover { color: var(--titulo); background: rgb(255 255 255 / .1); } &[aria-pressed='true'] { color: var(--ouro); } &:last-child { margin-right: -6px; } } select { min-height: 28px; padding-block: 1px; max-width: 190px; font-size: 13px; margin-right: 6px; } }
    .alca { flex: 1; align-self: stretch; display: flex; align-items: center; min-width: 0; padding-left: 4px; -webkit-app-region: drag; &.preso { -webkit-app-region: no-drag; } } .titulo { display: flex; align-items: baseline; gap: 10px; min-width: 0; h1 { font-size: 20px; } .aux { flex: none; } }
    .volta { align-self: flex-start; }
  main { overflow: auto; overscroll-behavior: contain; padding: 11px 18px 16px; container-type: inline-size; &::-webkit-scrollbar-thumb { background-color: var(--ouro-fundo); } } .dentro { display: flex; flex-direction: column; gap: 10px; } .p { display: grid; gap: 10px; justify-items: start; ul, table, f-prioridades, f-fase { width: 100%; } } .linha { display: flex; justify-content: space-between; width: 100%; strong { font-size: 20px; line-height: 1.2; } } .dps { align-items: center; gap: 10px; strong { margin-left: auto; } } .troca { gap: 10px; } .notas { white-space: pre-line; } .arv { min-height: 420px; }
    :host(.compacto) { height: auto; max-height: 100%; }`,
})
export class PainelJogo {
  protected readonly loja = inject(Loja);
  protected readonly cena = signal<Cena | null>(null);
  protected readonly aba = signal<AbaPainel>('geral');
  protected readonly ref = signal(false);
  /** a aba dos itens copiados, e um deles aberto de novo */
  protected readonly lista = signal(false);
  protected readonly outro = signal('');
  protected abreCopia(texto: string): void { this.outro.set(texto); this.lista.set(false); }
  protected readonly abas = ABAS;
  protected readonly rotulo = rotulo;
  protected readonly tom = tom;
  protected readonly sem = 'Escolha uma build de referência na Forja para ver o que falta.';
  private readonly topo = viewChild<ElementRef<HTMLElement>>('topo');
  private readonly corpo = viewChild<ElementRef<HTMLElement>>('corpo');
  protected readonly cheio = computed(() => { const c = this.cena(); return c?.tipo === 'build' && (this.loja.aj().modoPainel === 'completo' || c.aba === 'templo'); });
  protected readonly titulo = computed(() => { const c = this.cena(), e = this.loja.e(); switch (c?.tipo) { case 'build': return this.aba() === 'templo' ? 'Vaal Temple' : e.perfil?.nome ?? e.referencia?.nome ?? 'Forja'; case 'espera': case 'aviso': return c.titulo; case 'comparar': return 'Comparar itens'; case 'preco': return 'Avaliar item'; case 'mercado': case 'runas': return 'Preço'; case 'waystone': return 'Waystone'; case 'craft': return 'O craft já saiu?'; case 'vestir': return 'Pôr na build'; case 'melhorar': return 'O que melhorar'; case 'skills': return 'Habilidades lidas da tela'; case 'ficha': return 'Personagem lido da tela'; default: return 'Forja'; } });
  protected readonly notas = computed(() => { const n = [this.loja.fase()?.notas, this.loja.e().referencia?.notas].filter(Boolean); return n.join('\n\n'); });
  private readonly dentro = viewChild<ElementRef<HTMLElement>>('dentro');
  /** O painel pede a altura do que mostra. A janela para no tamanho do jogo, e daí para baixo quem mostra o resto é a barra de rolagem. */
  private readonly ro = new ResizeObserver(() => { const t = this.topo()?.nativeElement, c = this.corpo()?.nativeElement; if (t && c && !this.cheio()) void this.loja.pede('painel.altura', { a: Math.min(5000, Math.max(40, (t.offsetHeight + c.scrollHeight + 2) * (this.loja.aj().zoom || 1))) }); });
  constructor() {
    aparencia('painel');
    campos(this.loja, 'painel');
    const poe = (c: Cena | null) => { this.cena.set(c); this.refeita.set(null); this.vestida.set(''); this.onde.set(''); this.lista.set(false); this.outro.set(''); if (c?.tipo === 'build') this.aba.set(c.aba); };
    window.forja.ouve('cena', poe);
    void this.loja.pede('painel.cena', null).then((c) => { if (!this.cena()) poe(c); });
    effect(() => { const c = this.corpo()?.nativeElement, d = this.dentro()?.nativeElement; this.cena(); if (c && d) { c.scrollTop = 0; this.ro.disconnect(); this.ro.observe(d); } });
    effect(() => { if (this.loja.pronto()) document.documentElement.style.zoom = String(this.loja.aj().zoom || 1); });
  }
  protected ficha(f: Record<string, number>): [string, number, number | undefined][] { const b = this.loja.conta()?.ficha; return Object.keys(FICHA).filter((k) => k in f).map((k) => [FICHA[k], f[k], k === 'Nivel' ? this.loja.e().resumo?.nivel : b?.[k]]); }
  /** Só faz sentido com a build montada aqui: numa importada os pontos já vieram certos. */
  protected tres(f: Record<string, number>): { str: number; dex: number; int: number } | null { return this.loja.e().perfil?.jogo && f['Str'] && f['Dex'] && f['Int'] ? { str: f['Str'], dex: f['Dex'], int: f['Int'] } : null; }
  protected readonly diz = (r: { texto: string }): string => r.texto;
  protected rageCheia(): void { void this.loja.tenta('build.ajusta', { combate: { ...this.loja.e().perfil?.combate, rage: 999 } }, '', () => 'A conta agora usa a Rage cheia.'); }
  protected rende(a: AnaliseSlot): ModMedido[] { return a.mods.filter((m) => m.cheio >= 0.05 && !m.especial).sort((x, y) => y.cheio - x.cheio).slice(0, 8); }
  protected readonly conselho = computed(() => { const c = this.cena(); return c?.tipo === 'melhorar' ? aconselha(this.refeita() ?? c.analise, [], { ganho: this.loja.e().perfil?.filtros?.ganho ?? FILTROS.ganho, teto: '', regua: this.loja.aj().regua }) : null; });
  /** com outro objetivo os pesos mudam, e a análise é outra */
  protected readonly refeita = signal<AnaliseSlot | null>(null);
  protected async refaz(slot: string, nivel: number): Promise<void> { const c = this.cena(), a = await this.loja.tenta('melhora.analisa', { slot, nivel, completa: false }, 'Calculando de novo'); if (a && this.cena() === c) this.refeita.set(a); }
  /** A pesquisa que a análise recomenda; para escolher outra, a tela da Forja. */
  protected async procura(slot: string, url: string): Promise<void> { await this.loja.tenta('mercado.abre', { url, para: 'melhorar', slot, vejo: true }); }
  protected readonly vestida = signal('');
  protected atual(c: Extract<Cena, { tipo: 'vestir' }>, s: string): string { return c.lugares.find((l) => l.slot === s)?.atual ?? ''; }
  protected readonly onde = signal('');
  protected registra(texto: string, slot: string): void { void this.loja.tenta('jogo.registra', { texto, slot }, '', (r) => { if (r.tipo === 'peca') this.onde.set(r.slot); return ''; }); }
  protected veste(raw: string, slot: string): void { void this.loja.tenta('build.veste', { slot, raw }, '', () => { this.vestida.set(slot); return `A peça entrou em ${rotulo(slot)}.`; }); }
  protected desfaz(): void { void this.loja.tenta('build.desfaz', null, '', (r) => r.texto).then((r) => { if (r) void this.loja.pede('painel.fecha', null); }); }
  protected nivel(nivel: number): void { void this.loja.tenta('leitura.nivel', { nivel }, '', () => `Nível ${nivel} na build.`); }
}
