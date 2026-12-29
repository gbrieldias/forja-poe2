import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { dizMods } from '../../../../shared/farm';
import type { GuiaFarm, GuiasFarm, NivelFarm } from '../../../../shared/tipos';
import { LojaAgora } from '../core/agora';
import { Loja } from '../core/loja';
import { LojaMapas } from '../core/mapas';
import { Abrindo } from '../shared/abrindo';

/** A pessoa diz o que quer farmar e recebe tudo daquele farm: Atlas, Masters, Tablets em até três preços, Waystone e o passo a passo. */
@Component({
  selector: 'f-farm', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Abrindo, RouterLink],
  template: `<div class="pag"><div class="topo"><div><h1>Escolher o farm</h1><p>O Atlas, os Tablets e "O que fazer agora" seguem a sua escolha.</p></div></div>
    @if (d(); as g) {
      <div class="cartoes" role="radiogroup" aria-label="Farm">@for (f of g.farms; track f.id) { <button role="radio" [attr.aria-checked]="f.id === ver()" (click)="ver.set(f.id)"><strong>{{ f.nome }}</strong>@if (f.id === meu().id) { <span class="marca ouro">Seu farm</span> }<span class="fraco">{{ f.alvo }}</span></button> }</div>
      @if (f(); as f) {
        <section class="quadro"><header><h2>{{ f.nome }}</h2>@if (f.id === meu().id && v()?.id === meu().nivel) { <button class="bt" (click)="usa('')">Deixar de seguir</button> }@else { <button class="bt prim" (click)="usa(f.id)">Usar este farm</button> }</header>
          <p class="prosa">{{ f.resumo }}</p><p class="prosa"><b>O que pede:</b> {{ f.precisa }}</p>
          @if (raridade() != null) { <p class="aux">Raridade da sua build pela conta: {{ raridade() }}%.</p> }
          @if (f.antes; as l) { <h3>Antes de começar</h3><dl class="ficha">@for (n of l; track n.t) { <dt>{{ n.t }}</dt><dd>{{ n.d }}</dd> }</dl> }</section>
        <section class="quadro"><header><h2>Tablets e mapa</h2></header>
          <nav class="abas" role="tablist" aria-label="Quanto gastar">@for (x of f.niveis; track x.id) { <button role="tab" [attr.aria-selected]="x.id === v()?.id" (click)="nivel.set(x.id)">{{ x.nome }}</button> }</nav>
          @if (v(); as x) {
            <p class="prosa">{{ x.porque }}</p>
            <dl class="ficha"><dt>Custo</dt><dd>{{ x.custo }}</dd><dt>Rende</dt><dd>{{ x.rende }}</dd><dt>Waystone</dt><dd>{{ x.waystone }}</dd><dt>Onde</dt><dd>{{ x.onde }}</dd></dl>
            <ul class="tablets">@for (t of x.tablets; track $index) { <li><div><strong [class.UNIQUE]="t.nome">{{ t.qt }}x {{ t.nome || t.base }}</strong>
              @if (t.mods?.length) { <p>{{ mods(t.mods!) }}</p> }@if (t.ou; as o) { <p>{{ t.mods?.length ? 'E mais ' : 'Com ' }}{{ o.min === 1 ? 'pelo menos um' : 'pelo menos ' + o.min }} destes: {{ mods(o.mods) }}</p> }<p class="fraco">{{ t.porque }}@if (t.teto; as c) {. Pague até {{ c.v }} {{ moeda[c.moeda] }}}.</p></div>
              <button class="bt" (click)="loja.tenta('mapas.tablet', { farm: f.id, nivel: x.id, i: $index })">Ver no mercado</button></li> }</ul>
            <p class="aux">A busca abre no site oficial, com o preço de agora. Confira quantos usos o Tablet ainda tem. Com mais de 10 mil anúncios, o site pula alguns dos mais baratos: baixe o preço máximo na busca. Fonte: {{ nomes(x.fontes) }}.</p>
          }
          @if (f.semNivel) { <p class="aux">{{ f.semNivel }}</p> }</section>
        <div class="col2 igual">
          <section class="quadro"><header><h2>Atlas</h2><a class="bt" routerLink="/atlas">Ver o Atlas</a></header>
            @if (f.atlas.length) { <h3>Árvore principal</h3><ul class="escolhas">@for (a of f.atlas; track $index) { <li><strong>{{ a.nome }}</strong>@if (a.quando) { <span class="marca">{{ a.quando }}</span> }<p>{{ a.opcao }}</p><p class="fraco">{{ a.porque }}</p></li> }</ul> }
            @if (f.ligaAtlas.length) { <h3>Árvore de {{ f.nome }}</h3><p class="aux">A ordem dos pontos está na tela Atlas. Aqui, só onde é preciso escolher.</p><ul class="escolhas">@for (a of f.ligaAtlas; track $index) { <li><strong>{{ a.nome }}</strong>@if (a.quando) { <span class="marca">{{ a.quando }}</span> }<p>{{ a.opcao }}</p><p class="fraco">{{ a.porque }}</p></li> }</ul> }
            <h3>Master: {{ f.mestre.nome }}</h3><p>{{ f.mestre.passivas.join(', ') }}</p><p class="fraco">{{ f.mestre.porque }}</p></section>
          <div class="pilha">
            <section class="quadro"><header><h2>Como fazer</h2></header><ol class="linhas">@for (t of f.passos; track $index) { <li><b class="ouro num">{{ $index + 1 }}</b><span>{{ t }}</span></li> }</ol></section>
            @if (f.vende; as l) { <section class="quadro"><header><h2>O que vender</h2></header><ul class="linhas">@for (t of l; track $index) { <li>{{ t }}</li> }</ul></section> }
            @if (f.evite.length) { <section class="quadro"><header><h2>Não gaste com isto</h2></header><ul class="linhas">@for (t of f.evite; track $index) { <li>{{ t }}</li> }</ul></section> }
          </div>
        </div>
        @if (f.emGrupo || f.grupo) { <div class="col2 igual"><section class="quadro"><header><h2>{{ f.nome }} em grupo</h2></header>
          @if (f.emGrupo; as l) { <dl class="ficha">@for (n of l; track n.t) { <dt>{{ n.t }}</dt><dd>{{ n.d }}</dd> }</dl> }@else { <p>{{ f.grupo }}</p> }</section>
          @if (g.grupo; as l) { <section class="quadro"><header><h2>Qualquer farm em grupo</h2></header><dl class="ficha">@for (n of l; track n.t) { <dt>{{ n.t }}</dt><dd>{{ n.d }}</dd> }</dl></section> }</div> }
        <div class="col2 igual">
          @if (f.discordam.length) { <section class="quadro"><header><h2>Onde os guias discordam</h2></header><ul class="linhas">@for (t of f.discordam; track $index) { <li>{{ t }}</li> }</ul></section> }
            <section class="quadro"><header><h2>Fontes</h2></header><ul class="linhas">@for (k of f.fontes; track k) { @if (g.fontes[k]; as s) { <li><button class="leve" (click)="loja.tenta('abre', { url: s.url })">{{ s.nome }}</button><span class="aux">{{ s.sobre }}</span></li> } }</ul></section>
        </div>
      }
      <p class="aux">Pesquisado em {{ g.data }}, para o patch {{ g.patch }}. Os ganhos são de quem mediu, com build forte e mapa rápido: servem só para comparar.</p>
    } @else { <f-abrindo [erro]="falhou()" (denovo)="traz()">Abrindo o guia de farm…</f-abrindo> }</div>`,
  styles: `.cartoes { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 8px; button { display: grid; grid-template-columns: 1fr auto; gap: 3px 8px; align-content: start; text-align: left; padding: 10px 12px; border: 1px solid var(--linha-2); border-radius: var(--raio-2); background: var(--painel); color: var(--texto); .fraco { grid-column: 1 / -1; font-size: 13px; } &:hover { border-color: var(--borda-ouro); } &[aria-checked='true'] { border-color: var(--ouro); background: var(--marcado); strong { color: var(--ouro-claro); } } } }
    .quadro > p + p { margin-top: 6px; } .abas { margin-bottom: 10px; } h3 { margin: 14px 0 4px; } header + h3 { margin-top: 0; }
    .ficha { display: grid; grid-template-columns: fit-content(150px) minmax(0, 1fr); gap: 5px 14px; margin: 10px 0; max-width: 90ch; dt { color: var(--fraco); } }
    .tablets li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 12px; align-items: center; padding: 9px 0; border-top: 1px solid var(--linha); } .tablets + p { margin-top: 8px; } .escolhas li { padding: 7px 0; border-top: 1px solid var(--linha); &:first-child { border: 0; } .marca { margin-left: 8px; } } .linhas > li { align-items: baseline; }`,
})
export class Farm {
  protected readonly loja = inject(Loja);
  private readonly m = inject(LojaMapas);
  protected readonly raridade = inject(LojaAgora).raridade;
  protected readonly d = signal<GuiasFarm | null>(null);
  protected readonly meu = computed(() => this.loja.aj().farm);
  protected readonly ver = linkedSignal(() => this.meu().id || (this.m.e()?.farm.comeco ?? 'Abyss'));
  protected readonly nivel = linkedSignal<NivelFarm>(() => this.meu().nivel);
  protected readonly f = computed<GuiaFarm | undefined>(() => { const l = this.d()?.farms; return l?.find((x) => x.id === this.ver()) ?? l?.[0]; });
  /** farm sem a versão pedida: a primeira que ele tem */
  protected readonly v = computed(() => { const l = this.f()?.niveis; return l?.find((x) => x.id === this.nivel()) ?? l?.[0]; });
  protected readonly falhou = signal('');
  constructor() { this.traz(); }
  protected traz(): void { this.falhou.set(''); void this.loja.pede('mapas.farms', null).then((v) => this.d.set(v), (e: Error) => this.falhou.set(e.message)); }
  protected readonly mods = dizMods;
  protected readonly moeda = { divine: 'Div', exalted: 'Exalted', chaos: 'Chaos' };
  protected nomes(l: string[]): string { return l.map((k) => this.d()?.fontes[k]?.nome ?? '').filter(Boolean).join('; '); }
  protected usa(id: string): void { void this.loja.tenta('ajustes.muda', { farm: { id, nivel: this.v()?.id ?? 'barato' } }); }
}
