import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { chaveDe, etapas, listaDaEtapa, type Etapa, type ItemEtapa, type PassoAgora } from '../../../../shared/agora';
import { ORIGENS, type Contexto } from '../../../../shared/contexto';
import { LojaAgora } from '../core/agora';
import { QuandoPipe } from '../core/formato';
import { Loja } from '../core/loja';
import { LojaMapas } from '../core/mapas';
import { Icone } from '../shared/icone';

/** Uma lista para ir marcando. O que a Forja já sabe pelo registro aparece marcado e travado. */
@Component({
  selector: 'f-marcaveis', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ul>@for (i of itens(); track i.chave) { <li><label [class.feito]="i.feito"><input type="checkbox" [checked]="i.feito" [disabled]="!!i.ve" (change)="marca(i, $event)" /><span>{{ i.texto }}@if (i.nota) { <small>{{ i.nota }}</small> }</span></label></li> }</ul>`,
  styles: `:host { display: block; } ul { display: grid; gap: 1px; margin: 6px 0 0; } label { display: flex; gap: 10px; align-items: flex-start; padding: 4px 6px; margin-left: -6px; border-radius: 6px; color: var(--texto-2); cursor: pointer; &:hover { background: var(--passa); } &:has(:disabled) { cursor: default; background: none; } input { margin-top: 2px; } } small { display: block; color: var(--fraco); } .feito > span { color: var(--fraco); text-decoration: line-through; small { display: none; } }`,
})
export class Marcaveis {
  private readonly loja = inject(Loja);
  readonly itens = input.required<ItemEtapa[]>();
  protected marca(i: ItemEtapa, e: Event): void {
    const feito = (e.target as HTMLInputElement).checked;
    void (i.parada ? this.loja.tenta('mapas.marca', { id: i.parada }) : this.loja.tenta('mapas.passo', { chave: i.chave, feito }));
  }
}

/** Os passos, do mais importante para o menos. A mesma lista na tela e no painel do jogo. */
@Component({
  selector: 'f-passos', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Marcaveis],
  template: `<ol>@for (p of passos().slice(0, max()); track p.id) { <li [class.um]="$first"><b class="num">{{ $index + 1 }}</b><div><strong>{{ p.titulo }}</strong>@if (p.porque) { <p>{{ p.porque }}</p> }
      @if (p.faz.length && !curto()) { <f-marcaveis [itens]="itens(p)" /> }@else if (p.faz.length && $first) { <ul>@for (f of p.faz; track f) { <li>{{ f }}</li> }</ul> }</div>
      <span class="bts">@if (p.vai; as v) { <button class="bt" (click)="loja.tenta('janela.abre', { rota: v[0] })">{{ v[1] }}</button> }@if (p.marca; as id) { <button class="bt" (click)="loja.tenta('mapas.marca', { id })">Já fiz</button> }</span></li> }
    @empty { <li class="fraco">{{ m.e() ? 'Nada pendente pelo que a Forja consegue ver.' : 'Lendo o registro do jogo…' }}</li> }</ol>`,
  styles: `:host { display: block; container-type: inline-size; } ol > li { display: grid; grid-template-columns: 26px minmax(0, 1fr) auto; gap: 2px 12px; align-items: start; padding: 12px 0; border-top: 1px solid var(--linha); &:first-child { border: 0; } > b { color: var(--fraco); text-align: center; } strong { color: var(--titulo); } p { margin: 2px 0 0; } }
    ul { margin: 6px 0 0; padding-left: 18px; list-style: disc; color: var(--texto-2); li + li { margin-top: 3px; } } .bts { display: grid; gap: 6px; }
    .um { > b { color: var(--ouro); } strong { font-size: 18px; color: var(--ouro-claro); } } ol > li:not(:has(> div)) { display: block; } @container (max-width: 520px) { ol > li { grid-template-columns: 20px minmax(0, 1fr); .bts { grid-column: 2; justify-self: start; display: flex; margin-top: 4px; &:empty { display: none; } } } .um strong { font-size: 16px; } }`,
})
export class Passos {
  protected readonly loja = inject(Loja);
  protected readonly m = inject(LojaMapas);
  readonly max = input(20);
  /** no painel do jogo, só o primeiro passo diz como fazer */
  readonly curto = input(false);
  protected readonly passos = inject(LojaAgora).passos;
  private readonly marcados = computed(() => new Set(this.m.e()?.marcados));
  protected itens(p: PassoAgora): ItemEtapa[] { return p.faz.map((texto) => { const chave = chaveDe(p.id, texto, p.vez); return { chave, texto, nota: '', feito: this.marcados().has(chave) }; }); }
}

/** Tudo que a Forja sabe do jogo neste momento, com a origem de cada coisa. O deduzido é dito como deduzido. */
@Component({
  selector: 'f-contexto', changeDetection: ChangeDetectionStrategy.OnPush, imports: [QuandoPipe],
  template: `@if (c(); as x) { <section class="quadro"><header><h2>O que a Forja sabe do jogo agora</h2></header>
    <table class="num"><thead><tr><th>Dado</th><th>Valor</th><th>De onde veio</th><th class="n">Quando</th></tr></thead><tbody>@for (l of x.campos; track l.id) { <tr><td class="fraco">{{ l.nome }}</td><td>{{ l.valor }}</td><td><span class="marca" [class.alerta]="l.origem === 'deduzido'" [title]="origens[l.origem][1]">{{ origens[l.origem][0] }}</span></td><td class="n fraco">{{ l.quando ? (l.quando | quando) : '' }}</td></tr> }</tbody></table>
    <ul>@for (p of x.partes; track p.nome) { <li><b [class]="p.ok ? 'ganho' : 'alerta'">{{ p.nome }}</b> {{ p.texto }}</li> }</ul>
    <p class="aux">Os itens, a árvore e as habilidades não estão no registro do jogo: eles vêm da build aberta. A Forja lê só as linhas que o próprio jogo escreve, e não guarda o arquivo nem as conversas.</p></section> }`,
  styles: ':host { display: block; max-width: 960px; margin-top: 12px; } section { display: grid; gap: 10px; header { margin-bottom: 0; } } ul { display: grid; gap: 3px; color: var(--texto-2); }',
})
export class ContextoJogo {
  private readonly loja = inject(Loja);
  protected readonly origens = ORIGENS;
  protected readonly c = signal<Contexto | null>(null);
  constructor() { inject(DestroyRef).onDestroy(window.forja.ouve('contexto', (v) => this.c.set(v))); void this.loja.pede('jogo.contexto', null).then((v) => this.c.set(v), () => undefined); }
}

@Component({
  selector: 'f-agora', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Passos, ContextoJogo, Marcaveis, RouterLink, Icone],
  template: `<div class="pag"><div class="topo"><div><h1>O que fazer agora</h1><p>Do mais ao menos importante. Atualiza enquanto você joga.</p></div></div>
    @if (etapas(); as l) { <ol class="etapas" aria-label="Etapas do endgame">@for (e of l; track e.id) { <li><button [class]="e.estado" [class.on]="aberta() === e.id" [attr.aria-expanded]="aberta() === e.id" [attr.aria-current]="e.estado === 'agora' ? 'step' : null" (click)="aberta.set(aberta() === e.id ? null : e.id)"><span>{{ e.nome }}</span><b class="num">{{ e.estado === 'feita' ? 'Feita' : e.de > 1 ? e.tem + ' de ' + e.de : e.estado === 'agora' ? 'Agora' : 'Depois' }}</b><i><b [style.width.%]="100 * e.tem / e.de"></b></i></button></li> }</ol> }
    @if (lista(); as l) { <section class="quadro lista"><header><h2>{{ l.nome }}</h2>@if (l.itens.length) { <span class="aux num">{{ l.feitos }} de {{ l.itens.length }}</span> }<span class="bts">@if (l.parada; as id) { <button class="bt" [class.prim]="!l.feita" (click)="loja.tenta('mapas.marca', { id })">{{ l.feita ? 'Ainda não fiz' : 'Já fiz' }}</button> }<a class="bt" [routerLink]="'/' + l.vai[0]">{{ l.vai[1] }}</a><button class="leve so" title="Fechar" aria-label="Fechar a etapa" (click)="aberta.set(null)"><f-icone n="fecha" [t]="15" /></button></span></header>
      <p>{{ l.porque }}</p><f-marcaveis [itens]="l.itens" /></section> }
    <section class="quadro"><f-passos /></section>
    @if (decisoes().length) { <section class="quadro vale"><h2>Vale parar?</h2><p>Pelo seu momento no Atlas e pelas passivas que você já tem.</p>
      <table><tbody>@for (d of decisoes(); track d.id) { <tr><th scope="row">{{ d.nome }}</th><td><b [class]="d.v">{{ diz[d.v] }}</b></td><td>{{ d.porque }}@if (d.muda) { <small>Muda: {{ d.muda }}.</small> }</td></tr> }</tbody></table>
      @if (farm(); as f) { <p class="aux">Regras de {{ f.data }}, para o patch {{ f.patch }}. Os ganhos por hora são de {{ f.rende['fonte'] }}, com build muito forte: servem só para comparar.</p> }</section> }
    <p class="aux">A ordem do endgame é a do Fubgun na 1.0, e o Maxroll concorda com o começo. O resto sai do registro do jogo, das contas da sua build e do guia que você segue.</p><f-contexto /></div>`,
  styles: `.vale { margin-top: 12px; > p { margin: 2px 0 8px; } table { width: 100%; border-collapse: collapse; } th, td { text-align: left; vertical-align: top; padding: 9px 12px 9px 0; border-top: 1px solid var(--linha); } th { color: var(--titulo); font-weight: 600; font-size: inherit; letter-spacing: 0; text-transform: none; width: 20%; } td:nth-child(2) { white-space: nowrap; width: 1%; } small { display: block; color: var(--fraco); margin-top: 2px; } b.faz { color: var(--ganho); } b.caminho { color: var(--alerta); } b.passa { color: var(--perda); } }
    .quadro, .etapas, .aux { max-width: 960px; } .lista { margin-bottom: 12px; header .aux { margin-right: auto; } header .bts { margin-left: auto; display: flex; gap: 8px; align-items: center; } } .etapas { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; margin-bottom: 12px; li { display: grid; } button { display: grid; gap: 2px; padding: 9px 12px; text-align: left; font: inherit; cursor: pointer; border: 1px solid var(--linha); border-radius: 8px; background: var(--painel); color: var(--texto-2); &:hover { border-color: var(--linha-3); } &.on { background: var(--marcado); border-color: var(--ouro); } > b { font-size: 13px; font-weight: 500; } i { height: 4px; margin-top: 4px; border-radius: 2px; background: var(--campo); overflow: hidden; b { display: block; height: 100%; background: var(--ouro); } } }
    .agora { border-color: var(--ouro-escuro); > span { color: var(--ouro-claro); } } .feita { > b { color: var(--ganho); } i b { background: var(--ganho); } } }`,
})
export class Agora {
  protected readonly loja = inject(Loja);
  private readonly m = inject(LojaMapas);
  private readonly passos = inject(LojaAgora).passos;
  /** a etapa que a pessoa abriu para conferir; feita ou não */
  protected readonly aberta = signal<Etapa['id'] | null>(null);
  protected readonly decisoes = inject(LojaAgora).decisoes;
  protected readonly farm = computed(() => this.m.e()?.farm);
  protected readonly diz = { faz: 'Pare', caminho: 'Só na rota', passa: 'Passe reto' };
  protected readonly etapas = computed(() => { const e = this.m.e(); return e?.ligado && (e.lista.length || e.rota.paradas.some((p) => p.feita)) ? etapas(e) : null; });
  protected readonly lista = computed(() => {
    const m = this.m.e(), e = this.etapas()?.find((x) => x.id === this.aberta());
    if (!m || !e) return null;
    const l = listaDaEtapa(m, e.id, this.passos());
    return { ...l, nome: e.nome, feita: e.estado === 'feita', feitos: l.itens.filter((x) => x.feito).length };
  });
}
