import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { dizMods } from '../../../../shared/farm';
import type { GuiaFarm, GuiasFarm, NivelFarm } from '../../../../shared/tipos';
import { LojaAgora } from '../core/agora';
import { Loja } from '../core/loja';
import { LojaMapas } from '../core/mapas';
import { PAPEL, TONS, type PrefFarm, type TomDica } from '../../../../shared/conselho-farm';
import { DIFICULDADE } from '../../../../shared/jornada';
import { LojaFarming } from '../core/farming';
import { Abrindo } from '../shared/abrindo';


/** A pessoa diz o que quer farmar e recebe tudo daquele farm: Atlas, Masters, Tablets em até três preços, Waystone e o passo a passo. */
@Component({
  selector: 'f-farm', changeDetection: ChangeDetectionStrategy.OnPush, imports: [Abrindo, RouterLink],
  template: `<div class="pag"><div class="topo"><div><h1>Escolher o farm</h1><p>O Atlas, os Tablets e "O que fazer agora" seguem a sua escolha.</p></div></div>
    @if (d(); as g) {
      @if (fa.aqui(); as x) { <section class="quadro anda"><header><h2>Estratégia em andamento</h2></header><div><p class="ouro"><b>{{ x.nome }}</b>@if (x.j.estado === 'pausada') { <span class="marca">Pausada</span> }</p><h3>{{ x.p.t }}</h3><p class="fraco">{{ x.p.obj }}</p><progress [value]="x.a.feitos" [max]="x.a.de" aria-label="Andamento desta parte"></progress></div>
        <div class="bts"><a class="bt prim" routerLink="/passos">Continuar</a><button class="bt" (click)="fa.faz({ fixa: !fa.e()?.fixa })">{{ fa.e()?.fixa ? 'Tirar do jogo' : 'Mostrar no jogo' }}</button></div></section> }
      @for (t of fa.dicas(); track t.chave) { <div class="faixa" [class.calma]="t.tom === 'informacao' || t.tom === 'oportunidade'"><b>{{ tons[t.tom] }}</b><span class="cresce">{{ t.texto }}</span><button class="leve" (click)="fa.faz({ vista: t.chave })">Dispensar</button></div> }
      <section class="quadro"><header><h2>O que farmar agora</h2></header>
        @if (fa.espera()) { <p class="fraco"><i class="gira"></i> Esperando a conta da sua build…</p> } @else if (fa.conselhos().length) { <div class="conselhos">@for (c of fa.conselhos(); track c.farm) { <article><span class="fraco">{{ papel[c.papel] }}</span><h3>{{ c.nome }}</h3><ul>@for (p of c.porque; track p) { <li>{{ p }}</li> }</ul>@if (c.atencao) { <p class="alerta">{{ c.atencao }}</p> }<div class="bts"><button class="bt" (click)="ver.set(c.farm); nivel.set(c.nivel); desce(guia)">Ver a estratégia</button></div></article> }</div> }
        @for (x of fa.espera() ? [] : fa.falta(); track x) { <p class="aux">{{ x }}</p> }
        <details><summary>Minhas preferências</summary>@if (fa.e()?.pref; as p) { <div class="pref"><label class="rot">Quanto gastar<select (change)="pref({ orcamento: $any($event.target).value })">@for (o of orcamentos; track o[0]) { <option [value]="o[0]" [selected]="o[0] === p.orcamento">{{ o[1] }}</option> }</select></label>
            <label class="rot">Prioridade<select (change)="pref({ prioridade: $any($event.target).value })">@for (o of prioridades; track o[0]) { <option [value]="o[0]" [selected]="o[0] === p.prioridade">{{ o[1] }}</option> }</select></label>
            <label class="rot">Dificuldade máxima<select (change)="pref({ dificuldade: $any(+$any($event.target).value) })">@for (o of dificuldades; track o[0]) { <option [value]="o[0]" [selected]="o[0] === p.dificuldade">{{ o[1] }}</option> }</select></label></div>
            <div class="gosto">@for (f of g.farms; track f.id) { <div><span>{{ f.nome }}</span><div class="grupo" role="group" [attr.aria-label]="f.nome"><button [attr.aria-pressed]="p.favoritas.includes(f.id)" (click)="gosta(f.id, 'favoritas')">Gosto</button><button [attr.aria-pressed]="p.evitar.includes(f.id)" (click)="gosta(f.id, 'evitar')">Evitar</button></div></div> }</div>
            <div class="bts">@for (t of listaTons; track t) { <label class="lin"><input type="checkbox" [checked]="!p.calar.includes(t)" (change)="cala(t)">Dicas: {{ tons[t].toLowerCase() }}</label> }</div> }</details></section>
      <h2 class="sep" #guia>Todas as estratégias</h2>
      <div class="cartoes" role="radiogroup" aria-label="Farm">@for (f of g.farms; track f.id) { <button role="radio" [attr.aria-checked]="f.id === ver()" (click)="ver.set(f.id)"><strong>{{ f.nome }}</strong>@if (f.id === meu().id) { <span class="marca ouro">Seu farm</span> }<span class="fraco">{{ f.alvo }}</span>@if (fa.passos()?.guias?.[f.id]; as q) { <span class="aux">Dificuldade {{ dif[q.dificuldade].toLowerCase() }}</span> }</button> }</div>
      @if (f(); as f) {
        <section class="quadro"><header><h2>{{ f.nome }}</h2>@if (f.id === meu().id && v()?.id === meu().nivel) { <button class="bt" (click)="usa('')">Deixar de seguir</button> }@else { <button class="bt" (click)="usa(f.id)">Usar este farm</button> }@if (fa.passos()?.guias?.[f.id]) { <button class="bt prim" (click)="comeca(f.id)">{{ temJornada(f.id) ? 'Continuar o passo a passo' : 'Começar o passo a passo' }}</button> }</header>
          <p class="prosa">{{ f.resumo }}</p>@if (fa.passos()?.guias?.[f.id]; as q) { <dl class="ficha"><dt>Dificuldade</dt><dd>{{ dif[q.dificuldade] }}. {{ q.porque_dificuldade }}</dd><dt>Velocidade</dt><dd>{{ q.velocidade }}</dd><dt>Consistência</dt><dd>{{ q.consistencia }}</dd><dt>Depende da sorte</dt><dd>{{ q.sorte }}</dd></dl> }<p class="prosa"><b>O que pede:</b> {{ f.precisa }}</p>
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
            <section class="quadro"><header><h2>Resumo de como fazer</h2></header><ol class="linhas">@for (t of f.passos; track $index) { <li><b class="ouro num">{{ $index + 1 }}</b><span>{{ t }}</span></li> }</ol></section>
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
  styles: `.anda { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px 20px; align-items: center; > header { grid-column: 1 / -1; margin-bottom: 0; } h3 { margin: 2px 0; font-size: 16px; color: var(--titulo); } progress { margin-top: 8px; max-width: 420px; } .marca { margin-left: 8px; } } .bts { display: flex; flex-wrap: wrap; gap: 8px 14px; } .calma { background: var(--fundo-2); border-color: var(--linha-2); color: var(--texto); } .cresce { flex: 1; }
    .conselhos { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 0 26px; article { display: flex; flex-direction: column; gap: 5px; padding: 4px 0 12px; } h3 { margin: 0; font-size: 17px; color: var(--ouro-claro); } li { line-height: 1.45; padding: 2px 0; } .bts { margin-top: auto; padding-top: 6px; } } summary { cursor: pointer; padding: 4px 0; } .pref { display: flex; flex-wrap: wrap; gap: 10px; margin: 8px 0; } .gosto { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 6px 24px; margin: 10px 0; > div { display: flex; align-items: center; justify-content: space-between; } } .sep { margin-top: 6px; }
    .cartoes { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 8px; button { display: grid; grid-template-columns: 1fr auto; gap: 3px 8px; align-content: start; text-align: left; padding: 10px 12px; border: 1px solid var(--linha-2); border-radius: var(--raio-2); background: var(--painel); color: var(--texto); .fraco { grid-column: 1 / -1; font-size: 13px; } &:hover { border-color: var(--borda-ouro); } &[aria-checked='true'] { border-color: var(--ouro); background: var(--marcado); strong { color: var(--ouro-claro); } } } }
    .quadro > p + p { margin-top: 6px; } .abas { margin-bottom: 10px; } h3 { margin: 14px 0 4px; } header + h3 { margin-top: 0; }
    .ficha { display: grid; grid-template-columns: fit-content(150px) minmax(0, 1fr); gap: 5px 14px; margin: 10px 0; max-width: 90ch; dt { color: var(--fraco); } }
    .tablets li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 12px; align-items: center; padding: 9px 0; border-top: 1px solid var(--linha); } .tablets + p { margin-top: 8px; } .escolhas li { padding: 7px 0; border-top: 1px solid var(--linha); &:first-child { border: 0; } .marca { margin-left: 8px; } } .linhas > li { align-items: baseline; }`,
})
export class Farm {
  protected readonly loja = inject(Loja);
  protected readonly fa = inject(LojaFarming);
  private readonly r = inject(Router);
  protected readonly papel = PAPEL; protected readonly tons = TONS; protected readonly listaTons = Object.keys(TONS) as TomDica[]; protected readonly dif = DIFICULDADE;
  protected readonly orcamentos = [['', 'Tanto faz'], ['pouco', 'Pouco'], ['medio', 'Médio'], ['alto', 'O que for preciso']]; protected readonly prioridades = [['', 'Equilíbrio'], ['lucro', 'Maior ganho medido'], ['constancia', 'Ganho constante'], ['facil', 'O mais fácil'], ['rapido', 'Mapas rápidos']];
  protected readonly dificuldades: [number, string][] = [[0, 'Qualquer uma'], [1, 'Baixa'], [2, 'Média'], [3, 'Alta']];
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
  protected pref(p: Partial<PrefFarm>): void { const a = this.fa.e()?.pref; if (a) this.fa.faz({ pref: { ...a, ...p } }); }
  protected gosta(id: string, k: 'favoritas' | 'evitar'): void { const p = this.fa.e()!.pref, tem = p[k].includes(id), sem = (l: string[]) => l.filter((x) => x !== id); this.pref({ favoritas: sem(p.favoritas), evitar: sem(p.evitar), ...(tem ? {} : { [k]: [...sem(p[k]), id] }) }); }
  protected cala(t: TomDica): void { const l = this.fa.e()!.pref.calar; this.pref({ calar: l.includes(t) ? l.filter((x) => x !== t) : [...l, t] }); }
  protected desce(e: HTMLElement): void { e.scrollIntoView({ block: 'start' }); }
  protected temJornada(id: string): boolean { const e = this.fa.e(); return [e?.jornada, ...(e?.outras ?? [])].some((j) => j?.farm === id && j.estado !== 'parada'); }
  protected async comeca(farm: string): Promise<void> { if (await this.loja.tenta('farming.anda', { farm, nivel: this.v()?.id ?? 'barato', o: 'comeca' })) void this.r.navigateByUrl('/passos'); }
}
